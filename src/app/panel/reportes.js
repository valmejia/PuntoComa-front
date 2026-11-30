import { Ionicons } from '@expo/vector-icons';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { panelApi } from '../../api/services';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { ScreenTitle } from '../../components/ScreenTitle';
import { ErrorBanner } from '../../components/States';
import { TextField } from '../../components/TextField';
import { useAuth } from '../../context/AuthContext';
import { colors, fonts, radius, spacing } from '../../theme/colors';
import { abrirDescarga } from '../../utils/descargas';
import { PERIODOS } from '../../utils/format';

const TIPOS = [
  { v: 'GENERAL', titulo: 'Consolidado', sub: 'Ventas, préstamos, multas y usuarios', icon: 'layers-outline' },
  { v: 'VENTAS', titulo: 'Ventas', sub: 'Compras, ingresos y libros más vendidos', icon: 'bag-handle-outline' },
  { v: 'PRESTAMOS', titulo: 'Préstamos', sub: 'Préstamos, devoluciones y multas', icon: 'bookmarks-outline' },
  { v: 'USUARIOS', titulo: 'Usuarios', sub: 'Cuentas, roles y actividad', icon: 'people-outline' },
  { v: 'INVENTARIO', titulo: 'Inventario', sub: 'Stock actual de todo el catálogo', icon: 'cube-outline' },
];
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** HU-12 / CU-12: generar reportes en PDF por tipo y rango de fechas. */
export default function ReportesScreen() {
  const { esStaff } = useAuth();
  if (!esStaff) return <Redirect href="/" />;
  return <Reportes />;
}

function Reportes() {
  const [tipo, setTipo] = useState('GENERAL');
  const [periodo, setPeriodo] = useState('MES');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [generando, setGenerando] = useState(false);
  const [error, setError] = useState(null);
  const [ultimo, setUltimo] = useState(null);
  const sinFechas = tipo === 'INVENTARIO';

  async function generar() {
    setError(null);
    let datos = { tipo, periodo };
    if (periodo === 'RANGO') {
      if (!FECHA.test(desde) || !FECHA.test(hasta)) {
        setError('Escribe las fechas con el formato AAAA-MM-DD');
        return;
      }
      datos = { tipo, desde, hasta };
    }
    setGenerando(true);
    try {
      const { url, nombreArchivo } = await panelApi.enlaceReporte(datos);
      await abrirDescarga(url, nombreArchivo);
      setUltimo(nombreArchivo);
    } catch (e) {
      setError(e.message);
    } finally {
      setGenerando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <ScreenTitle title="Reportes PDF" subtitle="Elige el reporte y el periodo; se descarga al instante" />

      <Text style={styles.subtitulo}>TIPO DE REPORTE</Text>
      {TIPOS.map((t) => {
        const sel = tipo === t.v;
        return (
          <Pressable key={t.v} onPress={() => setTipo(t.v)} accessibilityRole="radio" accessibilityState={{ checked: sel }} accessibilityLabel={t.titulo}
            style={[styles.tipo, sel && styles.tipoSel]}>
            <View style={[styles.tipoIcono, sel && { backgroundColor: colors.primary }]}>
              <Ionicons name={t.icon} size={18} color={sel ? colors.white : colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.tipoTitulo}>{t.titulo}</Text>
              <Text style={styles.muted}>{t.sub}</Text>
            </View>
            <Ionicons name={sel ? 'radio-button-on' : 'radio-button-off'} size={20} color={sel ? colors.primary : colors.textMuted} />
          </Pressable>
        );
      })}

      <Text style={styles.subtitulo}>PERIODO</Text>
      {sinFechas ? (
        <Text style={styles.muted}>El inventario muestra el stock actual (corte de hoy).</Text>
      ) : (
        <>
          <View style={styles.chips}>
            {PERIODOS.map((p) => <Chip key={p.v} label={p.l} selected={periodo === p.v} onPress={() => setPeriodo(p.v)} />)}
            <Chip label="Rango de fechas" icon="calendar-outline" selected={periodo === 'RANGO'} onPress={() => setPeriodo('RANGO')} />
          </View>
          {periodo === 'RANGO' ? (
            <View style={styles.fechas}>
              <TextField style={styles.flex} label="Desde" value={desde} onChangeText={setDesde} placeholder="2026-11-01" keyboardType="numbers-and-punctuation" />
              <TextField style={styles.flex} label="Hasta" value={hasta} onChangeText={setHasta} placeholder="2026-11-30" keyboardType="numbers-and-punctuation" />
            </View>
          ) : null}
        </>
      )}

      <ErrorBanner message={error} />
      <Button title="Generar PDF" icon="document-text-outline" loading={generando} onPress={generar} />
      {ultimo ? (
        <View style={styles.listo}>
          <Ionicons name="checkmark-circle" size={16} color={colors.success} />
          <Text style={styles.listoTexto}>{ultimo} generado. En el teléfono se abre en el navegador para guardarlo.</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  flex: { flex: 1 },
  subtitulo: { fontFamily: fonts.bold, fontSize: 11, color: colors.textMuted, letterSpacing: 0.8, marginTop: spacing.sm },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  tipo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.cardBorder },
  tipoSel: { borderColor: colors.primary, backgroundColor: colors.lilac },
  tipoIcono: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.lilacStrong, alignItems: 'center', justifyContent: 'center' },
  tipoTitulo: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fechas: { flexDirection: 'row', gap: spacing.md },
  listo: { flexDirection: 'row', gap: 8, alignItems: 'center', padding: 10, borderRadius: radius.md, backgroundColor: colors.successLight },
  listoTexto: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: colors.success },
});
