import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { descargasApi } from '../api/services';

/**
 * HU-08: pide un enlace temporal al servidor y lo abre. En el teléfono se abre el navegador,
 * que descarga el PDF/EPUB; en web se descarga directamente.
 */
export async function descargarLibro(libroId) {
  const { url, nombreArchivo } = await descargasApi.enlace(libroId);
  await abrirDescarga(url, nombreArchivo);
  return nombreArchivo;
}

/** Abre un enlace de descarga temporal (libro o reporte PDF). */
export async function abrirDescarga(url, nombreArchivo) {
  if (Platform.OS === 'web') {
    const a = globalThis.document.createElement('a');
    a.href = url;
    a.download = nombreArchivo;
    a.rel = 'noopener';
    globalThis.document.body.appendChild(a);
    a.click();
    a.remove();
  } else {
    await Linking.openURL(url);
  }
}

/** "1.5 MB" */
export function tamano(bytes) {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
