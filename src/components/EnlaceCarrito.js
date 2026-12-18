'use client';

import Link from 'next/link';
import { useCarrito } from './CarritoContext';

export default function EnlaceCarrito() {
  const { cantidadTotal, hidratado } = useCarrito();

  return (
    <Link
      href="/carrito"
      className="boton-secundario"
      aria-label={
        hidratado
          ? `Carrito, ${cantidadTotal} ${cantidadTotal === 1 ? 'producto' : 'productos'}`
          : 'Carrito'
      }
    >
      Carrito
      {hidratado && cantidadTotal > 0 && (
        <span className="badge-estado badge-ok">{cantidadTotal}</span>
      )}
    </Link>
  );
}
