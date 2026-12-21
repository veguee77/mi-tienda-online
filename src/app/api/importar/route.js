import { NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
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

function normalizarClaveColumna(clave) {
  return clave
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_');
}

function normalizarFila(filaCruda) {
  const normalizada = {};
  for (const [clave, valor] of Object.entries(filaCruda)) {
    normalizada[normalizarClaveColumna(clave)] = valor;
  }
  return normalizada;
}

function parsearPrecio(valor) {
  if (typeof valor === 'number') return valor;
  if (valor === null || valor === undefined) return NaN;
  const limpio = String(valor)
    .replace(/\$/g, '')
    .replace(/\s+/g, '')
    .replace(',', '.');
  return Number(limpio);
}

function parsearActivo(valor) {
  if (valor === '' || valor === null || valor === undefined) return true;
  if (typeof valor === 'boolean') return valor;
  const texto = String(valor).trim().toLowerCase();
  if (['no', 'false', '0', 'inactivo'].includes(texto)) return false;
  return true;
}

export async function POST(request) {
  try {
    if (!(await esAdminAutenticado())) {
      return NextResponse.json(
        { ok: false, error: 'No autorizado. Inicia sesión como administrador.' },
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const archivo = formData.get('archivo');

    if (!archivo || typeof archivo === 'string') {
      return NextResponse.json(
        { ok: false, error: 'Debes seleccionar un archivo Excel (.xlsx).' },
        { status: 400 }
      );
    }

    const nombreLower = archivo.name.toLowerCase();
    if (!nombreLower.endsWith('.xlsx') && !nombreLower.endsWith('.xls')) {
      return NextResponse.json(
        { ok: false, error: 'El archivo debe tener extensión .xlsx o .xls.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await archivo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const xlsxLib = XLSX.read ? XLSX : XLSX.default;
    const workbook = xlsxLib.read(buffer, { type: 'buffer' });
    const primeraHoja = workbook.SheetNames[0];

    if (!primeraHoja) {
      return NextResponse.json(
        { ok: false, error: 'El archivo Excel no contiene hojas.' },
        { status: 400 }
      );
    }

    const filasCrudas = xlsxLib.utils.sheet_to_json(workbook.Sheets[primeraHoja], {
      defval: '',
    });

    if (filasCrudas.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'La hoja de Excel está vacía.' },
        { status: 400 }
      );
    }

    const filasValidas = [];
    const errores = [];

    filasCrudas.forEach((filaCruda, indice) => {
      const numeroFila = indice + 2;
      const f = normalizarFila(filaCruda);

      const sku = String(f.sku || '').trim().toUpperCase();
      const nombre = String(f.nombre || '').trim();
      const categoriaNombre = String(f.categoria || f.categorianombre || '').trim();
      const descripcion = String(f.descripcion || '').trim();
      const imagenUrl = String(f.imagen_url || f.imagenurl || f.imagen || '').trim();
      const precio = parsearPrecio(f.precio);
      const stockCrudo = f.stock === '' ? 0 : Number(f.stock);
      const activo = parsearActivo(f.activo);

      if (!sku && !nombre && !categoriaNombre) {
        return;
      }

      if (!sku || !nombre || !categoriaNombre) {
        errores.push({
          fila: numeroFila,
          sku: sku || '(sin SKU)',
          motivo: 'Faltan columnas obligatorias (sku, nombre o categoria).',
        });
        return;
      }

      if (Number.isNaN(precio) || precio < 0) {
        errores.push({
          fila: numeroFila,
          sku,
          motivo: `Precio inválido: "${f.precio}".`,
        });
        return;
      }

      if (Number.isNaN(stockCrudo) || stockCrudo < 0 || !Number.isInteger(stockCrudo)) {
        errores.push({
          fila: numeroFila,
          sku,
          motivo: `Stock inválido (debe ser entero mayor o igual a 0): "${f.stock}".`,
        });
        return;
      }

      filasValidas.push({
        numeroFila,
        sku,
        nombre,
        categoriaNombre,
        categoriaSlug: generarSlug(categoriaNombre),
        descripcion: descripcion || null,
        precio,
        stock: stockCrudo,
        imagenUrl: imagenUrl || null,
        activo,
      });
    });

    const mapaCategorias = new Map();
    for (const item of filasValidas) {
      if (!mapaCategorias.has(item.categoriaSlug)) {
        const categoriaDb = await prisma.categoria.upsert({
          where: { slug: item.categoriaSlug },
          update: {},
          create: {
            nombre: item.categoriaNombre,
            slug: item.categoriaSlug,
          },
        });
        mapaCategorias.set(item.categoriaSlug, categoriaDb.id);
      }
    }

    let creados = 0;
    let actualizados = 0;

    for (const item of filasValidas) {
      try {
        const categoriaId = mapaCategorias.get(item.categoriaSlug);
        const existente = await prisma.producto.findUnique({
          where: { sku: item.sku },
          select: { id: true },
        });

        if (existente) {
          await prisma.producto.update({
            where: { sku: item.sku },
            data: {
              nombre: item.nombre,
              descripcion: item.descripcion,
              precio: item.precio,
              stock: item.stock,
              activo: item.activo,
              categoriaId,
              ...(item.imagenUrl ? { imagenUrl: item.imagenUrl } : {}),
            },
          });
          actualizados += 1;
        } else {
          await prisma.producto.create({
            data: {
              sku: item.sku,
              nombre: item.nombre,
              slug: generarSlug(`${item.nombre}-${item.sku}`),
              descripcion: item.descripcion,
              precio: item.precio,
              stock: item.stock,
              imagenUrl: item.imagenUrl,
              activo: item.activo,
              categoriaId,
            },
          });
          creados += 1;
        }
      } catch (err) {
        errores.push({
          fila: item.numeroFila,
          sku: item.sku,
          motivo: err.message || 'Error al guardar en PostgreSQL.',
        });
      }
    }

    return NextResponse.json(
      {
        ok: true,
        resumen: {
          procesadas: filasValidas.length,
          creados,
          actualizados,
          errores: errores.length,
        },
        detallesErrores: errores,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error en POST /api/importar:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al procesar el archivo Excel en el servidor.' },
      { status: 500 }
    );
  }
}