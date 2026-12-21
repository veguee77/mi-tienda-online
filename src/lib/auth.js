import crypto from 'crypto';
import { cookies } from 'next/headers';

export const NOMBRE_COOKIE_ADMIN = 'admin_session';
export const DURACION_SESION_SEGUNDOS = 60 * 60 * 24 * 7; // 7 días

function obtenerConfig() {
  return {
    adminPassword: process.env.ADMIN_PASSWORD || '',
    sessionSecret: process.env.SESSION_SECRET || '',
  };
}

export function verificarCredencialesConfiguradas() {
  const { adminPassword, sessionSecret } = obtenerConfig();
  return Boolean(adminPassword && sessionSecret);
}

export function verificarPassword(passwordIngresada) {
  const { adminPassword } = obtenerConfig();
  if (!adminPassword || typeof passwordIngresada !== 'string') return false;

  const hashIngresado = crypto.createHash('sha256').update(passwordIngresada).digest();
  const hashReal = crypto.createHash('sha256').update(adminPassword).digest();
  return crypto.timingSafeEqual(hashIngresado, hashReal);
}

function firmarPayload(payloadB64, secret) {
  return crypto.createHmac('sha256', secret).update(payloadB64).digest('hex');
}

export function crearTokenSesion() {
  const { sessionSecret } = obtenerConfig();
  if (!sessionSecret) return null;

  const payload = JSON.stringify({
    role: 'admin',
    exp: Date.now() + DURACION_SESION_SEGUNDOS * 1000,
  });

  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const firma = firmarPayload(payloadB64, sessionSecret);
  return `${payloadB64}.${firma}`;
}

export function verificarTokenSesion(token) {
  const { sessionSecret } = obtenerConfig();
  if (!sessionSecret || !token || typeof token !== 'string') return false;

  const partes = token.split('.');
  if (partes.length !== 2) return false;

  const [payloadB64, firmaRecibida] = partes;
  const firmaEsperada = firmarPayload(payloadB64, sessionSecret);

  const bufRecibida = Buffer.from(firmaRecibida, 'utf8');
  const bufEsperada = Buffer.from(firmaEsperada, 'utf8');
  if (bufRecibida.length !== bufEsperada.length) return false;
  if (!crypto.timingSafeEqual(bufRecibida, bufEsperada)) return false;

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    return (
      payload.role === 'admin' &&
      typeof payload.exp === 'number' &&
      payload.exp > Date.now()
    );
  } catch {
    return false;
  }
}

export async function esAdminAutenticado() {
  const cookieStore = await cookies();
  const token = cookieStore.get(NOMBRE_COOKIE_ADMIN)?.value;
  return verificarTokenSesion(token);
}

export function opcionesCookieAdmin(maxAge = DURACION_SESION_SEGUNDOS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  };
}