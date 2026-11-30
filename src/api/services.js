import { request } from './client';

export const authApi = {
  registro: (datos) => request('/api/auth/registro', { method: 'POST', body: datos, auth: false }),
  login: (email, password) => request('/api/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  me: () => request('/api/auth/me'),
};

export const publicoApi = {
  /** { titulos, autores, lectores, destacados: [libro] } — no requiere sesión. */
  portada: () => request('/api/publico/portada', { auth: false }),
};

export const librosApi = {
  /** filtros: { q, autor, genero, formato, tipo, disponible } */
  catalogo: (filtros) => request('/api/libros', { query: filtros }),
  generos: () => request('/api/libros/generos'),
  autores: () => request('/api/libros/autores'),
  detalle: (id) => request(`/api/libros/${id}`),
  mios: () => request('/api/libros/mios'),
  publicar: (libro) => request('/api/libros', { method: 'POST', body: libro }),
  actualizar: (id, libro) => request(`/api/libros/${id}`, { method: 'PUT', body: libro }),
  eliminar: (id) => request(`/api/libros/${id}`, { method: 'DELETE' }),
  /** asset: resultado de expo-document-picker. En web trae `file`; en el teléfono, `uri`. */
  subirArchivo: (id, asset) => {
    const form = new FormData();
    if (asset.file) {
      form.append('archivo', asset.file, asset.name);
    } else {
      form.append('archivo', { uri: asset.uri, name: asset.name, type: asset.mimeType ?? 'application/octet-stream' });
    }
    return request(`/api/libros/${id}/archivo`, { method: 'POST', form, timeout: 120000 });
  },
};

export const carritoApi = {
  ver: () => request('/api/carrito'),
  agregar: (libroId, cantidad = 1) => request('/api/carrito/items', { method: 'POST', body: { libroId, cantidad } }),
  cantidad: (itemId, cantidad) => request(`/api/carrito/items/${itemId}`, { method: 'PUT', body: { cantidad } }),
  quitar: (itemId) => request(`/api/carrito/items/${itemId}`, { method: 'DELETE' }),
};

export const comprasApi = {
  /** { modalidadEntrega?, pago: { titular, numero, vencimiento, cvv } } */
  checkout: (datos) => request('/api/compras/checkout', { method: 'POST', body: datos }),
  mias: () => request('/api/compras/mias'),
  detalle: (id) => request(`/api/compras/${id}`),
  digitales: () => request('/api/compras/digitales'),
  historial: (tipo) => request('/api/historial', { query: { tipo } }),
};

export const lectorApi = {
  info: (libroId) => request(`/api/lector/${libroId}`),
  pagina: (libroId, n) => request(`/api/lector/${libroId}/paginas/${n}`, { timeout: 30000 }),
  guardar: (libroId, pagina) => request(`/api/lector/${libroId}/progreso`, { method: 'PUT', body: { pagina } }),
  progresos: () => request('/api/lector/progreso'),
};

/** Panel de administración, ventas, inventario y reportes (VENDEDOR / ADMIN). */
export const panelApi = {
  /** periodo: MES | TRIMESTRE | ANIO */
  resumen: (periodo) => request('/api/panel/resumen', { query: { periodo } }),
  ventas: (filtros) => request('/api/ventas', { query: filtros }),
  venta: (id) => request(`/api/ventas/${id}`),
  entrega: (id, estado) => request(`/api/ventas/${id}/entrega`, { method: 'PUT', body: { estado } }),
  stock: (libroId, stock) => request(`/api/libros/${libroId}/stock`, { method: 'PATCH', body: { stock } }),
  /** { tipo, periodo } o { tipo, desde, hasta } */
  enlaceReporte: (datos) => request('/api/reportes/enlace', { method: 'POST', body: datos }),
};

export const descargasApi = {
  enlace: (libroId) => request(`/api/descargas/${libroId}/enlace`, { method: 'POST' }),
};

export const prestamosApi = {
  solicitar: (libroId, dias) => request('/api/prestamos', { method: 'POST', body: { libroId, dias } }),
  mios: () => request('/api/prestamos/mios'),
  recibidos: () => request('/api/prestamos/recibidos'),
  todos: (estado) => request('/api/prestamos', { query: { estado } }),
  devolver: (id) => request(`/api/prestamos/${id}/devolucion`, { method: 'PUT' }),
};

export const adminApi = {
  usuarios: () => request('/api/admin/usuarios'),
  cambiarRol: (id, rol) => request(`/api/admin/usuarios/${id}/rol`, { method: 'PUT', body: { rol } }),
  cambiarEstado: (id, activo) => request(`/api/admin/usuarios/${id}/estado`, { method: 'PUT', body: { activo } }),
};
