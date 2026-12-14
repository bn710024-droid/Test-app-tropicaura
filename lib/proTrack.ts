/**
 * Espace Pros : étapes d'une demande et campagne agricole. Fichier PARTAGÉ, copié à l'identique
 * dans l'application (`app/lib/proTrack.ts`) et dans le site (`site/src/lib/proTrack.ts`).
 * Les étapes sont celles que l'équipe règle dans la tour (shared/orders.js).
 */
export type ProStage = 'interet' | 'contacte' | 'discussion' | 'contrat' | 'preparation' | 'livraison' | 'livree' | 'annulee';

export const PRO_STEPS: { id: ProStage; label: string }[] = [
  { id: 'interet', label: 'Demande reçue' },
  { id: 'contacte', label: 'Contacté' },
  { id: 'discussion', label: 'En discussion' },
  { id: 'contrat', label: 'Contrat conclu' },
  { id: 'preparation', label: 'Préparation' },
  { id: 'livraison', label: 'En livraison' },
  { id: 'livree', label: 'Livrée' },
];

/** Où en est la demande, et ce qui vient ensuite. */
export const PRO_NOW: Record<ProStage, { title: string; text: string }> = {
  interet: { title: 'Nous avons votre demande', text: 'Notre équipe la lit, puis vous écrit sur WhatsApp. Rien n’est payé ici.' },
  contacte: { title: 'Nous vous avons écrit', text: 'Regardez vos messages WhatsApp et répondez-nous pour avancer.' },
  discussion: { title: 'Nous discutons avec vous', text: 'Quantités, prix, transport et paiement se règlent avec notre équipe sur WhatsApp.' },
  contrat: { title: 'Le contrat est conclu', text: 'Votre commande est ferme. La préparation commence.' },
  preparation: { title: 'Nous préparons votre commande', text: 'Calibrage, conditionnement et documents.' },
  livraison: { title: 'Votre commande est en route', text: 'Elle voyage selon les conditions de votre contrat.' },
  livree: { title: 'Votre commande est livrée', text: 'Merci de votre confiance.' },
  annulee: { title: 'Demande classée sans suite', text: 'Vous pouvez envoyer une nouvelle demande quand vous voulez.' },
};

const IDS: string[] = [...PRO_STEPS.map((s) => s.id), 'annulee'];
export const isProStage = (v: unknown): v is ProStage => typeof v === 'string' && IDS.includes(v);

/** Étape d'une demande dont on ne connaît que le statut (pas encore suivie par la tour). */
export function stageOfStatus(status: string): ProStage {
  const map: Record<string, ProStage> = { confirmee: 'contrat', preparation: 'preparation', expediee: 'livraison', livree: 'livree', annulee: 'annulee' };
  return map[status] ?? 'interet';
}

export type StageMark = { stage: ProStage; at: string };

/** Historique reçu de la tour : seules les étapes connues, avec une date lisible. */
export const parseMarks = (raw: unknown): StageMark[] =>
  (Array.isArray(raw) ? raw : [])
    .map((h) => (h && typeof h === 'object' ? (h as Record<string, unknown>) : {}))
    .filter((h) => isProStage(h.stage) && Number.isFinite(new Date(String(h.at ?? '')).getTime()))
    .map((h) => ({ stage: h.stage as ProStage, at: String(h.at) }));

export type ProStep = { id: ProStage; label: string; state: 'done' | 'now' | 'todo'; at: string | null };

/** Les sept étapes, avec leur date quand elle est connue : jamais inventée. */
export function proSteps(stage: ProStage, marks: StageMark[], createdAt: string): ProStep[] {
  const reached = stage === 'annulee' ? PRO_STEPS.findIndex((s) => s.id === [...marks].reverse().find((m) => m.stage !== 'annulee')?.stage) : PRO_STEPS.findIndex((s) => s.id === stage);
  const rank = Math.max(0, reached);
  return PRO_STEPS.map((s, i) => ({
    ...s,
    state: stage === 'annulee' ? (i <= rank ? 'done' : 'todo') : i < rank || stage === 'livree' ? 'done' : i === rank ? 'now' : 'todo',
    at: i > rank ? null : ([...marks].reverse().find((m) => m.stage === s.id)?.at ?? (i === 0 ? createdAt : null)),
  }));
}

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const pad = (n: number) => String(n).padStart(2, '0');

/** « 10 déc. · 09:12 », heure de l'appareil. */
export function stampOf(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? `${d.getDate()} ${MONTHS[d.getMonth()]} · ${pad(d.getHours())}:${pad(d.getMinutes())}` : '';
}
/** « 10 décembre ». */
export function dayOf(iso: string) {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? `${d.getDate() === 1 ? '1er' : d.getDate()} ${LONG[d.getMonth()]}` : '';
}

// ───────────── Campagne agricole

const at0 = (iso: string) => new Date(`${iso}T00:00:00`);
const longDay = (d: Date, year: boolean) => `${d.getDate() === 1 ? '1er' : d.getDate()} ${LONG[d.getMonth()]}${year ? ` ${d.getFullYear()}` : ''}`;
/** « 30 juin 2027 ». */
export const longDate = (iso: string) => longDay(at0(iso), true);

export type CampaignView = {
  /** Le grand nombre ; `null` : compte à rebours éteint, ou fin non fixée. */
  days: number | null;
  title: string;
  detail: string;
  /** Douze mois à partir du mois en cours ; `on` : dans la campagne. */
  months: { letter: string; short: string; on: boolean }[];
  /** Positions sur ces douze mois, de 0 à 1. */
  today: number;
  from: number;
  to: number;
};

/** Ce que l'importateur lit de la campagne ; `null` : pas de date, ou campagne passée. */
export function campaignOf(c: { start: string | null; end: string | null; countdown?: boolean } | undefined, now = new Date()): CampaignView | null {
  if (!c || (!c.start && !c.end)) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = c.start ? at0(c.start) : null;
  const end = c.end ? at0(c.end) : null;
  const until = (d: Date) => Math.round((d.getTime() - today.getTime()) / 86400000);
  if (end && until(end) < 0) return null;
  const position = (d: Date) => ((d.getFullYear() - today.getFullYear()) * 12 + d.getMonth() - today.getMonth() + (d.getDate() - 1) / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()) / 12;
  const clamp = (n: number) => Math.max(0, Math.min(1, n));
  const before = !!start && until(start) > 0;
  const n = before ? until(start!) : end ? until(end) : null;
  const show = c.countdown !== false && n !== null && n > 0;
  const sameYear = !!start && !!end && start.getFullYear() === end.getFullYear();
  const detail = start && end ? `Du ${longDay(start, !sameYear)} au ${longDay(end, true)}` : start ? `${before ? 'À partir du' : 'Depuis le'} ${longDay(start, true)}` : `Jusqu’au ${longDay(end!, true)}`;
  const from = clamp(start ? position(start) : 0);
  const to = clamp(end ? position(end) + 1 / 365 : 1);
  const word = n === 1 ? 'jour' : 'jours';
  return {
    days: show ? n : null,
    title: show ? (before ? `${word} avant le début de la campagne` : `${word} avant la fin de la campagne`) : before ? 'La campagne arrive' : 'Campagne en cours',
    detail,
    months: Array.from({ length: 12 }, (_, i) => {
      const m = (today.getMonth() + i) % 12;
      return { letter: LONG[m][0].toUpperCase(), short: `${LONG[m][0].toUpperCase()}${MONTHS[m].replace('.', '').slice(1)}`, on: (i + 1) / 12 > from && i / 12 < to };
    }),
    today: clamp(position(today)),
    from,
    to,
  };
}

/** Carte du catalogue : « Dans 32 jours » quand la campagne n'a pas commencé, sinon rien. */
export function arrivalOf(c: Parameters<typeof campaignOf>[0], now = new Date()): string | null {
  if (!c?.start || c.countdown === false || at0(c.start).getTime() <= now.getTime()) return null;
  const days = campaignOf(c, now)?.days;
  return days ? `Dans ${days} jour${days > 1 ? 's' : ''}` : null;
}
