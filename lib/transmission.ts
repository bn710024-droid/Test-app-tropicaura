import { isProStage, parseMarks, type ProStage, type StageMark } from './proTrack';
import { TEAM_ENDPOINT } from './config';
import type { Account, Order, ProRequest, StatusId } from './store';

/**
 * Échanges avec la tour de contrôle (`TEAM_ENDPOINT` = `<tour>/api/orders`) :
 * - demandes professionnelles (`type: 'demande_professionnelle'`, version 2) ;
 * - commandes des particuliers (`type: 'commande'`) ;
 * - produits introuvables (`type: 'produit_introuvable'`) ;
 * - suivi des statuts (`GET ?compte=<identifiant du compte>`) ;
 * - position du téléphone pour le livreur au Sénégal (`action: 'position'`).
 * Sans tour configurée, rien n'est envoyé : `transmit` répond « not_connected ».
 */
export const PAYLOAD_VERSION = 2;

/** Programme d'un acheteur pro : une quantité étalée dans le temps (compte obligatoire). */
export type ProgrammeInput = {
  productId: string;
  product: string;
  calibres: string[];
  packaging: string;
  quantity: number;
  unit: 'kg' | 'tonnes' | 'conteneurs';
  start: string;
  end: string | null;
  frequency: 'hebdomadaire' | 'mensuelle' | 'ponctuelle';
  destination: { country: string; place: string };
  details: string;
};

export function buildProgrammePayload(reference: string, programme: ProgrammeInput, account: Account) {
  return {
    version: PAYLOAD_VERSION,
    type: 'programme',
    reference,
    createdAt: new Date().toISOString(),
    country: account.country ?? '',
    customer: {
      accountId: account.id,
      activity: account.activity ?? null,
      company: account.company ?? '',
      contact: account.name ?? '',
      phone: account.phone ?? '',
      email: account.email ?? '',
      whatsapp: account.whatsapp ?? '',
    },
    programme,
  };
}

export function buildRequestPayload(request: ProRequest, account: Account | undefined) {
  return {
    version: PAYLOAD_VERSION,
    type: 'demande_professionnelle',
    reference: request.number,
    createdAt: new Date(request.createdAt).toISOString(),
    incoterm: request.incoterm,
    // Devise des prix pros du compte (groupe de pays) ; jamais convertie.
    currency: request.currency ?? 'EUR',
    lines: request.lines.map((l) => ({
      productId: l.id.split(':')[0],
      product: l.name ?? l.id,
      // Mode de transport de l'offre : 'avion', 'bateau', ou null (offre sans mode).
      mode: l.mode ?? null,
      // Quantité dans l'unité commandée : kilos, ou conteneurs.
      quantity: l.qty,
      unit: l.unit ?? 'kg',
      // Équivalent en kilos, ou null si le poids du conteneur n'est pas défini.
      quantityKg: l.kg ?? (l.unit === 'conteneur' ? null : l.qty),
      // Prix d'une unité commandée, ou null si aucun prix n'était configuré.
      unitPrice: l.priced === false ? null : l.price,
      total: l.priced === false ? null : Math.round(l.qty * l.price * 100) / 100,
    })),
    // Somme des lignes chiffrées uniquement.
    estimatedTotal: request.subtotal,
    unpricedLines: request.unpriced ?? 0,
    customer: {
      accountId: account?.id ?? null,
      activity: account?.activity ?? null,
      company: request.company,
      contact: request.contactName,
      phone: request.phone,
      email: request.email,
      whatsapp: request.whatsapp,
    },
    destination: request.destination,
    note: request.note,
  };
}

/** Ce que la commande doit dire de chaque ligne, figé au moment de la commande. */
export type OrderLineInfo = { unit: 'kg' | 'unit'; noun: [string, string] };

/**
 * Commande d'un particulier, au format attendu par la tour (`POST /api/orders`). Les totaux
 * sont recalculés par la tour ; la devise est celle de la commande (jamais de conversion).
 * Aucun paiement n'est encaissé : `payment` est le moyen choisi, l'équipe pointe l'argent reçu.
 */
export function buildOrderPayload(
  order: Order,
  account: Account | undefined,
  priceCountry: string | null,
  infoOf: (lineId: string) => OrderLineInfo | undefined,
) {
  return {
    version: 1,
    type: 'commande',
    reference: order.number,
    createdAt: new Date(order.createdAt).toISOString(),
    currency: order.currency ?? 'EUR',
    lines: order.lines.map((l) => {
      const info = infoOf(l.id);
      const name = l.name ?? l.id.split(':')[0];
      return {
        productId: l.id,
        product: l.format ? `${name} · ${l.format}` : name,
        quantity: l.qty,
        unit: info?.unit ?? 'kg',
        unitNoun: info?.noun ?? null,
        unitPrice: l.priced === false ? null : l.price,
        ...(l.qtyText ? { quantityText: l.qtyText } : null),
      };
    }),
    transportCost: order.transportCost,
    // Ce que les promotions ont donné : la tour refait le calcul et signale tout écart.
    accountCountry: account?.country || null,
    priceCountry,
    transportOffered: order.transportOffered ?? 0,
    gifts: (order.gifts ?? []).map((g) => g.promoId),
    promotions: order.promotions ?? [],
    payment: order.payment,
    note: order.note,
    address: order.address,
    country: order.country,
    forSelf: order.forSelf !== false,
    ...(order.locationLink ? { locationLink: order.locationLink } : null),
    ...(order.location
      ? {
          location: {
            lat: order.location.latitude,
            lng: order.location.longitude,
            accuracy: order.location.accuracy,
          },
        }
      : null),
    customer: {
      accountId: account?.id ?? null,
      name: order.recipient || account?.name || '',
      email: order.email || account?.email || '',
      phone: order.phone || account?.phone || '',
    },
  };
}

/** Produit introuvable : ce que le client cherchait, envoyé à la tour (Introuvables). */
export function buildMissingPayload(
  product: string,
  account: Account | undefined,
  country: string | null,
) {
  return {
    type: 'produit_introuvable',
    product: product.trim().slice(0, 80),
    country: country ?? '',
    createdAt: new Date().toISOString(),
    customer: {
      accountId: account?.id ?? null,
      name: account?.name ?? '',
      type: account?.type ?? null,
      company: account?.company ?? '',
      email: account?.email ?? '',
      phone: account?.phone ?? '',
      whatsapp: account?.whatsapp ?? '',
    },
  };
}

export type TransmitResult = 'sent' | 'not_connected' | 'failed';

export async function transmit(payload: unknown): Promise<TransmitResult> {
  if (!TEAM_ENDPOINT) return 'not_connected';
  try {
    const response = await fetch(TEAM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Message d'un changement de statut, écrit par la tour (`shared/orders.js`). */
export type TrackNotice = { status: StatusId; at: string; title: string; message: string };

/** Suivi d'une commande ou d'une demande, tel que l'équipe l'a réglé dans la tour. */
export type Tracked = {
  reference: string;
  type: 'commande' | 'demande_professionnelle';
  status: StatusId;
  statusAt: number;
  tracking: boolean;
  stageLabel?: string;
  /** Demande pro : étape réglée par l'équipe, et date de chaque étape franchie. */
  stage?: ProStage;
  marks?: StageMark[];
  notifications: TrackNotice[];
  /** Champs proposés à la tour (livreur, temps d'arrivée, transport, note, avis) : lus s'ils arrivent. */
  follow?: Follow;
};

/**
 * Suivi détaillé, proposé à la tour (site/rapport/suivi/etape-1-lecture.md). Rien n'est affiché
 * tant que la tour ne les publie pas.
 */
export type Follow = {
  courier?: { name: string; phone: string };
  etaMin?: number;
  transport?: 'moto' | 'avion' | 'bateau';
  courierNote?: string;
  /** Vrai : la tour accepte la note au livreur et l'avis. */
  canNote?: boolean;
  review?: { stars: number; comment: string };
};

function followOf(o: Record<string, unknown>): Follow | undefined {
  const out: Follow = {};
  const c = (o.courier && typeof o.courier === 'object' ? o.courier : {}) as Record<string, unknown>;
  if (typeof c.name === 'string' && c.name.trim() && typeof c.phone === 'string' && c.phone.replace(/\D/g, '').length >= 6) {
    out.courier = { name: c.name.trim().slice(0, 60), phone: c.phone.trim().slice(0, 30) };
  }
  const eta = Number(o.etaMin);
  if (Number.isInteger(eta) && eta > 0 && eta <= 240) out.etaMin = eta;
  if (o.transport === 'moto' || o.transport === 'avion' || o.transport === 'bateau') out.transport = o.transport;
  if (typeof o.courierNote === 'string') out.courierNote = o.courierNote.slice(0, 200);
  if (o.canNote === true) out.canNote = true;
  const r = (o.review && typeof o.review === 'object' ? o.review : {}) as Record<string, unknown>;
  const stars = Number(r.stars);
  if (Number.isInteger(stars) && stars >= 1 && stars <= 5) {
    out.review = { stars, comment: typeof r.comment === 'string' ? r.comment.slice(0, 300) : '' };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Note au livreur (avant « en route ») : seulement si la tour l'accepte (`canNote`). */
export async function sendCourierNote(accountId: string, reference: string, text: string) {
  if (!TEAM_ENDPOINT) return false;
  try {
    const r = await fetch(TEAM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'note-livreur', compte: accountId, reference, texte: text.slice(0, 200) }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Demande pro : numéro WhatsApp corrigé par l'acheteur. Vrai : l'équipe a le nouveau numéro. */
export async function sendProContact(accountId: string, reference: string, whatsapp: string) {
  if (!TEAM_ENDPOINT) return false;
  try {
    const r = await fetch(TEAM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'contact-pro', compte: accountId, reference, whatsapp: whatsapp.slice(0, 40) }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** Avis après livraison : une seule fois par commande, seulement si la tour l'accepte. */
export async function sendReview(accountId: string, reference: string, stars: number, comment: string) {
  if (!TEAM_ENDPOINT) return false;
  try {
    const r = await fetch(TEAM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'avis-livreur', compte: accountId, reference, etoiles: stars, commentaire: comment.slice(0, 300) }),
    });
    return r.ok;
  } catch {
    return false;
  }
}

const STATUSES: StatusId[] = ['attente', 'confirmee', 'preparation', 'expediee', 'livree', 'annulee'];
const isStatus = (s: unknown): s is StatusId => STATUSES.includes(s as StatusId);

function parseTracked(raw: unknown): Tracked | null {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const at = new Date(String(o.statusAt ?? '')).getTime();
  if (typeof o.reference !== 'string' || !isStatus(o.status) || !Number.isFinite(at)) return null;
  const notifications = (Array.isArray(o.notifications) ? o.notifications : [])
    .map((n) => (n && typeof n === 'object' ? (n as Record<string, unknown>) : {}))
    .filter((n) => isStatus(n.status) && typeof n.title === 'string')
    .map((n) => ({
      status: n.status as StatusId,
      at: String(n.at ?? ''),
      title: String(n.title),
      message: typeof n.message === 'string' ? n.message : '',
    }));
  return {
    reference: o.reference,
    type: o.type === 'demande_professionnelle' ? 'demande_professionnelle' : 'commande',
    status: o.status,
    statusAt: at,
    tracking: o.tracking === true,
    ...(typeof o.stageLabel === 'string' ? { stageLabel: o.stageLabel } : null),
    ...(isProStage(o.stage) ? { stage: o.stage, marks: parseMarks(o.history) } : null),
    notifications,
    ...(followOf(o) ? { follow: followOf(o) } : null),
  };
}

/**
 * Statuts des commandes et demandes du compte. `null` : pas de tour, réseau indisponible ou
 * réponse illisible — l'application garde alors ce qu'elle savait.
 */
export async function fetchTracking(accountId: string): Promise<Tracked[] | null> {
  if (!TEAM_ENDPOINT || accountId.length < 6) return null;
  try {
    const response = await fetch(`${TEAM_ENDPOINT}?compte=${encodeURIComponent(accountId)}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { orders?: unknown };
    if (!Array.isArray(body.orders)) return null;
    return body.orders.map(parseTracked).filter((t): t is Tracked => !!t);
  } catch {
    return null;
  }
}

/** Position du téléphone pour le livreur (Sénégal), tant que la commande est suivie. */
export async function sendPosition(
  accountId: string,
  reference: string,
  spot: { latitude: number; longitude: number; accuracy: number | null },
): Promise<boolean> {
  if (!TEAM_ENDPOINT) return false;
  try {
    const response = await fetch(TEAM_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'position',
        compte: accountId,
        reference,
        lat: spot.latitude,
        lng: spot.longitude,
        accuracy: spot.accuracy,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
