/**
 * Suivi de commande : quelle scène, quel titre, quelles pastilles pour un statut.
 * Copie à l'identique du site (`site/src/lib/suivi/model.ts`).
 */

export type Step = 'attente' | 'confirmee' | 'preparation' | 'expediee' | 'livree' | 'annulee';
export type Transport = 'moto' | 'avion' | 'bateau';
export type SceneId = 'S0' | 'S1' | 'S2' | 'S3A' | 'S3B' | 'S3C' | 'S4';

/** Les 4 pastilles de la ligne d'étapes (l'attente de validation n'en a pas). */
export const DOTS: { id: Step; label: string; icon: 'check' | 'box' | Transport | 'home' }[] = [
  { id: 'confirmee', label: 'Validée', icon: 'check' },
  { id: 'preparation', label: 'Préparation', icon: 'box' },
  { id: 'expediee', label: 'En route', icon: 'moto' },
  { id: 'livree', label: 'Livrée', icon: 'home' },
];

const FLOW: Step[] = ['attente', 'confirmee', 'preparation', 'expediee', 'livree'];
/** Rang d'un statut dans le parcours (-1 : annulée). */
export const rankOf = (s: Step) => FLOW.indexOf(s);
export const isLive = (s: Step) => s !== 'livree' && s !== 'annulee';

/**
 * Transport de l'étape « En route ». Tant que la tour ne publie pas de champ `transport` :
 * conteneurs (programme Pros, offre au bateau) → bateau ; livraison au Sénégal → moto ;
 * autre pays → avion.
 */
export function transportOf(o: { transport?: Transport | null; country?: string; containers?: boolean }): Transport {
  if (o.transport === 'moto' || o.transport === 'avion' || o.transport === 'bateau') return o.transport;
  if (o.containers) return 'bateau';
  return String(o.country ?? '').trim().toUpperCase() === 'SN' ? 'moto' : 'avion';
}

export type SceneSpec = {
  id: SceneId;
  /** Vidéo de la scène (ou vidéo de secours d'une scène composée), sans extension. */
  video: string;
  loop: boolean;
  /** Scène composée en direct avec les produits de la commande. */
  composed: boolean;
};

export function sceneOf(status: Step, transport: Transport): SceneSpec {
  switch (status) {
    case 'attente':
      // Pas encore validée : la cagette arrive, étiquette encore vierge (pas de tampon).
      return { id: 'S0', video: 'S1_valide', loop: false, composed: true };
    case 'confirmee':
      return { id: 'S1', video: 'S1_valide', loop: false, composed: true };
    case 'preparation':
      return { id: 'S2', video: 'S2_preparation', loop: false, composed: true };
    case 'expediee':
      if (transport === 'bateau') return { id: 'S3C', video: 'S3C_bateau', loop: true, composed: false };
      if (transport === 'avion') return { id: 'S3B', video: 'S3B_avion', loop: true, composed: false };
      return { id: 'S3A', video: 'S3A_droite', loop: true, composed: false };
    default:
      return { id: 'S4', video: 'S4_livree', loop: true, composed: true };
  }
}

/** Titre d'étape, affiché par l'application (jamais dans l'image). */
export function stepTitle(status: Step, transport: Transport, pro: boolean): string {
  switch (status) {
    case 'attente':
      return pro ? 'Demande en cours' : 'En validation';
    case 'confirmee':
      // Mêmes mots que la ligne d'étapes (« Validée ») pour tous les clients.
      return 'Commande validée';
    case 'preparation':
      return 'En préparation';
    case 'expediee':
      return transport === 'moto' ? 'Votre livreur est en route' : transport === 'bateau' ? 'Votre commande est en mer' : 'Votre commande est en vol';
    case 'livree':
      return 'Commande livrée';
    default:
      return 'Commande annulée';
  }
}

/** Catégories de fruits frais : deux feuilles sont posées sur la cagette. */
const FRESH_FRUIT = new Set(['fruits', 'agrumes', 'exotiques', 'rouges']);
/** Les catégories des pros portent le suffixe « -pro » (« exotiques-pro »). */
export const isFreshFruit = (category: string | undefined, packed: boolean | undefined) => !packed && FRESH_FRUIT.has(String(category ?? '').replace(/-pro$/, ''));

/** Numéro pour WhatsApp (`https://wa.me/<chiffres>`) et pour l'appel (`tel:`). */
export const waLink = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
