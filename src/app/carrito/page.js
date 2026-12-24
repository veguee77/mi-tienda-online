'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState } from 'react';
import { useCarrito } from '@/components/CarritoContext';

function formatearPrecio(valor) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
  }).format(Number(valor));
}

export default function CarritoPage() {
  const {
    items,
    hidratado,
    cantidadTotal,
    importeTotal,
    actualizarCantidad,
    quitarItem,
    vaciarCarrito,
  } = useCarrito();
  const [cliente, setCliente] = useState({
    clienteNombre: '',
    clienteEmail: '',
    clienteTelefono: '',
    direccionEnvio: '',
  });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [orden, setOrden] = useState(null);

  function actualizarCampo(event) {
    const { name, value } = event.target;
    setCliente((actual) => ({ ...actual, [name]: value }));
  }

  async function enviarOrden(event) {
    event.preventDefault();
    setError('');
    setEnviando(true);

    try {
      const respuesta = await fetch('/api/ordenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...cliente,
          items: items.map((item) => ({
            productoId: item.id,
            cantidad: item.cantidad,
          })),
        }),
      });
      const resultado = await respuesta.json();

      if (!respuesta.ok || !resultado.ok) {
        throw new Error(resultado.error || 'No se pudo procesar la orden.');
      }

      setOrden(resultado.orden);
      vaciarCarrito();
    } catch (errorEnvio) {
      setError(
        errorEnvio instanceof Error
          ? errorEnvio.message
          : 'No se pudo procesar la orden. Inténtalo nuevamente.',
      );
    } finally {
      setEnviando(false);
    }
    // ... dentro de tu función async de envío del formulario (try { ... })

const respuesta = await fetch('/api/ordenes', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(/* tus datos del carrito */),
});

const data = await respuesta.json();

if (!respuesta.ok || !data.ok) {
  throw new Error(data.error || 'No se pudo crear la orden.');
}

// ↓ El bloque va AQUÍ adentro, no al final del archivo:
const numeroOrdenCreado = data.orden?.numeroOrden || data.numeroOrden;

const mpRes = await fetch('/api/mercadopago/crear-orden', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ numeroOrden: numeroOrdenCreado }),
});

const mpData = await mpRes.json();

if (!mpRes.ok || !mpData.ok || !mpData.checkoutUrl) {
  throw new Error(mpData.error || 'No se pudo redirigir a Mercado Pago.');
}

vaciarCarrito();
window.location.href = mpData.checkoutUrl;
    
  }

  if (!hidratado) {
    return (
      <main className="contenedor">
        <p role="status">Cargando carrito...</p>
      </main>
    );
  }

  if (orden) {
    return (
      <main className="contenedor">
        <section className="alerta-caja carrito-confirmacion" aria-live="polite">
          <h1>¡Orden recibida!</h1>
          <p>
            Tu número de orden es <strong>{orden.numeroOrden}</strong>.
          </p>
          <p>Total confirmado: {formatearPrecio(orden.total)}</p>
          <Link href="/" className="boton-primario">
            Seguir comprando
          </Link>
        </section>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="contenedor">
        <header className="cabecera">
          <div>
            <h1>Tu carrito</h1>
            <p>Revisa tus productos antes de finalizar la compra.</p>
          </div>
          <Link href="/" className="boton-secundario">
            Volver a la tienda
          </Link>
        </header>
        <section className="alerta-caja">
          <h2>Tu carrito está vacío</h2>
          <p>Agrega productos desde la tienda para iniciar tu compra.</p>
          <Link href="/" className="boton-primario">
            Ver productos
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="contenedor">
      <header className="cabecera">
        <div>
          <h1>Tu carrito</h1>
          <p>
            {cantidadTotal} {cantidadTotal === 1 ? 'producto' : 'productos'} ·{' '}
            {formatearPrecio(importeTotal)}
          </p>
        </div>
        <Link href="/" className="boton-secundario">
          Seguir comprando
        </Link>
      </header>

      <div className="carrito-layout">
        <section className="carrito-panel" aria-labelledby="productos-carrito">
          <div className="carrito-panel-cabecera">
            <h2 id="productos-carrito">Productos</h2>
            <button
              type="button"
              className="carrito-enlace"
              onClick={vaciarCarrito}
              disabled={enviando}
            >
              Vaciar carrito
            </button>
          </div>

          <ul className="carrito-lista">
            {items.map((item) => {
              const stock = Number(item.stock);
              const stockDisponible = Number.isFinite(stock) ? stock : 0;

              return (
                <li className="carrito-item" key={item.id}>
                  <div className="carrito-imagen">
                    {item.imagenUrl ? (
                      <Image
                        src={item.imagenUrl}
                        alt=""
                        width={76}
                        height={76}
                        unoptimized
                      />
                    ) : (
                      <span>Sin imagen</span>
                    )}
                  </div>

                  <div className="carrito-item-info">
                    <h3>{item.nombre}</h3>
                    <p className="carrito-sku">SKU: {item.sku}</p>
                    <p>{formatearPrecio(item.precio)} por unidad</p>
                    <div className="carrito-controles">
                      <div
                        className="carrito-cantidad"
                        aria-label={`Cantidad de ${item.nombre}`}
                      >
                        <button
                          type="button"
                          aria-label={`Quitar una unidad de ${item.nombre}`}
                          onClick={() =>
                            actualizarCantidad(item.id, item.cantidad - 1)
                          }
                          disabled={enviando || item.cantidad <= 1}
                        >
                          −
                        </button>
                        <span aria-live="polite">{item.cantidad}</span>
                        <button
                          type="button"
                          aria-label={`Agregar una unidad de ${item.nombre}`}
                          onClick={() =>
                            actualizarCantidad(item.id, item.cantidad + 1)
                          }
                          disabled={
                            enviando || item.cantidad >= stockDisponible
                          }
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="carrito-enlace"
                        onClick={() => quitarItem(item.id)}
                        disabled={enviando}
                      >
                        Quitar
                      </button>
                    </div>
                  </div>

                  <strong className="carrito-subtotal">
                    {formatearPrecio(Number(item.precio) * item.cantidad)}
                  </strong>
                </li>
              );
            })}
          </ul>

          <p className="carrito-nota">
            Los precios e inventario se vuelven a confirmar al procesar la orden.
          </p>
        </section>

        <section className="carrito-panel" aria-labelledby="datos-comprador">
          <h2 id="datos-comprador">Datos del comprador</h2>
          <form className="formulario-checkout" onSubmit={enviarOrden}>
            <label>
              Nombre completo
              <input
                name="clienteNombre"
                type="text"
                autoComplete="name"
                maxLength={120}
                value={cliente.clienteNombre}
                onChange={actualizarCampo}
                required
              />
            </label>

            <label>
              Correo electrónico
              <input
                name="clienteEmail"
                type="email"
                autoComplete="email"
                maxLength={254}
                value={cliente.clienteEmail}
                onChange={actualizarCampo}
                required
              />
            </label>

            <label>
              Teléfono <span className="campo-opcional">(opcional)</span>
              <input
                name="clienteTelefono"
                type="tel"
                autoComplete="tel"
                maxLength={40}
                value={cliente.clienteTelefono}
                onChange={actualizarCampo}
              />
            </label>

            <label>
              Dirección de envío
              <textarea
                name="direccionEnvio"
                autoComplete="street-address"
                maxLength={500}
                rows={3}
                value={cliente.direccionEnvio}
                onChange={actualizarCampo}
                required
              />
            </label>

            {error && (
              <p className="mensaje-error" role="alert">
                {error}
              </p>
            )}

            <div className="carrito-total">
              <span>Total estimado</span>
              <strong>{formatearPrecio(importeTotal)}</strong>
            </div>
            <button
              type="submit"
              className="boton-primario carrito-submit"
              disabled={enviando}
            >
              {enviando ? 'Procesando orden...' : 'Confirmar orden'}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
