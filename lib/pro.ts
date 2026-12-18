/**
 * Fiche pro (espace Grossistes et importateurs), publiée par la tour dans le catalogue
 * `espace=b2b` — même description que la tour (shared/pro.js).
 *
 * Prix : une ligne par mode (avion, bateau, standard), et dans chaque mode un prix EXW / FOB au
 * kilo par groupe de pays, chacun dans SA devise : Europe → €, Amérique du Nord → $, Afrique
 * (dont Maroc) → F CFA, Golfe et reste du monde → $. Groupe absent : mode non proposé dans ces
 * pays. Prix absent (`null`) : « Prix sur demande ». La devise de l'acheteur est celle du groupe
 * du pays de son COMPTE.
 */
import { tNow } from './i18n';

export type ProGroupId = 'eu' | 'na' | 'af' | 'monde';
export type ProCurrency = 'EUR' | 'USD' | 'XOF';
export type ProStatus = 'disponible' | 'bientot' | 'programme' | 'hors_saison';
export type ProMode = 'avion' | 'bateau' | 'standard';
export type ProPrice = { currency: ProCurrency; EXW: number | null; FOB: number | null };
export type ProOfferDoc = {
  mode: ProMode;
  unit: 'kg' | 'conteneur';
  min: number | null;
  step: number | null;
  max: number | null;
  groups: Partial<Record<ProGroupId, ProPrice>>;
  exceptions: (ProPrice & { countries: string[]; offered: boolean })[];
};
export type ProMedia = { kind: 'photo' | 'video'; url: string; poster?: string; caption: string; ratio?: number };
export type ProCertificate = { name: string; number: string; holder: string; until: string | null; image: string };
export type ProSheetDoc = {
  status: ProStatus;
  campaign: { start: string | null; end: string | null; countdown: boolean };
  volume: { amount: number; unit: 'tonnes' | 'conteneurs' } | null;
  varieties: string[];
  calibres: string[];
  packaging: string;
  quality: string;
  offers: ProOfferDoc[];
  countries: { mode: 'all' | 'pays' | 'sauf'; list: string[] };
  logistics: { port: string; airport: string; station: string };
  terms: string;
  globalgap: boolean;
  certificates: ProCertificate[];
  media: ProMedia[];
  programmes: boolean;
};
export type ProGroups = { countries: { eu: string[]; na: string[]; af: string[] }; fallback: 'monde' };

/** Libellé d'un statut d'offre (identifiant réglé dans la tour), dans la langue affichée. */
export const PRO_STATUS_LABEL: Readonly<Record<ProStatus, string>> = new Proxy({} as Record<ProStatus, string>, {
  get: (_, key) => tNow().pro.status[key as ProStatus],
});
const CURRENCY: Record<ProGroupId, ProCurrency> = { eu: 'EUR', na: 'USD', af: 'XOF', monde: 'USD' };

/** Copie de secours des groupes (catalogue sans `proGroups`). La tour reste la source. */
const FALLBACK: ProGroups = {
  countries: {
    eu: ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'GB', 'CH', 'NO', 'IS', 'LI', 'MC', 'AD', 'SM', 'VA', 'ME', 'XK', 'AL', 'BA', 'BY', 'MD', 'MK', 'RS', 'UA'],
    na: ['US', 'CA', 'MX'],
    af: ['DZ', 'AO', 'BJ', 'BW', 'BF', 'BI', 'CV', 'CM', 'CF', 'TD', 'KM', 'CG', 'CD', 'CI', 'DJ', 'EG', 'GQ', 'ER', 'SZ', 'ET', 'GA', 'GM', 'GH', 'GN', 'GW', 'KE', 'LS', 'LR', 'LY', 'MG', 'MW', 'ML', 'MR', 'MU', 'MA', 'MZ', 'NA', 'NE', 'NG', 'RW', 'ST', 'SN', 'SC', 'SL', 'SO', 'ZA', 'SS', 'SD', 'TZ', 'TG', 'TN', 'UG', 'EH', 'ZM', 'ZW'],
  },
  fallback: 'monde',
};

export function proGroupOf(country: string | null | undefined, groups: ProGroups = FALLBACK): ProGroupId {
  const code = (country ?? '').toUpperCase();
  if (groups.countries.eu.includes(code)) return 'eu';
  if (groups.countries.na.includes(code)) return 'na';
  if (groups.countries.af.includes(code)) return 'af';
  return 'monde';
}
export const proCurrencyOf = (country: string | null | undefined, groups?: ProGroups): ProCurrency => CURRENCY[proGroupOf(country, groups)];

export function proSoldIn(pro: ProSheetDoc, country: string | null | undefined) {
  const code = (country ?? '').toUpperCase();
  if (pro.countries.mode === 'pays') return pro.countries.list.includes(code);
  if (pro.countries.mode === 'sauf') return !pro.countries.list.includes(code);
  return true;
}

/** Offres vues depuis ce pays, dans la devise du groupe du pays ; vide : rien n'y est proposé. */
export function proOffersFor(pro: ProSheetDoc, country: string | null | undefined, groups?: ProGroups) {
  if (!proSoldIn(pro, country)) return [];
  const code = (country ?? '').toUpperCase();
  const group = proGroupOf(code, groups);
  return pro.offers
    .map((o) => {
      const own = o.exceptions.find((x) => x.countries.includes(code));
      if (own && !own.offered) return null;
      const price = own ?? o.groups[group];
      if (!price) return null;
      return { mode: o.mode, unit: o.unit, min: o.min, step: o.step, max: o.max, currency: CURRENCY[group], EXW: price.EXW, FOB: price.FOB };
    })
    .filter((x): x is NonNullable<typeof x> => !!x);
}

/** Offres d'une fiche pro sans aucun prix, dans la devise du groupe de pays (phase de test). */
export function proOffersOnRequest(pro: ProSheetDoc, country: string | null | undefined, groups?: ProGroups) {
  const group = proGroupOf((country ?? '').toUpperCase(), groups);
  return pro.offers.map((o) => ({ mode: o.mode, unit: o.unit, min: o.min, step: o.step, max: o.max, currency: CURRENCY[group], EXW: null, FOB: null }));
}

/** Certificats à montrer : la date de fin est vérifiée ici aussi, le catalogue peut avoir été gardé hors ligne. */
export const liveCertificates = (list: ProCertificate[], today = new Date().toISOString().slice(0, 10)) => list.filter((c) => !c.until || c.until >= today);

// ───────────── Lecture (document reçu de l'extérieur : tout est vérifié)

const str = (v: unknown, max = 600) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
const codes = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[A-Z]{2}$/.test(x)) : []);
const tags = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x).slice(0, 20).map((x) => x.slice(0, 40)) : []);
const CURRENCIES: ProCurrency[] = ['EUR', 'USD', 'XOF'];

function price(raw: unknown): ProPrice | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const currency = CURRENCIES.includes(o.currency as ProCurrency) ? (o.currency as ProCurrency) : null;
  return currency ? { currency, EXW: num(o.EXW), FOB: num(o.FOB) } : null;
}

export function parsePro(raw: unknown): ProSheetDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const status = (['disponible', 'bientot', 'programme', 'hors_saison'] as ProStatus[]).includes(p.status as ProStatus) ? (p.status as ProStatus) : 'disponible';
  const c = (p.campaign && typeof p.campaign === 'object' ? p.campaign : {}) as Record<string, unknown>;
  const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const vol = (p.volume && typeof p.volume === 'object' ? p.volume : null) as Record<string, unknown> | null;
  const offers = (Array.isArray(p.offers) ? p.offers : [])
    .map((o): ProOfferDoc | null => {
      if (!o || typeof o !== 'object') return null;
      const r = o as Record<string, unknown>;
      const mode = (['avion', 'bateau', 'standard'] as ProMode[]).includes(r.mode as ProMode) ? (r.mode as ProMode) : null;
      if (!mode) return null;
      const g = (r.groups && typeof r.groups === 'object' ? r.groups : {}) as Record<string, unknown>;
      const groups: ProOfferDoc['groups'] = {};
      (['eu', 'na', 'af', 'monde'] as ProGroupId[]).forEach((id) => {
        const v = price(g[id]);
        if (v) groups[id] = v;
      });
      const exceptions = (Array.isArray(r.exceptions) ? r.exceptions : [])
        .map((x) => {
          const v = price(x);
          const xr = (x ?? {}) as Record<string, unknown>;
          return v ? { ...v, countries: codes(xr.countries), offered: xr.offered !== false } : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x && x.countries.length > 0);
      return { mode, unit: mode === 'bateau' ? 'conteneur' : 'kg', min: num(r.min), step: num(r.step), max: num(r.max), groups, exceptions };
    })
    .filter((o): o is ProOfferDoc => !!o);
  const cn = (p.countries && typeof p.countries === 'object' ? p.countries : {}) as Record<string, unknown>;
  const lg = (p.logistics && typeof p.logistics === 'object' ? p.logistics : {}) as Record<string, unknown>;
  const media = (Array.isArray(p.media) ? p.media : [])
    .map((m): ProMedia | null => {
      if (!m || typeof m !== 'object') return null;
      const r = m as Record<string, unknown>;
      if (typeof r.url !== 'string' || !/^https:\/\//.test(r.url)) return null;
      return { kind: r.kind === 'video' ? 'video' : 'photo', url: r.url, caption: str(r.caption, 80), ...(typeof r.poster === 'string' ? { poster: r.poster } : null), ...(num(r.ratio) ? { ratio: num(r.ratio) as number } : null) };
    })
    .filter((m): m is ProMedia => !!m);
  const certificates = (Array.isArray(p.certificates) ? p.certificates : [])
    .map((x): ProCertificate => {
      const r = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
      return { name: str(r.name, 60), number: str(r.number, 60), holder: str(r.holder, 80), until: day(r.until), image: typeof r.image === 'string' && /^https:\/\//.test(r.image) ? r.image : '' };
    })
    .filter((x) => !!x.name);
  // Ancienne fiche : badge allumé sans certificat saisi dans la tour.
  if (certificates.length === 0 && p.globalgap === true) certificates.push({ name: 'GlobalG.A.P', number: '', holder: '', until: null, image: '' });
  return {
    status,
    campaign: { start: day(c.start), end: day(c.end), countdown: c.countdown !== false },
    volume: vol && num(vol.amount) ? { amount: num(vol.amount) as number, unit: vol.unit === 'conteneurs' ? 'conteneurs' : 'tonnes' } : null,
    varieties: tags(p.varieties),
    calibres: tags(p.calibres),
    packaging: str(p.packaging, 120),
    quality: str(p.quality, 120),
    offers,
    countries: { mode: cn.mode === 'pays' || cn.mode === 'sauf' ? cn.mode : 'all', list: codes(cn.list) },
    logistics: { port: str(lg.port, 80), airport: str(lg.airport, 80), station: str(lg.station, 80) },
    terms: str(p.terms),
    globalgap: p.globalgap === true,
    certificates,
    media,
    programmes: p.programmes !== false,
  };
}

export function parseProGroups(raw: unknown): ProGroups | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const c = ((raw as Record<string, unknown>).countries ?? {}) as Record<string, unknown>;
  const eu = codes(c.eu);
  return eu.length > 0 ? { countries: { eu, na: codes(c.na), af: codes(c.af) }, fallback: 'monde' } : undefined;
}
