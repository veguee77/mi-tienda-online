import Link from 'next/link';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function formatearPrecio(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).format(Number(valor));
}

export default async function CheckoutResultadoPage({ searchParams }) {
  const params = await searchParams;
  const estadoUrl = String(params?.estado || params?.status || '').toLowerCase();
  const numeroOrdenParam = String(params?.orden || params?.external_reference || '').trim();
  const statusMp = String(params?.status || '').toLowerCase();

  let orden = null;
  if (numeroOrdenParam) {
    try {
      orden = await prisma.orden.findFirst({
        where: { numeroOrden: numeroOrdenParam },
        select: {
          numeroOrden: true,
          estado: true,
          total: true,
        },
      });
    } catch (error) {
      console.error('Error consultando orden en /checkout/resultado:', error);
    }
  }

  let titulo = 'Estado de tu pedido';
  let descripcion = 'Revisamos el estado registrado de tu compra.';
  let claseBadge = 'badge-pendiente';
  let etiqueta = orden?.estado || 'PENDIENTE';

  if (orden?.estado === 'PAGADA' || orden?.estado === 'ENVIADA') {
    titulo = '¡Pago confirmado!';
    descripcion =
      'Recibimos la confirmación oficial de Mercado Pago. En breve nos pondremos en contacto para coordinar la entrega.';
    claseBadge = 'badge-enviada';
  } else if (estadoUrl === 'failure' || statusMp === 'rejected') {
    titulo = 'El pago no se pudo completar';
    descripcion =
      'Tu pedido quedó registrado como pendiente. Puedes volver a intentarlo o coordinar el pago con la tienda.';
    claseBadge = 'badge-inactivo';
    etiqueta = 'NO APROBADO';
  } else if (estadoUrl === 'success' || statusMp === 'approved') {
    titulo = 'Confirmando tu pago...';
    descripcion =
      'Mercado Pago informó que tu pago avanzó. Estamos esperando la confirmación automática del servidor; recarga esta página en unos segundos.';
    claseBadge = 'badge-pagada';
    etiqueta = 'EN VERIFICACIÓN';
  } else if (estadoUrl === 'pending' || statusMp === 'pending' || statusMp === 'in_process') {
    titulo = 'Tu pago está pendiente';
    descripcion =
      'Cuando se acredite el pago (por ejemplo, si elegiste un medio offline), actualizaremos el estado de tu pedido automáticamente.';
    claseBadge = 'badge-pendiente';
    etiqueta = 'PENDIENTE';
  }

  const queryActual = new URLSearchParams();
  if (estadoUrl) queryActual.set('estado', estadoUrl);
  if (numeroOrdenParam) queryActual.set('orden', numeroOrdenParam);
  const hrefRecargar = `/checkout/resultado${queryActual.toString() ? `?${queryActual.toString()}` : ''}`;

  return (
    <main className="contenedor">
      <section className="panel-card resultado-checkout">
        <div className="titulo-orden-fila">
          <h1>{titulo}</h1>
          <span className={`badge-estado ${claseBadge}`}>{etiqueta}</span>
        </div>

        <p className="panel-subtitulo">{descripcion}</p>

        {orden && (
          <div className="resumen-resultado-grid">
            <div>
              <span className="etiqueta-dato">N° de orden</span>
              <strong>{orden.numeroOrden}</strong>
            </div>
            <div>
              <span className="etiqueta-dato">Total</span>
              <strong>{formatearPrecio(orden.total)}</strong>
            </div>
            <div>
              <span className="etiqueta-dato">Estado actual</span>
              <strong>{orden.estado}</strong>
            </div>
          </div>
        )}

        <div className="acciones-resultado">
          <Link href="/" className="boton-primario">
            Volver a la tienda
          </Link>
          {orden && orden.estado === 'PENDIENTE' && (
            <Link href={hrefRecargar} className="boton-secundario">
              Actualizar estado
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}