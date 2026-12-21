import { NextResponse } from 'next/server';
import { NOMBRE_COOKIE_ADMIN, opcionesCookieAdmin } from '@/lib/auth';

export async function POST() {
  const response = NextResponse.json({ ok: true }, { status: 200 });
  response.cookies.set(NOMBRE_COOKIE_ADMIN, '', opcionesCookieAdmin(0));
  return response;
}