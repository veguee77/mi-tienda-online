import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { esAdminAutenticado } from '@/lib/auth';

function generarSlug(texto) {
  return texto
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoriaSlug = searchParams.get('categoria');

    const productos = await prisma.producto.findMany({
      where: {
        activo: true,
        ...(categoriaSlug ? { categoria: { slug: categoriaSlug } } : {}),
      },
      include: {
        categoria: {
          select: {
            id: true,
            nombre: true,
            slug: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const data = productos.map((prod) => ({
      ...prod,
      precio: Number(prod.precio),
    }));

    return NextResponse.json({ ok: true, total: data.length, productos: data }, { status: 200 });
  } catch (error) {
    console.error('Error en GET /api/productos:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al consultar los productos en la base de datos.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    if (!(await esAdminAutenticado())) {
      return NextResponse.json(
        { ok: false, error: 'No autorizado. Inicia sesión como administrador.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { sku, nombre, descripcion, precio, stock, categoriaNombre, imagenUrl } = body;

    if (!sku || !nombre || precio === undefined || !categoriaNombre) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Campos obligatorios faltantes: sku, nombre, precio y categoriaNombre.',
        },
        { status: 400 }
      );
    }

    const precioNumero = Number(precio);
    const stockNumero = stock !== undefined ? Number(stock) : 0;

    if (Number.isNaN(precioNumero) || precioNumero < 0) {
      return NextResponse.json(
        { ok: false, error: 'El precio debe ser un número válido mayor o igual a 0.' },
        { status: 400 }
      );
    }

    const catSlug = generarSlug(categoriaNombre);
    const prodSlug = generarSlug(`${nombre}-${sku}`);

    const producto = await prisma.producto.upsert({
      where: { sku: String(sku).trim().toUpperCase() },
      update: {
        nombre: String(nombre).trim(),
        descripcion: descripcion ? String(descripcion).trim() : null,
        precio: precioNumero,
        stock: Number.isNaN(stockNumero) ? 0 : stockNumero,
        imagenUrl: imagenUrl || null,
        activo: true,
        categoria: {
          connectOrCreate: {
            where: { slug: catSlug },
            create: {
              nombre: String(categoriaNombre).trim(),
              slug: catSlug,
            },
          },
        },
      },
      create: {
        sku: String(sku).trim().toUpperCase(),
        nombre: String(nombre).trim(),
        slug: prodSlug,
        descripcion: descripcion ? String(descripcion).trim() : null,
        precio: precioNumero,
        stock: Number.isNaN(stockNumero) ? 0 : stockNumero,
        imagenUrl: imagenUrl || null,
        activo: true,
        categoria: {
          connectOrCreate: {
            where: { slug: catSlug },
            create: {
              nombre: String(categoriaNombre).trim(),
              slug: catSlug,
            },
          },
        },
      },
      include: {
        categoria: true,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        producto: {
          ...producto,
          precio: Number(producto.precio),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error en POST /api/productos:', error);
    return NextResponse.json(
      { ok: false, error: 'No se pudo guardar el producto en la base de datos.' },
      { status: 500 }
    );
  }
}