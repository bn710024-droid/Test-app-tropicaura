import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CatalogSpace } from './config';
import { isLang, type Lang } from './i18n/langs';
import { boxesOf } from './boxes';
import { campaignActive } from './format';
import { turnOff } from './push';
import { AppState } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import {
  Shelf,
  Space,
  allProducts,
  docCampaigns,
  retailSpace,
  shelvesOf,
  wholesaleSpace,
  productIdOf,
} from './catalog/build';
import { forCountry } from './catalog/schema';
import type { CatalogDocument, CatalogScenes, ProductRequestMessage, QuantityRules } from './catalog/schema';
import {
  CatalogOrigin,
  START_CATALOG,
  cachedCatalog,
  catalogConnected,
  watchCatalog,
} from './catalog/source';
import { countryName, isCountry, transportZone, type TransportFees } from './countries';
import { PAYMENTS } from './data';
import type { Campaign, Product } from './data';
import { promoGains, type Promo, type PromoProgress } from './promotions';
import { discounted, progressOf, relevantPromos, usePromoClock } from './promos';
import { coordsIfAllowed, deviceCountry } from './locate';
import {
  contentsText,
  euro,
  formatAddressForTeam,
  kgEquivalent,
  maxQty,
  minQty,
  money,
  qtyLabel,
  round2,
} from './format';
import { isEmail, normEmail, phoneDigits, tidyPhone } from './identity';
import type { ProStage, StageMark } from './proTrack';
import { tNow, useT } from './i18n';
import { localizeCatalog } from './catalog/localize';
import {
  TrackNotice,
  Tracked,
  TransmitResult,
  buildMissingPayload,
  buildOrderPayload,
  buildRequestPayload,
  buildProgrammePayload,
  type ProgrammeInput,
  fetchTracking,
  type Follow,
  sendPosition,
  transmit,
} from './transmission';
import { PhotoPost, fetchPhotoPosts, postsFor } from './posts';
import { readFeed, saveFeed } from './feedCache';
import { setTowerReachable } from './suivi/online';
import { buildCartPayload, useCartSync, type CartTime } from './cartSync';
import { currencyOf } from './zones';
import { REFRESH_MS, RETRY_MS, TEAM_ENDPOINT } from './config';
import {
  DEMO_VIDEOS,
  TeamVideo,
  fetchTeamVideos,
  reportComment,
  reportLike,
  reportView,
  sendReactions,
  videosFor,
} from './videos';

// ───────────── Stockage
// Tout est enregistré sur l'appareil (pas de serveur) : la liste des comptes et la session
// d'un côté, les données de chaque compte de l'autre.
const AUTH_KEY = 'primeur:auth:v1';
/** Préchargement des photos de la tour : après l'ouverture de l'application. */
const PREFETCH_DELAY_MS = 4000;
const dataKey = (accountId: string) => `primeur:data:v1:${accountId}`;
/** Données d'avant la création des comptes : reprises par le premier compte créé. */
const LEGACY_KEY = 'primeur:v1';

export type TabId = 'home' | 'videos' | 'cart' | 'requests' | 'orders' | 'profile';

// ───────────── Comptes
export type AccountType = 'particulier' | 'pro';
export type Activity = 'grossiste' | 'importateur' | 'autre';

export type Account = {
  id: string;
  type: AccountType;
  name: string;
  email: string;
  phone: string;
  whatsapp: string;
  company: string;
  activity: Activity | null;
  /** Pays du client (ISO 3166-1), obligatoire à l'inscription : pilote les offres et la
   * visibilité des produits. Vide pour les comptes créés avant ce champ. */
  country: string;
  /** Langue choisie à l'inscription (modifiable dans le Profil). Absente des comptes d'avant. */
  lang?: Lang;
  createdAt: number;
  /**
   * Secret du compte (64 caractères hexadécimaux), créé sur l'appareil : il accompagne le panier
   * envoyé à la tour, qui refuse un envoi sans lui. Absent des comptes d'avant : créé au démarrage.
   */
  secret?: string;
};

export type NewAccount = Omit<Account, 'id' | 'createdAt' | 'secret'>;

type Auth = { accounts: Account[]; sessionId: string | null };

export const ACTIVITY_LABEL: Record<Activity, string> = {
  grossiste: 'Grossiste',
  importateur: 'Importateur',
  autre: 'Autre professionnel',
};

// ───────────── Commandes
export type Address = {
  id: string;
  /** Nom du destinataire. */
  name: string;
  line: string;
  line2: string;
  postal: string;
  city: string;
  region: string;
  /** Code ISO 3166-1 à deux lettres. */
  country: string;
};

export type NewAddress = Omit<Address, 'id'>;

/** Où écrire au client : confirmation, validation, suivi. */
export type Contact = { email: string; phone: string };

export type OrderLine = {
  id: string;
  qty: number;
  /** Prix d'une unité commandée au moment de la commande (0 si `priced` est faux). */
  price: number;
  /** Emballage choisi au moment de la commande (« Sachet », « Pot »). */
  format?: string;
  /** Prix normal, si une promotion l'a baissé au moment de la commande. */
  was?: number;
  /** Quantité en clair, figée à la commande : « 2 pots (10 kg) », « 500 g ». */
  qtyText?: string;
  // ── Demandes professionnelles : ce qui a été demandé, figé au moment de l'envoi.
  name?: string;
  mode?: 'avion' | 'bateau' | null;
  /** Unité de `qty` : kilos, ou conteneurs. */
  unit?: 'kg' | 'conteneur';
  /** Équivalent en kilos, quand il est connu. */
  kg?: number | null;
  /** Faux : le prix n'était pas défini, la ligne n'entre pas dans l'estimation. */
  priced?: boolean;
};

export type StatusId = 'attente' | 'confirmee' | 'preparation' | 'expediee' | 'livree' | 'annulee';

const FLOW: StatusId[] = ['attente', 'confirmee', 'preparation', 'expediee', 'livree'];

/**
 * Position partagée par le client POUR LE LIVREUR (Sénégal), après son accord explicite.
 * Elle est enregistrée avec la commande ; sa transmission à l'équipe puis au livreur
 * n'est pas encore connectée (aucun serveur) — c'est un point restant.
 */
export type OrderLocation = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  at: number;
};

/** Commande d'un particulier, payée à la confirmation. */
export type Order = {
  id: string;
  number: string;
  createdAt: number;
  lines: OrderLine[];
  subtotal: number;
  /** Vrai : nous expédions. Faux : le client organise lui-même son transport. */
  transport: boolean;
  transportCost: number;
  /** Transport offert par une promotion : ce qu'il aurait coûté (`transportCost` vaut alors 0). */
  transportOffered?: number;
  /** Cadeaux gagnés, et promotions appliquées (vérifiés par la tour à la réception). */
  gifts?: { promoId: string; name: string; qty: number }[];
  promotions?: string[];
  total: number;
  recipient: string;
  address: string;
  country: string;
  email: string;
  phone: string;
  payment: string;
  note: string;
  /** Position partagée pour le livreur, si le client l'a acceptée. */
  location?: OrderLocation | null;
  /** Devise du montant de la commande (défaut EUR) ; jamais de conversion calculée. */
  currency?: string;
  /** Faux : commande validée pour un proche (adresse et téléphone du proche). */
  forSelf?: boolean;
  /** Lien de localisation du proche (ex. Google Maps), s'il a été fourni. */
  locationLink?: string;
  status: StatusId;
  statusAt: number;
  /**
   * Faux : pas encore reçue par la tour de contrôle (renvoyée à l'ouverture, toutes les 60 s et
   * au retour au premier plan). Absent : commande passée sans tour configurée, jamais envoyée.
   */
  transmitted?: boolean;
  /** Messages de suivi publiés par la tour, un par changement de statut. */
  notifications?: TrackNotice[];
  /** Suivi détaillé publié par la tour (livreur, temps d'arrivée, transport, note, avis). */
  follow?: Follow;
};

export type Incoterm = 'EXW' | 'FOB';

/** Demande d'un professionnel : aucune somme n'est payée dans l'application. */
export type ProRequest = {
  id: string;
  number: string;
  createdAt: number;
  /** Quantités en kilos, prix au kilo selon l'incoterm choisi. */
  lines: OrderLine[];
  incoterm: Incoterm;
  /** Estimation : somme des lignes dont le prix est défini. */
  subtotal: number;
  /** Nombre de lignes sans prix défini, donc hors estimation. */
  unpriced?: number;
  company: string;
  contactName: string;
  email: string;
  phone: string;
  whatsapp: string;
  destination: string;
  note: string;
  status: StatusId;
  statusAt: number;
  /** Date de prise en charge par l'équipe : la demande passe alors dans « Commandes ». */
  takenAt: number | null;
  /** Vrai une fois la demande reçue par la tour de contrôle. */
  transmitted: boolean;
  /** Étape en clair réglée par l'équipe (« Contacté », « Contrat conclu »…). */
  stageLabel?: string;
  /** Étape réglée par l'équipe, et date de chaque étape franchie (publiées par la tour). */
  stage?: ProStage;
  marks?: StageMark[];
  /** Devise de la demande : celle du groupe de pays du compte (€, $, F CFA). Défaut : EUR. */
  currency?: string;
  /** Messages de suivi publiés par la tour. */
  notifications?: TrackNotice[];
  follow?: Follow;
};

export type VideoComment = { id: string; text: string; at: number };

type Persisted = {
  favorites: string[];
  cart: Record<string, number>;
  /** Date d'ajout et de dernière modification de chaque ligne du panier (ISO). */
  cartTimes: Record<string, CartTime>;
  /** Dernière modification du panier (ligne ajoutée, changée, retirée, panier vidé). */
  cartAt: string;
  /** Conditionnement retenu par produit : identifiant du produit → identifiant du format. */
  formats: Record<string, string>;
  orders: Order[];
  requests: ProRequest[];
  addresses: Address[];
  addressId: string;
  contact: Contact;
  incoterm: Incoterm;
  /** Vidéos de l'équipe déjà regardées par ce compte. */
  watched: string[];
  /** Vidéos aimées, et commentaires écrits par ce compte (enregistrés sur l'appareil). */
  likes: string[];
  comments: Record<string, VideoComment[]>;
};

const EMPTY: Persisted = {
  favorites: [],
  cart: {},
  cartTimes: {},
  cartAt: '',
  formats: {},
  orders: [],
  requests: [],
  addresses: [],
  addressId: '',
  contact: { email: '', phone: '' },
  incoterm: 'EXW',
  watched: [],
  likes: [],
  comments: {},
};

// ───────────── Catalogue selon l'espace

/** Grossistes et importateurs commandent par avion ou par bateau, avec les règles de ces modes. */
const usesModesFor = (account: Pick<Account, 'type' | 'activity'>) =>
  account.type === 'pro' &&
  (account.activity === 'grossiste' || account.activity === 'importateur');

function spaceFor(
  doc: CatalogDocument,
  account: (Pick<Account, 'type' | 'activity'> & { country?: string }) | null,
  incoterm: Incoterm,
  country: string | null,
): Space {
  // Prix par pays (`countryPrices` publiés par la tour) : chaque client voit le prix de son pays.
  const local = forCountry(doc, country);
  // Particuliers : la zone (devise, emballages proposés) est celle du pays du COMPTE.
  if (account?.type !== 'pro') return retailSpace(local, country, account?.country || null);
  // Pros : offres et devise du groupe du pays du COMPTE (Europe €, Amérique du Nord $, Afrique F CFA…).
  return wholesaleSpace(local, incoterm, usesModesFor(account), country, account.country || country);
}

/**
 * Nouveau contenu du panier : chaque ligne garde sa date d'ajout ; une ligne ajoutée ou dont la
 * quantité change est datée de maintenant, comme le panier lui-même.
 */
function withCart(d: Persisted, cart: Record<string, number>): Persisted {
  const now = new Date().toISOString();
  let changed = Object.keys(cart).length !== Object.keys(d.cart).length;
  const cartTimes: Record<string, CartTime> = {};
  for (const [id, qty] of Object.entries(cart)) {
    const before = d.cartTimes[id];
    if (!before || d.cart[id] === undefined) {
      cartTimes[id] = { addedAt: now, updatedAt: now };
      changed = true;
    } else if (d.cart[id] !== qty) {
      cartTimes[id] = { addedAt: before.addedAt, updatedAt: now };
      changed = true;
    } else {
      cartTimes[id] = before;
    }
  }
  return { ...d, cart, cartTimes, cartAt: changed ? now : d.cartAt };
}

/** Ramène une quantité dans les bornes de la ligne (minimum, maximum, palier). */
function clampQty(p: Product | undefined, qty: number) {
  if (!p || p.offers || !(qty > 0)) return 0;
  let q = p.pro ? Math.round(qty) : round2(qty);
  if (p.strictStep) q = Math.round(q / p.step) * p.step;
  return Math.max(p.min ?? 0, Math.min(q, maxQty(p)));
}

const isStatus = (s: unknown): s is StatusId =>
  typeof s === 'string' && (FLOW as string[]).concat('annulee').includes(s);

/** Remet d'équerre des données lues sur l'appareil (y compris celles d'anciennes versions). */
function sanitize(
  raw: unknown,
  account: Pick<Account, 'type' | 'activity'> & { country?: string },
  doc: CatalogDocument,
): Persisted {
  const saved = (raw && typeof raw === 'object' ? raw : {}) as Partial<Persisted>;
  const incoterm: Incoterm = saved.incoterm === 'FOB' ? 'FOB' : 'EXW';
  // Pays du client : son adresse enregistrée, sinon le pays de l'appareil (fuseau/langue,
  // sans autorisation). Sert aux règles de visibilité des produits par pays.
  const savedAddresses = (Array.isArray(saved.addresses) ? saved.addresses : []).filter(
    (a) => a && isCountry(a.country) && !!a.line,
  );
  const savedAddressId = typeof saved.addressId === 'string' ? saved.addressId : '';
  const country =
    (savedAddresses.find((a) => a.id === savedAddressId) ?? savedAddresses[0])?.country ??
    deviceCountry();
  const { byId } = spaceFor(doc, account, incoterm, country);

  const cart: Record<string, number> = {};
  Object.entries(saved.cart ?? {}).forEach(([key, q]) => {
    // Un produit désormais proposé par avion ou par bateau : la ligne rejoint sa première offre.
    const id = byId[key]?.offers?.[0]?.id ?? key;
    const qty = typeof q === 'number' ? clampQty(byId[id], q) : 0;
    if (qty > 0 && !cart[id]) cart[id] = qty;
  });

  // Horodatage des lignes : gardé s'il est lisible ; sinon (panier d'avant cette version), maintenant.
  const nowIso = new Date().toISOString();
  const isIso = (v: unknown): v is string => typeof v === 'string' && Number.isFinite(Date.parse(v));
  const savedTimes = (saved.cartTimes && typeof saved.cartTimes === 'object' ? saved.cartTimes : {}) as Record<string, Partial<CartTime>>;
  const cartTimes: Record<string, CartTime> = Object.fromEntries(
    Object.keys(cart).map((id) => {
      const t = savedTimes[id];
      return [id, { addedAt: isIso(t?.addedAt) ? t.addedAt : nowIso, updatedAt: isIso(t?.updatedAt) ? t.updatedAt : nowIso }];
    }),
  );

  const orders = (Array.isArray(saved.orders) ? saved.orders : [])
    .filter((o) => o && o.id)
    .map((o: Order & { delivery?: number }): Order => ({
      id: o.id,
      number: o.number,
      createdAt: o.createdAt,
      lines: o.lines ?? [],
      subtotal: o.subtotal ?? 0,
      currency: typeof o.currency === 'string' && o.currency ? o.currency : 'EUR',
      transport: typeof o.transport === 'boolean' ? o.transport : true,
      transportCost: o.transportCost ?? o.delivery ?? 0,
      total: o.total ?? 0,
      recipient: o.recipient ?? '',
      address: o.address ?? '',
      country: o.country ?? '',
      email: o.email ?? '',
      phone: o.phone ?? '',
      payment: o.payment ?? '',
      note: o.note ?? '',
      location: o.location ?? null,
      forSelf: typeof o.forSelf === 'boolean' ? o.forSelf : true,
      locationLink: o.locationLink ?? '',
      // Les commandes d'avant le suivi par étapes sont considérées comme terminées.
      status: isStatus(o.status) ? o.status : 'livree',
      statusAt: o.statusAt ?? o.createdAt,
      ...(typeof o.transmitted === 'boolean' ? { transmitted: o.transmitted } : null),
      ...(Array.isArray(o.notifications) ? { notifications: o.notifications } : null),
      ...(o.follow && typeof o.follow === 'object' ? { follow: o.follow } : null),
    }));

  // Un conditionnement inconnu du catalogue (ou d'un autre espace) est simplement écarté.
  const formats: Record<string, string> = {};
  Object.entries(saved.formats ?? {}).forEach(([pid, fid]) => {
    if (typeof fid !== 'string') return;
    if (byId[pid]?.formats?.some((f) => f.id === fid)) formats[pid] = fid;
  });

  return {
    favorites: (Array.isArray(saved.favorites) ? saved.favorites : []).filter((id) => byId[id]),
    cart,
    cartTimes,
    cartAt: isIso(saved.cartAt) ? saved.cartAt : Object.keys(cart).length > 0 ? nowIso : '',
    formats,
    orders,
    requests: (Array.isArray(saved.requests) ? saved.requests : []).filter(
      (r) => r && r.id && isStatus(r.status),
    ),
    // Les adresses d'avant l'ouverture à l'international n'ont pas de pays : on les écarte.
    addresses: savedAddresses,
    addressId: savedAddressId,
    contact: { ...EMPTY.contact, ...saved.contact },
    incoterm,
    watched: (Array.isArray(saved.watched) ? saved.watched : []).filter(
      (id) => typeof id === 'string',
    ),
    likes: (Array.isArray(saved.likes) ? saved.likes : []).filter((id) => typeof id === 'string'),
    comments:
      saved.comments && typeof saved.comments === 'object' && !Array.isArray(saved.comments)
        ? Object.fromEntries(
            Object.entries(saved.comments).map(([id, list]) => [
              id,
              (Array.isArray(list) ? list : []).filter((c) => c && typeof c.text === 'string'),
            ]),
          )
        : {},
  };
}

/**
 * Référence lisible d'une commande ou d'une demande : 6 caractères sans ambiguïté (ni O/0 ni
 * I/1). Les 4 chiffres d'avant pouvaient se répéter d'un client à l'autre.
 */
function referenceCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join('');
}

/**
 * Statuts relus dans la tour : ils remplacent ceux de l'appareil (statut, date, messages). Rien
 * ne change si la tour n'a rien de nouveau (aucune écriture inutile).
 */
function applyTracking(prev: Persisted, tracked: Tracked[]): Persisted {
  const byRef = new Map(tracked.map((t) => [`${t.type}:${t.reference}`, t]));
  const same = (a?: TrackNotice[], b?: TrackNotice[]) =>
    (a?.length ?? 0) === (b?.length ?? 0) && JSON.stringify(a ?? []) === JSON.stringify(b ?? []);
  let changed = false;
  const orders = prev.orders.map((o) => {
    const t = byRef.get(`commande:${o.number}`);
    if (!t) return o;
    const sameFollow = JSON.stringify(o.follow ?? null) === JSON.stringify(t.follow ?? null);
    if (o.status === t.status && o.statusAt === t.statusAt && same(o.notifications, t.notifications) && sameFollow && o.transmitted !== false) {
      return o;
    }
    changed = true;
    return { ...o, status: t.status, statusAt: t.statusAt, notifications: t.notifications, follow: t.follow, transmitted: true };
  });
  const requests = prev.requests.map((r) => {
    const t = byRef.get(`demande_professionnelle:${r.number}`);
    // Une demande annulée par le client n'est pas transmise : elle reste annulée ici.
    if (!t || r.status === 'annulee') return r;
    if (r.status === t.status && r.statusAt === t.statusAt && r.stageLabel === t.stageLabel && r.stage === t.stage && same(r.notifications, t.notifications) && JSON.stringify(r.follow ?? null) === JSON.stringify(t.follow ?? null)) {
      return r;
    }
    changed = true;
    return {
      ...r,
      status: t.status,
      statusAt: t.statusAt,
      transmitted: true,
      ...(t.stageLabel ? { stageLabel: t.stageLabel } : null),
      ...(t.stage ? { stage: t.stage, marks: t.marks } : null),
      notifications: t.notifications,
      follow: t.follow,
      // Prise en charge par l'équipe : la demande passe dans « Commandes » dès qu'elle est confirmée.
      takenAt: r.takenAt ?? (t.status !== 'attente' ? t.statusAt : null),
    };
  });
  return changed ? { ...prev, orders, requests } : prev;
}

/**
 * Identifiant d'un nouveau compte : l'heure de création (tri) suivie de 128 bits aléatoires. Il
 * donne accès au suivi des commandes (`?compte=` dans la tour) : il ne doit pas se deviner.
 */
function randomHex(size: number) {
  const bytes = new Uint8Array(size);
  const random = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (random?.getRandomValues) random.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function newAccountId(now: number) {
  return `c${now.toString(36)}${randomHex(16)}`;
}

/** Secret du compte : 256 bits aléatoires. */
const newSecret = () => randomHex(32);
const hasSecret = (a: Partial<Account>) => typeof a.secret === 'string' && /^[0-9a-f]{64}$/.test(a.secret);

const matches = (a: Account, identifier: string) => {
  const id = identifier.trim();
  if (!id) return false;
  if (isEmail(id)) return !!a.email && a.email === normEmail(id);
  const digits = phoneDigits(id);
  return digits.length >= 8 && !!a.phone && phoneDigits(a.phone) === digits;
};

type Result = { ok: true; notice?: string } | { ok: false; error: string };

type Store = Persisted & {
  hydrated: boolean;
  /** Compte connecté, ou null : l'application affiche alors l'inscription. */
  account: Account | null;
  isPro: boolean;
  /** Photos des pages et du suivi réglées dans la tour (`null` : celles de l'application). */
  scenes: CatalogScenes | null;
  signUp: (input: NewAccount) => Result;
  signIn: (identifier: string) => Promise<Result>;
  signOut: () => void;
  deleteAccount: () => void;
  updateAccount: (patch: Partial<NewAccount>) => Result;

  setTab: (t: TabId) => void;

  /** Produits visibles dans l'espace du compte : prix particuliers, ou prix de gros. */
  catalog: Product[];
  /** Produits et lignes commandables de l'espace, par identifiant. */
  byId: Record<string, Product>;
  /** Tous les produits du catalogue, pour afficher un nom ou une photo quel que soit l'espace. */
  baseById: Record<string, Product>;
  /** Vrai pour les grossistes et importateurs : offres par avion et par bateau. */
  usesModes: boolean;
  /** D'où vient le catalogue : exemple embarqué (aujourd'hui), base de contrôle, ou copie. */
  catalogOrigin: CatalogOrigin;
  /** Vrai tant que le catalogue affiché est fait de données d'exemple. */
  catalogExample: boolean;
  /** Règles de quantité des professionnels, lues dans le catalogue. */
  rules: QuantityRules;
  /** Pays retenu pour la visibilité des produits : adresse de livraison, sinon appareil. */
  clientCountry: string | null;
  /** Livraison GP réellement configurée (pays + modalités) ; vide : rien de convenu. */
  delivery: { gp: { country: string; options: ('domicile' | 'aéroport')[] }[] };
  /** Annonces publiées par la base de contrôle (le filtrage par diffusion est à l'affichage). */
  campaigns: Campaign[];
  /** Promotions en cours qui concernent ce client (pays, devise) ; toujours vide pour un pro. */
  promotions: Promo[];
  /** Avancement du panier vers un cadeau ou la livraison offerte. */
  promoProgress: (o?: { destination?: string | null; currency?: string; lineIds?: string[] }) => PromoProgress[];
  /** Rayons de l'accueil : publiés par la tour (nom, ordre, image), sinon ceux de l'application. */
  shelves: Shelf[];
  /**
   * Message « Produit introuvable » réglé dans la tour ; `null` : rien n'est proposé (tour non
   * configurée, message absent ou désactivé par l'équipe).
   */
  productRequest: ProductRequestMessage | null;
  /** Envoie à la tour le produit que le client n'a pas trouvé. */
  requestProduct: (product: string) => Promise<TransmitResult>;
  /** Moyens de paiement : publiés par la tour, sinon ceux de l'application. Aucun n'est encaissé. */
  payments: readonly { id: string; title: string; detail: string; icon: string }[];
  /** Forfaits de transport publiés par la tour ; `null` : barème de l'application. */
  transportFees: TransportFees | null;
  /** Devise des particuliers : celle de la zone du pays du compte (F CFA, €, $). */
  clientCurrency: string;
  setIncoterm: (i: Incoterm) => void;

  toggleFavorite: (id: string) => boolean;
  /** Conditionnements retenus, par produit. */
  formats: Record<string, string>;
  /** Retient (ou oublie, avec `null`) le conditionnement choisi pour un produit. */
  setFormat: (productId: string, formatId: string | null) => void;
  setQty: (id: string, qty: number) => void;
  addToCart: (id: string, qty: number) => void;
  /** Ajoute la quantité de départ (ou un palier de plus) ; renvoie ce qui a été ajouté. */
  addStep: (id: string) => { product: Product; qty: number } | null;
  cartLines: { id: string; qty: number }[];
  cartCount: number;
  /** Somme des lignes en euros dont le prix est défini. */
  subtotal: number;
  /** Totaux par devise : on n'additionne jamais des montants de devises différentes. */
  totalsByCurrency: { currency: string; amount: number }[];
  /** Nombre de lignes dont le prix n'est pas défini (elles n'entrent pas dans `subtotal`). */
  unpriced: number;

  /** Adresse sélectionnée, ou undefined tant que le client n'en a saisi aucune. */
  address: Address | undefined;
  selectAddress: (id: string) => void;
  addAddress: (address: NewAddress) => void;

  placeOrder: (o: {
    transport: boolean;
    payment: string;
    note: string;
    contact: Contact;
    location?: OrderLocation | null;
    forSelf?: boolean;
    locationLink?: string;
    /** Faux : commande pour un proche, son numéro n'écrase pas celui du client. */
    saveContact?: boolean;
    /** Pays de livraison sans adresse enregistrée (celui du compte). */
    country?: string;
    /** Panier en plusieurs devises : seules ces lignes partent ; les autres restent au panier. */
    lineIds?: string[];
  }) => Order;
  placeRequest: (r: {
    company: string;
    contactName: string;
    email: string;
    phone: string;
    whatsapp: string;
    destination: string;
    note: string;
  }) => ProRequest;
  /** Programme d'un acheteur pro (compte obligatoire) : envoyé à la tour, suivi dans Programmes. */
  sendProgramme: (input: ProgrammeInput) => Promise<{ ok: boolean; reference: string; message: string }>;
  cancelRequest: (id: string) => void;
  /** Numéro WhatsApp corrigé : dans la demande, et dans le compte pour les suivantes. */
  setRequestWhatsapp: (id: string, whatsapp: string) => void;
  /** Outils de test : simulent l'étape suivante, à la place de l'équipe. */
  advanceOrder: (id: string) => StatusId | null;
  advanceRequest: (id: string) => StatusId | null;
  reorder: (lines: OrderLine[]) => void;

  /** Vidéos de l'équipe visibles par ce compte, de la plus récente à la plus ancienne. */
  videos: TeamVideo[];
  /** Publications photo de l'équipe pour ce type de compte (Vidéos › Photos). */
  posts: PhotoPost[];
  /** Nombre de vidéos pas encore regardées : c'est le compteur de l'onglet Vidéos. */
  newVideoCount: number;
  markWatched: (id: string) => void;
  /** J'aime et commentaires : enregistrés sur l'appareil, pas encore transmis à l'équipe. */
  toggleLike: (id: string) => boolean;
  addComment: (videoId: string, text: string) => void;
  removeComment: (videoId: string, commentId: string) => void;
};

const Ctx = createContext<Store | null>(null);
// Onglet affiché : à part du reste, pour qu'un changement d'onglet ne redessine que ce qui
// en dépend (barre du bas, pages), pas chaque écran et chaque carte de l'application.
const TabCtx = createContext<TabId>('home');

const nextStatus = (s: StatusId): StatusId | null => {
  const i = FLOW.indexOf(s);
  return i >= 0 && i < FLOW.length - 1 ? FLOW[i + 1] : null;
};

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<Auth>({ accounts: [], sessionId: null });
  // Les données et le compte auquel elles appartiennent changent toujours ensemble.
  const [box, setBox] = useState<{ id: string; data: Persisted } | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [tab, setTabState] = useState<TabId>('home');
  const legacy = useRef<unknown>(null);
  // Publications de l'équipe : exemples embarqués, remplacés par les vraies dès que l'outil
  // de publication est connecté.
  const [published, setPublished] = useState<TeamVideo[]>(DEMO_VIDEOS);
  const [photoPosts, setPhotoPosts] = useState<PhotoPost[]>([]);
  // Espace des publications (vidéos, photos) : celui du compte, posé avec le catalogue plus bas.
  const [pubSpace, setPubSpace] = useState<CatalogSpace>('b2c');
  // Publications photo : relues comme les vidéos ; remplacées seulement si elles ont changé.
  useEffect(() => {
    let alive = true;
    let last = '';
    // Dernière liste gardée sur l'appareil : affichée tout de suite, avant la réponse du réseau.
    readFeed<PhotoPost>('photos', pubSpace).then((kept) => {
      if (!alive || !kept || last) return;
      setPhotoPosts(kept);
    });
    const load = () =>
      fetchPhotoPosts(pubSpace).then((list) => {
        if (!alive || !list) return;
        const text = JSON.stringify(list);
        if (text === last) return;
        last = text;
        setPhotoPosts(list);
        saveFeed('photos', pubSpace, text);
      });
    load();
    const timer = setInterval(load, REFRESH_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [pubSpace]);
  // Relues comme le catalogue (toutes les REFRESH_MS et au retour au premier plan) : une vidéo
  // publiée dans la tour apparaît sans recharger. La liste n'est remplacée que si elle a changé.
  useEffect(() => {
    let alive = true;
    let last = '';
    // Dernière liste gardée sur l'appareil : affichée tout de suite, avant la réponse du réseau.
    readFeed<TeamVideo>('videos', pubSpace).then((kept) => {
      if (!alive || !kept || last) return;
      setPublished(kept);
    });
    const load = () =>
      fetchTeamVideos(pubSpace).then((list) => {
        if (!alive || !list) return;
        const text = JSON.stringify(list);
        if (text === last) return;
        last = text;
        setPublished(list);
        saveFeed('videos', pubSpace, text);
      });
    load();
    const timer = setInterval(load, REFRESH_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [pubSpace]);

  const account = useMemo(
    () => (box ? (auth.accounts.find((a) => a.id === box.id) ?? null) : null),
    [auth.accounts, box],
  );
  const isPro = account?.type === 'pro';
  const data = box?.data ?? EMPTY;

  // Catalogue : celui de la tour de contrôle quand elle est configurée (relu à l'ouverture,
  // toutes les 60 s et au retour au premier plan, voir lib/catalog/source.ts), sinon l'exemple
  // embarqué.
  const [cat, setCat] = useState(START_CATALOG);
  const catRef = useRef(cat);
  catRef.current = cat;
  // Deux catalogues : celui des pros pour un compte pro, sinon celui des particuliers.
  const catSpace: CatalogSpace = account?.type === 'pro' ? 'b2b' : 'b2c';
  useEffect(() => {
    // Changement d'espace : le catalogue de l'autre espace ne reste pas affiché un instant.
    setCat((c) => (c.doc.space && c.doc.space !== catSpace ? START_CATALOG : c));
    setPubSpace(catSpace);
    return watchCatalog(setCat, catSpace);
  }, [catSpace]);
  // Catalogue dans la langue du client (traductions de produits saisies dans la tour).
  const { lang, setLang } = useT();
  const ldoc = useMemo(() => localizeCatalog(cat.doc, lang), [cat.doc, lang]);
  /** Nom d'un produit pour l'équipe (commandes envoyées à la tour) : toujours celui de la tour, en français. */
  const teamName = (id: string, shown: string) => catRef.current.doc.products.find((x) => x.id === productIdOf(id))?.name ?? shown;

  const accountType = account?.type ?? null;
  const accountCountry = account?.country ?? '';
  // Devise des particuliers : celle de la zone du pays du compte (F CFA, €, $).
  const clientCurrency = useMemo(() => currencyOf(accountCountry, ldoc.zones), [accountCountry, ldoc]);
  const activity = account?.activity ?? null;
  const usesModes = !!account && usesModesFor(account);
  // Pays du client, dans tous les parcours : l'adresse de livraison le cas échéant, sinon
  // le pays obligatoire saisi à l'inscription, sinon le pays de l'appareil (sans autorisation).
  const clientCountry = useMemo(() => {
    const adr = data.addresses.find((a) => a.id === data.addressId) ?? data.addresses[0];
    const fromAccount = account && isCountry(account.country) ? account.country : null;
    return adr?.country ?? fromAccount ?? deviceCountry();
  }, [data.addresses, data.addressId, account]);
  const clientCountryRef = useRef(clientCountry);
  clientCountryRef.current = clientCountry;
  const space = useMemo(
    () =>
      spaceFor(
        ldoc,
        accountType ? { type: accountType, activity, country: accountCountry } : null,
        data.incoterm,
        clientCountry,
      ),
    [ldoc, accountType, activity, accountCountry, data.incoterm, clientCountry],
  );
  // Promotions : prix remisés appliqués ici, une fois pour toutes ; le panier, les totaux et la
  // commande les reprennent sans rien recalculer.
  const livePromos = useMemo(() => (isPro ? [] : (ldoc.promotions ?? [])), [isPro, ldoc]);
  const promoNow = usePromoClock(livePromos);
  const promoCountry = accountCountry || null;
  const priced = useMemo(() => discounted(space, livePromos, promoCountry, promoNow), [space, livePromos, promoCountry, promoNow]);
  const campaigns = useMemo(() => docCampaigns(ldoc), [ldoc]);
  const { catalog } = priced;
  // Box des annonces en cours : commandables, mais jamais parmi les produits du marché.
  const byId = useMemo(() => (isPro ? priced.byId : { ...priced.byId, ...boxesOf(campaigns.filter((c) => campaignActive(c)), clientCurrency) }), [isPro, priced, campaigns, clientCurrency]);
  const promotions = useMemo(
    () => relevantPromos(livePromos, catalog, promoCountry, clientCurrency).filter((p) => (p.endsAt === null || Date.parse(p.endsAt) > promoNow) && !(Date.parse(p.startsAt ?? '') > promoNow)),
    [livePromos, catalog, promoCountry, clientCurrency, promoNow],
  );
  const baseById = useMemo(() => allProducts(ldoc), [ldoc]);
  // Photos envoyées depuis la tour (nouveaux produits) : chargées d'avance, pour que la carte, la
  // chute dans le panier et l'envol vers la fiche les montrent aussitôt, comme les photos embarquées.
  const prefetched = useRef(new Set<string>());
  useEffect(() => {
    const urls = Object.values(baseById)
      .flatMap((p) => [p.image, ...(p.formats ?? []).map((f) => f.preview)])
      .map((img) => (img && typeof img === 'object' && 'uri' in img ? img.uri : null))
      .filter((u): u is string => !!u && !prefetched.current.has(u));
    if (urls.length === 0) return;
    // Après le démarrage : rien ne doit ralentir l'ouverture de l'application.
    const id = setTimeout(() => {
      urls.forEach((u) => prefetched.current.add(u));
      ExpoImage.prefetch(urls, 'memory-disk').catch(() => {
        // Réseau coupé : les photos se chargeront à l'affichage, comme avant.
        urls.forEach((u) => prefetched.current.delete(u));
      });
    }, PREFETCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [baseById]);
  const shelves = useMemo(() => shelvesOf(ldoc), [ldoc]);
  const payments = useMemo(() => ldoc.payments ?? PAYMENTS, [ldoc]);
  const transportFees = useMemo(() => ldoc.transport ?? null, [ldoc]);
  const productRequest = useMemo(
    () => (TEAM_ENDPOINT && ldoc.productRequest?.enabled ? ldoc.productRequest : null),
    [ldoc],
  );

  // Valeurs courantes, pour les actions qui ne doivent pas être recréées à chaque rendu.
  const live = useRef({ auth, data, byId, account, isPro, transportFees, livePromos });
  live.current = { auth, data, byId, account, isPro, transportFees, livePromos };

  const setData = useCallback((fn: (d: Persisted) => Persisted) => {
    setBox((b) => (b ? { ...b, data: fn(b.data) } : b));
  }, []);

  // ───── Lecture au démarrage
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [rawAuth, rawLegacy] = await Promise.all([
          AsyncStorage.getItem(AUTH_KEY),
          AsyncStorage.getItem(LEGACY_KEY),
        ]);
        if (rawLegacy) legacy.current = JSON.parse(rawLegacy);
        const saved = rawAuth ? (JSON.parse(rawAuth) as Partial<Auth>) : null;
        // Les comptes créés avant le pays obligatoire n'en ont pas : champ vide.
        const accounts = (saved?.accounts ?? [])
          .filter((a) => a && a.id && a.type)
          .map((a) => ({
            ...a,
            country: isCountry(a.country) ? a.country : '',
            secret: hasSecret(a) ? a.secret : newSecret(),
          }));
        const session = accounts.find((a) => a.id === saved?.sessionId);
        let loaded: { id: string; data: Persisted } | null = null;
        if (session) {
          const raw = await AsyncStorage.getItem(dataKey(session.id));
          // Tour configurée : le panier enregistré se relit contre la dernière copie du catalogue
          // publié (un produit ajouté par la tour ne doit pas disparaître du panier au démarrage).
          const kept = catalogConnected() ? await cachedCatalog() : null;
          if (kept && catRef.current.origin === 'exemple') setCat(kept);
          loaded = {
            id: session.id,
            data: sanitize(raw ? JSON.parse(raw) : null, session, (kept ?? catRef.current).doc),
          };
        }
        if (!alive) return;
        setAuth({ accounts, sessionId: session?.id ?? null });
        setBox(loaded);
      } catch {
        // Stockage illisible : on repart sans compte, rien n'est écrasé tant qu'on ne s'inscrit pas.
      } finally {
        if (alive) setHydrated(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // ───── Écriture à chaque changement
  useEffect(() => {
    if (hydrated) AsyncStorage.setItem(AUTH_KEY, JSON.stringify(auth)).catch(() => {});
  }, [auth, hydrated]);

  useEffect(() => {
    if (hydrated && box) {
      AsyncStorage.setItem(dataKey(box.id), JSON.stringify(box.data)).catch(() => {});
    }
  }, [box, hydrated]);

  // ───── Comptes
  const signUp = useCallback<Store['signUp']>((input) => {
    const email = input.email ? normEmail(input.email) : '';
    const phone = input.phone ? tidyPhone(input.phone) : '';
    const taken = live.current.auth.accounts.some(
      (a) => (email && matches(a, email)) || (phone && matches(a, phone)),
    );
    if (taken) {
      return {
        ok: false,
        error: tNow().auth.accountTaken,
      };
    }
    const now = Date.now();
    const created: Account = {
      ...input,
      email,
      phone,
      whatsapp: tidyPhone(input.whatsapp),
      name: input.name.trim(),
      company: input.company.trim(),
      country: isCountry(input.country) ? input.country : '',
      lang: isLang(input.lang) ? input.lang : undefined,
      id: newAccountId(now),
      createdAt: now,
      secret: newSecret(),
    };
    // Le premier compte reprend ce qui avait été enregistré avant l'arrivée des comptes.
    const first = live.current.auth.accounts.length === 0;
    const start = sanitize(first ? legacy.current : null, created, catRef.current.doc);
    if (first && legacy.current) {
      legacy.current = null;
      AsyncStorage.removeItem(LEGACY_KEY).catch(() => {});
    }
    setAuth((a) => ({ accounts: [...a.accounts, created], sessionId: created.id }));
    setBox({ id: created.id, data: start });
    setTabState('home');
    return { ok: true };
  }, []);

  const signIn = useCallback<Store['signIn']>(async (identifier) => {
    const found = live.current.auth.accounts.find((a) => matches(a, identifier));
    if (!found) {
      return {
        ok: false,
        error: tNow().misc.store.noAccount,
      };
    }
    let raw: string | null = null;
    try {
      raw = await AsyncStorage.getItem(dataKey(found.id));
    } catch {
      // Lecture impossible : le compte s'ouvre avec des données vides.
    }
    setBox({
      id: found.id,
      data: sanitize(raw ? JSON.parse(raw) : null, found, catRef.current.doc),
    });
    setAuth((a) => ({ ...a, sessionId: found.id }));
    // Le compte retrouve sa langue, même sur un appareil réglé autrement.
    if (found.lang) setLang(found.lang);
    setTabState('home');
    return { ok: true };
  }, []);

  const signOut = useCallback(() => {
    turnOff().catch(() => {});
    setAuth((a) => ({ ...a, sessionId: null }));
    setBox(null);
  }, []);

  const deleteAccount = useCallback(() => {
    const id = live.current.account?.id;
    if (!id) return;
    turnOff().catch(() => {});
    AsyncStorage.removeItem(dataKey(id)).catch(() => {});
    setAuth((a) => ({ accounts: a.accounts.filter((x) => x.id !== id), sessionId: null }));
    setBox(null);
  }, []);

  const updateAccount = useCallback<Store['updateAccount']>((patch) => {
    const me = live.current.account;
    if (!me) return { ok: false, error: tNow().misc.store.noSession };
    const next: Account = {
      ...me,
      ...patch,
      email: patch.email !== undefined ? normEmail(patch.email) : me.email,
      phone: patch.phone !== undefined ? tidyPhone(patch.phone) : me.phone,
      whatsapp: patch.whatsapp !== undefined ? tidyPhone(patch.whatsapp) : me.whatsapp,
    };
    const clash = live.current.auth.accounts.some(
      (a) =>
        a.id !== me.id &&
        ((next.email && matches(a, next.email)) || (next.phone && matches(a, next.phone))),
    );
    if (clash) {
      return { ok: false, error: tNow().misc.store.clash };
    }
    setAuth((a) => ({ ...a, accounts: a.accounts.map((x) => (x.id === me.id ? next : x)) }));
    // Nouveau pays : les prix changent de zone (et souvent de devise) — le panier est vidé.
    if (next.country !== me.country && Object.keys(live.current.data.cart).length > 0) {
      setData((d) => withCart(d, {}));
      return { ok: true, notice: tNow().misc.store.countryChanged };
    }
    return { ok: true };
  }, []);

  // « Panier » pour un particulier, « Demandes » pour un professionnel : même intention.
  const setTab = useCallback((t: TabId) => {
    const pro = live.current.isPro;
    setTabState(pro && t === 'cart' ? 'requests' : !pro && t === 'requests' ? 'cart' : t);
  }, []);

  // ───── Favoris, panier
  const toggleFavorite = useCallback(
    (id: string) => {
      const was = live.current.data.favorites.includes(id);
      setData((d) => ({
        ...d,
        favorites: d.favorites.includes(id)
          ? d.favorites.filter((f) => f !== id)
          : [id, ...d.favorites],
      }));
      return !was;
    },
    [setData],
  );

  const setFormat = useCallback(
    (productId: string, formatId: string | null) => {
      setData((d) => {
        const next = { ...d.formats };
        if (formatId === null) delete next[productId];
        else next[productId] = formatId;
        return { ...d, formats: next };
      });
    },
    [setData],
  );

  const setQty = useCallback(
    (id: string, qty: number) => {
      setData((d) => {
        const next = { ...d.cart };
        const q = clampQty(live.current.byId[id], qty);
        if (q <= 0) delete next[id];
        else next[id] = q;
        return withCart(d, next);
      });
    },
    [setData],
  );

  const addToCart = useCallback(
    (id: string, qty: number) => {
      setData((d) => {
        const q = clampQty(live.current.byId[id], (d.cart[id] ?? 0) + qty);
        return q > 0 ? withCart(d, { ...d.cart, [id]: q }) : d;
      });
    },
    [setData],
  );

  const addStep = useCallback<Store['addStep']>(
    (id) => {
      const found = live.current.byId[id];
      // Produit à plusieurs offres : le choix (avion ou bateau) se fait sur la fiche.
      const picked = found?.offers ? (found.offers.length === 1 ? found.offers[0] : null) : found;
      // Produit emballé : jamais de « produit initial » — on ajoute son emballage par défaut.
      const product = picked?.packed && picked.formats?.[0] ? live.current.byId[`${picked.id}:${picked.formats[0].id}`] : picked;
      if (!product) return null;
      // Particuliers : un produit sans prix ne va jamais au panier (aucun montant inventé).
      if (!product.pro && product.noPrice) return null;
      const lineKey = product.id;
      const qty = (live.current.data.cart[lineKey] ?? 0) > 0 ? product.step : minQty(product);
      addToCart(lineKey, qty);
      return { product, qty };
    },
    [addToCart],
  );

  const setIncoterm = useCallback(
    (incoterm: Incoterm) => setData((d) => ({ ...d, incoterm })),
    [setData],
  );

  const selectAddress = useCallback(
    (id: string) => setData((d) => ({ ...d, addressId: id })),
    [setData],
  );

  const addAddress = useCallback(
    (address: NewAddress) => {
      const id = `adr-${Date.now().toString(36)}`;
      setData((d) => ({ ...d, addresses: [...d.addresses, { ...address, id }], addressId: id }));
    },
    [setData],
  );

  const totals = useMemo(() => {
    const cartLines = Object.entries(data.cart)
      .filter(([id]) => byId[id])
      .map(([id, qty]) => ({ id, qty }));
    // Chaque ligne (produit initial ou produit + emballage) porte déjà son propre prix.
    const priced = cartLines.filter((l) => !byId[l.id].noPrice);
    // Un total par devise : aucune conversion, aucune somme entre devises différentes.
    const byCur: Record<string, number> = {};
    priced.forEach((l) => {
      const cur = byId[l.id].currency ?? 'EUR';
      byCur[cur] = round2((byCur[cur] ?? 0) + byId[l.id].price * l.qty);
    });
    return {
      cartLines,
      cartCount: cartLines.length,
      subtotal: byCur['EUR'] ?? 0,
      totalsByCurrency: Object.entries(byCur).map(([currency, amount]) => ({ currency, amount })),
      unpriced: cartLines.length - priced.length,
    };
  }, [data.cart, byId]);

  const promoProgress = useCallback<Store['promoProgress']>(
    ({ destination, currency = clientCurrency, lineIds } = {}) =>
      progressOf(livePromos, lineIds ? totals.cartLines.filter((l) => lineIds.includes(l.id)) : totals.cartLines, byId, { country: promoCountry, destination, currency }),
    [livePromos, totals, byId, promoCountry, clientCurrency],
  );

  // ───── Panier en cours, envoyé à la tour (lib/cartSync.ts) pour que l'équipe puisse aider.
  const cartPayload = useMemo(() => {
    if (!account || !account.secret) return null;
    return buildCartPayload({
      account: {
        id: account.id,
        secret: account.secret,
        name: account.name,
        type: account.type,
        activity: account.activity,
        company: account.company,
        phone: account.phone,
        email: account.email,
        whatsapp: account.whatsapp,
        country: account.country || clientCountry || '',
      },
      cart: data.cart,
      times: data.cartTimes,
      byId,
      totals: totals.totalsByCurrency,
      country: clientCountry,
      incoterm: data.incoterm,
      updatedAt: data.cartAt || new Date(account.createdAt).toISOString(),
    });
  }, [account, data.cart, data.cartTimes, data.cartAt, data.incoterm, byId, totals, clientCountry]);
  useCartSync(cartPayload);

  const address = useMemo(
    () => data.addresses.find((a) => a.id === data.addressId) ?? data.addresses[0],
    [data.addresses, data.addressId],
  );

  const currentLines = () => {
    const { data: d, byId: products } = live.current;
    return Object.entries(d.cart)
      .filter(([id]) => products[id] && !products[id].offers)
      .map(([id, qty]): OrderLine => {
        const p = products[id];
        if (!p.pro) {
          // Ligne de particulier : produit initial ou produit + emballage, jamais mélangés.
          return {
            id,
            qty,
            price: p.noPrice ? 0 : p.price,
            name: teamName(id, p.name),
            ...(p.formatLabel ? { format: p.teamFormatLabel ?? p.formatLabel } : null),
            ...(p.was !== undefined ? { was: p.was } : null),
            qtyText:
              qtyLabel(p.teamNoun ? { ...p, noun: p.teamNoun } : p, qty) + (p.formatGrams ? ` (${contentsText(p.formatGrams * qty)})` : ''),
          };
        }
        return {
          id,
          qty,
          price: p.noPrice ? 0 : p.price,
          name: teamName(id, p.name),
          mode: p.mode ?? null,
          unit: p.unit === 'kg' ? 'kg' : 'conteneur',
          kg: p.unit === 'kg' ? qty : kgEquivalent(p, qty),
          priced: !p.noPrice,
        };
      });
  };

  // ───── Commande d'un particulier
  /** Envoie une commande à la tour ; reçue (ou déjà reçue), elle sort de la file d'attente. */
  const sendOrder = useCallback(
    (order: Order) => {
      const products = live.current.byId;
      const payload = buildOrderPayload(order, live.current.account ?? undefined, clientCountryRef.current, (id) => {
        const p = products[id];
        return p ? { unit: p.unit === 'kg' ? 'kg' : 'unit', noun: p.noun } : undefined;
      });
      transmit(payload).then((result) => {
        if (result !== 'sent') return; // réseau ou tour indisponible : renvoyée plus tard
        setData((d) => ({
          ...d,
          orders: d.orders.map((o) => (o.id === order.id ? { ...o, transmitted: true } : o)),
        }));
      });
    },
    [setData],
  );

  const requestProduct = useCallback<Store['requestProduct']>(
    (product) =>
      transmit(
        buildMissingPayload(product, live.current.account ?? undefined, clientCountryRef.current),
      ),
    [],
  );

  const placeOrder = useCallback<Store['placeOrder']>(
    ({ transport, payment, note, contact, location, forSelf, locationLink, saveContact, country: fallbackCountry, lineIds }) => {
      const d = live.current.data;
      const only = lineIds ? new Set(lineIds) : null;
      const lines = currentLines().filter((l) => !only || only.has(l.id));
      const subtotal = round2(lines.reduce((s, l) => s + l.price * l.qty, 0));
      // Devise de la commande : celle des lignes si elles n'en font qu'une, sinon EUR
      // (le paiement en devises mélangées est bloqué avant d'arriver ici).
      const currencies = [
        ...new Set(lines.map((l) => live.current.byId[l.id]?.currency ?? 'EUR')),
      ];
      const currency = currencies.length === 1 ? currencies[0] : 'EUR';
      const adr = d.addresses.find((a) => a.id === d.addressId) ?? d.addresses[0];
      // Forfait dans une autre devise que la commande : jamais additionné (paiement bloqué avant).
      // Pas d'adresse : la position et le numéro suffisent ; le pays est celui du compte.
      const country = adr?.country ?? fallbackCountry ?? live.current.account?.country ?? '';
      const zone = country ? transportZone(country, live.current.transportFees, currency) : null;
      const fee = transport && zone && zone.fee !== null ? zone.fee : 0;
      const gains = promoGains(progressOf(live.current.livePromos, lines, live.current.byId, { country: live.current.account?.country || null, destination: country, currency }));
      // Livraison offerte : rien à payer ; la tour refait ce calcul à la réception.
      const offered = gains.shipping ? fee : 0;
      const transportCost = round2(fee - offered);
      const used = [...new Set([...lines.map((l) => live.current.byId[l.id]?.promo?.id), ...gains.gifts.map((g) => g.promoId), offered > 0 ? gains.shipping?.id : undefined])].filter((x): x is string => !!x);
      const now = Date.now();
      const order: Order = {
        id: now.toString(36),
        number: `PR-${referenceCode()}`,
        createdAt: now,
        lines,
        subtotal,
        currency,
        transport,
        transportCost,
        ...(offered > 0 ? { transportOffered: offered } : null),
        ...(gains.gifts.length > 0 ? { gifts: gains.gifts.map((g) => ({ promoId: g.promoId, name: g.label ? `${g.name} · ${g.label}` : g.name, qty: g.qty })) } : null),
        ...(used.length > 0 ? { promotions: used } : null),
        total: round2(subtotal + transportCost),
        recipient: adr?.name ?? live.current.account?.name ?? '',
        address: adr ? formatAddressForTeam(adr) : '',
        country,
        email: contact.email,
        phone: contact.phone,
        payment,
        note,
        location: location ?? null,
        forSelf: forSelf !== false,
        locationLink: locationLink ?? '',
        status: 'attente',
        statusAt: now,
        // Tour configurée : la commande part tout de suite, et sera renvoyée tant qu'elle n'est
        // pas reçue (file locale sur l'appareil).
        ...(TEAM_ENDPOINT ? { transmitted: false } : null),
      };
      // Les lignes commandées quittent le panier ; celles d'une autre devise y restent.
      const rest = only ? Object.fromEntries(Object.entries(d.cart).filter(([id]) => !only.has(id))) : {};
      setData((prev) => ({ ...withCart(prev, rest), contact: saveContact === false ? prev.contact : contact, orders: [order, ...prev.orders] }));
      if (TEAM_ENDPOINT) sendOrder(order);
      return order;
    },
    [setData, sendOrder],
  );

  // ───── Programme d'un acheteur pro
  const sendProgramme = useCallback<Store['sendProgramme']>(async (input) => {
    const acc = live.current.account;
    const reference = `PRG-${referenceCode()}`;
    if (!acc || acc.type !== 'pro') return { ok: false, reference, message: tNow().pro.programme.proOnly };
    const result = await transmit(buildProgrammePayload(reference, input, acc));
    if (result === 'sent') return { ok: true, reference, message: tNow().pro.programme.sentLong(reference) };
    return { ok: false, reference, message: result === 'not_connected' ? tNow().pro.programme.notConnected : tNow().pro.programme.failedLong };
  }, []);

  // ───── Demande d'un professionnel
  const sendToTeam = useCallback(
    (request: ProRequest) => {
      transmit(buildRequestPayload(request, live.current.account ?? undefined)).then((result) => {
        if (result !== 'sent') return; // pas connecté, ou échec : la demande reste en attente
        setData((d) => ({
          ...d,
          requests: d.requests.map((r) => (r.id === request.id ? { ...r, transmitted: true } : r)),
        }));
      });
    },
    [setData],
  );

  const placeRequest = useCallback<Store['placeRequest']>(
    (fields) => {
      const lines = currentLines();
      const now = Date.now();
      // Une seule devise par demande : celle des prix pros du compte (jamais additionnées).
      const curs = [...new Set(lines.map((l) => live.current.byId[l.id]?.currency ?? 'EUR'))];
      const request: ProRequest = {
        ...fields,
        currency: curs.length === 1 ? curs[0] : 'EUR',
        id: now.toString(36),
        number: `DP-${referenceCode()}`,
        createdAt: now,
        lines,
        incoterm: live.current.data.incoterm,
        subtotal: round2(
          lines.filter((l) => l.priced !== false).reduce((sum, l) => sum + l.price * l.qty, 0),
        ),
        unpriced: lines.filter((l) => l.priced === false).length,
        status: 'attente',
        statusAt: now,
        takenAt: null,
        transmitted: false,
      };
      setData((prev) => ({ ...withCart(prev, {}), requests: [request, ...prev.requests] }));
      sendToTeam(request);
      return request;
    },
    [setData, sendToTeam],
  );

  // À l'ouverture d'un compte professionnel, on retente les demandes pas encore transmises.
  const boxId = box?.id;
  useEffect(() => {
    if (!boxId || !live.current.isPro) return;
    live.current.data.requests.filter((r) => !r.transmitted).forEach(sendToTeam);
  }, [boxId, sendToTeam]);

  // Vues, J'aime et commentaires : l'état complet part vers la tour 2 s après chaque geste, et
  // repart à la relecture suivante s'il n'est pas passé. Le prénom seul les accompagne : la
  // fenêtre des commentaires l'annonce, et il signe un commentaire que l'équipe affiche.
  const reactionsDirty = useRef(false);
  const pushReactions = useCallback(() => {
    const { data: d, account: acc } = live.current;
    if (!acc) return;
    const comments = Object.entries(d.comments).flatMap(([publicationId, list]) =>
      list.map((c) => ({ id: c.id, publicationId, text: c.text, at: c.at })),
    );
    sendReactions({
      account: { id: acc.id, name: acc.name.trim().split(/\s+/)[0], type: acc.type === 'pro' ? 'pro' : 'particulier' },
      views: d.watched,
      likes: d.likes,
      comments,
    }).then((r) => {
      reactionsDirty.current = r === 'failed';
    });
  }, []);
  const reactionsKey = box ? JSON.stringify([data.watched, data.likes, data.comments]) : '';
  useEffect(() => {
    if (!reactionsKey || !TEAM_ENDPOINT) return;
    const timer = setTimeout(pushReactions, 2000);
    return () => clearTimeout(timer);
  }, [reactionsKey, pushReactions]);

  // Tour de contrôle : à l'ouverture, toutes les 45 s et au retour au premier plan, on renvoie
  // ce qui n'est pas parti, puis on relit les statuts réglés par l'équipe.
  useEffect(() => {
    if (!boxId || !TEAM_ENDPOINT) return;
    let alive = true;
    const sync = async () => {
      const { data: d, isPro: pro, account: acc } = live.current;
      d.orders.filter((o) => o.transmitted === false).forEach(sendOrder);
      if (pro) d.requests.filter((r) => !r.transmitted).forEach(sendToTeam);
      if (reactionsDirty.current) pushReactions();
      if (!acc) return;
      let tracked = await fetchTracking(acc.id);
      // Relecture manquée (réseau, démarrage de la tour) : un seul nouvel essai, sans attendre le tour suivant.
      if (tracked === null) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
        if (!alive) return;
        tracked = await fetchTracking(acc.id);
      }
      // Sans tour configurée ou sans compte valable, la relecture n'a pas lieu : rien à signaler.
      if (alive && TEAM_ENDPOINT && acc.id.length >= 6) setTowerReachable(tracked !== null);
      if (alive && tracked && tracked.length > 0) setData((prev) => applyTracking(prev, tracked));
      // Livraison au Sénégal en cours : la position du téléphone est rafraîchie pour le livreur,
      // seulement si le client l'a partagée à la commande (aucune nouvelle demande d'accord).
      const follow = (tracked ?? []).filter(
        (t) => t.type === 'commande' && t.tracking && d.orders.some((o) => o.number === t.reference && o.location),
      );
      if (follow.length > 0) {
        const spot = await coordsIfAllowed();
        if (alive && spot) follow.forEach((t) => sendPosition(acc.id, t.reference, spot));
      }
    };
    sync();
    const timer = setInterval(sync, REFRESH_MS);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => {
      alive = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [boxId, sendOrder, sendToTeam, setData, pushReactions]);

  const cancelRequest = useCallback(
    (id: string) => {
      const now = Date.now();
      setData((d) => ({
        ...d,
        requests: d.requests.map((r) =>
          r.id === id && r.status !== 'livree' ? { ...r, status: 'annulee', statusAt: now } : r,
        ),
      }));
    },
    [setData],
  );

  const advanceOrder = useCallback<Store['advanceOrder']>(
    (id) => {
      const order = live.current.data.orders.find((o) => o.id === id);
      const next = order ? nextStatus(order.status) : null;
      if (!next) return null;
      const now = Date.now();
      setData((d) => ({
        ...d,
        orders: d.orders.map((o) => (o.id === id ? { ...o, status: next, statusAt: now } : o)),
      }));
      return next;
    },
    [setData],
  );

  const setRequestWhatsapp = useCallback(
    (id: string, whatsapp: string) => {
      setData((d) => ({ ...d, requests: d.requests.map((r) => (r.id === id ? { ...r, whatsapp } : r)) }));
      updateAccount({ whatsapp });
    },
    [setData, updateAccount],
  );

  const advanceRequest = useCallback<Store['advanceRequest']>(
    (id) => {
      const request = live.current.data.requests.find((r) => r.id === id);
      const next = request ? nextStatus(request.status) : null;
      if (!next) return null;
      const now = Date.now();
      setData((d) => ({
        ...d,
        requests: d.requests.map((r) =>
          r.id === id ? { ...r, status: next, statusAt: now, takenAt: r.takenAt ?? now } : r,
        ),
      }));
      return next;
    },
    [setData],
  );

  const reorder = useCallback(
    (lines: OrderLine[]) => {
      setData((d) => {
        const cart = { ...d.cart };
        lines.forEach((l) => {
          const products = live.current.byId;
          // Une ancienne ligne sans mode rejoint la première offre du produit.
          const id = products[l.id]?.offers?.[0]?.id ?? l.id;
          // Remet la quantité commandée, sans l'ajouter : deux appuis sur « Recommander » ne doublent rien.
          const q = clampQty(products[id], Math.max(cart[id] ?? 0, l.qty));
          if (q > 0) cart[id] = q;
        });
        return withCart(d, cart);
      });
    },
    [setData],
  );

  const videos = useMemo(() => videosFor(published, isPro), [published, isPro]);
  const posts = useMemo(() => postsFor(photoPosts, isPro), [photoPosts, isPro]);
  const newVideoCount = useMemo(
    () => videos.filter((v) => !data.watched.includes(v.id)).length,
    [videos, data.watched],
  );
  const markWatched = useCallback(
    (id: string) => {
      if (live.current.data.watched.includes(id)) return;
      setData((d) => (d.watched.includes(id) ? d : { ...d, watched: [...d.watched, id] }));
      // Pas encore connecté : la vue n'est comptée que sur cet appareil.
      reportView(id, live.current.account?.id ?? null);
    },
    [setData],
  );

  const toggleLike = useCallback(
    (id: string) => {
      const liked = !live.current.data.likes.includes(id);
      setData((d) => ({
        ...d,
        likes: liked ? [...d.likes.filter((x) => x !== id), id] : d.likes.filter((x) => x !== id),
      }));
      reportLike(id, liked, live.current.account?.id ?? null);
      return liked;
    },
    [setData],
  );
  const addComment = useCallback(
    (videoId: string, text: string) => {
      const clean = text.trim().slice(0, 300);
      if (!clean) return;
      const now = Date.now();
      const comment: VideoComment = { id: now.toString(36), text: clean, at: now };
      setData((d) => ({
        ...d,
        comments: { ...d.comments, [videoId]: [...(d.comments[videoId] ?? []), comment] },
      }));
      reportComment(videoId, clean, live.current.account?.id ?? null);
    },
    [setData],
  );
  const removeComment = useCallback(
    (videoId: string, commentId: string) => {
      setData((d) => ({
        ...d,
        comments: {
          ...d.comments,
          [videoId]: (d.comments[videoId] ?? []).filter((c) => c.id !== commentId),
        },
      }));
    },
    [setData],
  );

  const value = useMemo<Store>(
    () => ({
      ...data,
      ...totals,
      hydrated,
      account,
      isPro,
      signUp,
      signIn,
      signOut,
      deleteAccount,
      updateAccount,
      setTab,
      catalog,
      byId,
      baseById,
      usesModes,
      catalogOrigin: cat.origin,
      catalogExample: cat.doc.example,
      scenes: cat.doc.scenes ?? null,
      rules: cat.doc.rules,
      clientCountry,
      delivery: cat.doc.delivery,
      campaigns,
      promotions,
      promoProgress,
      shelves,
      payments,
      transportFees,
      clientCurrency,
      productRequest,
      requestProduct,
      setIncoterm,
      toggleFavorite,
      formats: data.formats,
      setFormat,
      setQty,
      addToCart,
      addStep,
      address,
      selectAddress,
      addAddress,
      placeOrder,
      placeRequest,
      sendProgramme,
      cancelRequest,
      setRequestWhatsapp,
      advanceOrder,
      advanceRequest,
      reorder,
      videos,
      posts,
      newVideoCount,
      markWatched,
      toggleLike,
      addComment,
      removeComment,
    }),
    [
      data,
      totals,
      hydrated,
      account,
      isPro,
      signUp,
      signIn,
      signOut,
      deleteAccount,
      updateAccount,
      setTab,
      catalog,
      byId,
      baseById,
      usesModes,
      cat,
      clientCountry,
      campaigns,
      promotions,
      promoProgress,
      shelves,
      payments,
      transportFees,
      clientCurrency,
      productRequest,
      requestProduct,
      setIncoterm,
      toggleFavorite,
      data.formats,
      setFormat,
      setQty,
      addToCart,
      addStep,
      address,
      selectAddress,
      addAddress,
      placeOrder,
      placeRequest,
      sendProgramme,
      cancelRequest,
      setRequestWhatsapp,
      advanceOrder,
      advanceRequest,
      reorder,
      videos,
      posts,
      newVideoCount,
      markWatched,
      toggleLike,
      addComment,
      removeComment,
    ],
  );

  return (
    <Ctx.Provider value={value}>
      <TabCtx.Provider value={tab}>{children}</TabCtx.Provider>
    </Ctx.Provider>
  );
}

/** Onglet affiché (« Marché », « Favoris »…). */
export function useTab() {
  return useContext(TabCtx);
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore doit être utilisé dans <StoreProvider>');
  return v;
}

// ───────────── Suivi

/** Message de confirmation adressé au client dès le paiement. */
export function confirmationMessage(o: Order) {
  const firstName = o.recipient.trim().split(/\s+/)[0];
  return tNow().checkout.confirmation(firstName ?? '', o.number, money(o.total, o.currency), o.payment ?? '');
}

export type TrackView = {
  label: string;
  /** Jalons affichés sous forme de barres, et nombre de jalons franchis. */
  steps: string[];
  done: number;
  active: boolean;
  cancelled: boolean;
  message: string;
  /** Étape suivante, ou null si le suivi est terminé. */
  next: StatusId | null;
};

const view = (
  status: StatusId,
  labels: Record<StatusId, string>,
  steps: string[],
  messages: Record<StatusId, string>,
): TrackView => ({
  label: labels[status],
  steps,
  done: status === 'annulee' ? 0 : FLOW.indexOf(status),
  active: status !== 'livree' && status !== 'annulee',
  cancelled: status === 'annulee',
  message: messages[status],
  next: nextStatus(status),
});

/** Commande d'un particulier : validation par l'équipe, préparation, expédition, livraison. */
export function orderView(o: Order): TrackView {
  const k = tNow().orders.track;
  const destination = o.country ? countryName(o.country) : '';
  // Sénégal avec transport : livraison à domicile par nos livreurs (moto).
  const courier = o.country === 'SN' && o.transport;
  const hasAddress = !!o.address.trim();
  return view(
    o.status,
    {
      attente: k.label.attente,
      confirmee: k.label.confirmee,
      preparation: k.label.preparation,
      expediee: courier ? k.label.courier : o.transport ? k.label.expediee : k.label.ready,
      livree: o.transport ? k.label.livree : k.label.collected,
      annulee: k.label.annulee,
    },
    courier
      ? [k.step.confirmee, k.step.preparation, k.step.courier, k.step.livree]
      : o.transport
        ? [k.step.confirmee, k.step.preparation, k.step.expediee, k.step.livree]
        : [k.step.confirmee, k.step.preparation, k.step.toCollect, k.step.collected],
    {
      attente: confirmationMessage(o),
      // Le titre dit déjà l'étape : le message dit ce qui se passe, sans le répéter.
      confirmee: k.message.confirmee,
      preparation: k.message.preparation,
      expediee: courier
        ? o.location || hasAddress
          ? k.message.courierKnows(hasAddress, !!o.location, o.phone)
          : k.message.courierCalls(o.phone)
        : o.transport
          ? k.message.shipped(destination)
          : k.message.ready,
      livree: o.transport ? k.message.enjoy : k.message.handedOver,
      annulee: k.message.annulee,
    },
  );
}

/** Demande d'un professionnel : réponse de l'équipe, puis commande suivie jusqu'à la livraison. */
export function requestView(r: ProRequest): TrackView {
  const k = tNow().orders.track;
  return view(
    r.status,
    {
      // Avant le contrat, l'étape réglée par l'équipe (« Intérêt reçu », « Contacté »,
      // « En discussion », publiée par la tour) ; tant qu'elle n'est pas connue, l'attente.
      // Étape connue (identifiant publié par la tour) : son libellé traduit ; sinon le texte de
      // l'équipe tel quel (en français), puis l'attente.
      attente: (r.stage && r.stage !== 'annulee' ? tNow().pro.stages[r.stage] : r.stageLabel) || k.label.waiting,
      confirmee: k.label.confirmee,
      preparation: k.label.preparation,
      expediee: k.label.onTheWay,
      livree: k.label.livree,
      annulee: k.label.annulee,
    },
    // Mêmes mots que la ligne d'étapes de « Commandes ».
    [k.step.confirmee, k.step.preparation, k.step.onTheWay, k.step.livree],
    {
      attente: k.pro.attente,
      confirmee: k.pro.confirmee,
      preparation: k.pro.preparation,
      expediee: r.incoterm === 'FOB' ? k.pro.fob : k.pro.exw,
      livree: k.pro.livree,
      annulee: k.pro.annulee,
    },
  );
}
