export const FORMATOS = { FISICO: 'Físico', DIGITAL: 'Digital' };
export const TIPOS = { VENTA: 'Venta', PRESTAMO: 'Préstamo', AMBOS: 'Venta y préstamo' };
export const ROLES = { USUARIO: 'Usuario', VENDEDOR: 'Vendedor', ADMIN: 'Administrador' };
export const ESTADOS_LIBRO = { DISPONIBLE: 'Disponible', PRESTADO: 'Prestado', AGOTADO: 'Agotado' };
export const ESTADOS_PRESTAMO = { ACTIVO: 'Activo', VENCIDO: 'Vencido', DEVUELTO: 'Devuelto' };

export function moneda(valor) {
  if (valor === null || valor === undefined) return '';
  return `$${Number(valor).toFixed(2)}`;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "2026-11-07" -> "7 nov 2026" (sin depender de Intl, que varía entre Android y web). */
export function fecha(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MESES[m - 1]} ${a}`;
}

/** Días entre hoy y una fecha ISO (positivo = en el futuro). */
export function diasHasta(iso) {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  const objetivo = new Date(a, m - 1, d);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return Math.round((objetivo - hoy) / 86400000);
}

export const admitePrestamo = (libro) => libro.tipo === 'PRESTAMO' || libro.tipo === 'AMBOS';
export const admiteVenta = (libro) => libro.tipo === 'VENTA' || libro.tipo === 'AMBOS';

/** "$1,234.50" con separador de miles (para el panel). */
export function dinero(valor) {
  const n = Number(valor ?? 0);
  const [entero, dec] = n.toFixed(2).split('.');
  return `$${entero.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${dec}`;
}

/** "$1.2K" para ejes y espacios cortos. */
export function dineroCorto(valor) {
  const n = Number(valor ?? 0);
  if (n >= 1000000) return `$${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 10000) return `$${Math.round(n / 1000)}K`;
  return `$${Math.round(n).toLocaleString('en-US')}`;
}

export const ESTADOS_ENTREGA = {
  PENDIENTE: { label: 'Pendiente', tone: 'warning', icon: 'time-outline' },
  ENVIADA: { label: 'Enviada', tone: 'neutral', icon: 'car-outline' },
  LISTA_RETIRO: { label: 'Lista para retiro', tone: 'neutral', icon: 'storefront-outline' },
  ENTREGADA: { label: 'Entregada', tone: 'success', icon: 'checkmark-circle' },
};

export const PERIODOS = [{ v: 'MES', l: 'Este mes' }, { v: 'TRIMESTRE', l: 'Trimestre' }, { v: 'ANIO', l: 'Año' }];
