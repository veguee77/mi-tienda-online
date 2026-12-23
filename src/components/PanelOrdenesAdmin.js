'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

const ETIQUETAS_ESTADO = {
  PENDIENTE: 'Pendiente',
  PAGADA: 'Pagada',
  ENVIADA: 'Enviada',
  ENTREGADA: 'Entregada',
  CANCELADA: 'Cancelada',
};

function formatearPrecio(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).format(valor);
}

function formatearFecha(valor) {
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(valor));
}

export default function PanelOrdenesAdmin({ datosIniciales, errorInicial }) {
  const router = useRouter();
  const [datos, setDatos] = useState(datosIniciales);
  const [ediciones, setEdiciones] = useState({});
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState('');
  const [busquedaAplicada, setBusquedaAplicada] = useState('');
  const [estadoAplicado, setEstadoAplicado] = useState('');
  const [cargando, setCargando] = useState(false);
  const [guardandoId, setGuardandoId] = useState(null);
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState(errorInicial);

  async function cargarOrdenes({
    pagina = 1,
    q = busquedaAplicada,
    filtroEstado = estadoAplicado,
  } = {}) {
    setCargando(true);
    setError('');

    const parametros = new URLSearchParams({ pagina: String(pagina) });
    if (q.trim()) parametros.set('q', q.trim());
    if (filtroEstado) parametros.set('estado', filtroEstado);

    try {
      const respuesta = await fetch(`/api/admin/ordenes?${parametros}`);
      const resultado = await respuesta.json();

      if (respuesta.status === 401) {
        router.push('/admin/login');
        return;
      }

      if (!respuesta.ok || !resultado.ok) {
        throw new Error(resultado.error || 'No se pudieron cargar las órdenes.');
      }

      setDatos(resultado);
      setBusquedaAplicada(q.trim());
      setEstadoAplicado(filtroEstado);
    } catch (errorCarga) {
      setError(
        errorCarga instanceof Error
          ? errorCarga.message
          : 'No se pudieron cargar las órdenes.',
      );
    } finally {
      setCargando(false);
    }
  }

  async function manejarLogout() {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  }

  function actualizarEdicion(orden, cambio) {
    setEdiciones((actuales) => ({
      ...actuales,
      [orden.id]: {
        estado: orden.estado,
        referenciaPago: orden.referenciaPago || '',
        ...actuales[orden.id],
        ...cambio,
      },
    }));
  }

  async function guardarCambios(orden) {
    const edicion = {
      estado: orden.estado,
      referenciaPago: orden.referenciaPago || '',
      ...ediciones[orden.id],
    };

    setGuardandoId(orden.id);
    setError('');
    setMensaje('');

    try {
      const respuesta = await fetch(`/api/admin/ordenes/${orden.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: edicion.estado,
          referenciaPago: edicion.referenciaPago,
        }),
      });
      const resultado = await respuesta.json();

      if (respuesta.status === 401) {
        router.push('/admin/login');
        return;
      }

      if (!respuesta.ok || !resultado.ok) {
        throw new Error(resultado.error || 'No se pudieron guardar los cambios.');
      }

      setEdiciones((actuales) => ({
        ...actuales,
        [orden.id]: {
          estado: resultado.orden.estado,
          referenciaPago: resultado.orden.referenciaPago || '',
        },
      }));
      setMensaje(`Cambios guardados para ${orden.numeroOrden}.`);
      await cargarOrdenes({ pagina: datos.pagina });
    } catch (errorGuardado) {
      setError(
        errorGuardado instanceof Error
          ? errorGuardado.message
          : 'No se pudieron guardar los cambios.',
      );
    } finally {
      setGuardandoId(null);
    }
  }

  function manejarBusqueda(event) {
    event.preventDefault();
    cargarOrdenes({ pagina: 1, q: busqueda, filtroEstado: estado });
  }

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>Panel Admin · Órdenes</h1>
          <p>Listado privado de compras registradas en Neon.</p>
        </div>
        <div className="acciones-cabecera">
          <Link href="/admin/importar" className="boton-secundario">
            Administrar catálogo
          </Link>
          <Link href="/" className="boton-secundario">
            Ver catálogo público
          </Link>
          <button
            type="button"
            onClick={manejarLogout}
            className="boton-secundario boton-logout"
          >
            Cerrar sesión
          </button>
        </div>
      </header>

      <section className="panel-card admin-ordenes-panel">
        <div className="cabecera-panel">
          <div>
            <h2>Órdenes recibidas</h2>
            <p className="panel-subtitulo">
              {datos.total} {datos.total === 1 ? 'orden registrada' : 'órdenes registradas'}
            </p>
          </div>
          <button
            type="button"
            className="boton-secundario"
            onClick={() => cargarOrdenes()}
            disabled={cargando}
          >
            {cargando ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>

        <form className="admin-ordenes-filtros" onSubmit={manejarBusqueda}>
          <label>
            Buscar por número, comprador o correo
            <input
              type="search"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="ORD-..., nombre o email"
            />
          </label>
          <label>
            Estado
            <select
              value={estado}
              onChange={(event) => setEstado(event.target.value)}
            >
              <option value="">Todos</option>
              {Object.entries(ETIQUETAS_ESTADO).map(([valor, etiqueta]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="boton-primario" disabled={cargando}>
            Buscar
          </button>
        </form>

        {error && (
          <p className="mensaje-error" role="alert">
            {error}
          </p>
        )}
        {mensaje && (
          <p className="admin-ordenes-mensaje" role="status">
            {mensaje}
          </p>
        )}

        {datos.ordenes.length === 0 ? (
          <p className="admin-ordenes-vacio">
            {busquedaAplicada || estadoAplicado
              ? 'No se encontraron órdenes con esos filtros.'
              : 'Todavía no hay órdenes registradas.'}
          </p>
        ) : (
          <div className="admin-ordenes-lista">
            {datos.ordenes.map((orden) => {
              const edicion = {
                estado: orden.estado,
                referenciaPago: orden.referenciaPago || '',
                ...ediciones[orden.id],
              };
              const guardando = guardandoId === orden.id;

              return (
                <article className="admin-orden" key={orden.id}>
                <header className="admin-orden-cabecera">
                  <div>
                    <h3>{orden.numeroOrden}</h3>
                    <p>{formatearFecha(orden.createdAt)}</p>
                  </div>
                  <span
                    className={`admin-orden-estado admin-orden-estado-${orden.estado.toLowerCase()}`}
                  >
                    {ETIQUETAS_ESTADO[orden.estado] || orden.estado}
                  </span>
                </header>

                <div className="admin-orden-datos">
                  <p>
                    <strong>{orden.clienteNombre}</strong>
                    <br />
                    <a href={`mailto:${orden.clienteEmail}`}>{orden.clienteEmail}</a>
                    {orden.clienteTelefono && (
                      <>
                        <br />
                        {orden.clienteTelefono}
                      </>
                    )}
                  </p>
                  <p>
                    <strong>Dirección de envío</strong>
                    <br />
                    {orden.direccionEnvio}
                  </p>
                </div>

                <ul className="admin-orden-items">
                  {orden.items.map((item) => (
                    <li key={item.id}>
                      <span>
                        {item.producto.nombre} ({item.producto.sku}) × {item.cantidad}
                      </span>
                      <strong>{formatearPrecio(item.subtotal)}</strong>
                    </li>
                  ))}
                </ul>

                <div className="admin-orden-total">
                  <span>Total</span>
                  <strong>{formatearPrecio(orden.total)}</strong>
                </div>
                <div className="admin-orden-edicion">
                  <label>
                    Estado de la orden
                    <select
                      value={edicion.estado}
                      disabled={guardando}
                      onChange={(event) =>
                        actualizarEdicion(orden, { estado: event.target.value })
                      }
                    >
                      {Object.entries(ETIQUETAS_ESTADO).map(([valor, etiqueta]) => (
                        <option key={valor} value={valor}>
                          {etiqueta}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Referencia de pago, nota o seguimiento
                    <textarea
                      value={edicion.referenciaPago}
                      maxLength={2000}
                      rows={2}
                      disabled={guardando}
                      onChange={(event) =>
                        actualizarEdicion(orden, {
                          referenciaPago: event.target.value,
                        })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="boton-primario"
                    disabled={
                      guardando ||
                      (edicion.estado === orden.estado &&
                        edicion.referenciaPago === (orden.referenciaPago || ''))
                    }
                    onClick={() => guardarCambios(orden)}
                  >
                    {guardando ? 'Guardando...' : 'Guardar cambios'}
                  </button>
                </div>
                </article>
              );
            })}
          </div>
        )}

        <nav className="admin-ordenes-paginacion" aria-label="Paginación de órdenes">
          <button
            type="button"
            className="boton-secundario"
            disabled={cargando || datos.pagina <= 1}
            onClick={() => cargarOrdenes({ pagina: datos.pagina - 1 })}
          >
            Anterior
          </button>
          <span>
            Página {datos.pagina} de {datos.totalPaginas}
          </span>
          <button
            type="button"
            className="boton-secundario"
            disabled={cargando || datos.pagina >= datos.totalPaginas}
            onClick={() => cargarOrdenes({ pagina: datos.pagina + 1 })}
          >
            Siguiente
          </button>
        </nav>
      </section>
    </main>
  );
}
