import { Ionicons } from '@expo/vector-icons';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { panelApi } from '../../../api/services';
import { iniciales } from '../../../components/AppHeader';
import { Badge } from '../../../components/Badge';
import { BookCover } from '../../../components/BookCover';
import { Button } from '../../../components/Button';
import { ScreenTitle } from '../../../components/ScreenTitle';
import { ErrorState, Loading } from '../../../components/States';
import { useAuth } from '../../../context/AuthContext';
import { useRecurso } from '../../../hooks/useRecurso';
import { colors, fonts, radius, spacing } from '../../../theme/colors';
import { avisar, confirmar } from '../../../utils/dialogs';
import { dinero, ESTADOS_ENTREGA, fecha } from '../../../utils/format';

const PASOS = {
  ENVIO: ['PENDIENTE', 'ENVIADA', 'ENTREGADA'],
  RETIRO: ['PENDIENTE', 'LISTA_RETIRO', 'ENTREGADA'],
  DIGITAL: ['ENTREGADA'],
};
const ACCION = { ENVIADA: 'Marcar como enviada', LISTA_RETIRO: 'Marcar lista para retiro', ENTREGADA: 'Marcar como entregada' };

/** HU-10: detalle de una venta y actualización de la entrega. */
export default function VentaScreen() {
  const { esStaff } = useAuth();
  if (!esStaff) return <Redirect href="/" />;
  return <Venta />;
}

function Venta() {
  const { id } = useLocalSearchParams();
  const [guardando, setGuardando] = useState(false);
  const { datos: v, setDatos, error, cargando, recargar } = useRecurso(() => panelApi.venta(id), [id]);

  if (cargando) return <Loading />;
  if (error && !v) return <ErrorState message={error} onRetry={recargar} />;

  const pasos = PASOS[v.modalidadEntrega];
  const actual = pasos.indexOf(v.estadoEntrega);
  const siguiente = actual >= 0 && actual < pasos.length - 1 ? pasos[actual + 1] : null;

  async function avanzar() {
    if (!(await confirmar(ACCION[siguiente], `Venta ${v.referencia} de ${v.comprador.nombre}.`, 'Confirmar'))) return;
    setGuardando(true);
    try {
      setDatos(await panelApi.entrega(v.id, siguiente));
    } catch (e) {
      avisar('No se pudo actualizar', e.message);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <ScreenTitle title={`Venta ${v.referencia}`} subtitle={`${fecha(v.fecha)} · ${v.metodoPago}`} />

      <View style={styles.card}>
        <View style={styles.cliente}>
          <View style={styles.avatar}><Text style={styles.avatarTexto}>{iniciales(v.comprador.nombre)}</Text></View>
          <View style={styles.flex}>
            <Text style={styles.nombre}>{v.comprador.nombre}</Text>
            <Text style={styles.muted}>{v.comprador.email}</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.seccion}>Entrega · {v.modalidadEntrega === 'ENVIO' ? 'Envío postal' : v.modalidadEntrega === 'RETIRO' ? 'Retiro en local' : 'Digital'}</Text>
        <View style={styles.pasos}>
          {pasos.map((p, i) => {
            const hecho = i <= actual;
            return (
              <View key={p} style={styles.paso}>
                <View style={[styles.puntoPaso, hecho && styles.puntoHecho]}>
                  {hecho ? <Ionicons name="checkmark" size={14} color={colors.white} /> : <Text style={styles.numPaso}>{i + 1}</Text>}
                </View>
                <Text style={[styles.pasoTexto, hecho && { color: colors.text, fontFamily: fonts.bold }]}>{ESTADOS_ENTREGA[p].label}</Text>
              </View>
            );
          })}
        </View>
        {siguiente ? (
          <Button title={ACCION[siguiente]} icon={ESTADOS_ENTREGA[siguiente].icon} loading={guardando} onPress={avanzar} />
        ) : (
          <Badge label={v.modalidadEntrega === 'DIGITAL' ? 'Entregada al instante (descarga digital)' : 'Pedido entregado'} tone="success" icon="checkmark-circle" />
        )}
      </View>

      <Text style={styles.seccion}>{v.articulos} artículo{v.articulos === 1 ? '' : 's'}</Text>
      {v.items.map((i) => (
        <View key={i.libroId} style={styles.item}>
          <BookCover libro={{ id: i.libroId, titulo: i.titulo, autor: i.autor, formato: i.formato, portadaUrl: i.portadaUrl }} width={44} height={64} />
          <View style={styles.flex}>
            <Text style={styles.nombre} numberOfLines={2}>{i.titulo}</Text>
            <Text style={styles.muted}>{i.autor} · {i.formato === 'DIGITAL' ? 'Digital' : 'Físico'}</Text>
            <Text style={styles.muted}>{i.cantidad} × {dinero(i.precioUnitario)}</Text>
          </View>
          <Text style={styles.total}>{dinero(i.subtotal)}</Text>
        </View>
      ))}
      <View style={[styles.card, styles.totalCard]}>
        <Text style={styles.nombre}>Total cobrado</Text>
        <Text style={styles.totalGrande}>{dinero(v.total)}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl, maxWidth: 720, width: '100%', alignSelf: 'center' },
  flex: { flex: 1 },
  card: { padding: 16, gap: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  cliente: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.lilacStrong, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  nombre: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  seccion: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  pasos: { flexDirection: 'row', justifyContent: 'space-between' },
  paso: { flex: 1, alignItems: 'center', gap: 6 },
  puntoPaso: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.lilacStrong, alignItems: 'center', justifyContent: 'center' },
  puntoHecho: { backgroundColor: colors.success },
  numPaso: { fontFamily: fonts.bold, fontSize: 12, color: colors.primary },
  pasoTexto: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, textAlign: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  total: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary },
  totalCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalGrande: { fontFamily: fonts.title, fontSize: 24, color: colors.primary, fontVariant: ['lining-nums'] },
});
