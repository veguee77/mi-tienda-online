import { NextResponse } from 'next/server';
import {
  NOMBRE_COOKIE_ADMIN,
  crearTokenSesion,
  opcionesCookieAdmin,
  verificarCredencialesConfiguradas,
  verificarPassword,
} from '@/lib/auth';

export async function POST(request) {
  try {
    if (!verificarCredencialesConfiguradas()) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Faltan ADMIN_PASSWORD o SESSION_SECRET en las variables de entorno.',
        },
        { status: 500 }
      );
    }

    const body = await request.json();
    const password = String(body.password || '');

    if (!verificarPassword(password)) {
      return NextResponse.json(
        { ok: false, error: 'Contraseña incorrecta.' },
        { status: 401 }
      );
    }

    const token = crearTokenSesion();
    const response = NextResponse.json({ ok: true }, { status: 200 });
    response.cookies.set(NOMBRE_COOKIE_ADMIN, token, opcionesCookieAdmin());
    return response;
  } catch (error) {
    console.error('Error en POST /api/admin/login:', error);
    return NextResponse.json(
      { ok: false, error: 'No se pudo procesar el inicio de sesión.' },
      { status: 500 }
    );
  }
}