import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { comprasApi } from '../api/services';
import { Badge } from '../components/Badge';
import { Chip } from '../components/Chip';
import { ScreenTitle } from '../components/ScreenTitle';
import { EmptyState, ErrorState, Loading } from '../components/States';
import { useRecurso } from '../hooks/useRecurso';
import { colors, fonts, radius, spacing } from '../theme/colors';
import { fecha, moneda } from '../utils/format';

const FILTROS = [{ v: null, l: 'Todo' }, { v: 'COMPRA', l: 'Compras', icon: 'bag-handle-outline' }, { v: 'PRESTAMO', l: 'Préstamos', icon: 'bookmarks-outline' }];
const ESTADOS = {
  PAGADA: { label: 'Pagada', tone: 'success' },
  ACTIVO: { label: 'Activo', tone: 'success' },
  VENCIDO: { label: 'Vencido', tone: 'danger' },
  DEVUELTO: { label: 'Devuelto', tone: 'neutral' },
};

/** HU-13 / CU-13: historial de compras y préstamos con filtro por tipo. */
export default function HistorialScreen() {
  const router = useRouter();
  const [tipo, setTipo] = useState(null);
  const lista = useRecurso(() => comprasApi.historial(tipo), [tipo]);

  const abrir = (t) => (t.tipo === 'COMPRA' ? router.push(`/compra/${t.id}`) : router.navigate('/prestamos'));

  let vacio;
  if (lista.cargando) vacio = <Loading />;
  else if (lista.error && !lista.datos) vacio = <ErrorState message={lista.error} onRetry={lista.recargar} />;
  else vacio = <EmptyState icon="receipt-outline" title="Sin transacciones" message="Aquí verás tus compras y préstamos." />;

  return (
    <FlatList
      data={lista.cargando || (lista.error && !lista.datos) ? [] : lista.datos}
      keyExtractor={(t) => `${t.tipo}-${t.id}`}
      ListHeaderComponent={
        <View style={styles.header}>
          <ScreenTitle title="Mi historial" subtitle="Tus compras y préstamos en Punto&Coma" />
          <View style={styles.chips}>
            {FILTROS.map((f) => <Chip key={f.l} label={f.l} icon={f.icon} selected={tipo === f.v} onPress={() => setTipo(f.v)} />)}
          </View>
        </View>
      }
      renderItem={({ item: t }) => {
        const compra = t.tipo === 'COMPRA';
        const est = ESTADOS[t.estado] ?? { label: t.estado, tone: 'neutral' };
        return (
          <Pressable onPress={() => abrir(t)} accessibilityRole="button" accessibilityLabel={`${compra ? 'Compra' : 'Préstamo'}: ${t.titulo}`}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.9 }]}>
            <View style={[styles.icono, { backgroundColor: compra ? colors.lilacStrong : colors.amberLight }]}>
              <Ionicons name={compra ? 'bag-handle-outline' : 'bookmarks-outline'} size={18} color={compra ? colors.primary : colors.warning} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.tipo}>{compra ? 'COMPRA' : 'PRÉSTAMO'} · {fecha(t.fecha)}</Text>
              <Text style={styles.titulo} numberOfLines={1}>{t.titulo}</Text>
              <Text style={styles.detalle} numberOfLines={1}>{t.detalle}</Text>
            </View>
            <View style={styles.derecha}>
              {compra || Number(t.monto) > 0 ? (
                <Text style={[styles.monto, !compra && { color: colors.danger }]}>{compra ? '' : 'Multa '}{moneda(t.monto)}</Text>
              ) : null}
              <Badge label={est.label} tone={est.tone} />
            </View>
          </Pressable>
        );
      }}
      ListEmptyComponent={vacio}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
      refreshControl={<RefreshControl refreshing={lista.refrescando} onRefresh={lista.refrescar} colors={[colors.primary]} />}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { gap: spacing.md, marginBottom: spacing.md },
  chips: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  icono: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tipo: { fontFamily: fonts.bold, fontSize: 10, color: colors.secondary, letterSpacing: 0.4 },
  titulo: { fontFamily: fonts.title, fontSize: 15, color: colors.text, fontVariant: ['lining-nums'] },
  detalle: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  derecha: { alignItems: 'flex-end', gap: 4 },
  monto: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary },
});
