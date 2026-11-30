import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme/colors';

// Paleta validada (validate_palette.js): físico #7C43BD y digital #C08A1E pasan CVD, visión normal y contraste 3:1.
export const SERIES = {
  fisico: { key: 'fisico', label: 'Físico', color: '#7C43BD' },
  digital: { key: 'digital', label: 'Digital', color: '#C08A1E' },
  total: { key: 'total', label: 'Ventas', color: '#7C43BD' },
};

/** Máximo "limpio" para el eje: 0, mitad y máximo redondos. */
function techo(max) {
  if (max <= 0) return 100;
  const exp = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * exp >= max) return m * exp;
  return 10 * exp;
}

/**
 * Columnas simples o agrupadas (máx. 2 series). Tocar una columna muestra su valor arriba;
 * "Ver tabla" lista todos los datos para quien no pueda leer la gráfica.
 * data: [{ label, detalle?, valores: { [serie]: número } }]
 */
export function BarChart({ data, series, height = 140, formato = (v) => String(v), formatoEje = formato, titulo }) {
  const [sel, setSel] = useState(null);
  const [tabla, setTabla] = useState(false);
  const max = techo(Math.max(0, ...data.flatMap((d) => series.map((s) => Number(d.valores[s.key] ?? 0)))));
  const ancho = series.length > 1 ? 14 : 22;
  // Etiqueta directa sólo en el valor más alto (selectiva).
  const mejor = data.reduce((m, d, i) => {
    const v = series.reduce((s, x) => s + Number(d.valores[x.key] ?? 0), 0);
    return v > m.v ? { i, v } : m;
  }, { i: -1, v: 0 });
  const actual = sel != null ? data[sel] : null;

  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        {series.length > 1 ? (
          <View style={styles.leyenda} accessibilityRole="text">
            {series.map((s) => (
              <View key={s.key} style={styles.leyendaItem}>
                <View style={[styles.swatch, { backgroundColor: s.color }]} />
                <Text style={styles.leyendaTexto}>{s.label}</Text>
              </View>
            ))}
          </View>
        ) : <View />}
        <Text style={styles.verTabla} onPress={() => setTabla((t) => !t)} accessibilityRole="button" suppressHighlighting>
          {tabla ? 'Ver gráfica' : 'Ver tabla'}
        </Text>
      </View>

      {tabla ? (
        <View style={styles.tabla} accessibilityLabel={titulo}>
          <View style={styles.filaTabla}>
            <Text style={[styles.celda, styles.celdaHead]}>Periodo</Text>
            {series.map((s) => <Text key={s.key} style={[styles.celda, styles.celdaHead, styles.der]}>{s.label}</Text>)}
          </View>
          {data.map((d) => (
            <View key={d.label} style={styles.filaTabla}>
              <Text style={styles.celda}>{d.detalle ?? d.label}</Text>
              {series.map((s) => <Text key={s.key} style={[styles.celda, styles.der]}>{formato(d.valores[s.key] ?? 0)}</Text>)}
            </View>
          ))}
        </View>
      ) : (
        <>
          <View style={styles.readout}>
            {actual ? (
              <Text style={styles.readoutTexto}>
                <Text style={styles.readoutLabel}>{actual.detalle ?? actual.label}  </Text>
                {series.map((s, i) => (
                  <Text key={s.key}>
                    {i > 0 ? '   ' : ''}
                    <Text style={styles.readoutValor}>{formato(actual.valores[s.key] ?? 0)}</Text>
                    {series.length > 1 ? <Text style={styles.readoutLabel}> {s.label.toLowerCase()}</Text> : null}
                  </Text>
                ))}
              </Text>
            ) : (
              <Text style={styles.readoutLabel}>Toca una columna para ver su valor</Text>
            )}
          </View>
          <View style={[styles.plot, { height }]}>
            {[1, 0.5, 0].map((f) => (
              <View key={f} style={[styles.grid, { bottom: f * height }]}>
                <Text style={styles.tick}>{formatoEje(max * f)}</Text>
              </View>
            ))}
            <View style={styles.columnas}>
              {data.map((d, i) => {
                const seleccionada = sel === i;
                return (
                  <Pressable
                    key={d.label + i}
                    style={styles.slot}
                    onPress={() => setSel(seleccionada ? null : i)}
                    accessibilityRole="button"
                    accessibilityLabel={`${d.detalle ?? d.label}: ${series.map((s) => `${s.label} ${formato(d.valores[s.key] ?? 0)}`).join(', ')}`}
                  >
                    {i === mejor.i && sel == null && mejor.v > 0 ? (
                      <Text style={styles.directo} numberOfLines={1}>{formatoEje(mejor.v)}</Text>
                    ) : null}
                    <View style={styles.grupo}>
                      {series.map((s) => {
                        const v = Number(d.valores[s.key] ?? 0);
                        const h = v > 0 ? Math.max(3, (v / max) * height) : 0;
                        return (
                          <View
                            key={s.key}
                            style={[styles.barra, { height: h, width: ancho, backgroundColor: s.color },
                              sel != null && !seleccionada && styles.atenuada]}
                          />
                        );
                      })}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={styles.etiquetas}>
            {data.map((d, i) => (
              <Text key={d.label + i} style={[styles.etiqueta, sel === i && styles.etiquetaSel]}>{d.label}</Text>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  leyenda: { flexDirection: 'row', gap: 14 },
  leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  leyendaTexto: { fontFamily: fonts.semibold, fontSize: 12, color: colors.text },
  verTabla: { fontFamily: fonts.semibold, fontSize: 12, color: colors.secondary },
  readout: { minHeight: 20, justifyContent: 'center' },
  readoutTexto: { fontFamily: fonts.regular, fontSize: 13 },
  readoutLabel: { fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted },
  readoutValor: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  plot: { position: 'relative', marginLeft: 44 },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.cardBorder },
  tick: { position: 'absolute', left: -44, top: -7, width: 40, textAlign: 'right', fontFamily: fonts.regular, fontSize: 10, color: colors.textMuted },
  columnas: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', alignItems: 'flex-end' },
  slot: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  grupo: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barra: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  atenuada: { opacity: 0.35 },
  directo: { fontFamily: fonts.bold, fontSize: 10, color: colors.text, marginBottom: 3 },
  etiquetas: { flexDirection: 'row', marginLeft: 44 },
  etiqueta: { flex: 1, textAlign: 'center', fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted },
  etiquetaSel: { fontFamily: fonts.bold, color: colors.text },
  tabla: { borderRadius: 10, borderWidth: 1, borderColor: colors.cardBorder, overflow: 'hidden' },
  filaTabla: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.cardBorder },
  celda: { flex: 1, paddingHorizontal: 10, paddingVertical: 7, fontFamily: fonts.regular, fontSize: 12, color: colors.text },
  celdaHead: { fontFamily: fonts.bold, backgroundColor: colors.lilac },
  der: { textAlign: 'right' },
});
