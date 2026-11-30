import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { comprasApi } from '../../api/services';
import { Badge } from '../../components/Badge';
import { BookCover } from '../../components/BookCover';
import { Button } from '../../components/Button';
import { ScreenTitle } from '../../components/ScreenTitle';
import { EmptyState, ErrorBanner, Loading } from '../../components/States';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { colors, fonts, radius, shadow, spacing } from '../../theme/colors';
import { avisar, confirmar } from '../../utils/dialogs';
import { moneda } from '../../utils/format';

const ENTREGAS = [
  { v: 'ENVIO', titulo: 'Envío postal', sub: 'A tu dirección · Gratis', icon: 'cube-outline' },
  { v: 'RETIRO', titulo: 'Retiro en local', sub: 'Punto&Coma Centro', icon: 'storefront-outline' },
];

/** "4242424242424242" -> "4242 4242 4242 4242" */
const formatoTarjeta = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ');
/** "1230" -> "12/30" */
const formatoVence = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
};

/** HU-06 / HU-07: carrito y checkout con pago simulado (Figma "Carrito de Compras y Checkout"). */
export default function CarritoScreen() {
  const router = useRouter();
  const { usuario } = useAuth();
  const { carrito, recargar, cambiarCantidad, quitar } = useCart();
  const [refrescando, setRefrescando] = useState(false);
  const [ocupado, setOcupado] = useState(null);
  const [entrega, setEntrega] = useState('ENVIO');
  const [tarjeta, setTarjeta] = useState({ titular: usuario?.nombre ?? '', numero: '', vencimiento: '', cvv: '' });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState(null);
  const [pagando, setPagando] = useState(false);

  useFocusEffect(useCallback(() => { recargar(); }, [recargar]));

  const set = (campo, fmt = (v) => v) => (valor) => {
    setTarjeta((t) => ({ ...t, [campo]: fmt(valor) }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  };

  async function refrescar() {
    setRefrescando(true);
    await recargar();
    setRefrescando(false);
  }

  async function accion(itemId, fn) {
    setOcupado(itemId);
    try {
      await fn();
    } catch (e) {
      avisar('No se pudo actualizar', e.message);
    } finally {
      setOcupado(null);
    }
  }

  async function eliminar(item) {
    if (await confirmar('Quitar de la bolsa', `¿Quitar "${item.libro.titulo}"?`, 'Quitar', true)) {
      accion(item.id, () => quitar(item.id));
    }
  }

  function validar() {
    const e = {};
    if (!tarjeta.titular.trim()) e.titular = 'Escribe el nombre del titular';
    if (tarjeta.numero.replace(/\D/g, '').length < 13) e.numero = 'Número de tarjeta incompleto';
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(tarjeta.vencimiento)) e.vencimiento = 'Usa MM/AA';
    if (!/^\d{3,4}$/.test(tarjeta.cvv)) e.cvv = '3 o 4 dígitos';
    return e;
  }

  /** HU-07 / CU-07: confirma el pago simulado. */
  async function pagar() {
    const e = validar();
    setErrores(e);
    setError(null);
    if (Object.keys(e).length) return;
    setPagando(true);
    try {
      const compra = await comprasApi.checkout({
        modalidadEntrega: carrito.requiereEntrega ? entrega : undefined,
        pago: { ...tarjeta, titular: tarjeta.titular.trim(), numero: tarjeta.numero.replace(/\s/g, '') },
      });
      setTarjeta((t) => ({ ...t, numero: '', vencimiento: '', cvv: '' }));
      await recargar();
      router.push({ pathname: '/compra/[id]', params: { id: compra.id, nueva: '1' } });
    } catch (err) {
      if (err.errores) {
        setErrores(Object.fromEntries(Object.entries(err.errores).map(([k, v]) => [k.replace('pago.', ''), v])));
      }
      setError(err.message);
      await recargar();
    } finally {
      setPagando(false);
    }
  }

  if (!carrito) return <Loading />;

  if (!carrito.items.length) {
    return (
      <ScrollView contentContainerStyle={styles.container} refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} colors={[colors.primary]} />}>
        <ScreenTitle title="Bolsa de Compras" subtitle="Aquí aparecerán los libros que quieras comprar" />
        <EmptyState icon="bag-handle-outline" title="Tu bolsa está vacía" message="Agrega libros físicos o digitales desde el catálogo."
          action={<Button title="Explorar catálogo" icon="library-outline" variant="secondary" small onPress={() => router.navigate('/')} />} />
      </ScrollView>
    );
  }

  const titulos = carrito.items.length;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} colors={[colors.primary]} />}
      >
        <ScreenTitle title="Bolsa de Compras" subtitle={`${titulos} título${titulos === 1 ? '' : 's'} listo${titulos === 1 ? '' : 's'} para acompañarte`} />

        {carrito.items.map((item) => (
          <ItemCarrito
            key={item.id}
            item={item}
            ocupado={ocupado === item.id}
            onVer={() => router.push(`/libro/${item.libro.id}`)}
            onMenos={() => accion(item.id, () => cambiarCantidad(item.id, item.cantidad - 1))}
            onMas={() => accion(item.id, () => cambiarCantidad(item.id, item.cantidad + 1))}
            onQuitar={() => eliminar(item)}
          />
        ))}

        {carrito.requiereEntrega ? (
          <View style={styles.bloque}>
            <Text style={styles.bloqueTitulo}>Modalidad de entrega <Text style={styles.muted}>(artículos físicos)</Text></Text>
            <View style={styles.entregas}>
              {ENTREGAS.map((o) => {
                const sel = entrega === o.v;
                return (
                  <Pressable key={o.v} onPress={() => setEntrega(o.v)} accessibilityRole="radio" accessibilityState={{ checked: sel }}
                    style={[styles.entrega, sel && styles.entregaSel]}>
                    <View style={styles.entregaTop}>
                      <Ionicons name={o.icon} size={18} color={colors.primary} />
                      <Ionicons name={sel ? 'radio-button-on' : 'radio-button-off'} size={18} color={sel ? colors.primary : colors.textMuted} />
                    </View>
                    <Text style={styles.entregaTitulo}>{o.titulo}</Text>
                    <Text style={styles.entregaSub}>{o.sub}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <View style={styles.bloque}>
          <Text style={styles.bloqueTitulo}>Método de pago</Text>
          <View style={styles.tarjetaCard}>
            <View style={styles.tarjetaTop}>
              <Ionicons name="card-outline" size={22} color={colors.primary} />
              <Text style={styles.tarjetaMask}>
                {tarjeta.numero.replace(/\D/g, '').length >= 4 ? `•• ${tarjeta.numero.replace(/\D/g, '').slice(-4)}` : 'Tarjeta de crédito o débito'}
              </Text>
            </View>
            <Campo label="Titular" value={tarjeta.titular} onChangeText={set('titular')} error={errores.titular} autoComplete="name" />
            <Campo label="Número de tarjeta" value={tarjeta.numero} onChangeText={set('numero', formatoTarjeta)} error={errores.numero}
              keyboardType="number-pad" placeholder="4242 4242 4242 4242" autoComplete="cc-number" />
            <View style={styles.fila}>
              <Campo style={styles.flex} label="Vence" value={tarjeta.vencimiento} onChangeText={set('vencimiento', formatoVence)}
                error={errores.vencimiento} keyboardType="number-pad" placeholder="MM/AA" autoComplete="cc-exp" />
              <Campo style={styles.flex} label="CVV" value={tarjeta.cvv} onChangeText={set('cvv', (v) => v.replace(/\D/g, '').slice(0, 4))}
                error={errores.cvv} keyboardType="number-pad" placeholder="123" secureTextEntry autoComplete="cc-csc" />
            </View>
          </View>
          <View style={styles.simulado}>
            <Ionicons name="information-circle-outline" size={16} color={colors.secondary} />
            <Text style={styles.simuladoText}>
              Pago simulado: no se realiza ningún cargo. Prueba con <Text style={styles.strong}>4242 4242 4242 4242</Text> (aprobada)
              o <Text style={styles.strong}>4000 0000 0000 0002</Text> (rechazada).
            </Text>
          </View>
        </View>

        <View style={styles.resumen}>
          <Fila label="Subtotal catálogo" valor={moneda(carrito.subtotal)} />
          <Fila label="Gastos de envío" valor={carrito.requiereEntrega ? 'Gratis' : 'No aplica'} verde={carrito.requiereEntrega} />
          <View style={styles.separador} />
          <View style={styles.totalFila}>
            <View>
              <Text style={styles.totalLabel}>Total a pagar</Text>
              <Text style={styles.muted}>Impuestos sobre libros incluidos</Text>
            </View>
            <Text style={styles.total}>{moneda(carrito.total)}</Text>
          </View>
        </View>

        <View style={styles.seguro}>
          <Ionicons name="lock-closed-outline" size={14} color={colors.success} />
          <Text style={styles.seguroText}>Tus datos de tarjeta no se guardan · Garantía Punto&amp;Coma</Text>
        </View>

        <ErrorBanner message={error} />
        {!carrito.listoParaPagar ? (
          <ErrorBanner message="Hay libros que ya no están disponibles en esa cantidad. Ajústalos o quítalos para continuar." />
        ) : null}

        <Button
          title={`Confirmar y Pagar ${moneda(carrito.total)}`}
          iconRight="arrow-forward"
          onPress={pagar}
          loading={pagando}
          disabled={!carrito.listoParaPagar}
          accessibilityLabel="Confirmar y Pagar"
        />
        <Text style={styles.nota}>Al pagar aceptas los términos de servicio. Los libros digitales se pueden descargar al instante desde tu Biblioteca.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ItemCarrito({ item, ocupado, onVer, onMenos, onMas, onQuitar }) {
  const l = item.libro;
  const digital = l.formato === 'DIGITAL';
  return (
    <View style={[styles.item, !item.disponible && styles.itemNo]}>
      <Pressable onPress={onVer} accessibilityRole="button" accessibilityLabel={`Ver ${l.titulo}`}>
        <BookCover libro={l} width={64} height={92} />
      </Pressable>
      <View style={styles.flex}>
        <View style={styles.itemTop}>
          <Badge label={digital ? `E-Book Digital (${l.archivoTipo ?? 'PDF'})` : 'Libro Físico'} icon={digital ? 'tablet-portrait-outline' : 'book-outline'} />
          <Pressable onPress={onQuitar} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Quitar ${l.titulo}`}>
            <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
        <Text style={styles.itemTitulo} numberOfLines={2}>{l.titulo}</Text>
        <Text style={styles.muted} numberOfLines={1}>{l.autor}</Text>
        <View style={styles.itemPie}>
          <Text style={styles.precio}>{moneda(l.precio)}</Text>
          {digital ? (
            <Text style={styles.licencia}>Licencia única</Text>
          ) : (
            <View style={styles.stepper}>
              <Pressable onPress={onMenos} disabled={ocupado || item.cantidad <= 1} hitSlop={6} accessibilityRole="button" accessibilityLabel="Quitar uno"
                style={[styles.stepBtn, item.cantidad <= 1 && styles.stepOff]}>
                <Ionicons name="remove" size={16} color={colors.primary} />
              </Pressable>
              <Text style={styles.stepNum} accessibilityLabel={`Cantidad ${item.cantidad}`}>{item.cantidad}</Text>
              <Pressable onPress={onMas} disabled={ocupado || item.cantidad >= Math.min(10, l.stock)} hitSlop={6} accessibilityRole="button" accessibilityLabel="Agregar uno"
                style={[styles.stepBtn, item.cantidad >= Math.min(10, l.stock) && styles.stepOff]}>
                <Ionicons name="add" size={16} color={colors.primary} />
              </Pressable>
            </View>
          )}
        </View>
        {item.aviso ? (
          <Text style={styles.aviso}>{item.aviso}</Text>
        ) : (
          <View style={styles.beneficio}>
            <Ionicons name={digital ? 'download-outline' : 'car-outline'} size={13} color={colors.success} />
            <Text style={styles.beneficioText}>{digital ? 'Descarga y lectura inmediata tras el pago' : 'Envío estándar incluido (2-5 días) o retiro en local'}</Text>
          </View>
        )}
      </View>
    </View>
  );
}

function Campo({ label, error, style, ...props }) {
  return (
    <View style={[styles.campo, style]}>
      <Text style={styles.campoLabel}>{label}</Text>
      <TextInput style={[styles.input, error && styles.inputError]} placeholderTextColor={colors.textMuted} accessibilityLabel={label} {...props} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

function Fila({ label, valor, verde }) {
  return (
    <View style={styles.filaResumen}>
      <Text style={styles.filaLabel}>{label}</Text>
      <Text style={[styles.filaValor, verde && { color: colors.success }]}>{valor}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { paddingHorizontal: spacing.lg, paddingTop: 8, paddingBottom: spacing.xxl, gap: spacing.lg, maxWidth: 720, width: '100%', alignSelf: 'center' },
  muted: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  strong: { fontFamily: fonts.bold, color: colors.text },
  item: {
    flexDirection: 'row', gap: 12, padding: 14, backgroundColor: colors.surface, borderRadius: radius.lg,
    borderWidth: 1, borderColor: colors.cardBorder, ...shadow,
  },
  itemNo: { borderColor: colors.danger },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  itemTitulo: { fontFamily: fonts.title, fontSize: 17, color: colors.text, marginTop: 6 },
  itemPie: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  precio: { fontFamily: fonts.bold, fontSize: 17, color: colors.primary },
  licencia: { fontFamily: fonts.semibold, fontSize: 11, color: colors.secondary, backgroundColor: colors.lilac, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.lilac, borderRadius: 999, padding: 3 },
  stepBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  stepOff: { opacity: 0.4 },
  stepNum: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, minWidth: 14, textAlign: 'center' },
  beneficio: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8 },
  beneficioText: { flex: 1, fontFamily: fonts.regular, fontSize: 11, color: colors.success },
  aviso: { fontFamily: fonts.semibold, fontSize: 12, color: colors.danger, marginTop: 8 },
  bloque: { gap: 10 },
  bloqueTitulo: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  entregas: { flexDirection: 'row', gap: 10 },
  entrega: { flex: 1, padding: 12, gap: 2, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.cardBorder },
  entregaSel: { borderColor: colors.primary, backgroundColor: colors.lilac },
  entregaTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  entregaTitulo: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  entregaSub: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  tarjetaCard: { padding: 14, gap: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, ...shadow },
  tarjetaTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tarjetaMask: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  fila: { flexDirection: 'row', gap: 10 },
  campo: { gap: 5 },
  campoLabel: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  input: {
    minHeight: 46, borderWidth: 1, borderColor: '#E4D9F5', borderRadius: 12, paddingHorizontal: 12,
    fontFamily: fonts.regular, fontSize: 15, color: colors.text, backgroundColor: '#FBF9FF',
    ...Platform.select({ web: { outlineStyle: 'none' } }),
  },
  inputError: { borderColor: colors.danger },
  error: { fontFamily: fonts.regular, fontSize: 12, color: colors.danger },
  simulado: { flexDirection: 'row', gap: 8, padding: 10, borderRadius: radius.md, backgroundColor: colors.lilac },
  simuladoText: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: colors.text, lineHeight: 17 },
  resumen: { padding: 16, gap: 10, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
  filaResumen: { flexDirection: 'row', justifyContent: 'space-between' },
  filaLabel: { fontFamily: fonts.regular, fontSize: 14, color: colors.textMuted },
  filaValor: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text },
  separador: { height: 1, backgroundColor: colors.cardBorder },
  totalFila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
  total: { fontFamily: fonts.title, fontSize: 26, color: colors.primary, fontVariant: ['lining-nums'] },
  seguro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.successLight, borderRadius: 999, paddingVertical: 8 },
  seguroText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.success },
  nota: { fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted, textAlign: 'center' },
});
