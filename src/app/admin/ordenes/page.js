import { redirect } from 'next/navigation';
import PanelOrdenesAdmin from '@/components/PanelOrdenesAdmin';
import { esAdminAutenticado } from '@/lib/auth';
import { listarOrdenesAdmin } from '@/lib/ordenes-admin';

export const dynamic = 'force-dynamic';

export default async function AdminOrdenesPage() {
  if (!(await esAdminAutenticado())) {
    redirect('/admin/login');
  }

  let datosIniciales = {
    pagina: 1,
    total: 0,
    totalPaginas: 1,
    ordenes: [],
  };
  let errorInicial = '';

  try {
    datosIniciales = await listarOrdenesAdmin();
  } catch (error) {
    console.error('Error al cargar las órdenes del panel de administración:', error);
    errorInicial = 'No se pudieron cargar las órdenes desde la base de datos.';
  }

  return (
    <PanelOrdenesAdmin
      datosIniciales={datosIniciales}
      errorInicial={errorInicial}
    />
  );
}
