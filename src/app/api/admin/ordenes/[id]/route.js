import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { esAdminAutenticado } from '@/lib/auth';
import { ESTADOS_ORDEN } from '@/lib/ordenes-admin';
import prisma from '@/lib/prisma';

const MAX_INT = 2_147_483_647;
const MAX_REFERENCIA_LENGTH = 2000;

export async function PATCH(request, context) {
  try {
    if (!(await esAdminAutenticado())) {
      return NextResponse.json(
        { ok: false, error: 'No autorizado. Inicia sesión como administrador.' },
        { status: 401 },
      );
    }

    const { id: idParametro } = await context.params;
    const id = Number(idParametro);

    if (
      !Number.isInteger(id) ||
      id < 1 ||
      id > MAX_INT ||
      String(id) !== idParametro
    ) {
      return NextResponse.json(
        { ok: false, error: 'El identificador de la orden no es válido.' },
        { status: 400 },
      );
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { ok: false, error: 'El cuerpo de la solicitud debe ser JSON válido.' },
        { status: 400 },
      );
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { ok: false, error: 'El cuerpo de la solicitud debe ser un objeto.' },
        { status: 400 },
      );
    }

    const data = {};

    if (Object.hasOwn(body, 'estado')) {
      if (
        typeof body.estado !== 'string' ||
        !ESTADOS_ORDEN.includes(body.estado)
      ) {
        return NextResponse.json(
          { ok: false, error: 'El estado de orden indicado no es válido.' },
          { status: 400 },
        );
      }

      data.estado = body.estado;
    }

    if (Object.hasOwn(body, 'referenciaPago')) {
      if (
        body.referenciaPago !== null &&
        typeof body.referenciaPago !== 'string'
      ) {
        return NextResponse.json(
          { ok: false, error: 'La referencia, nota o seguimiento debe ser texto.' },
          { status: 400 },
        );
      }

      const referenciaPago =
        typeof body.referenciaPago === 'string'
          ? body.referenciaPago.trim()
          : '';

      if (referenciaPago.length > MAX_REFERENCIA_LENGTH) {
        return NextResponse.json(
          {
            ok: false,
            error: `La referencia, nota o seguimiento no puede superar ${MAX_REFERENCIA_LENGTH} caracteres.`,
          },
          { status: 400 },
        );
      }

      data.referenciaPago = referenciaPago || null;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Indica un estado o una referencia para actualizar.' },
        { status: 400 },
      );
    }

    const orden = await prisma.orden.update({
      where: { id },
      data,
      select: {
        id: true,
        numeroOrden: true,
        estado: true,
        referenciaPago: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({
      ok: true,
      orden: {
        ...orden,
        updatedAt: orden.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      return NextResponse.json(
        { ok: false, error: 'No se encontró la orden indicada.' },
        { status: 404 },
      );
    }

    console.error('Error en PATCH /api/admin/ordenes/[id]:', error);
    return NextResponse.json(
      { ok: false, error: 'No se pudo actualizar la orden.' },
      { status: 500 },
    );
  }
}
