import { NextResponse } from 'next/server';
import { esAdminAutenticado } from '@/lib/auth';
import { ESTADOS_ORDEN, listarOrdenesAdmin } from '@/lib/ordenes-admin';

export async function GET(request) {
  try {
    if (!(await esAdminAutenticado())) {
      return NextResponse.json(
        { ok: false, error: 'No autorizado. Inicia sesión como administrador.' },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const estado = searchParams.get('estado') || '';
    const paginaSolicitada = Number(searchParams.get('pagina') || 1);
    const busqueda = searchParams.get('q') || '';

    if (estado && !ESTADOS_ORDEN.includes(estado)) {
      return NextResponse.json(
        { ok: false, error: 'El estado de orden indicado no es válido.' },
        { status: 400 },
      );
    }

    if (!Number.isInteger(paginaSolicitada) || paginaSolicitada < 1) {
      return NextResponse.json(
        { ok: false, error: 'El número de página debe ser un entero positivo.' },
        { status: 400 },
      );
    }

    const data = await listarOrdenesAdmin({
      pagina: paginaSolicitada,
      busqueda,
      estado,
    });

    return NextResponse.json({ ok: true, ...data });
  } catch (error) {
    console.error('Error en GET /api/admin/ordenes:', error);
    return NextResponse.json(
      { ok: false, error: 'No se pudieron consultar las órdenes.' },
      { status: 500 },
    );
  }
}
