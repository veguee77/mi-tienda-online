import { NextResponse } from 'next/server';
import {
  InvalidWebhookSignatureError,
  WebhookSignatureValidator,
} from 'mercadopago';
import prisma from '@/lib/prisma';
import { obtenerOrderMercadoPago } from '@/lib/mercadopago';

export async function POST(request) {
  try {
    const webhookSecret = process.env.MP_WEBHOOK_SECRET;
    if (!webhookSecret || !process.env.MP_ACCESS_TOKEN) {
      console.error('Faltan MP_WEBHOOK_SECRET o MP_ACCESS_TOKEN.');
      return NextResponse.json(
        { ok: false, error: 'Webhook no configurado en el servidor.' },
        { status: 500 }
      );
    }

    const xSignature = request.headers.get('x-signature');
    const xRequestId = request.headers.get('x-request-id');

    const { searchParams } = new URL(request.url);
    const dataIdQuery = searchParams.get('data.id');
    const typeQuery = searchParams.get('type');

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const dataId =
      dataIdQuery !== null && dataIdQuery !== ''
        ? dataIdQuery
        : body?.data?.id !== undefined && body?.data?.id !== null
          ? String(body.data.id)
          : null;

    if (!xSignature || !xRequestId || !dataId) {
      return NextResponse.json(
        { ok: false, error: 'Faltan encabezados de firma o data.id.' },
        { status: 401 }
      );
    }

    try {
      WebhookSignatureValidator.validate({
        xSignature,
        xRequestId,
        dataId,
        secret: webhookSecret,
      });
    } catch (sigError) {
      if (sigError instanceof InvalidWebhookSignatureError) {
        return NextResponse.json(
          { ok: false, error: 'Firma de notificación inválida.' },
          { status: 401 }
        );
      }
      console.error('Error al validar firma x-signature:', sigError);
      return NextResponse.json(
        { ok: false, error: 'No se pudo verificar la firma.' },
        { status: 401 }
      );
    }

    const tipo = String(typeQuery || body?.type || '').toLowerCase();
    const accion = String(body?.action || '').toLowerCase();

    if (tipo !== 'order' && !accion.startsWith('order.')) {
      return NextResponse.json({ ok: true, ignored: true }, { status: 200 });
    }

    if (!/^[A-Za-z0-9_-]{1,80}$/.test(dataId)) {
      return NextResponse.json(
        { ok: false, error: 'Identificador de order inválido.' },
        { status: 400 }
      );
    }

    let mpOrder;
    try {
      mpOrder = await obtenerOrderMercadoPago(dataId);
    } catch (mpError) {
      const codigo = mpError?.status ?? mpError?.statusCode;
      if (codigo === 404) {
        console.warn(`Order ${dataId} no encontrada en Mercado Pago (posible simulación).`);
        return NextResponse.json(
          { ok: true, ignored: true, motivo: 'Order no encontrada en Mercado Pago.' },
          { status: 200 }
        );
      }
      console.error(`Error consultando order ${dataId} en Mercado Pago:`, mpError);
      return NextResponse.json(
        { ok: false, error: 'Error al consultar la order en Mercado Pago.' },
        { status: 500 }
      );
    }

    const externalRef = String(mpOrder?.external_reference || '').trim();
    const mpStatus = String(mpOrder?.status || '').toLowerCase();
    const mpStatusDetail = String(mpOrder?.status_detail || '').toLowerCase();
    const mpTotal = Number(mpOrder?.total_amount);

    if (!externalRef) {
      return NextResponse.json(
        { ok: true, ignored: true, motivo: 'La order no tiene external_reference.' },
        { status: 200 }
      );
    }

    let ordenLocal = await prisma.orden.findFirst({
      where: { numeroOrden: externalRef },
      select: { id: true, numeroOrden: true, estado: true, total: true },
    });

    if (!ordenLocal && /^\d+$/.test(externalRef)) {
      ordenLocal = await prisma.orden.findUnique({
        where: { id: Number(externalRef) },
        select: { id: true, numeroOrden: true, estado: true, total: true },
      });
    }

    if (!ordenLocal) {
      console.warn(`Orden local no encontrada para external_reference="${externalRef}".`);
      return NextResponse.json(
        { ok: true, ignored: true, motivo: 'Orden local no encontrada.' },
        { status: 200 }
      );
    }

    if (mpStatus === 'processed') {
      const totalLocal = Number(ordenLocal.total);
      if (!Number.isFinite(mpTotal) || Math.abs(mpTotal - totalLocal) >= 0.01) {
        console.error(
          `Discrepancia de monto en orden ${ordenLocal.numeroOrden}: MP=${mpTotal}, local=${totalLocal}`
        );
        return NextResponse.json({ ok: true, alerta: 'monto_no_coincide' }, { status: 200 });
      }

      const referenciaFinal = mpStatusDetail
        ? `MP:${mpOrder.id} (${mpStatusDetail})`
        : `MP:${mpOrder.id}`;

      await prisma.orden.updateMany({
        where: {
          id: ordenLocal.id,
          estado: 'PENDIENTE',
        },
        data: {
          estado: 'PAGADA',
          referenciaPago: referenciaFinal,
        },
      });
    } else if (['failed', 'canceled', 'expired'].includes(mpStatus)) {
      console.info(
        `Orden ${ordenLocal.numeroOrden} notificada con estado MP=${mpStatus} (${mpStatusDetail}).`
      );
    }

    return NextResponse.json({ ok: true, recibida: true }, { status: 200 });
  } catch (error) {
    console.error('Error en POST /api/mercadopago/webhook:', error);
    return NextResponse.json(
      { ok: false, error: 'Error interno al procesar la notificación.' },
      { status: 500 }
    );
  }
}