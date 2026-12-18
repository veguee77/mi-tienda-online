'use client';

import { useCarrito } from './CarritoContext';

export default function BotonAgregarCarrito({ producto }) {
  const { agregarItem } = useCarrito();

  return (
    <button
      type="button"
      className="boton-primario"
      onClick={() => agregarItem(producto)}
      disabled={producto.stock <= 0}
      aria-label={`Agregar ${producto.nombre} al carrito`}
    >
      {producto.stock <= 0 ? 'Sin stock' : 'Agregar al carrito'}
    </button>
  );
}
