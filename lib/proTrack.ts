/**
 * Espace Pros : étapes d'une demande et campagne agricole. Fichier PARTAGÉ, copié à l'identique
 * dans l'application (`app/lib/proTrack.ts`) et dans le site (`site/src/lib/proTrack.ts`).
 * Les étapes sont celles que l'équipe règle dans la tour (shared/orders.js).
 * Application : les libellés suivent la langue affichée (identifiants des étapes inchangés).
 */
import { localeNow, tNow } from './i18n';

export type ProStage = 'interet' | 'contacte' | 'discussion' | 'contrat' | 'preparation' | 'livraison' | 'livree' | 'annulee';

const STEP_IDS: Exclude<ProStage, 'annulee'>[] = ['interet', 'contacte', 'discussion', 'contrat', 'preparation', 'livraison', 'livree'];

/** Les sept étapes ; le libellé est lu dans la langue affichée. */
export const PRO_STEPS: readonly { readonly id: ProStage; readonly label: string }[] = STEP_IDS.map((id) => ({
  id,
  get label() {
    return tNow().pro.stages[id];
  },
}));

/** Libellé d'une étape (annulée comprise), dans la langue affichée. */
export const stageLabelOf = (stage: ProStage) => (stage === 'annulee' ? tNow().pro.stageCancelled : tNow().pro.stages[stage]);

/** Où en est la demande, et ce qui vient ensuite. */
export const PRO_NOW: Readonly<Record<ProStage, { title: string; text: string }>> = new Proxy({} as Record<ProStage, { title: string; text: string }>, {
  get: (_, key) => tNow().pro.now[key as ProStage],
});

const IDS: string[] = [...STEP_IDS, 'annulee'];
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

const pad = (n: number) => String(n).padStart(2, '0');
/** Nom du mois dans la langue affichée, long (« décembre ») ou court (« déc. »). */
const monthOf = (d: Date, month: 'long' | 'short') => {
  try {
    return new Intl.DateTimeFormat(localeNow(), { month }).format(d);
  } catch {
    return String(d.getMonth() + 1);
  }
};
const LONG = { at: (d: Date) => monthOf(d, 'long') };

/** « 10 déc. · 09:12 », heure de l'appareil. */
export function stampOf(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? tNow().pro.stamp(d.getDate(), monthOf(d, 'short'), `${pad(d.getHours())}:${pad(d.getMinutes())}`) : '';
}
/** « 10 décembre ». */
export function dayOf(iso: string) {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? tNow().pro.dayMonth(d.getDate(), LONG.at(d), null) : '';
}

// ───────────── Campagne agricole

const at0 = (iso: string) => new Date(`${iso}T00:00:00`);
const longDay = (d: Date, year: boolean) => tNow().pro.dayMonth(d.getDate(), LONG.at(d), year ? d.getFullYear() : null);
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
  const k = tNow().pro.campaignView;
  const detail = start && end ? k.between(longDay(start, !sameYear), longDay(end, true)) : start ? (before ? k.fromDay(longDay(start, true)) : k.since(longDay(start, true))) : k.until(longDay(end!, true));
  const from = clamp(start ? position(start) : 0);
  const to = clamp(end ? position(end) + 1 / 365 : 1);
  return {
    days: show ? n : null,
    title: show ? (before ? k.daysToStart(n!) : k.daysToEnd(n!)) : before ? k.coming : k.running,
    detail,
    months: Array.from({ length: 12 }, (_, i) => {
      const m = new Date(today.getFullYear(), today.getMonth() + i, 15);
      const short = monthOf(m, 'short').replace('.', '');
      return { letter: monthOf(m, 'long').charAt(0).toUpperCase(), short: short.charAt(0).toUpperCase() + short.slice(1), on: (i + 1) / 12 > from && i / 12 < to };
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
  return days ? tNow().pro.campaignView.inDays(days) : null;
}
