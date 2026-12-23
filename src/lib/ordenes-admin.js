import prisma from '@/lib/prisma';

export const ESTADOS_ORDEN = [
  'PENDIENTE',
  'PAGADA',
  'ENVIADA',
  'ENTREGADA',
  'CANCELADA',
];
export const ORDENES_POR_PAGINA = 20;

export async function listarOrdenesAdmin({
  pagina = 1,
  busqueda = '',
  estado = '',
} = {}) {
  const estadoValido = ESTADOS_ORDEN.includes(estado) ? estado : '';
  const termino = busqueda.trim().slice(0, 100);
  const where = {
    ...(estadoValido ? { estado: estadoValido } : {}),
    ...(termino
      ? {
          OR: [
            { numeroOrden: { contains: termino, mode: 'insensitive' } },
            { clienteNombre: { contains: termino, mode: 'insensitive' } },
            { clienteEmail: { contains: termino, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const total = await prisma.orden.count({ where });
  const totalPaginas = Math.max(1, Math.ceil(total / ORDENES_POR_PAGINA));
  const paginaActual = Math.min(
    totalPaginas,
    Math.max(1, Number.isInteger(pagina) ? pagina : 1),
  );
  const ordenesDb = await prisma.orden.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    skip: (paginaActual - 1) * ORDENES_POR_PAGINA,
    take: ORDENES_POR_PAGINA,
    include: {
      items: {
        include: {
          producto: {
            select: { id: true, nombre: true, sku: true },
          },
        },
      },
    },
  });

  return {
    pagina: paginaActual,
    total,
    totalPaginas,
    ordenes: ordenesDb.map((orden) => ({
      id: orden.id,
      numeroOrden: orden.numeroOrden,
      clienteNombre: orden.clienteNombre,
      clienteEmail: orden.clienteEmail,
      clienteTelefono: orden.clienteTelefono,
      direccionEnvio: orden.direccionEnvio,
      total: Number(orden.total),
      estado: orden.estado,
      referenciaPago: orden.referenciaPago,
      createdAt: orden.createdAt.toISOString(),
      items: orden.items.map((item) => ({
        id: item.id,
        cantidad: item.cantidad,
        precioUnitario: Number(item.precioUnitario),
        subtotal: Number(item.subtotal),
        producto: item.producto,
      })),
    })),
  };
}
