import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lectorApi } from '../../api/services';
import { Button } from '../../components/Button';
import { ErrorState, Loading } from '../../components/States';
import { colors, fonts } from '../../theme/colors';

const TEMAS = {
  claro: { nombre: 'Claro', fondo: '#FFFFFF', texto: '#1E1B2E', suave: '#7C7C7C', barra: '#F6F1FF' },
  sepia: { nombre: 'Sepia', fondo: '#F7EFDF', texto: '#4A3B2A', suave: '#8A7660', barra: '#EFE4CE' },
  noche: { nombre: 'Noche', fondo: '#1E1B2E', texto: '#E9E4F2', suave: '#A59DB5', barra: '#2A2640' },
};
const ORDEN_TEMAS = ['claro', 'sepia', 'noche'];
const TAMANOS = [15, 17, 19, 22];

/** HU-09 / CU-09: visualizador de libros digitales (Figma "Visualizador de Lectura"). */
export default function LectorScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);
  const [n, setN] = useState(null);
  const [pagina, setPagina] = useState(null);
  const [cargandoPagina, setCargandoPagina] = useState(false);
  const [errorPagina, setErrorPagina] = useState(null);
  const [tema, setTema] = useState('claro');
  const [tamano, setTamano] = useState(1);
  const [indice, setIndice] = useState(false);
  const [irA, setIrA] = useState('');
  const [intento, setIntento] = useState(0);
  const cache = useRef(new Map());
  const scroll = useRef(null);
  const t = TEMAS[tema];

  // 1) Abrir el libro y retomar donde se quedó.
  useEffect(() => {
    lectorApi.info(id)
      .then((i) => { setInfo(i); setN(i.pagina); })
      .catch((e) => setError(e));
  }, [id]);

  const obtener = useCallback((num) => {
    if (!cache.current.has(num)) {
      const p = lectorApi.pagina(id, num);
      p.catch(() => cache.current.delete(num));
      cache.current.set(num, p);
    }
    return cache.current.get(num);
  }, [id]);

  // 2) Cargar la página actual y adelantar la siguiente.
  useEffect(() => {
    if (!info || n == null) return undefined;
    let vigente = true;
    const timer = setTimeout(() => {
      if (vigente) { setCargandoPagina(true); setErrorPagina(null); }
    }, 0);
    obtener(n)
      .then((p) => {
        if (!vigente) return;
        setPagina(p);
        scroll.current?.scrollTo?.({ y: 0, animated: false });
        if (n < info.totalPaginas) obtener(n + 1);
      })
      .catch((e) => vigente && setErrorPagina(e.message))
      .finally(() => vigente && setCargandoPagina(false));
    return () => { vigente = false; clearTimeout(timer); };
  }, [info, n, obtener, intento]);

  // 3) Guardar la posición de lectura (CU-09 paso 4) tras un momento sin cambiar de página.
  useEffect(() => {
    if (!info || n == null) return undefined;
    const timer = setTimeout(() => { lectorApi.guardar(id, n).catch(() => {}); }, 700);
    return () => clearTimeout(timer);
  }, [id, info, n]);

  // Flechas del teclado en web.
  useEffect(() => {
    if (Platform.OS !== 'web' || !info) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') setN((x) => Math.min(info.totalPaginas, x + 1));
      if (e.key === 'ArrowLeft') setN((x) => Math.max(1, x - 1));
    };
    globalThis.addEventListener?.('keydown', onKey);
    return () => globalThis.removeEventListener?.('keydown', onKey);
  }, [info]);

  if (error) {
    return (
      <View style={styles.flex}>
        <Stack.Screen options={{ title: '' }} />
        <ErrorState
          message={error.status === 422 ? error.message : error.status === 403 ? 'Compra este libro para leerlo en la app.' : error.message}
          onRetry={error.status === 403 ? undefined : () => { setError(null); lectorApi.info(id).then((i) => { setInfo(i); setN(i.pagina); }).catch(setError); }}
        />
      </View>
    );
  }
  if (!info || n == null) return <Loading />;

  const total = info.totalPaginas;
  const porcentaje = Math.round((n / total) * 100);
  const minutos = Math.max(1, Math.round((total - n) * (info.tipo === 'EPUB' ? 1.3 : 2)));
  const ir = (num) => setN(Math.min(total, Math.max(1, num)));
  const fuente = TAMANOS[tamano];

  return (
    <View style={[styles.flex, { backgroundColor: t.fondo }]}>
      <Stack.Screen options={{ headerShown: false }} />
      {/* Encabezado */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: t.fondo }]}>
        <Pressable onPress={() => router.back()} style={[styles.icono, { backgroundColor: t.barra }]} accessibilityRole="button" accessibilityLabel="Cerrar lector">
          <Ionicons name="arrow-back" size={20} color={t.texto} />
        </Pressable>
        <Text style={[styles.titulo, { color: t.texto }]} numberOfLines={1}>{info.titulo}</Text>
        <Pressable onPress={() => setIndice(true)} style={[styles.icono, { backgroundColor: t.barra }]} accessibilityRole="button" accessibilityLabel="Índice">
          <Ionicons name="list" size={20} color={t.texto} />
        </Pressable>
      </View>
      <View style={styles.progresoWrap}>
        <View style={[styles.progreso, { backgroundColor: t.barra }]}>
          <View style={[styles.progresoFill, { width: `${porcentaje}%` }]} />
        </View>
        <View style={styles.progresoTexto}>
          <Text style={[styles.meta, { color: t.suave }]}>
            {pagina?.capitulo && pagina.totalCapitulos ? `Capítulo ${pagina.capitulo} de ${pagina.totalCapitulos}` : info.tipo}
          </Text>
          <Text style={[styles.meta, { color: t.suave }]}>Página {n} de {total} · {porcentaje}%</Text>
        </View>
      </View>
      {info.muestra ? (
        <Text style={[styles.muestra, { color: t.suave }]}>Edición de muestra: el vendedor aún no sube el archivo completo.</Text>
      ) : null}

      {/* Contenido */}
      <ScrollView ref={scroll} contentContainerStyle={styles.contenido}>
        {errorPagina ? (
          <View style={styles.errorPagina}>
            <Text style={[styles.parrafo, { color: t.texto, fontSize: 15 }]}>{errorPagina}</Text>
            <Button title="Reintentar" small variant="secondary" onPress={() => { cache.current.delete(n); setIntento((x) => x + 1); }} />
          </View>
        ) : !pagina || pagina.numero !== n ? (
          <ActivityIndicator style={styles.cargando} color={colors.primary} />
        ) : pagina.tipo === 'PDF' ? (
          <Image
            source={{ uri: pagina.imagen }}
            style={{ width: Math.min(width - 24, 760), aspectRatio: pagina.ancho / pagina.alto, alignSelf: 'center', borderRadius: 4 }}
            resizeMode="contain"
            accessibilityLabel={`Página ${n} de ${info.titulo}`}
          />
        ) : (
          <View style={styles.texto}>
            {pagina.encabezado ? (
              <View style={styles.encabezado}>
                <Text style={styles.capituloLabel}>CAPÍTULO {pagina.capitulo}</Text>
                <Text style={[styles.capituloTitulo, { color: t.texto }]} accessibilityRole="header">{pagina.encabezado}</Text>
              </View>
            ) : null}
            {pagina.parrafos.map((p, i) => (
              i === 0 && pagina.encabezado && p.length > 1 ? (
                <Text key={i} style={[styles.parrafo, { color: t.texto, fontSize: fuente, lineHeight: fuente * 1.65 }]}>
                  <Text style={[styles.capitular, { fontSize: fuente * 2.4, lineHeight: fuente * 2.4 }]}>{p[0]}</Text>{p.slice(1)}
                </Text>
              ) : (
                <Text key={i} style={[styles.parrafo, { color: t.texto, fontSize: fuente, lineHeight: fuente * 1.65 }]}>{p}</Text>
              )
            ))}
          </View>
        )}
        {cargandoPagina && pagina ? <ActivityIndicator color={colors.primary} /> : null}
      </ScrollView>

      {/* Navegación entre páginas */}
      <View style={[styles.nav, { backgroundColor: t.fondo }]}>
        <Pressable onPress={() => ir(n - 1)} disabled={n <= 1} style={[styles.navBtn, { backgroundColor: t.barra }, n <= 1 && styles.off]} accessibilityRole="button" accessibilityLabel="Página anterior">
          <Ionicons name="chevron-back" size={22} color={t.texto} />
        </Pressable>
        <Text style={[styles.meta, { color: t.suave }]}>{n} / {total}</Text>
        <Pressable onPress={() => ir(n + 1)} disabled={n >= total} style={[styles.navBtn, styles.navNext, n >= total && styles.off]} accessibilityRole="button" accessibilityLabel="Página siguiente">
          <Ionicons name="chevron-forward" size={22} color={colors.white} />
        </Pressable>
      </View>

      {/* Barra inferior del Figma: índice, tema, tamaño de letra y tiempo restante */}
      <View style={[styles.barra, { paddingBottom: insets.bottom + 8, backgroundColor: t.barra }]}>
        <Herramienta icono="book-outline" texto="Índice" color={t.texto} onPress={() => setIndice(true)} />
        <Herramienta icono={tema === 'noche' ? 'moon' : tema === 'sepia' ? 'cafe-outline' : 'sunny-outline'} texto={t.nombre} color={t.texto}
          onPress={() => setTema(ORDEN_TEMAS[(ORDEN_TEMAS.indexOf(tema) + 1) % ORDEN_TEMAS.length])} />
        {info.tipo === 'EPUB' ? (
          <Herramienta icono="text" texto={`Aa ${tamano + 1}/${TAMANOS.length}`} color={t.texto} onPress={() => setTamano((x) => (x + 1) % TAMANOS.length)} />
        ) : null}
        <View style={styles.tiempo} accessibilityLabel={`Quedan aproximadamente ${minutos} minutos`}>
          <Ionicons name="time-outline" size={14} color={colors.warning} />
          <Text style={styles.tiempoTexto}>{minutos} min</Text>
        </View>
      </View>

      {/* Índice */}
      <Modal visible={indice} transparent animationType="slide" onRequestClose={() => setIndice(false)}>
        <Pressable style={styles.fondoModal} onPress={() => setIndice(false)} accessibilityLabel="Cerrar índice" />
        <View style={[styles.hoja, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={styles.hojaTitulo}>Índice</Text>
          <View style={styles.irRow}>
            <TextInput
              value={irA}
              onChangeText={(v) => setIrA(v.replace(/\D/g, ''))}
              placeholder={`Ir a página (1-${total})`}
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              style={styles.irInput}
              accessibilityLabel="Ir a página"
            />
            <Button title="Ir" small onPress={() => { if (irA) { ir(Number(irA)); setIrA(''); setIndice(false); } }} />
          </View>
          <ScrollView style={styles.capitulos}>
            {info.capitulos.length ? info.capitulos.map((c, i) => (
              <Pressable key={i} onPress={() => { ir(c.pagina); setIndice(false); }} style={styles.capItem} accessibilityRole="button">
                <Text style={[styles.capItemTexto, pagina?.capitulo === i + 1 && styles.capActual]} numberOfLines={2}>{c.titulo}</Text>
                <Text style={styles.capItemPag}>p. {c.pagina}</Text>
              </Pressable>
            )) : <Text style={styles.sinCapitulos}>Este archivo no tiene capítulos marcados. Usa “Ir a página”.</Text>}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Herramienta({ icono, texto, color, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.herramienta} accessibilityRole="button" accessibilityLabel={texto} hitSlop={6}>
      <Ionicons name={icono} size={18} color={color} />
      <Text style={[styles.herramientaTexto, { color }]}>{texto}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  icono: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, fontFamily: fonts.title, fontSize: 17, textAlign: 'center' },
  progresoWrap: { paddingHorizontal: 16, gap: 4 },
  progreso: { height: 4, borderRadius: 2, overflow: 'hidden' },
  progresoFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 2 },
  progresoTexto: { flexDirection: 'row', justifyContent: 'space-between' },
  meta: { fontFamily: fonts.semibold, fontSize: 11, fontVariant: ['lining-nums'] },
  muestra: { fontFamily: fonts.regular, fontSize: 11, textAlign: 'center', paddingHorizontal: 16, marginTop: 4 },
  contenido: { padding: 12, paddingBottom: 24, flexGrow: 1 },
  cargando: { marginTop: 80 },
  errorPagina: { alignItems: 'center', gap: 12, marginTop: 60, paddingHorizontal: 20 },
  texto: { maxWidth: 680, width: '100%', alignSelf: 'center', paddingHorizontal: 8 },
  encabezado: { marginTop: 12, marginBottom: 18, gap: 6 },
  capituloLabel: { fontFamily: fonts.bold, fontSize: 11, color: colors.secondary, letterSpacing: 1.5 },
  capituloTitulo: { fontFamily: fonts.title, fontSize: 26, lineHeight: 32 },
  parrafo: { fontFamily: 'serif', marginBottom: 14, textAlign: 'left' },
  capitular: { fontFamily: fonts.title, color: colors.primary },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8 },
  navBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  navNext: { backgroundColor: colors.primary },
  off: { opacity: 0.35 },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 10, borderTopLeftRadius: 22, borderTopRightRadius: 22 },
  herramienta: { alignItems: 'center', gap: 2, minWidth: 56, minHeight: 44, justifyContent: 'center' },
  herramientaTexto: { fontFamily: fonts.semibold, fontSize: 11 },
  tiempo: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.amberLight, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  tiempoTexto: { fontFamily: fonts.bold, fontSize: 11, color: colors.warning },
  fondoModal: { flex: 1, backgroundColor: '#00000055' },
  hoja: { backgroundColor: colors.surface, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 12, maxHeight: '70%' },
  hojaTitulo: { fontFamily: fonts.title, fontSize: 22, color: colors.primary },
  irRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  irInput: {
    flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#E4D9F5', borderRadius: 12, paddingHorizontal: 12,
    fontFamily: fonts.regular, fontSize: 15, color: colors.text, backgroundColor: '#FBF9FF',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  capitulos: { flexGrow: 0 },
  capItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
  capItemTexto: { flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.text },
  capActual: { fontFamily: fonts.bold, color: colors.primary },
  capItemPag: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  sinCapitulos: { fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted },
});
