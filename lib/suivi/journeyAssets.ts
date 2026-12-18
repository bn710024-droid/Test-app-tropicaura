import { Asset } from 'expo-asset';
import { useMemo } from 'react';
import type { JourneyImages } from '../../components/suivi/Journey';
import type { CatalogScenes } from '../catalog/schema';

/**
 * Images du suivi immersif (`assets/suivi/v2/`), en adresses utilisables par le DOM.
 * Le fond « ordinateur » n'est pas embarqué dans l'application : le site s'en charge.
 */
const uri = (mod: number) => Asset.fromModule(mod).uri;

const mobile = {
  validee: uri(require('../../assets/suivi/v2/validee-mobile.webp')),
  preparation: uri(require('../../assets/suivi/v2/preparation-mobile.webp')),
  route: uri(require('../../assets/suivi/v2/route-mobile.webp')),
  ciel: uri(require('../../assets/suivi/v2/ciel-mobile.webp')),
  mer: uri(require('../../assets/suivi/v2/mer-mobile.webp')),
  livree: uri(require('../../assets/suivi/v2/livree-mobile.webp')),
};

export const JOURNEY_IMAGES: JourneyImages = {
  plates: { mobile, desktop: mobile },
  boxOpen: uri(require('../../assets/suivi/v2/boite-ouverte.webp')),
  boxFront: uri(require('../../assets/suivi/v2/boite-avant.webp')),
  lid: uri(require('../../assets/suivi/v2/couvercle.webp')),
  boxClosed: uri(require('../../assets/suivi/v2/boite-fermee.webp')),
  seal: uri(require('../../assets/suivi/v2/sceau.webp')),
  moto: uri(require('../../assets/suivi/v2/moto.webp')),
  plane: uri(require('../../assets/suivi/v2/avion.webp')),
  ship: uri(require('../../assets/suivi/v2/bateau.webp')),
  medals: {
    validee: uri(require('../../assets/suivi/v2/medaille-validee.webp')),
    preparation: uri(require('../../assets/suivi/v2/medaille-preparation.webp')),
    moto: uri(require('../../assets/suivi/v2/medaille-moto.webp')),
    avion: uri(require('../../assets/suivi/v2/medaille-avion.webp')),
    bateau: uri(require('../../assets/suivi/v2/medaille-bateau.webp')),
    livree: uri(require('../../assets/suivi/v2/medaille-livree.webp')),
  },
};

/** Fonds du suivi : ceux réglés dans la tour (téléphone) remplacent ceux de l'application. */
export function useJourneyImages(scenes: CatalogScenes | null): JourneyImages {
  return useMemo(() => {
    const own = Object.fromEntries(Object.entries(scenes?.steps ?? {}).flatMap(([id, p]) => (id in mobile && p.phone ? [[id, p.phone]] : [])));
    if (Object.keys(own).length === 0) return JOURNEY_IMAGES;
    const plates = { ...mobile, ...own };
    return { ...JOURNEY_IMAGES, plates: { mobile: plates, desktop: plates } };
  }, [scenes]);
}

/** Adresse d'une image de produit, quelle que soit sa forme (module, `{ uri }`, texte). */
export function srcUri(src: unknown): string {
  if (typeof src === 'string') return src;
  if (typeof src === 'number') return uri(src);
  if (src && typeof src === 'object' && 'uri' in src) return String((src as { uri: string }).uri);
  return '';
}

/** Une scène complète n'est jouée qu'une fois par commande et par étape (sur cet appareil). */
const played = new Set<string>();
export const scenePlayed = (key: string) => played.has(key);
export const markScenePlayed = (key: string) => {
  played.add(key);
  try {
    globalThis.localStorage?.setItem('tropicaura-scenes', JSON.stringify([...played].slice(-200)));
  } catch {
    // Stockage indisponible (navigation privée) : la scène se rejouera, sans gêne.
  }
};
try {
  const saved = globalThis.localStorage?.getItem('tropicaura-scenes');
  if (saved) for (const k of JSON.parse(saved) as string[]) played.add(k);
} catch {
  // Valeur illisible : on repart d'une liste vide.
}

/** Photos à faire tomber : 2 ou 3 par produit selon la quantité, 18 au plus, en alternant les produits. */
export function cascadeOf(lines: { src: string; qty: number }[], max = 18): string[] {
  const per = lines.map((l) => Math.max(1, Math.min(3, Math.ceil(l.qty / 3) + 1)));
  const out: string[] = [];
  for (let round = 0; round < 3 && out.length < max; round++) {
    lines.forEach((l, i) => {
      if (round < per[i] && out.length < max) out.push(l.src);
    });
  }
  return out;
}
