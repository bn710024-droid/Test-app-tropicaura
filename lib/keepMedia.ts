import { Platform } from 'react-native';

/**
 * Demande au cache hors ligne (public/sw.js) de garder une vidéo d'avance, pour qu'elle démarre
 * sans attendre le réseau. Navigateur seulement ; sans cache actif, ne fait rien.
 */
export function keepVideoAhead(source: unknown) {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
  const url =
    typeof source === 'string'
      ? source
      : source && typeof source === 'object' && 'uri' in source && typeof source.uri === 'string'
        ? source.uri
        : null;
  if (!url) return;
  navigator.serviceWorker?.controller?.postMessage({ type: 'garder-video', url });
}
