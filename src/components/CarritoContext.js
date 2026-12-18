'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CarritoContext = createContext(null);
const CLAVE_CARRITO = 'carrito';

export function CarritoProvider({ children }) {
  const [items, setItems] = useState([]);
  const [hidratado, setHidratado] = useState(false);

  useEffect(() => {
    try {
      const guardado = window.localStorage.getItem(CLAVE_CARRITO);
      if (guardado) {
        const carritoGuardado = JSON.parse(guardado);
        if (Array.isArray(carritoGuardado)) {
          setItems(carritoGuardado);
        }
      }
    } catch (error) {
      console.error('No se pudo cargar el carrito guardado:', error);
    } finally {
      setHidratado(true);
    }
  }, []);

  useEffect(() => {
    if (!hidratado) return;

    try {
      window.localStorage.setItem(CLAVE_CARRITO, JSON.stringify(items));
    } catch (error) {
      console.error('No se pudo guardar el carrito:', error);
    }
  }, [hidratado, items]);

  function agregarItem(producto, cantidad = 1) {
    setItems((actuales) => {
      const existente = actuales.find((item) => item.id === producto.id);

      if (existente) {
        return actuales.map((item) =>
          item.id === producto.id
            ? { ...item, cantidad: item.cantidad + cantidad }
            : item,
        );
      }

      return [...actuales, { ...producto, cantidad }];
    });
  }

  function quitarItem(id) {
    setItems((actuales) => actuales.filter((item) => item.id !== id));
  }

  function actualizarCantidad(id, cantidad) {
    if (cantidad <= 0) {
      quitarItem(id);
      return;
    }

    setItems((actuales) =>
      actuales.map((item) => (item.id === id ? { ...item, cantidad } : item)),
    );
  }

  function vaciarCarrito() {
    setItems([]);
  }

  const cantidadTotal = useMemo(
    () => items.reduce((total, item) => total + item.cantidad, 0),
    [items],
  );

  const importeTotal = useMemo(
    () =>
      items.reduce(
        (total, item) => total + Number(item.precio) * item.cantidad,
        0,
      ),
    [items],
  );

  const valor = {
    items,
    hidratado,
    cantidadTotal,
    importeTotal,
    agregarItem,
    quitarItem,
    actualizarCantidad,
    vaciarCarrito,
  };

  return (
    <CarritoContext.Provider value={valor}>{children}</CarritoContext.Provider>
  );
}

export function useCarrito() {
  const contexto = useContext(CarritoContext);

  if (!contexto) {
    throw new Error('useCarrito debe usarse dentro de CarritoProvider');
  }

  return contexto;
}
