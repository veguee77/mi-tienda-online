import { redirect } from 'next/navigation';
import { esAdminAutenticado } from '@/lib/auth';
import prisma from '@/lib/prisma';
import PanelImportarAdmin from '@/components/PanelImportarAdmin';

export const dynamic = 'force-dynamic';

export default async function AdminImportarPage() {
  const autenticado = await esAdminAutenticado();
  if (!autenticado) {
    redirect('/admin/login');
  }

  let productos = [];
  let errorProductos = '';

  try {
    const productosDb = await prisma.producto.findMany({
      include: { categoria: { select: { nombre: true } } },
      orderBy: { createdAt: 'desc' },
    });

    productos = productosDb.map((producto) => ({
      id: producto.id,
      sku: producto.sku,
      nombre: producto.nombre,
      categoria: producto.categoria.nombre,
      precio: Number(producto.precio),
      stock: producto.stock,
      imagenUrl: producto.imagenUrl,
      activo: producto.activo,
      createdAt: producto.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Error al cargar el catálogo del panel de administración:', error);
    errorProductos = 'No se pudo cargar el catálogo desde la base de datos.';
  }

  return (
    <PanelImportarAdmin
      productosIniciales={productos}
      errorProductos={errorProductos}
    />
  );
}