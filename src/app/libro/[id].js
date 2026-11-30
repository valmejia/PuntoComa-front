import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { comprasApi, librosApi, prestamosApi } from '../../api/services';
import { Badge, StatusDot } from '../../components/Badge';
import { estadoLibro } from '../../components/BookCard';
import { BookCover } from '../../components/BookCover';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { ErrorState, Loading } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { descargarLibro, tamano } from '../../utils/descargas';
import { useRecurso } from '../../hooks/useRecurso';
import { colors, fonts, radius, shadow, spacing } from '../../theme/colors';
import { avisar, confirmar } from '../../utils/dialogs';
import { admitePrestamo, admiteVenta, fecha, FORMATOS, moneda, TIPOS } from '../../utils/format';

const PLAZOS = [7, 14, 21, 30];

export default function LibroDetalleScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { usuario, esStaff } = useAuth();
  const [dias, setDias] = useState(14);
  const [solicitando, setSolicitando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [agregando, setAgregando] = useState(false);
  const [subiendo, setSubiendo] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const { agregar, enCarrito } = useCart();

  const { datos: libro, setDatos, error, cargando, recargar } = useRecurso(() => librosApi.detalle(id), [id]);
  const digitales = useRecurso(() => comprasApi.digitales(), []);

  if (cargando) return <Loading />;
  if (error && !libro) return <ErrorState message={error} onRetry={recargar} />;

  const esMio = libro.publicadoPor.id === usuario?.id;
  const puedeGestionar = esMio || esStaff;
  const prestable = admitePrestamo(libro);
  const estado = estadoLibro(libro);
  const vendible = admiteVenta(libro) && libro.precio != null;
  const comprado = (digitales.datos ?? []).some((d) => d.libro.id === libro.id);
  const enBolsa = enCarrito(libro.id);
  const digital = libro.formato === 'DIGITAL';

  /** HU-06 / CU-06: agregar al carrito. */
  async function alCarrito() {
    setAgregando(true);
    try {
      await agregar(libro.id, 1);
      avisar('Agregado a tu bolsa', `"${libro.titulo}" está en tu carrito.`);
    } catch (e) {
      avisar('No se pudo agregar', e.message);
    } finally {
      setAgregando(false);
    }
  }

  async function descargar() {
    setDescargando(true);
    try {
      await descargarLibro(libro.id);
    } catch (e) {
      avisar('No se pudo descargar', e.message);
    } finally {
      setDescargando(false);
    }
  }

  /** Dueño / staff: sube o reemplaza el PDF/EPUB del libro digital. */
  async function subirArchivo() {
    const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'application/epub+zip'], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.length) return;
    setSubiendo(true);
    try {
      setDatos(await librosApi.subirArchivo(libro.id, r.assets[0]));
      avisar('Archivo guardado', 'Los compradores ya pueden descargar este archivo.');
    } catch (e) {
      avisar('No se pudo subir el archivo', e.message);
    } finally {
      setSubiendo(false);
    }
  }

  /** HU-05 / CU-05: solicitar préstamo. */
  async function solicitar() {
    const ok = await confirmar('Confirmar préstamo', `¿Solicitar "${libro.titulo}" por ${dias} días?`, 'Solicitar');
    if (!ok) return;
    setSolicitando(true);
    try {
      const p = await prestamosApi.solicitar(libro.id, dias);
      avisar('¡Préstamo registrado!', `Devuélvelo a más tardar el ${fecha(p.fechaDevolucionEsperada)}.`);
      router.navigate('/prestamos');
    } catch (e) {
      avisar('No se pudo solicitar', e.message);
      recargar();
    } finally {
      setSolicitando(false);
    }
  }

  async function eliminar() {
    const ok = await confirmar('Eliminar libro', `"${libro.titulo}" dejará de aparecer en el catálogo.`, 'Eliminar', true);
    if (!ok) return;
    setEliminando(true);
    try {
      await librosApi.eliminar(libro.id);
      router.back();
    } catch (e) {
      avisar('No se pudo eliminar', e.message);
    } finally {
      setEliminando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: '' }} />
      <LinearGradient colors={['#EDE3FF', colors.background]} style={styles.hero}>
        <View style={styles.cover}><BookCover libro={libro} width={140} height={204} /></View>
      </LinearGradient>

      <View style={styles.cabecera}>
        <View style={styles.tags}>
          <Badge label={libro.genero} />
          <Badge label={FORMATOS[libro.formato]} icon={libro.formato === 'DIGITAL' ? 'tablet-portrait-outline' : 'book-outline'} />
          <Badge label={TIPOS[libro.tipo]} />
        </View>
        <Text style={styles.title} accessibilityRole="header">{libro.titulo}</Text>
        <Text style={styles.author}>{libro.autor}</Text>
        <StatusDot label={estado.label} tone={estado.tone} />
        {admiteVenta(libro) && libro.precio != null ? <Text style={styles.price}>{moneda(libro.precio)}</Text> : null}
      </View>

      {libro.descripcion ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sinopsis</Text>
          <Text style={styles.body}>{libro.descripcion}</Text>
        </View>
      ) : null}

      <View style={styles.card}>
        {libro.editorial ? <Dato icon="business-outline" label="Editorial" valor={libro.editorial} /> : null}
        {libro.anioPublicacion ? <Dato icon="calendar-outline" label="Año" valor={String(libro.anioPublicacion)} /> : null}
        {libro.isbn ? <Dato icon="barcode-outline" label="ISBN" valor={libro.isbn} /> : null}
        <Dato icon="person-outline" label="Publicado por" valor={esMio ? 'Ti' : libro.publicadoPor.nombre} />
        <Dato icon="time-outline" label="En catálogo desde" valor={fecha(libro.fechaPublicacion)} />
      </View>

      {prestable && !esMio ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="bookmark-outline" size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Pedir prestado</Text>
          </View>
          {libro.disponible ? (
            <>
              <Text style={styles.muted}>Elige por cuántos días lo quieres:</Text>
              <View style={styles.chips}>
                {PLAZOS.map((d) => <Chip key={d} label={`${d} días`} selected={dias === d} onPress={() => setDias(d)} />)}
              </View>
              <View style={styles.aviso}>
                <Ionicons name="information-circle-outline" size={16} color={colors.secondary} />
                <Text style={styles.avisoText}>Multa de $10.00 por cada día de retraso.</Text>
              </View>
              <Button title="Solicitar préstamo" icon="bookmark" onPress={solicitar} loading={solicitando} />
            </>
          ) : (
            <Text style={styles.muted}>Todos los ejemplares están prestados. Vuelve a intentarlo más tarde.</Text>
          )}
        </View>
      ) : null}

      {vendible && !esMio ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="bag-handle-outline" size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>{digital ? 'Comprar E-Book' : 'Comprar ejemplar'}</Text>
            <Text style={styles.precioCard}>{moneda(libro.precio)}</Text>
          </View>
          {comprado ? (
            <>
              <View style={styles.avisoOk}>
                <Ionicons name="checkmark-circle" size={16} color={colors.success} />
                <Text style={styles.avisoText}>Ya es tuyo. Descárgalo cuando quieras.</Text>
              </View>
              <Button title="Leer ahora" icon="book-outline" onPress={() => router.push(`/lector/${libro.id}`)} />
              <Button title="Descargar" icon="download-outline" variant="secondary" onPress={descargar} loading={descargando} />
            </>
          ) : enBolsa ? (
            <>
              <Text style={styles.muted}>Este libro ya está en tu bolsa de compras.</Text>
              <Button title="Ir a mi bolsa" icon="bag-handle-outline" variant="secondary" onPress={() => router.navigate('/carrito')} />
            </>
          ) : libro.stock > 0 ? (
            <>
              <Text style={styles.muted}>
                {digital ? 'Descarga inmediata en PDF/EPUB tras el pago.' : 'Envío gratis a domicilio o retiro en local.'}
              </Text>
              <Button title="Agregar al carrito" icon="bag-add-outline" onPress={alCarrito} loading={agregando} />
            </>
          ) : (
            <Text style={styles.muted}>Agotado por ahora.</Text>
          )}
        </View>
      ) : null}

      {digital && puedeGestionar ? (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="document-attach-outline" size={18} color={colors.primary} />
            <Text style={styles.sectionTitle}>Archivo digital</Text>
          </View>
          {libro.archivoTipo ? (
            <Text style={styles.muted}>{libro.archivoNombre} · {libro.archivoTipo} · {tamano(libro.archivoTamano)}</Text>
          ) : (
            <Text style={styles.muted}>Aún no hay archivo. Mientras tanto, quienes lo compren reciben una edición de muestra en PDF.</Text>
          )}
          <Button title={libro.archivoTipo ? 'Reemplazar archivo' : 'Subir PDF o EPUB'} icon="cloud-upload-outline" variant="secondary"
            onPress={subirArchivo} loading={subiendo} />
          <View style={styles.actions}>
            <Button title="Vista previa" icon="eye-outline" variant="ghost" small style={styles.flex} onPress={() => router.push(`/lector/${libro.id}`)} />
            {libro.archivoTipo ? <Button title="Descargar" icon="download-outline" variant="ghost" small style={styles.flex} onPress={descargar} loading={descargando} /> : null}
          </View>
        </View>
      ) : null}

      {puedeGestionar ? (
        <View style={styles.actions}>
          <Button title="Editar" icon="create-outline" variant="secondary" style={styles.flex}
            onPress={() => router.push({ pathname: '/publicar', params: { id: libro.id } })} />
          <Button title="Eliminar" icon="trash-outline" variant="dangerOutline" style={styles.flex}
            onPress={eliminar} loading={eliminando} />
        </View>
      ) : null}
    </ScrollView>
  );
}

function Dato({ icon, label, valor }) {
  return (
    <View style={styles.dato}>
      <Ionicons name={icon} size={16} color={colors.secondary} />
      <Text style={styles.datoLabel}>{label}</Text>
      <Text style={styles.datoValor} numberOfLines={1}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: spacing.xxl, gap: spacing.lg, maxWidth: 720, width: '100%', alignSelf: 'center' },
  flex: { flex: 1 },
  hero: { alignItems: 'center', paddingTop: 8, paddingBottom: 24 },
  cover: { ...shadow, shadowOpacity: 0.3, shadowRadius: 18, borderRadius: 8 },
  cabecera: { alignItems: 'center', gap: 6, paddingHorizontal: spacing.lg },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  title: { fontFamily: fonts.title, fontSize: 26, color: colors.text, textAlign: 'center', marginTop: 4 },
  author: { fontFamily: fonts.regular, fontSize: 15, color: colors.textMuted },
  price: { fontFamily: fonts.bold, fontSize: 24, color: colors.primary, marginTop: 4 },
  section: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 15, color: colors.text, lineHeight: 23 },
  card: {
    marginHorizontal: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md,
    borderWidth: 1, borderColor: colors.cardBorder, ...shadow,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dato: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  datoLabel: { fontFamily: fonts.regular, color: colors.textMuted, fontSize: 14 },
  datoValor: { flex: 1, fontFamily: fonts.semibold, color: colors.text, fontSize: 14, textAlign: 'right' },
  muted: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.lilac, borderRadius: radius.md, padding: 10 },
  avisoOk: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.successLight, borderRadius: radius.md, padding: 10 },
  precioCard: { marginLeft: 'auto', fontFamily: fonts.bold, fontSize: 17, color: colors.primary },
  avisoText: { fontFamily: fonts.regular, fontSize: 13, color: colors.text },
  actions: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.lg },
});
