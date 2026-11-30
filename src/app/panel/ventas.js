import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { panelApi } from '../../api/services';
import { Badge } from '../../components/Badge';
import { BarChart, SERIES } from '../../components/BarChart';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { ScreenTitle, SectionHeader } from '../../components/ScreenTitle';
import { EmptyState, ErrorState, Loading } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import { useRecurso } from '../../hooks/useRecurso';
import { colors, fonts, radius, shadow, spacing } from '../../theme/colors';
import { abrirDescarga } from '../../utils/descargas';
import { avisar } from '../../utils/dialogs';
import { dinero, dineroCorto, ESTADOS_ENTREGA, fecha, PERIODOS } from '../../utils/format';

const ESTADOS = [{ v: null, l: 'Todas' }, { v: 'PENDIENTE', l: 'Pendientes' }, { v: 'ENVIADA', l: 'Enviadas' },
  { v: 'LISTA_RETIRO', l: 'Para retiro' }, { v: 'ENTREGADA', l: 'Entregadas' }];
const FORMATOS = [{ v: null, l: 'Todo' }, { v: 'FISICO', l: 'Físico' }, { v: 'DIGITAL', l: 'Digital' }];

/** HU-10 / CU-10: "Ventas y Reportes Financieros" del Figma. */
export default function VentasScreen() {
  const { esStaff } = useAuth();
  if (!esStaff) return <Redirect href="/" />;
  return <Ventas />;
}

function Ventas() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [periodo, setPeriodo] = useState('MES');
  const [estado, setEstado] = useState(params.estado ?? null);
  const [formato, setFormato] = useState(null);
  const [exportando, setExportando] = useState(false);
  const resumen = useRecurso(() => panelApi.resumen(periodo), [periodo]);
  const ventas = useRecurso(() => panelApi.ventas({ periodo, estado, formato }), [periodo, estado, formato]);

  async function exportar() {
    setExportando(true);
    try {
      const { url, nombreArchivo } = await panelApi.enlaceReporte({ tipo: 'VENTAS', periodo });
      await abrirDescarga(url, nombreArchivo);
    } catch (e) {
      avisar('No se pudo exportar', e.message);
    } finally {
      setExportando(false);
    }
  }

  if (resumen.cargando) return <Loading />;
  if (resumen.error && !resumen.datos) return <ErrorState message={resumen.error} onRetry={resumen.recargar} />;
  const d = resumen.datos;
  const total = Number(d.ventas.total);
  const pct = (v) => (total > 0 ? Math.round((Number(v) / total) * 100) : 0);
  const cambio = d.ventas.cambioPorcentaje;

  const header = (
    <View style={styles.header}>
      <ScreenTitle title="Ventas y reportes" subtitle="Ingresos, pedidos y estado de entrega"
        right={<Button title="Exportar" icon="download-outline" small variant="secondary" loading={exportando} onPress={exportar} />} />
      <View style={styles.chips}>
        {PERIODOS.map((p) => <Chip key={p.v} label={p.l} selected={periodo === p.v} onPress={() => setPeriodo(p.v)} />)}
      </View>

      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <Text style={styles.heroLabel}>INGRESOS TOTALES · {d.periodo.etiqueta.toUpperCase()}</Text>
          {cambio != null ? (
            <View style={styles.cambio}>
              <Ionicons name={cambio >= 0 ? 'trending-up' : 'trending-down'} size={12} color={colors.white} />
              <Text style={styles.cambioTexto}>{cambio >= 0 ? '+' : ''}{cambio}%</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.heroValor}>{dinero(total)}</Text>
        <Text style={styles.heroSub}>{d.ventas.compras} compras · {d.ventas.articulos} artículos</Text>
      </View>

      <View style={styles.grid}>
        <Tarjeta icono="book-outline" color={SERIES.fisico.color} label="Libros físicos" valor={dinero(d.ventas.fisico)} sub={`${pct(d.ventas.fisico)}% de las ventas`} />
        <Tarjeta icono="tablet-portrait-outline" color={SERIES.digital.color} label="Licencias digitales" valor={dinero(d.ventas.digital)} sub={`${pct(d.ventas.digital)}% de las ventas`} />
      </View>
      <View style={styles.multas}>
        <Ionicons name="receipt-outline" size={18} color={colors.warning} />
        <View style={styles.flex}>
          <Text style={styles.multasTitulo}>Multas y penalizaciones</Text>
          <Text style={styles.muted}>{dinero(d.multas.porCobrar)} acumulándose en préstamos vencidos</Text>
        </View>
        <Text style={styles.multasValor}>{dinero(d.multas.cobradas)}</Text>
      </View>

      <View style={styles.card}>
        <SectionHeader title="Flujo semanal" />
        <Text style={styles.muted}>Comparativo físico vs digital · últimas 4 semanas</Text>
        <BarChart
          titulo="Ventas por semana, físico y digital"
          series={[SERIES.fisico, SERIES.digital]}
          data={d.semanal.map((s) => ({ label: s.etiqueta, detalle: `${s.etiqueta} (${fecha(s.desde)} – ${fecha(s.hasta)})`,
            valores: { fisico: Number(s.fisico), digital: Number(s.digital) } }))}
          formato={dinero}
          formatoEje={dineroCorto}
        />
      </View>

      <SectionHeader title="Transacciones" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
        {ESTADOS.map((e) => <Chip key={e.l} label={e.l} selected={estado === e.v} onPress={() => setEstado(e.v)} />)}
      </ScrollView>
      <View style={styles.chips}>
        {FORMATOS.map((f) => <Chip key={f.l} label={f.l} selected={formato === f.v} onPress={() => setFormato(f.v)} />)}
      </View>
    </View>
  );

  let vacio;
  if (ventas.cargando) vacio = <Loading />;
  else if (ventas.error && !ventas.datos) vacio = <ErrorState message={ventas.error} onRetry={ventas.recargar} />;
  else vacio = <EmptyState icon="receipt-outline" title="Sin ventas" message="No hay ventas registradas con estos filtros." />;

  return (
    <FlatList
      data={ventas.cargando || (ventas.error && !ventas.datos) ? [] : ventas.datos}
      keyExtractor={(v) => String(v.id)}
      ListHeaderComponent={header}
      ListEmptyComponent={vacio}
      renderItem={({ item: v }) => {
        const e = ESTADOS_ENTREGA[v.estadoEntrega];
        const digital = v.items.every((i) => i.formato === 'DIGITAL');
        return (
          <Pressable onPress={() => router.push(`/panel/venta/${v.id}`)} accessibilityRole="button" accessibilityLabel={`Venta ${v.referencia}`}
            style={({ pressed }) => [styles.venta, pressed && { opacity: 0.9 }]}>
            <View style={[styles.ventaIcono, { backgroundColor: digital ? '#FBF1DD' : colors.lilacStrong }]}>
              <Ionicons name={digital ? 'tablet-portrait-outline' : 'book-outline'} size={18} color={digital ? '#8A5A12' : colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.ventaTitulo} numberOfLines={1}>{v.referencia} · {v.comprador.nombre}</Text>
              <Text style={styles.muted} numberOfLines={1}>
                {v.items.map((i) => i.titulo).join(', ')}
              </Text>
              <Text style={styles.muted}>{fecha(v.fecha)} · {v.metodoPago}</Text>
            </View>
            <View style={styles.derecha}>
              <Text style={styles.ventaTotal}>{dinero(v.total)}</Text>
              <Badge label={e.label} tone={e.tone} icon={e.icon} />
            </View>
          </Pressable>
        );
      }}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      refreshControl={<RefreshControl refreshing={ventas.refrescando} onRefresh={() => { ventas.refrescar(); resumen.refrescar(); }} colors={[colors.primary]} />}
    />
  );
}

function Tarjeta({ icono, color, label, valor, sub }) {
  return (
    <View style={styles.tarjeta}>
      <View style={styles.tarjetaTop}>
        <View style={[styles.swatch, { backgroundColor: color }]} />
        <Ionicons name={icono} size={15} color={colors.textMuted} />
      </View>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.tarjetaValor}>{valor}</Text>
      <Text style={styles.muted}>{sub}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { gap: spacing.md, marginBottom: spacing.md },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chipsScroll: { gap: spacing.sm },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  hero: { padding: 18, gap: 4, borderRadius: 22, backgroundColor: colors.primary, ...shadow, shadowOpacity: 0.2 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  heroLabel: { flex: 1, fontFamily: fonts.bold, fontSize: 11, color: '#E9DDFF', letterSpacing: 0.6 },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FFFFFF26', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  cambioTexto: { fontFamily: fonts.bold, fontSize: 11, color: colors.white },
  heroValor: { fontFamily: fonts.title, fontSize: 34, color: colors.white, fontVariant: ['lining-nums'] },
  heroSub: { fontFamily: fonts.regular, fontSize: 12, color: '#E9DDFF' },
  grid: { flexDirection: 'row', gap: 10 },
  tarjeta: { flex: 1, padding: 12, gap: 2, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  tarjetaTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  tarjetaValor: { fontFamily: fonts.bold, fontSize: 17, color: colors.text },
  multas: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.lg, backgroundColor: colors.amberLight },
  multasTitulo: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  multasValor: { fontFamily: fonts.bold, fontSize: 16, color: colors.warning },
  card: { padding: 16, gap: 8, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, ...shadow },
  venta: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  ventaIcono: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  ventaTitulo: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  derecha: { alignItems: 'flex-end', gap: 4 },
  ventaTotal: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary },
});
