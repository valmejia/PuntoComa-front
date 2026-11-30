import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { carritoApi } from '../api/services';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

/**
 * HU-06: el carrito vive en el servidor; este contexto guarda la última copia para mostrar
 * el contador de la pestaña y evitar recargas innecesarias.
 */
export function CartProvider({ children }) {
  const { sesion } = useAuth();
  const token = sesion?.token ?? null;
  // Se guarda junto con el token para no mostrar el carrito de otra sesión tras cerrar sesión.
  const [estado, setEstado] = useState({ token: null, carrito: null });
  const carrito = token && estado.token === token ? estado.carrito : null;
  const setCarrito = useCallback((c) => setEstado({ token, carrito: c }), [token]);

  const recargar = useCallback(async () => {
    try {
      const c = await carritoApi.ver();
      setCarrito(c);
      return c;
    } catch {
      return null;
    }
  }, [setCarrito]);

  useEffect(() => {
    if (!token) return;
    carritoApi.ver().then((c) => setEstado({ token, carrito: c })).catch(() => {});
  }, [token]);

  const agregar = useCallback(async (libroId, cantidad = 1) => {
    const c = await carritoApi.agregar(libroId, cantidad);
    setCarrito(c);
    return c;
  }, [setCarrito]);

  const cambiarCantidad = useCallback(async (itemId, cantidad) => {
    const c = await carritoApi.cantidad(itemId, cantidad);
    setCarrito(c);
    return c;
  }, [setCarrito]);

  const quitar = useCallback(async (itemId) => {
    const c = await carritoApi.quitar(itemId);
    setCarrito(c);
    return c;
  }, [setCarrito]);

  const valor = useMemo(() => ({
    carrito,
    articulos: carrito?.items.reduce((s, i) => s + i.cantidad, 0) ?? 0,
    enCarrito: (libroId) => carrito?.items.some((i) => i.libro.id === libroId) ?? false,
    recargar,
    agregar,
    cambiarCantidad,
    quitar,
    setCarrito,
  }), [carrito, recargar, agregar, cambiarCantidad, quitar, setCarrito]);

  return <CartContext.Provider value={valor}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart debe usarse dentro de <CartProvider>');
  return ctx;
}
