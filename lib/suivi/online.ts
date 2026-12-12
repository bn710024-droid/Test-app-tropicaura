import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

/**
 * En ligne ou non, pour la mention « Hors connexion » du suivi. Sur le web : l'état du navigateur.
 * Partout : la dernière relecture du suivi dans la tour (réussie ou non), notée par le magasin.
 */
let towerReachable = true;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setTowerReachable(ok: boolean) {
  if (ok === towerReachable) return;
  towerReachable = ok;
  emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const web = Platform.OS === 'web' && typeof window !== 'undefined';
  if (web) {
    window.addEventListener('online', cb);
    window.addEventListener('offline', cb);
  }
  return () => {
    listeners.delete(cb);
    if (web) {
      window.removeEventListener('online', cb);
      window.removeEventListener('offline', cb);
    }
  };
}

const snapshot = () => towerReachable && (Platform.OS !== 'web' || typeof navigator === 'undefined' || navigator.onLine);

export const useOnline = () => useSyncExternalStore(subscribe, snapshot, () => true);
