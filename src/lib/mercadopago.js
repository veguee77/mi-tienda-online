import { MercadoPagoConfig, Order } from 'mercadopago';

function obtenerOrderClient() {
  const accessToken = process.env.MP_ACCESS_TOKEN;

  if (!accessToken) {
    throw new Error('Falta la variable de entorno MP_ACCESS_TOKEN.');
  }

  const client = new MercadoPagoConfig({
    accessToken,
    options: { timeout: 10000 },
  });

  return new Order(client);
}

function esUrlHttpsPublica(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    return parsed.protocol === 'https:' && host !== 'localhost' && host !== '127.0.0.1';
  } catch {
    return false;
  }
}

export async function crearOrderCheckoutPro({ orden, idempotencyKey }) {
  const orderApi = obtenerOrderClient();

  const totalOrdenCentavos = Math.round(Number(orden.total) * 100);
  if (!Number.isFinite(totalOrdenCentavos) || totalOrdenCentavos <= 0) {
    throw new Error('El monto total de la orden debe ser mayor a cero.');
  }

  const itemsPreparados = (orden.items || []).map((item) => {
    const precioUnitarioCentavos = Math.round(Number(item.precioUnitario) * 100);
    return {
      external_code: String(item.producto?.sku || item.id).slice(0, 30),
      title: String(item.producto?.nombre || 'Producto').slice(0, 256),
      quantity: Number(item.cantidad),
      unit_price: (precioUnitarioCentavos / 100).toFixed(2),
      subtotalCentavos: precioUnitarioCentavos * Number(item.cantidad),
    };
  });

  const sumaItemsCentavos = itemsPreparados.reduce((acc, item) => acc + item.subtotalCentavos, 0);

  const externalReference = /^[A-Za-z0-9_-]{1,64}$/.test(String(orden.numeroOrden || ''))
    ? String(orden.numeroOrden)
    : String(orden.id);

  const body = {
    type: 'online',
    processing_mode: 'manual',
    total_amount: (totalOrdenCentavos / 100).toFixed(2),
    external_reference: externalReference,
    description: `Pedido ${orden.numeroOrden}`.slice(0, 256),
  };

  if (orden.clienteEmail && orden.clienteEmail.trim()) {
    body.payer = {
      email: orden.clienteEmail.trim(),
    };
  }

  if (itemsPreparados.length > 0 && sumaItemsCentavos === totalOrdenCentavos) {
    body.items = itemsPreparados.map(({ external_code, title, quantity, unit_price }) => ({
      external_code,
      title,
      quantity,
      unit_price,
    }));
  }

  const urlBase = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/+$/, '');
  if (esUrlHttpsPublica(urlBase)) {
    const refQuery = encodeURIComponent(orden.numeroOrden);
    body.config = {
      online: {
        success_url: `${urlBase}/checkout/resultado?estado=success&orden=${refQuery}`,
        failure_url: `${urlBase}/checkout/resultado?estado=failure&orden=${refQuery}`,
        pending_url: `${urlBase}/checkout/resultado?estado=pending&orden=${refQuery}`,
        auto_return: 'all',
      },
    };
  }

  const respuesta = await orderApi.create({
    body,
    requestOptions: { idempotencyKey },
  });

  return {
    id: respuesta.id,
    checkoutUrl: respuesta.checkout_url,
    status: respuesta.status,
    externalReference: respuesta.external_reference,
  };
}

export async function obtenerOrderMercadoPago(mpOrderId) {
  const orderApi = obtenerOrderClient();
  return orderApi.get({ id: mpOrderId });
}