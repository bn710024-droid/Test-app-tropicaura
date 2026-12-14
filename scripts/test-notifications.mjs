// Boîte de notifications : `node scripts/test-notifications.mjs`
import assert from 'node:assert/strict';
import { EMPTY_BOX, byDay, dayStart, isUnread, markRead, moment, parseBox, receive, timeLabel } from '../lib/inbox.js';

const H = 3_600_000;
const now = new Date(2026, 11, 14, 15, 0).getTime();
const item = (id, at, more) => ({ id, kind: 'offre', title: id, body: '', at, open: null, ...more });

// Première ouverture : le récent est à lire, l'ancien ne fait pas de bruit.
const fresh = item('neuf', now - 2 * H);
const old = item('vieux', now - 10 * 24 * H);
const undated = item('sans-date', null);
let box = receive(EMPTY_BOX, [fresh, old, undated], now);
assert.deepEqual([fresh, old, undated].map((x) => isUnread(x, box, now)), [true, false, true]);
// Rien de nouveau : la même boîte, donc aucune écriture ni nouvel affichage.
assert.equal(receive(box, [fresh], now + H), box);

// Lu une fois, lu pour toujours ; un message arrivé après reste à lire.
box = markRead(box, ['neuf', 'sans-date']);
assert.equal(isUnread(fresh, box, now), false);
assert.equal(markRead(box, ['neuf']), box);
const later = item('suite', now + H);
box = receive(box, [fresh, later], now + H);
assert.equal(isUnread(later, box, now + H), true);

// Avant la lecture du stockage, aucun faux compteur.
assert.equal(isUnread(fresh, EMPTY_BOX, now), false);

// Rangement par jour, du plus récent au plus ancien.
const days = byDay([old, item('hier', now - 24 * H), fresh], receive(EMPTY_BOX, [], now), now);
assert.deepEqual(days.map((d) => d.label), ['Aujourd’hui', 'Hier', 'Vendredi 4 décembre']);
assert.deepEqual(days.map((d) => d.rows[0].item.id), ['neuf', 'hier', 'vieux']);

// Une vidéo n'a qu'un jour : vue le jour même, elle prend l'heure de son arrivée ; sinon, pas d'heure inventée.
const video = item('video', dayStart('2026-12-14'), { dayOnly: true });
const seen = receive(EMPTY_BOX, [video], now);
assert.equal(byDay([video], seen, now)[0].rows[0].at, now);
const before = item('avant', dayStart('2026-12-11'), { dayOnly: true });
assert.equal(timeLabel(before, before.at, now), '');

assert.equal(timeLabel(fresh, now - 30_000, now), 'À l’instant');
assert.equal(timeLabel(fresh, now - 12 * 60_000, now), 'Il y a 12 min');
assert.equal(timeLabel(fresh, now - 2 * H, now), 'Il y a 2 h');

// Stockage abîmé ou date illisible : jamais d'erreur.
assert.equal(parseBox('{oups'), EMPTY_BOX);
assert.equal(parseBox(null), EMPTY_BOX);
assert.deepEqual(parseBox(JSON.stringify(box)), box);
assert.equal(moment('n’importe quoi'), null);
assert.equal(dayStart(''), null);
console.log('Notifications : tout est bon.');
