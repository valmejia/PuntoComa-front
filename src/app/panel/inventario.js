import { Ionicons } from '@expo/vector-icons';
import { Redirect, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { librosApi, panelApi } from '../../api/services';
import { Badge, tonoEstadoLibro } from '../../components/Badge';
import { BookCover } from '../../components/BookCover';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { ScreenTitle } from '../../components/ScreenTitle';
import { StatCard } from '../../components/StatCard';
import { EmptyState, ErrorState, Loading } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import { useRecurso } from '../../hooks/useRecurso';
import { colors, fonts, radius, shadow, spacing } from '../../theme/colors';
import { avisar } from '../../utils/dialogs';
import { admiteVenta, ESTADOS_LIBRO, FORMATOS, moneda, TIPOS } from '../../utils/format';

const UMBRAL = 2;
const FILTROS = [
  { v: 'todos', l: 'Todos' },
  { v: 'bajo', l: 'Bajo stock', f: (l) => l.stock > 0 && l.stock <= UMBRAL },
  { v: 'agotados', l: 'Sin stock', f: (l) => l.stock === 0 },
  { v: 'digital', l: 'Sólo digitales', f: (l) => l.formato === 'DIGITAL' },
  { v: 'fisico', l: 'Sólo físicos', f: (l) => l.formato === 'FISICO' },
];

/** HU-11 / CU-11: "Gestión de Inventario" del Figma. */
export default function InventarioScreen() {
  const { esStaff } = useAuth();
  if (!esStaff) return <Redirect href="/" />;
  return <Inventario />;
}

function Inventario() {
  const router = useRouter();
  const [filtro, setFiltro] = useState('todos');
  const [q, setQ] = useState('');
  const lista = useRecurso(() => librosApi.catalogo({}), []);
  const libros = useMemo(() => lista.datos ?? [], [lista.datos]);

  const visibles = useMemo(() => {
    const f = FILTROS.find((x) => x.v === filtro).f;
    const texto = q.trim().toLowerCase();
    return libros
      .filter((l) => !f || f(l))
      .filter((l) => !texto || [l.titulo, l.autor, l.isbn ?? '', l.genero].some((c) => c.toLowerCase().includes(texto)))
      .sort((a, b) => a.stock - b.stock || a.titulo.localeCompare(b.titulo));
  }, [libros, filtro, q]);

  const reemplazar = (nuevo) => lista.setDatos((ds) => ds.map((l) => (l.id === nuevo.id ? nuevo : l)));

  if (lista.cargando) return <Loading />;
  if (lista.error && !lista.datos) return <ErrorState message={lista.error} onRetry={lista.recargar} />;

  const bajo = libros.filter((l) => l.stock > 0 && l.stock <= UMBRAL).length;
  const agotados = libros.filter((l) => l.stock === 0).length;

  const header = (
    <View style={styles.header}>
      <ScreenTitle title="Gestión de Inventario" subtitle="Catálogo unificado físico y digital"
        right={<Button title="Añadir" icon="add" small onPress={() => router.push('/publicar')} accessibilityLabel="Añadir título" />} />
      <View style={styles.grid}>
        <StatCard icon="library-outline" value={libros.length} label="Títulos" />
        <StatCard icon="warning-outline" tone={bajo ? 'amber' : 'primary'} value={bajo} label="Bajo stock" />
        <StatCard icon="close-circle-outline" tone={agotados ? 'danger' : 'primary'} value={agotados} label="Sin stock" />
      </View>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Buscar por ISBN, título o autor..." placeholderTextColor={colors.textMuted}
          style={styles.searchInput} accessibilityLabel="Buscar en inventario" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTROS.map((f) => (
          <Chip key={f.v} label={f.l} selected={filtro === f.v} onPress={() => setFiltro(f.v)}
            count={f.f ? libros.filter(f.f).length : libros.length} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <FlatList
      data={visibles}
      keyExtractor={(l) => String(l.id)}
      ListHeaderComponent={header}
      ListEmptyComponent={<EmptyState icon="cube-outline" title="Sin títulos" message="No hay libros con este filtro." />}
      renderItem={({ item }) => <ItemInventario libro={item} onGuardado={reemplazar} onPress={() => router.push(`/libro/${item.id}`)} />}
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      refreshControl={<RefreshControl refreshing={lista.refrescando} onRefresh={lista.refrescar} colors={[colors.primary]} />}
      keyboardShouldPersistTaps="handled"
    />
  );
}

/** Tarjeta con ajuste rápido de stock ("Reabastecer"). */
function ItemInventario({ libro, onGuardado, onPress }) {
  const [stock, setStock] = useState(libro.stock);
  const [guardando, setGuardando] = useState(false);
  const cambiado = stock !== libro.stock;
  const critico = libro.stock <= UMBRAL;

  async function guardar() {
    setGuardando(true);
    try {
      onGuardado(await panelApi.stock(libro.id, stock));
    } catch (e) {
      avisar('No se pudo actualizar el stock', e.message);
      setStock(libro.stock);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <View style={[styles.card, critico && styles.cardCritico]}>
      <Pressable onPress={onPress} style={styles.cardTop} accessibilityRole="button" accessibilityLabel={`Ver ${libro.titulo}`}>
        <BookCover libro={libro} width={56} height={80} />
        <View style={styles.flex}>
          <View style={styles.fila}>
            <Text style={styles.categoria} numberOfLines={1}>{libro.genero.toUpperCase()}</Text>
            {admiteVenta(libro) && libro.precio != null ? <Text style={styles.precio}>{moneda(libro.precio)}</Text> : null}
          </View>
          <Text style={styles.titulo} numberOfLines={2}>{libro.titulo}</Text>
          <Text style={styles.muted} numberOfLines={1}>{libro.autor}{libro.isbn ? ` · ISBN ${libro.isbn}` : ''}</Text>
          <View style={styles.tags}>
            <Badge label={FORMATOS[libro.formato]} icon={libro.formato === 'DIGITAL' ? 'tablet-portrait-outline' : 'book-outline'} />
            <Badge label={TIPOS[libro.tipo]} />
            <Badge label={ESTADOS_LIBRO[libro.estado]} tone={tonoEstadoLibro(libro.estado)} />
            {critico ? <Badge label={libro.stock === 0 ? 'Sin stock' : 'Stock crítico'} tone={libro.stock === 0 ? 'danger' : 'warning'} icon="alert-circle-outline" /> : null}
          </View>
        </View>
      </Pressable>
      <View style={styles.stockRow}>
        <Text style={styles.muted}>Stock</Text>
        <View style={styles.stepper}>
          <Pressable onPress={() => setStock((s) => Math.max(0, s - 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel={`Restar stock de ${libro.titulo}`} hitSlop={6}>
            <Ionicons name="remove" size={16} color={colors.primary} />
          </Pressable>
          <Text style={styles.stepNum} accessibilityLabel={`Stock ${stock}`}>{stock}</Text>
          <Pressable onPress={() => setStock((s) => Math.min(9999, s + 1))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel={`Sumar stock de ${libro.titulo}`} hitSlop={6}>
            <Ionicons name="add" size={16} color={colors.primary} />
          </Pressable>
        </View>
        {cambiado ? (
          <Button title="Guardar" small loading={guardando} onPress={guardar} accessibilityLabel={`Guardar stock de ${libro.titulo}`} />
        ) : critico ? (
          <Button title="Reabastecer" small variant="secondary" icon="refresh" onPress={() => setStock((s) => s + 5)} accessibilityLabel={`Reabastecer ${libro.titulo}`} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { gap: spacing.md, marginBottom: spacing.md },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', gap: 10 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderRadius: 999,
    paddingHorizontal: 14, minHeight: 46, borderWidth: 1, borderColor: colors.cardBorder,
  },
  searchInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: colors.text, ...Platform.select({ web: { outlineStyle: 'none' } }) },
  chips: { gap: spacing.sm },
  card: { padding: 12, gap: 10, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, ...shadow },
  cardCritico: { borderLeftWidth: 4, borderLeftColor: colors.amber },
  cardTop: { flexDirection: 'row', gap: 12 },
  fila: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  categoria: { flex: 1, fontFamily: fonts.bold, fontSize: 10, color: colors.secondary, letterSpacing: 0.5 },
  precio: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary },
  titulo: { fontFamily: fonts.title, fontSize: 16, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.cardBorder },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.lilac, borderRadius: 999, padding: 3, marginLeft: 'auto' },
  stepBtn: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  stepNum: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, minWidth: 28, textAlign: 'center', fontVariant: ['lining-nums'] },
});
