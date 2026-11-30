import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { comprasApi } from '../../api/services';
import { Badge } from '../../components/Badge';
import { BookCover } from '../../components/BookCover';
import { Button } from '../../components/Button';
import { ScreenTitle } from '../../components/ScreenTitle';
import { ErrorState, Loading } from '../../components/States';
import { useRecurso } from '../../hooks/useRecurso';
import { colors, fonts, radius, shadow, spacing } from '../../theme/colors';
import { descargarLibro } from '../../utils/descargas';
import { avisar } from '../../utils/dialogs';
import { ESTADOS_ENTREGA, fecha, moneda } from '../../utils/format';

const ENTREGA = { ENVIO: 'Envío postal (gratis)', RETIRO: 'Retiro en local', DIGITAL: 'Entrega digital inmediata' };

/** Confirmación (HU-07) y detalle de una compra, con descarga de los libros digitales (HU-08). */
export default function CompraScreen() {
  const { id, nueva } = useLocalSearchParams();
  const router = useRouter();
  const [descargando, setDescargando] = useState(null);
  const { datos: c, error, cargando, recargar } = useRecurso(() => comprasApi.detalle(id), [id]);

  if (cargando) return <Loading />;
  if (error && !c) return <ErrorState message={error} onRetry={recargar} />;

  async function descargar(item) {
    setDescargando(item.libroId);
    try {
      await descargarLibro(item.libroId);
    } catch (e) {
      avisar('No se pudo descargar', e.message);
    } finally {
      setDescargando(null);
    }
  }

  const hayDigitales = c.items.some((i) => i.descargable);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {nueva ? (
        <View style={styles.exito} accessibilityRole="alert">
          <View style={styles.check}><Ionicons name="checkmark" size={34} color={colors.white} /></View>
          <Text style={styles.exitoTitulo}>¡Compra confirmada!</Text>
          <Text style={styles.exitoSub}>
            {hayDigitales ? 'Tus libros digitales ya están listos para descargar.' : 'Te avisaremos cuando tus libros estén listos.'}
          </Text>
        </View>
      ) : (
        <ScreenTitle title="Detalle de compra" subtitle={`${c.referencia} · ${fecha(c.fecha)}`} />
      )}

      <View style={styles.card}>
        <Dato label="Folio" valor={c.referencia} />
        <Dato label="Fecha" valor={fecha(c.fecha)} />
        <Dato label="Método de pago" valor={c.metodoPago} />
        <Dato label="Entrega" valor={ENTREGA[c.modalidadEntrega]} />
        <Dato label="Pago" valor={<Badge label="Pagada" tone="success" icon="checkmark-circle" />} />
        <Dato label="Estado de entrega" valor={<Badge label={ESTADOS_ENTREGA[c.estadoEntrega].label} tone={ESTADOS_ENTREGA[c.estadoEntrega].tone} icon={ESTADOS_ENTREGA[c.estadoEntrega].icon} />} />
      </View>

      <Text style={styles.seccion}>{c.articulos} artículo{c.articulos === 1 ? '' : 's'}</Text>
      {c.items.map((i) => (
        <View key={i.libroId} style={styles.item}>
          <BookCover libro={{ id: i.libroId, titulo: i.titulo, autor: i.autor, formato: i.formato, portadaUrl: i.portadaUrl }} width={52} height={76} />
          <View style={styles.flex}>
            <Badge label={i.formato === 'DIGITAL' ? `E-Book (${i.archivoTipo})` : 'Libro Físico'} />
            <Text style={styles.itemTitulo} numberOfLines={2}>{i.titulo}</Text>
            <Text style={styles.muted}>{i.autor}</Text>
            <Text style={styles.muted}>{i.cantidad} × {moneda(i.precioUnitario)} = <Text style={styles.strong}>{moneda(i.subtotal)}</Text></Text>
            {i.descargable ? (
              <View style={styles.botones}>
                <Button title="Leer" icon="book-outline" small onPress={() => router.push(`/lector/${i.libroId}`)} />
                <Button title={`Descargar ${i.archivoTipo}`} icon="download-outline" small variant="secondary"
                  loading={descargando === i.libroId} onPress={() => descargar(i)} />
              </View>
            ) : null}
          </View>
        </View>
      ))}

      <View style={styles.card}>
        <Dato label="Subtotal" valor={moneda(c.subtotal)} />
        <Dato label="Envío" valor={Number(c.envio) === 0 ? 'Gratis' : moneda(c.envio)} />
        <View style={styles.totalFila}>
          <Text style={styles.totalLabel}>Total pagado</Text>
          <Text style={styles.total}>{moneda(c.total)}</Text>
        </View>
      </View>

      {nueva ? (
        <View style={styles.acciones}>
          {hayDigitales ? <Button title="Ir a mi biblioteca" icon="albums-outline" onPress={() => router.navigate('/mis-libros')} /> : null}
          <Button title="Seguir explorando" variant="secondary" icon="library-outline" onPress={() => router.navigate('/')} />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Dato({ label, valor }) {
  return (
    <View style={styles.dato}>
      <Text style={styles.datoLabel}>{label}</Text>
      {typeof valor === 'string' ? <Text style={styles.datoValor}>{valor}</Text> : valor}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  exito: { alignItems: 'center', gap: 8, padding: spacing.xl, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, ...shadow },
  check: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  exitoTitulo: { fontFamily: fonts.title, fontSize: 24, color: colors.text },
  exitoSub: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted, textAlign: 'center' },
  card: { padding: 16, gap: 10, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  dato: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  datoLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },
  datoValor: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text, flexShrink: 1, textAlign: 'right' },
  seccion: { fontFamily: fonts.bold, fontSize: 15, color: colors.text, marginBottom: -4 },
  item: { flexDirection: 'row', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  itemTitulo: { fontFamily: fonts.title, fontSize: 16, color: colors.text, marginTop: 4 },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  strong: { fontFamily: fonts.bold, color: colors.text },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  totalFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: colors.cardBorder, paddingTop: 10 },
  totalLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  total: { fontFamily: fonts.title, fontSize: 22, color: colors.primary, fontVariant: ['lining-nums'] },
  acciones: { gap: spacing.md },
});
