import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CART_STORAGE_KEY = 'artesanias_carrito';
const CartContext = createContext(null);

function loadCartFromStorage() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Proveedor del carrito de compras con persistencia en localStorage y detección de piezas bajo demanda.
 * @param {{ children: React.ReactNode }} props Hijos envueltos por el proveedor.
 */
export function CartProvider({ children }) {
  const [items, setItems] = useState(() => loadCartFromStorage());

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignorar errores de cuota de almacenamiento
    }
  }, [items]);

  const agregarItem = useCallback((artesania, cantidad = 1) => {
    if (!artesania || !artesania.id) return;
    const qtyToAdd = Math.max(1, Number(cantidad) || 1);

    setItems((prev) => {
      const idx = prev.findIndex((item) => item.id === artesania.id);
      const stockDisponible = Number(artesania.stock) || 0;
      const permiteBajoDemanda = Boolean(Number(artesania.bajo_demanda));

      if (idx >= 0) {
        return prev.map((item, i) => {
          if (i !== idx) return item;
          let nuevaCantidad = item.cantidad + qtyToAdd;
          if (!permiteBajoDemanda && stockDisponible > 0) {
            nuevaCantidad = Math.min(nuevaCantidad, stockDisponible);
          }
          return {
            ...item,
            stock: stockDisponible,
            bajo_demanda: artesania.bajo_demanda,
            dias_elaboracion: Number(artesania.dias_elaboracion) || item.dias_elaboracion || 0,
            cantidad: nuevaCantidad,
          };
        });
      }

      const cantidadInicial =
        !permiteBajoDemanda && stockDisponible > 0 ? Math.min(qtyToAdd, stockDisponible) : qtyToAdd;

      return [
        ...prev,
        {
          id: artesania.id,
          nombre: artesania.nombre,
          precio: Number(artesania.precio) || 0,
          imagen_url: artesania.imagen_url || '/images/artesania-1.jpg',
          stock: stockDisponible,
          bajo_demanda: artesania.bajo_demanda ?? 1,
          dias_elaboracion: Number(artesania.dias_elaboracion) || 0,
          peso_kg: Number(artesania.peso_kg) || 0.5,
          region: artesania.region || '',
          categoria_nombre: artesania.categoria_nombre || '',
          artesano_nombre: artesania.artesano_nombre || '',
          cantidad: cantidadInicial,
        },
      ];
    });
  }, []);

  const actualizarCantidad = useCallback((id, cantidad) => {
    const qty = Number(cantidad);
    if (!Number.isFinite(qty) || qty <= 0) {
      setItems((prev) => prev.filter((item) => item.id !== id));
      return;
    }

    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const permiteBajoDemanda = Boolean(Number(item.bajo_demanda));
        const stockDisponible = Number(item.stock) || 0;
        const capped =
          !permiteBajoDemanda && stockDisponible > 0 ? Math.min(qty, stockDisponible) : qty;
        return { ...item, cantidad: Math.max(1, Math.floor(capped)) };
      })
    );
  }, []);

  const eliminarItem = useCallback((id) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const vaciarCarrito = useCallback(() => {
    setItems([]);
  }, []);

  const totalItems = useMemo(
    () => items.reduce((acc, item) => acc + (Number(item.cantidad) || 0), 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((acc, item) => acc + (Number(item.precio) || 0) * (Number(item.cantidad) || 0), 0),
    [items]
  );

  const tieneBajoDemanda = useMemo(
    () =>
      items.some(
        (item) => Number(item.stock) === 0 || Number(item.cantidad) > Number(item.stock)
      ),
    [items]
  );

  const value = {
    items,
    agregarItem,
    actualizarCantidad,
    eliminarItem,
    vaciarCarrito,
    totalItems,
    subtotal,
    tieneBajoDemanda,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/**
 * Hook para consumir el contexto del carrito de compras.
 * @returns {object} Estado y operaciones del carrito.
 */
export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart debe utilizarse dentro de un CartProvider');
  }
  return ctx;
}
