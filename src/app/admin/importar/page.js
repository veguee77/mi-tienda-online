import { redirect } from 'next/navigation';
import { esAdminAutenticado } from '@/lib/auth';
import PanelImportarAdmin from '@/components/PanelImportarAdmin';

export const dynamic = 'force-dynamic';

export default async function AdminImportarPage() {
  const autenticado = await esAdminAutenticado();
  if (!autenticado) {
    redirect('/admin/login');
  }

  return <PanelImportarAdmin />;
}