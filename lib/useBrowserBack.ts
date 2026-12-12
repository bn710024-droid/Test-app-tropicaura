import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/** Laisse un changement double (fermer la fiche ET changer d'onglet) se poser avant de compter. */
const SETTLE_MS = 60;

/**
 * Retour du téléphone (bouton Android, glissement depuis le bord sur iPhone) sur le web : il
 * remonte d'un écran dans l'application au lieu de quitter le site.
 *
 * `depth` : nombre d'écrans au-dessus de l'accueil. L'historique du navigateur en garde une entrée
 * par écran ; `onBack` referme un écran. À l'accueil, le retour quitte le site, comme partout.
 */
export function useBrowserBack(depth: number, onBack: () => void) {
  const entries = useRef(0);
  const live = useRef({ depth, onBack });
  live.current = { depth, onBack };

  // Trop d'entrées pour l'écran affiché : l'historique recule d'autant.
  const align = () => {
    const extra = entries.current - live.current.depth;
    if (extra > 0) window.history.go(-extra);
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    // Page rechargée : l'application repart de l'accueil, cette entrée devient la base.
    window.history.replaceState({ ...window.history.state, tropicaura: 0 }, '');
    const onPop = (e: PopStateEvent) => {
      const at = Number((e.state as { tropicaura?: number } | null)?.tropicaura ?? 0);
      entries.current = at;
      // Plus bas que l'écran affiché : c'est un vrai retour. À égalité : historique déjà aligné
      // (écran refermé par l'application). Plus haut (« suivant ») : on revient à l'écran affiché,
      // hors de l'événement (Safari ignore un déplacement lancé pendant popstate).
      if (at < live.current.depth) live.current.onBack();
      else if (at > live.current.depth) setTimeout(align, SETTLE_MS);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    // Un écran de plus : l'entrée est posée tout de suite, un retour immédiat la trouve.
    while (entries.current < depth) {
      entries.current += 1;
      window.history.pushState({ tropicaura: entries.current }, '');
    }
    if (entries.current === depth) return;
    const id = setTimeout(align, SETTLE_MS);
    return () => clearTimeout(id);
  }, [depth]);
}
