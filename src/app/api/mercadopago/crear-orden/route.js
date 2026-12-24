import { randomUUID } from 'crypto';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { crearOrderCheckoutPro } from '@/lib/mercadopago';

export async function POST(request) {
  try {
    if (!process.env.MP_ACCESS_TOKEN) {
      return NextResponse.json(
        { ok: false, error: 'Mercado Pago no está configurado en el servidor.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const numeroOrden = String(body?.numeroOrden || '').trim();

    if (!numeroOrden) {
      return NextResponse.json(
        { ok: false, error: 'Falta el número de orden.' },
        { status: 400 }
      );
    }

    const orden = await prisma.orden.findFirst({
      where: { numeroOrden },
      include: {
        items: {
          include: {
            producto: {
              select: {
                sku: true,
                nombre: true,
              },
            },
          },
        },
      },
    });

    if (!orden) {
      return NextResponse.json(
        { ok: false, error: 'Orden no encontrada.' },
        { status: 404 }
      );
    }

    if (orden.estado !== 'PENDIENTE') {
      return NextResponse.json(
        {
          ok: false,
          error: `Esta orden no admite un nuevo pago (estado actual: ${orden.estado}).`,
        },
        { status: 409 }
      );
    }

    if (!orden.items.length || Number(orden.total) <= 0) {
      return NextResponse.json(
        { ok: false, error: 'La orden no tiene ítems o monto válido.' },
        { status: 400 }
      );
    }

    const idempotencyKey = randomUUID();
    const mpOrder = await crearOrderCheckoutPro({ orden, idempotencyKey });

    if (!mpOrder.checkoutUrl) {
      console.error('Respuesta sin checkout_url desde Mercado Pago:', mpOrder);
      return NextResponse.json(
        { ok: false, error: 'Mercado Pago no devolvió la URL de pago.' },
        { status: 502 }
      );
    }

    if (!orden.referenciaPago) {
      await prisma.orden
        .update({
          where: { id: orden.id },
          data: { referenciaPago: `MP-ORDER:${mpOrder.id}` },
        })
        .catch((err) => {
          console.error('No se pudo guardar referencia inicial de MP:', err);
        });
    }

    return NextResponse.json(
      {
        ok: true,
        mpOrderId: mpOrder.id,
        checkoutUrl: mpOrder.checkoutUrl,
        numeroOrden: orden.numeroOrden,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error en POST /api/mercadopago/crear-orden:', error);
    const detalle =
      process.env.NODE_ENV !== 'production'
        ? ` (${error?.message || String(error)})`
        : '';
    return NextResponse.json(
      { ok: false, error: `No se pudo iniciar el pago con Mercado Pago${detalle}.` },
      { status: 500 }
    );
  }
}