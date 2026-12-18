import Link from 'next/link';
import Image from 'next/image';
import prisma from '@/lib/prisma';
import BotonAgregarCarrito from '@/components/BotonAgregarCarrito';
import EnlaceCarrito from '@/components/EnlaceCarrito';

export const dynamic = 'force-dynamic';

function formatearPrecio(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).format(Number(valor));
}

export default async function HomePage() {
  let productos = [];
  let errorConexion = null;

  try {
    productos = await prisma.producto.findMany({
      where: { activo: true },
      include: { categoria: true },
      orderBy: { createdAt: 'desc' },
    });
  } catch (error) {
    console.error('Error al conectar con Neon PostgreSQL:', error);
    errorConexion = error.message || 'No se pudo establecer conexión con PostgreSQL.';
  }

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>Mi Tienda Online</h1>
          <p>Catálogo conectado a Neon PostgreSQL + Cloudinary</p>
        </div>

        <div className="acciones-cabecera">
          <EnlaceCarrito />
          <span className={`badge-estado ${errorConexion ? 'badge-error' : 'badge-ok'}`}>
            {errorConexion
              ? 'Sin conexión a Neon'
              : `Neon conectado · ${productos.length} producto(s)`}
          </span>
          <Link href="/admin/importar" className="boton-primario">
            Admin · Importar Excel / Fotos
          </Link>
        </div>
      </header>

      {errorConexion ? (
        <section className="alerta-caja">
          <h2>Error de conexión a la base de datos</h2>
          <p>
            Revisa que tu archivo <code>.env</code> tenga las cadenas <code>DATABASE_URL</code> y{' '}
            <code>DIRECT_URL</code> correctas de Neon.
          </p>
          <code>{errorConexion}</code>
        </section>
      ) : productos.length === 0 ? (
        <section className="alerta-caja">
          <h2>Catálogo vacío</h2>
          <p>
            Ingresa a <strong>Admin · Importar Excel / Fotos</strong> para cargar tu plantilla de
            productos y subir sus imágenes.
          </p>
        </section>
      ) : (
        <section className="grid-productos">
          {productos.map((producto) => (
            <article key={producto.id} className="tarjeta">
              <div className="tarjeta-imagen">
                {producto.imagenUrl ? (
                  <Image
                    src={producto.imagenUrl}
                    alt={producto.nombre}
                    width={400}
                    height={190}
                    unoptimized
                  />
                ) : (
                  <span>Sin imagen</span>
                )}
              </div>

              <div className="tarjeta-cuerpo">
                <div className="tarjeta-meta">
                  <span className="etiqueta-categoria">{producto.categoria.nombre}</span>
                  <span>SKU: {producto.sku}</span>
                </div>

                <h2 className="tarjeta-titulo">{producto.nombre}</h2>

                {producto.descripcion && (
                  <p className="tarjeta-desc">{producto.descripcion}</p>
                )}

                <div className="tarjeta-pie">
                  <span className="precio">
                    {formatearPrecio(Number(producto.precio))}
                  </span>
                  <span className="stock">Stock: {producto.stock} u.</span>
                </div>

                <div className="tarjeta-acciones">
                  <BotonAgregarCarrito
                    producto={{
                      id: producto.id,
                      nombre: producto.nombre,
                      sku: producto.sku,
                      precio: Number(producto.precio),
                      stock: producto.stock,
                      imagenUrl: producto.imagenUrl,
                    }}
                  />
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}