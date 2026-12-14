/**
 * BOÎTE DE NOTIFICATIONS — le même fichier, à l'identique, dans l'application (lib/) et le site (src/lib/).
 *
 * Rien n'est inventé ni stocké ailleurs : les messages viennent de ce que la tour publie déjà (étapes
 * des commandes, offres et annonces en cours, vidéos et photos). L'appareil retient seulement, par
 * compte, quand il a vu chaque message pour la première fois et lesquels sont lus.
 */
const DAY = 86_400_000;
/** À la toute première ouverture, ce qui est plus vieux que cela est déjà considéré comme lu. */
const OLD_MS = 3 * DAY;
const KEEP = 400;

export const EMPTY_BOX = { since: 0, seen: {}, read: [] };

/** Lecture tolérante de ce qui est gardé sur l'appareil. */
export function parseBox(text) {
  try {
    const b = JSON.parse(text ?? 'null');
    if (!b || typeof b !== 'object' || !(b.since > 0)) return EMPTY_BOX;
    const seen = Object.fromEntries(Object.entries(b.seen ?? {}).filter(([, at]) => typeof at === 'number'));
    return { since: b.since, seen, read: (Array.isArray(b.read) ? b.read : []).filter((x) => typeof x === 'string') };
  } catch {
    return EMPTY_BOX;
  }
}

/** Messages reçus : la première fois qu'on les voit est notée. Renvoie la même boîte si rien n'est nouveau. */
export function receive(box, items, now = Date.now()) {
  const fresh = items.filter((x) => !(x.id in box.seen));
  if (box.since > 0 && fresh.length === 0) return box;
  const all = [...Object.entries(box.seen), ...fresh.map((x) => [x.id, now])];
  return { since: box.since || now, seen: Object.fromEntries(all.slice(-KEEP)), read: box.read.slice(-KEEP) };
}

/** Moment d'un message. Une publication n'a qu'un jour : vue ce jour-là, son heure est celle où elle est arrivée. */
export function momentOf(item, box, now = Date.now()) {
  const seen = box.seen[item.id] ?? now;
  if (item.at === null) return seen;
  if (item.dayOnly && dayKey(seen) === dayKey(item.at)) return seen;
  return Math.min(item.at, now);
}

const dayKey = (t) => new Date(t).toDateString();

export function isUnread(item, box, now = Date.now()) {
  if (!box.since || box.read.includes(item.id)) return false;
  return momentOf(item, box, now) > box.since - OLD_MS;
}

export function markRead(box, ids) {
  const more = ids.filter((id) => !box.read.includes(id));
  return more.length === 0 ? box : { ...box, read: [...box.read, ...more].slice(-KEEP) };
}

/** Du plus récent au plus ancien, rangés par jour : « Aujourd'hui », « Hier », puis la date. */
export function byDay(items, box, now = Date.now()) {
  const list = items.map((item) => ({ item, at: momentOf(item, box, now) })).sort((a, b) => b.at - a.at);
  const days = [];
  for (const x of list) {
    const key = dayKey(x.at);
    const last = days.at(-1);
    if (last?.key === key) last.rows.push(x);
    else days.push({ key, label: dayLabel(x.at, now), rows: [x] });
  }
  return days;
}

export function dayLabel(at, now = Date.now()) {
  if (dayKey(at) === dayKey(now)) return 'Aujourd’hui';
  const before = new Date(now);
  before.setDate(before.getDate() - 1);
  if (dayKey(at) === dayKey(before)) return 'Hier';
  const d = new Date(at);
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  const text = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? null : { year: 'numeric' }) });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** « À l'instant », « Il y a 12 min », « Il y a 3 h », puis l'heure. Rien quand seul le jour est connu. */
export function timeLabel(item, at, now = Date.now()) {
  if (item.dayOnly && at === item.at) return '';
  const min = Math.floor((now - at) / 60_000);
  if (dayKey(at) === dayKey(now)) return min < 1 ? 'À l’instant' : min < 60 ? `Il y a ${min} min` : `Il y a ${Math.floor(min / 60)} h`;
  return new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

/** « 2026-12-14 » : minuit ce jour-là, à l'heure de l'appareil ; illisible : `null`. */
export function dayStart(iso) {
  const [y, m, d] = String(iso ?? '').split('-').map(Number);
  const at = new Date(y, m - 1, d).getTime();
  return Number.isNaN(at) ? null : at;
}

/** Date de la tour ; absente ou illisible : `null`. */
export function moment(iso) {
  const at = Date.parse(iso ?? '');
  return Number.isNaN(at) ? null : at;
}
