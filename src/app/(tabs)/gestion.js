import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { panelApi } from '../../api/services';
import { Badge } from '../../components/Badge';
import { BarChart, SERIES } from '../../components/BarChart';
import { LogoMark } from '../../components/Brand';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { SectionHeader } from '../../components/ScreenTitle';
import { StatCard } from '../../components/StatCard';
import { ErrorState, Loading } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import { useRecurso } from '../../hooks/useRecurso';
import { colors, fonts, radius, shadow, spacing } from '../../theme/colors';
import { abrirDescarga } from '../../utils/descargas';
import { avisar } from '../../utils/dialogs';
import { dinero, dineroCorto, fecha, PERIODOS, ROLES } from '../../utils/format';

const DIAS = { L: 'Lunes', M: 'Martes', X: 'Miércoles', J: 'Jueves', V: 'Viernes', S: 'Sábado', D: 'Domingo' };
const MOV = {
  VENTA: { icon: 'bag-handle-outline', color: colors.primary, bg: colors.lilacStrong },
  PRESTAMO: { icon: 'bookmarks-outline', color: colors.warning, bg: colors.amberLight },
  DEVOLUCION: { icon: 'return-down-back', color: colors.success, bg: colors.successLight },
};

/** HU-10: Panel de Administración (Figma). Sólo VENDEDOR y ADMIN. */
export default function PanelScreen() {
  const { esStaff } = useAuth();
  if (!esStaff) return <Redirect href="/" />;
  return <Panel />;
}

function Panel() {
  const router = useRouter();
  const { usuario, esAdmin } = useAuth();
  const [periodo, setPeriodo] = useState('MES');
  const [generando, setGenerando] = useState(false);
  const r = useRecurso(() => panelApi.resumen(periodo), [periodo]);

  async function reporteCierre() {
    setGenerando(true);
    try {
      const { url, nombreArchivo } = await panelApi.enlaceReporte({ tipo: 'GENERAL', periodo });
      await abrirDescarga(url, nombreArchivo);
    } catch (e) {
      avisar('No se pudo generar el reporte', e.message);
    } finally {
      setGenerando(false);
    }
  }

  if (r.cargando) return <Loading />;
  if (r.error && !r.datos) return <ErrorState message={r.error} onRetry={r.recargar} />;
  const d = r.datos;

  const acciones = [
    { icon: 'add', label: 'Nuevo libro', ruta: '/publicar', principal: true },
    { icon: 'cube-outline', label: 'Inventario', ruta: '/panel/inventario' },
    { icon: 'stats-chart-outline', label: 'Ventas', ruta: '/panel/ventas' },
    { icon: 'swap-horizontal-outline', label: 'Circulación', ruta: '/panel/circulacion' },
    { icon: 'document-text-outline', label: 'Reportes', ruta: '/panel/reportes' },
    ...(esAdmin ? [{ icon: 'people-outline', label: 'Usuarios', ruta: '/admin/usuarios' }] : []),
  ];
  const cambio = d.ventas.cambioPorcentaje;
  const promedio = d.diario.reduce((s, x) => s + Number(x.total), 0) / 7;

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={<RefreshControl refreshing={r.refrescando} onRefresh={r.refrescar} colors={[colors.primary]} />}
    >
      <View style={styles.tienda}>
        <LogoMark size={44} />
        <View style={styles.flex}>
          <Text style={styles.tiendaNombre}>Librería Punto&amp;Coma</Text>
          <View style={styles.verificado}>
            <Ionicons name="checkmark-circle" size={13} color={colors.success} />
            <Text style={styles.verificadoTexto}>{ROLES[usuario.rol]} · {usuario.nombre}</Text>
          </View>
        </View>
      </View>

      <View style={styles.chips}>
        {PERIODOS.map((p) => <Chip key={p.v} label={p.l} selected={periodo === p.v} onPress={() => setPeriodo(p.v)} />)}
      </View>

      <Text style={styles.subtitulo}>ACCIONES RÁPIDAS</Text>
      <View style={styles.acciones}>
        {acciones.map((a) => (
          <Pressable key={a.label} onPress={() => router.push(a.ruta)} accessibilityRole="button" accessibilityLabel={a.label}
            style={({ pressed }) => [styles.accion, a.principal && styles.accionPrincipal, pressed && { opacity: 0.85 }]}>
            <Ionicons name={a.icon} size={20} color={a.principal ? colors.white : colors.primary} />
            <Text style={[styles.accionTexto, a.principal && { color: colors.white }]}>{a.label}</Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.grid}>
        <Pressable style={styles.flex} onPress={() => router.push('/panel/ventas')} accessibilityRole="button" accessibilityLabel="Ver ventas">
          <StatCard icon="cash-outline" tag={d.periodo.etiqueta} value={dineroCorto(d.ventas.total)} label={
            cambio == null ? `${d.ventas.compras} compras` : `${cambio >= 0 ? '↑' : '↓'} ${Math.abs(cambio)}% vs periodo anterior`} />
        </Pressable>
        <Pressable style={styles.flex} onPress={() => router.push('/panel/circulacion')} accessibilityRole="button" accessibilityLabel="Ver préstamos">
          <StatCard icon="bookmarks-outline" tag="Hoy" value={d.prestamos.activos} label="Préstamos activos" />
        </Pressable>
      </View>
      <View style={styles.grid}>
        <Pressable style={styles.flex} onPress={() => router.push('/panel/inventario')} accessibilityRole="button" accessibilityLabel="Ver inventario">
          <StatCard icon="library-outline" value={d.catalogo.titulos} label={`Catálogo total · ${d.catalogo.ejemplares} ejemplares`} />
        </Pressable>
        <Pressable style={styles.flex} onPress={() => router.push('/panel/circulacion')} accessibilityRole="button" accessibilityLabel="Ver retornos">
          <StatCard icon="alarm-outline" tone={d.prestamos.vencidos ? 'amber' : 'primary'} tag={d.prestamos.vencidos ? `${d.prestamos.vencidos} vencidos` : undefined}
            value={d.prestamos.retornosHoy} label="Retornos hoy" />
        </Pressable>
      </View>

      {d.ventas.pendientesEntrega > 0 ? (
        <Pressable style={styles.alerta} onPress={() => router.push({ pathname: '/panel/ventas', params: { estado: 'PENDIENTE' } })} accessibilityRole="button">
          <Ionicons name="cube-outline" size={18} color={colors.warning} />
          <Text style={styles.alertaTexto}>{d.ventas.pendientesEntrega} pedido{d.ventas.pendientesEntrega === 1 ? '' : 's'} por entregar en {d.periodo.etiqueta.toLowerCase()}</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.warning} />
        </Pressable>
      ) : null}

      <View style={styles.card}>
        <SectionHeader title="Rendimiento semanal" />
        <Text style={styles.muted}>Ventas de los últimos 7 días · promedio {dinero(promedio)}/día</Text>
        <BarChart
          titulo="Ventas por día"
          series={[SERIES.total]}
          data={d.diario.map((x) => ({ label: x.etiqueta, detalle: `${DIAS[x.etiqueta]} ${fecha(x.fecha)}`, valores: { total: Number(x.total) } }))}
          formato={dinero}
          formatoEje={dineroCorto}
        />
      </View>

      <View style={styles.card}>
        <SectionHeader title="Control de stock" action="Ver inventario" onAction={() => router.push('/panel/inventario')} />
        {d.stockBajo.length ? d.stockBajo.map((l) => (
          <Pressable key={l.id} style={styles.fila} onPress={() => router.push(`/libro/${l.id}`)} accessibilityRole="button">
            <View style={styles.flex}>
              <Text style={styles.filaTitulo} numberOfLines={1}>{l.titulo}</Text>
              <Text style={styles.muted} numberOfLines={1}>{l.autor} · {l.formato === 'DIGITAL' ? 'Licencias EPUB/PDF' : 'Libro físico'}</Text>
            </View>
            <Badge label={l.stock === 0 ? 'Sin stock' : `Stock ${l.stock}`} tone={l.stock === 0 ? 'danger' : 'warning'} icon="alert-circle-outline" />
          </Pressable>
        )) : <Text style={styles.muted}>Todo el catálogo tiene stock suficiente.</Text>}
      </View>

      <View style={styles.card}>
        <SectionHeader title="Movimientos recientes" />
        {d.movimientos.length ? d.movimientos.map((m) => {
          const est = MOV[m.tipo];
          return (
            <Pressable key={`${m.tipo}-${m.id}`} style={styles.fila} accessibilityRole="button"
              onPress={() => router.push(m.tipo === 'VENTA' ? `/panel/venta/${m.id}` : '/panel/circulacion')}>
              <View style={[styles.movIcono, { backgroundColor: est.bg }]}><Ionicons name={est.icon} size={16} color={est.color} /></View>
              <View style={styles.flex}>
                <Text style={styles.filaTitulo} numberOfLines={1}>{m.titulo}</Text>
                <Text style={styles.muted} numberOfLines={1}>{m.detalle} · {fecha(m.fecha)}</Text>
              </View>
              {m.monto != null ? <Text style={[styles.monto, m.tipo === 'DEVOLUCION' && { color: colors.danger }]}>{m.tipo === 'DEVOLUCION' ? 'Multa ' : ''}{dinero(m.monto)}</Text> : null}
            </Pressable>
          );
        }) : <Text style={styles.muted}>Aún no hay movimientos.</Text>}
      </View>

      <View style={styles.cierre}>
        <View style={styles.flex}>
          <Text style={styles.cierreTitulo}>Cierre contable · {d.periodo.etiqueta}</Text>
          <Text style={styles.muted}>Ventas, préstamos, multas y usuarios en un PDF.</Text>
        </View>
        <Button title="Reporte PDF" icon="document-text-outline" small loading={generando} onPress={reporteCierre} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, paddingTop: 8, paddingBottom: spacing.xxl, gap: spacing.lg, maxWidth: 720, width: '100%', alignSelf: 'center' },
  flex: { flex: 1 },
  tienda: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tiendaNombre: { fontFamily: fonts.title, fontSize: 22, color: colors.primary },
  verificado: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verificadoTexto: { fontFamily: fonts.semibold, fontSize: 12, color: colors.success },
  chips: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  subtitulo: { fontFamily: fonts.bold, fontSize: 11, color: colors.textMuted, letterSpacing: 0.8, marginBottom: -6 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  accion: {
    width: '31%', flexGrow: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 6,
    backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder,
  },
  accionPrincipal: { backgroundColor: colors.primary, borderColor: colors.primary },
  accionTexto: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  grid: { flexDirection: 'row', gap: 10 },
  alerta: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.amberLight },
  alertaTexto: { flex: 1, fontFamily: fonts.semibold, fontSize: 13, color: colors.warning },
  card: { padding: 16, gap: 10, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cardBorder, ...shadow },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.cardBorder },
  filaTitulo: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  movIcono: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  monto: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  cierre: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg, backgroundColor: colors.lilacStrong },
  cierreTitulo: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
});
