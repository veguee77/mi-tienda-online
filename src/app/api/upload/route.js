import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { subirImagenCloudinary, eliminarImagenCloudinary } from '@/lib/cloudinary';
import { esAdminAutenticado } from '@/lib/auth';

const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const TAMANO_MAXIMO_BYTES = 4 * 1024 * 1024; // 4 MB (seguro para Vercel Functions)

function extraerSkuDesdeNombreArchivo(nombreArchivo) {
  if (!nombreArchivo) return '';
  const sinExtension = nombreArchivo.replace(/\.[^/.]+$/, '');
  return sinExtension.trim().toUpperCase();
}

function obtenerDetalleError(error) {
  return error?.message || error?.error?.message || String(error);
}

export async function POST(request) {
  try {
    if (!(await esAdminAutenticado())) {
      return NextResponse.json(
        { ok: false, error: 'No autorizado. Inicia sesión como administrador.' },
        { status: 401 }
      );
    }

    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Faltan las variables de Cloudinary en el archivo .env.',
        },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const archivo = formData.get('imagen');
    const vincularPorSku = formData.get('vincularPorSku') === 'true';

    if (!archivo || typeof archivo === 'string') {
      return NextResponse.json(
        { ok: false, error: 'No se recibió ningún archivo de imagen.' },
        { status: 400 }
      );
    }

    if (!TIPOS_PERMITIDOS.includes(archivo.type)) {
      return NextResponse.json(
        {
          ok: false,
          error: `Formato no soportado (${archivo.type}). Usa JPG, PNG, WEBP o AVIF.`,
        },
        { status: 400 }
      );
    }

    if (archivo.size > TAMANO_MAXIMO_BYTES) {
      return NextResponse.json(
        {
          ok: false,
          error: 'La imagen supera el límite de 4 MB permitido por archivo.',
        },
        { status: 400 }
      );
    }

    const arrayBuffer = await archivo.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    let resultadoCloudinary;
    try {
      resultadoCloudinary = await subirImagenCloudinary(buffer, 'mi-tienda-online/productos');
    } catch (cloudError) {
      console.error('Error subiendo a Cloudinary:', cloudError);
      const detalle =
        process.env.NODE_ENV !== 'production' ? ` (${obtenerDetalleError(cloudError)})` : '';
      return NextResponse.json(
        { ok: false, error: `Error al subir la imagen a Cloudinary${detalle}.` },
        { status: 500 }
      );
    }

    let productoVinculado = null;
    const posibleSku = extraerSkuDesdeNombreArchivo(archivo.name);

    if (vincularPorSku && posibleSku) {
      try {
        const productoExistente = await prisma.producto.findUnique({
          where: { sku: posibleSku },
        });

        if (productoExistente) {
          if (
            productoExistente.imagenPublicId &&
            productoExistente.imagenPublicId !== resultadoCloudinary.publicId
          ) {
            await eliminarImagenCloudinary(productoExistente.imagenPublicId).catch(() => null);
          }

          productoVinculado = await prisma.producto.update({
            where: { id: productoExistente.id },
            data: {
              imagenUrl: resultadoCloudinary.url,
              imagenPublicId: resultadoCloudinary.publicId,
            },
            select: {
              id: true,
              sku: true,
              nombre: true,
            },
          });
        }
      } catch (dbError) {
        console.error('Error vinculando imagen en Neon:', dbError);
        const detalle =
          process.env.NODE_ENV !== 'production' ? ` (${obtenerDetalleError(dbError)})` : '';
        return NextResponse.json(
          {
            ok: false,
            error: `La imagen subió a Cloudinary, pero falló la vinculación en Neon${detalle}.`,
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      {
        ok: true,
        nombreArchivo: archivo.name,
        url: resultadoCloudinary.url,
        publicId: resultadoCloudinary.publicId,
        productoVinculado,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error en POST /api/upload:', error);
    const detalle =
      process.env.NODE_ENV !== 'production' ? ` (${obtenerDetalleError(error)})` : '';
    return NextResponse.json(
      { ok: false, error: `Error interno en /api/upload${detalle}.` },
      { status: 500 }
    );
  }
}