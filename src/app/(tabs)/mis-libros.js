import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { comprasApi, lectorApi, librosApi, prestamosApi } from '../../api/services';
import { Segmented } from '../../components/Chip';
import { Badge, tonoEstadoLibro } from '../../components/Badge';
import { BookCover } from '../../components/BookCover';
import { Button } from '../../components/Button';
import { ScreenTitle } from '../../components/ScreenTitle';
import { StatCard } from '../../components/StatCard';
import { EmptyState, ErrorState, Loading } from '../../components/States';
import { useRecurso } from '../../hooks/useRecurso';
import { colors, fonts, radius, shadow, spacing } from '../../theme/colors';
import { descargarLibro } from '../../utils/descargas';
import { avisar } from '../../utils/dialogs';
import { admiteVenta, ESTADOS_LIBRO, fecha, FORMATOS, moneda, TIPOS } from '../../utils/format';

/** HU-08 (libros digitales comprados) y HU-04 (libros que publiqué, estilo "Gestión de Inventario"). */
export default function MisLibrosScreen() {
  const router = useRouter();
  const [vista, setVista] = useState('comprados');
  const [descargando, setDescargando] = useState(null);
  const datos = useRecurso(async () => {
    const [libros, recibidos, digitales, progresos] = await Promise.all([
      librosApi.mios(), prestamosApi.recibidos(), comprasApi.digitales(), lectorApi.progresos().catch(() => []),
    ]);
    const porLibro = Object.fromEntries(progresos.map((p) => [p.libroId, p]));
    return { libros, prestados: recibidos.filter((p) => p.estado !== 'DEVUELTO').length,
      digitales: digitales.map((d) => ({ ...d, progreso: porLibro[d.libro.id] ?? null })) };
  }, []);
  const publicar = () => router.push('/publicar');

  if (datos.cargando) return <Loading />;
  if (datos.error && !datos.datos) return <ErrorState message={datos.error} onRetry={datos.recargar} />;

  const { libros, prestados, digitales } = datos.datos;
  const ejemplares = libros.reduce((s, l) => s + l.stock, 0);

  async function descargar(d) {
    setDescargando(d.libro.id);
    try {
      await descargarLibro(d.libro.id);
    } catch (e) {
      avisar('No se pudo descargar', e.message);
    } finally {
      setDescargando(null);
    }
  }

  const selector = (
    <Segmented
      value={vista}
      onChange={setVista}
      options={[
        { value: 'comprados', label: `Comprados (${digitales.length})`, icon: 'download-outline' },
        { value: 'publicados', label: `Publicados (${libros.length})`, icon: 'cloud-upload-outline' },
      ]}
    />
  );

  if (vista === 'comprados') {
    return (
      <FlatList
        data={digitales}
        keyExtractor={(d) => String(d.libro.id)}
        renderItem={({ item }) => (
          <DigitalCard item={item} descargando={descargando === item.libro.id} onDescargar={() => descargar(item)}
            onLeer={() => router.push(`/lector/${item.libro.id}`)} onPress={() => router.push(`/libro/${item.libro.id}`)} />
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <ScreenTitle title="Mi biblioteca" subtitle="Tus libros digitales, listos para descargar y leer" />
            {selector}
          </View>
        }
        ListEmptyComponent={
          <EmptyState icon="tablet-portrait-outline" title="Aún no tienes libros digitales"
            message="Compra un E-Book en el catálogo y aparecerá aquí para descargarlo."
            action={<Button title="Ver libros digitales" variant="secondary" small onPress={() => router.navigate('/')} />} />
        }
        ListFooterComponent={
          <Button title="Ver mi historial de compras" icon="receipt-outline" variant="ghost" small onPress={() => router.push('/historial')} style={styles.historial} />
        }
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        refreshControl={<RefreshControl refreshing={datos.refrescando} onRefresh={datos.refrescar} colors={[colors.primary]} />}
      />
    );
  }

  const header = (
    <View style={styles.header}>
      <ScreenTitle
        title="Mi biblioteca"
        subtitle="Títulos que publicaste para venta o préstamo"
        right={libros.length ? <Button title="Añadir" icon="add" small onPress={publicar} accessibilityLabel="Añadir título" /> : null}
      />
      {selector}
      {libros.length ? (
        <View style={styles.stats}>
          <StatCard icon="library-outline" value={libros.length} label="Títulos" />
          <StatCard icon="layers-outline" value={ejemplares} label="Disponibles" tone="success" />
          <StatCard icon="swap-horizontal-outline" value={prestados} label="Prestados" tone="amber" />
        </View>
      ) : null}
    </View>
  );

  return (
    <FlatList
      data={libros}
      keyExtractor={(l) => String(l.id)}
      renderItem={({ item }) => <InventarioCard libro={item} onPress={() => router.push(`/libro/${item.id}`)} />}
      ListHeaderComponent={header}
      ListEmptyComponent={
        <EmptyState
          icon="albums-outline"
          title="Aún no publicas libros"
          message="Publica un libro para venderlo o prestarlo a otros lectores."
          action={<Button title="Publicar mi primer libro" icon="add" onPress={publicar} />}
        />
      }
      contentContainerStyle={styles.list}
      ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
      refreshControl={<RefreshControl refreshing={datos.refrescando} onRefresh={datos.refrescar} colors={[colors.primary]} />}
    />
  );
}

function DigitalCard({ item, onPress, onDescargar, onLeer, descargando }) {
  const l = item.libro;
  const pct = item.progreso?.porcentaje ?? 0;
  return (
    <View style={styles.card}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Ver ${l.titulo}`}>
        <BookCover libro={l} width={64} height={92} />
      </Pressable>
      <View style={styles.info}>
        <View style={styles.tags}>
          <Badge label={item.archivoTipo} icon="document-text-outline" />
          {!item.archivoSubido ? <Badge label="Edición de muestra" tone="warning" /> : null}
        </View>
        <Text style={styles.titulo} numberOfLines={2}>{l.titulo}</Text>
        <Text style={styles.autor} numberOfLines={1}>{l.autor}</Text>
        <Text style={styles.autor}>Comprado el {fecha(item.fechaCompra)} · {item.referencia}</Text>
        <View style={styles.progreso} accessibilityLabel={`${pct}% leído`}>
          <View style={styles.barra}><View style={[styles.barraFill, { width: `${pct}%` }]} /></View>
          <Text style={styles.pct}>{pct ? `${pct}% leído` : 'Sin empezar'}</Text>
        </View>
        <View style={styles.botones}>
          <Button title={pct ? 'Continuar' : 'Leer'} icon="book-outline" small onPress={onLeer} />
          <Button title="Descargar" icon="download-outline" small variant="secondary" loading={descargando} onPress={onDescargar} />
        </View>
      </View>
    </View>
  );
}

function InventarioCard({ libro, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${libro.titulo}, de ${libro.autor}`}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
      <BookCover libro={libro} width={64} height={92} />
      <View style={styles.info}>
        <View style={styles.row}>
          <Text style={styles.categoria} numberOfLines={1}>{libro.genero.toUpperCase()} · {FORMATOS[libro.formato].toUpperCase()}</Text>
          {admiteVenta(libro) && libro.precio != null ? <Text style={styles.precio}>{moneda(libro.precio)}</Text> : null}
        </View>
        <Text style={styles.titulo} numberOfLines={2}>{libro.titulo}</Text>
        <Text style={styles.autor} numberOfLines={1}>{libro.autor}{libro.isbn ? ` · ISBN ${libro.isbn}` : ''}</Text>
        <View style={styles.tags}>
          <Badge label={`Stock: ${libro.stock}`} icon="cube-outline" />
          <Badge label={TIPOS[libro.tipo]} />
          <Badge label={ESTADOS_LIBRO[libro.estado]} tone={tonoEstadoLibro(libro.estado)} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingTop: 8, paddingBottom: spacing.xxl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  header: { gap: spacing.lg, marginBottom: spacing.md },
  stats: { flexDirection: 'row', gap: 10 },
  card: {
    flexDirection: 'row', gap: 12, padding: 14, backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.cardBorder, ...shadow,
  },
  info: { flex: 1, gap: 3 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  categoria: { flex: 1, fontFamily: fonts.bold, fontSize: 10, color: colors.secondary, letterSpacing: 0.5 },
  precio: { fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  titulo: { fontFamily: fonts.title, fontSize: 17, color: colors.text },
  autor: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  descargar: { alignSelf: 'flex-start', marginTop: 8 },
  progreso: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  barra: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.lilacStrong, overflow: 'hidden' },
  barraFill: { height: '100%', backgroundColor: colors.primary },
  pct: { fontFamily: fonts.semibold, fontSize: 11, color: colors.secondary },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  historial: { marginTop: spacing.lg },
});
