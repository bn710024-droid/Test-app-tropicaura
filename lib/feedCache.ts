import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Dernière liste reçue de la tour (vidéos, photos), gardée sur l'appareil comme le catalogue.
 * À l'ouverture, l'application la montre aussitôt, sans attendre le réseau : sur une 4G lente,
 * les publications ne restent plus vides le temps que la tour réponde.
 */
const key = (feed: 'videos' | 'photos', space: string) => `tropicaura.flux.${feed}.${space}`;

export async function readFeed<T>(feed: 'videos' | 'photos', space: string): Promise<T[] | null> {
  try {
    const text = await AsyncStorage.getItem(key(feed, space));
    if (!text) return null;
    const list: unknown = JSON.parse(text);
    return Array.isArray(list) ? (list as T[]) : null;
  } catch {
    return null;
  }
}

/** `text` : la liste déjà sérialisée (le chargeur la compare d'une lecture à l'autre). */
export function saveFeed(feed: 'videos' | 'photos', space: string, text: string) {
  AsyncStorage.setItem(key(feed, space), text).catch(() => {
    // Stockage plein ou refusé : la liste sera relue sur le réseau la prochaine fois.
  });
}
