'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

function formatearPrecio(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).format(valor);
}

export default function ListaProductosAdmin({
  productosIniciales,
  errorProductos,
}) {
  const router = useRouter();
  const productos = productosIniciales;
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('');
  const [estadoSeleccionado, setEstadoSeleccionado] = useState('todos');

  const categorias = useMemo(
    () => [...new Set(productos.map((producto) => producto.categoria))].sort(),
    [productos],
  );

  const productosFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase('es');

    return productos.filter((producto) => {
      const coincideBusqueda =
        !termino ||
        producto.nombre.toLocaleLowerCase('es').includes(termino) ||
        producto.sku.toLocaleLowerCase('es').includes(termino);
      const coincideCategoria =
        !categoriaSeleccionada || producto.categoria === categoriaSeleccionada;
      const coincideEstado =
        estadoSeleccionado === 'todos' ||
        (estadoSeleccionado === 'activos' && producto.activo) ||
        (estadoSeleccionado === 'inactivos' && !producto.activo);

      return coincideBusqueda && coincideCategoria && coincideEstado;
    });
  }, [productos, busqueda, categoriaSeleccionada, estadoSeleccionado]);

  return (
    <section className="admin-productos panel-card" aria-labelledby="admin-productos-titulo">
      <div className="cabecera-panel">
        <div>
          <h2 id="admin-productos-titulo">3. Catálogo actual en Neon</h2>
          <p className="panel-subtitulo">
            Productos e imágenes cargados desde Neon; permanecen disponibles después de recargar.
          </p>
        </div>
        <button
          type="button"
          className="boton-secundario"
          onClick={() => router.refresh()}
        >
          Actualizar lista
        </button>
      </div>

      {errorProductos && (
        <p className="mensaje-error" role="alert">
          {errorProductos}
        </p>
      )}

      <div className="admin-productos-filtros">
        <label>
          Buscar por nombre o SKU
          <input
            type="search"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Ej.: PROD-001"
          />
        </label>
        <label>
          Categoría
          <select
            value={categoriaSeleccionada}
            onChange={(event) => setCategoriaSeleccionada(event.target.value)}
          >
            <option value="">Todas</option>
            {categorias.map((categoria) => (
              <option key={categoria} value={categoria}>
                {categoria}
              </option>
            ))}
          </select>
        </label>
        <label>
          Estado
          <select
            value={estadoSeleccionado}
            onChange={(event) => setEstadoSeleccionado(event.target.value)}
          >
            <option value="todos">Todos</option>
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
          </select>
        </label>
      </div>

      <p className="admin-productos-conteo" aria-live="polite">
        Mostrando {productosFiltrados.length} de {productos.length} productos
      </p>

      {errorProductos ? null : productosFiltrados.length === 0 ? (
        <p className="admin-productos-vacio">
          {productos.length === 0
            ? 'Todavía no hay productos cargados.'
            : 'No hay productos que coincidan con esos filtros.'}
        </p>
      ) : (
        <ul className="admin-productos-lista">
          {productosFiltrados.map((producto) => (
            <li className="admin-producto" key={producto.id}>
              <div className="admin-producto-imagen">
                {producto.imagenUrl ? (
                  <Image
                    src={producto.imagenUrl}
                    alt={producto.nombre}
                    width={88}
                    height={88}
                    unoptimized
                  />
                ) : (
                  <span>Sin foto</span>
                )}
              </div>
              <div className="admin-producto-info">
                <div className="admin-producto-titulo">
                  <h3>{producto.nombre}</h3>
                  <span
                    className={`admin-producto-estado ${
                      producto.activo ? 'admin-producto-activo' : 'admin-producto-inactivo'
                    }`}
                  >
                    {producto.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
                <p>
                  SKU: <strong>{producto.sku}</strong> · {producto.categoria}
                </p>
                <p>
                  {formatearPrecio(producto.precio)} · Stock: {producto.stock} u.
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
