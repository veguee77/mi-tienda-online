import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

const MAX_INT = 2_147_483_647;
const MAX_TOTAL = new Prisma.Decimal('99999999.99');

class ProductoNoDisponibleError extends Error {}
class StockInsuficienteError extends Error {}

function validarOrden(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'El cuerpo de la solicitud debe ser un objeto.' };
  }

  const clienteNombre =
    typeof body.clienteNombre === 'string' ? body.clienteNombre.trim() : '';
  const clienteEmail =
    typeof body.clienteEmail === 'string' ? body.clienteEmail.trim() : '';
  const clienteTelefono =
    typeof body.clienteTelefono === 'string' ? body.clienteTelefono.trim() : '';
  const direccionEnvio =
    typeof body.direccionEnvio === 'string' ? body.direccionEnvio.trim() : '';

  if (!clienteNombre || clienteNombre.length > 120) {
    return { error: 'El nombre del comprador es obligatorio y debe tener hasta 120 caracteres.' };
  }

  if (
    clienteEmail.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clienteEmail)
  ) {
    return { error: 'Debes ingresar un correo electrónico válido.' };
  }

  if (clienteTelefono.length > 40) {
    return { error: 'El teléfono debe tener hasta 40 caracteres.' };
  }

  if (!direccionEnvio || direccionEnvio.length > 500) {
    return { error: 'La dirección de envío es obligatoria y debe tener hasta 500 caracteres.' };
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return { error: 'La orden debe incluir al menos un producto.' };
  }

  const ids = new Set();
  const items = [];

  for (const item of body.items) {
    if (
      !item ||
      typeof item !== 'object' ||
      !Number.isInteger(item.productoId) ||
      item.productoId < 1 ||
      !Number.isInteger(item.cantidad) ||
      item.cantidad < 1 ||
      item.cantidad > MAX_INT
    ) {
      return { error: 'Cada producto debe tener un productoId y una cantidad entera positiva.' };
    }

    if (ids.has(item.productoId)) {
      return { error: 'No se permiten productos duplicados en la orden.' };
    }

    ids.add(item.productoId);
    items.push({ productoId: item.productoId, cantidad: item.cantidad });
  }

  return {
    value: {
      clienteNombre,
      clienteEmail,
      clienteTelefono: clienteTelefono || null,
      direccionEnvio,
      items,
    },
  };
}

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: 'El cuerpo de la solicitud debe ser JSON válido.' },
      { status: 400 },
    );
  }

  const validacion = validarOrden(body);
  if (validacion.error) {
    return NextResponse.json(
      { ok: false, error: validacion.error },
      { status: 400 },
    );
  }

  const datos = validacion.value;

  try {
    const orden = await prisma.$transaction(async (tx) => {
      const productos = await tx.producto.findMany({
        where: {
          id: { in: datos.items.map((item) => item.productoId) },
          activo: true,
        },
        select: {
          id: true,
          nombre: true,
          sku: true,
          precio: true,
        },
      });

      if (productos.length !== datos.items.length) {
        throw new ProductoNoDisponibleError();
      }

      const productosPorId = new Map(productos.map((producto) => [producto.id, producto]));
      let total = new Prisma.Decimal(0);
      const itemsOrden = datos.items.map((item) => {
        const producto = productosPorId.get(item.productoId);
        const subtotal = producto.precio.mul(item.cantidad);
        total = total.plus(subtotal);

        return {
          ...item,
          producto,
          precioUnitario: producto.precio,
          subtotal,
        };
      });

      if (total.greaterThan(MAX_TOTAL)) {
        throw new Error('El total de la orden supera el máximo permitido.');
      }

      for (const item of datos.items) {
        const actualizacion = await tx.producto.updateMany({
          where: {
            id: item.productoId,
            activo: true,
            stock: { gte: item.cantidad },
          },
          data: { stock: { decrement: item.cantidad } },
        });

        if (actualizacion.count !== 1) {
          throw new StockInsuficienteError();
        }
      }

      return tx.orden.create({
        data: {
          numeroOrden: `ORD-${randomUUID()}`,
          clienteNombre: datos.clienteNombre,
          clienteEmail: datos.clienteEmail,
          clienteTelefono: datos.clienteTelefono,
          direccionEnvio: datos.direccionEnvio,
          total,
          items: {
            create: itemsOrden.map((item) => ({
              productoId: item.productoId,
              cantidad: item.cantidad,
              precioUnitario: item.precioUnitario,
              subtotal: item.subtotal,
            })),
          },
        },
        include: {
          items: {
            include: {
              producto: { select: { id: true, nombre: true, sku: true } },
            },
          },
        },
      });
    });

    return NextResponse.json(
      {
        ok: true,
        orden: {
          id: orden.id,
          numeroOrden: orden.numeroOrden,
          clienteNombre: orden.clienteNombre,
          clienteEmail: orden.clienteEmail,
          direccionEnvio: orden.direccionEnvio,
          total: Number(orden.total),
          estado: orden.estado,
          createdAt: orden.createdAt,
          items: orden.items.map((item) => ({
            producto: item.producto,
            cantidad: item.cantidad,
            precioUnitario: Number(item.precioUnitario),
            subtotal: Number(item.subtotal),
          })),
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ProductoNoDisponibleError) {
      return NextResponse.json(
        { ok: false, error: 'Uno o más productos ya no están disponibles.' },
        { status: 409 },
      );
    }

    if (error instanceof StockInsuficienteError) {
      return NextResponse.json(
        { ok: false, error: 'No hay stock suficiente para completar la orden.' },
        { status: 409 },
      );
    }

    console.error('Error en POST /api/ordenes:', error);
    return NextResponse.json(
      { ok: false, error: 'No se pudo crear la orden.' },
      { status: 500 },
    );
  }
}
