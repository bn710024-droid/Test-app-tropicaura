import { useEffect, useRef } from 'react';

/**
 * Une notification touchée vise une commande, une vidéo ou une photo précise dans un onglet qui existe
 * déjà. La demande attend ici que l'onglet soit prêt à la prendre, une seule fois.
 */
type Place = 'commande' | 'video' | 'photo';

const waiting = new Map<Place, string>();
const listeners = new Map<Place, (id: string) => void>();

export function want(place: Place, id: string) {
  const take = listeners.get(place);
  if (take) take(id);
  else waiting.set(place, id);
}

export function useWanted(place: Place, onAsk: (id: string) => void) {
  const latest = useRef(onAsk);
  useEffect(() => {
    latest.current = onAsk;
  });
  useEffect(() => {
    const take = (id: string) => latest.current(id);
    listeners.set(place, take);
    const id = waiting.get(place);
    if (id) {
      waiting.delete(place);
      take(id);
    }
    return () => {
      if (listeners.get(place) === take) listeners.delete(place);
    };
  }, [place]);
}
