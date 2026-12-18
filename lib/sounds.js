/**
 * SONS DE L'APPLICATION — le même fichier, à l'identique, dans l'application (lib/) et le site (src/lib/).
 *
 * Aucun fichier audio : chaque son est calculé (Web Audio), donc rien à télécharger. Deux timbres :
 * la lame de balafon (une note franche, boisée) pour le panier, la clochette pour ce qui fait plaisir.
 *
 * Chaque geste qui change quelque chose a le sien. Plus le moment compte, plus le son est riche : les
 * gestes ordinaires (`select`, `open`, `close`, `swipe`) sont très discrets, à peine un effleurement.
 *  - `select`  : un choix, un filtre, un onglet ;
 *  - `open` / `close` : une page ou une fenêtre s'ouvre (la note monte) ou se referme (elle descend) ;
 *  - `swipe`   : on passe à la vidéo suivante, un frottement d'air puis le clic de la vidéo qui se cale ;
 *  - `pop`     : J'aime sur une vidéo ou une photo, deux petites bulles qui montent ;
 *  - `send`    : un commentaire part, un lien est partagé, deux notes rondes ;
 *  - `add`     : une note de balafon ; plusieurs ajouts à la suite MONTENT la gamme ;
 *  - cascade   : une note par produit qui tombe dans le panier (`playCascade`) ;
 *  - `remove`  : la lame, plus grave, qui retombe ;
 *  - `love`    : deux clochettes douces, ajout aux favoris ;
 *  - `reward`  : clochettes qui s'envolent, cadeau ou livraison offerte gagnés ;
 *  - `welcome` : compte créé ou retrouvé ;
 *  - `success` : commande envoyée, l'accord entier ;
 *  - `notice`  : deux coups de cloche, nouvelle étape de la commande ;
 *  - `warn`    : deux notes sourdes, il manque quelque chose.
 *
 * Toujours actifs : pas de réglage dans l'application. Ils suivent le volume du téléphone et son
 * bouton silencieux (iPhone : session « ambiante »).
 */
const VOLUME = 0.5;
/** Gamme pentatonique (do, ré, mi, sol, la) : deux notes qui se suivent sonnent toujours juste. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
/** Au-delà, une suite d'ajouts est finie : la gamme repart du bas. */
const RUN_MS = 4000;

let ctx = null;
let out = null;
let run = { step: -1, at: 0 };
let last = { name: '', at: 0 };
/** Cascade en cours : sa sortie (pour la couper si une autre démarre), son départ et sa fin. */
let fall = { out: null, at: 0, end: 0 };

/** Le moteur audio s'ouvre au premier geste (règle des navigateurs) ; sans geste, pas de son. */
function engine(gesture) {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Ctx) return null;
  if (!ctx) {
    if (!gesture) return null;
    // iPhone : ne coupe pas la musique du client, et respecte le bouton silencieux.
    if (globalThis.navigator?.audioSession) globalThis.navigator.audioSession.type = 'ambient';
    ctx = new Ctx();
    out = ctx.createGain();
    out.gain.value = VOLUME;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 5200;
    out.connect(soft);
    soft.connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

/** Une note : ses partiels `[rapport, niveau, durée]`, attaque très brève, extinction naturelle. */
function note(partials, freq, when, gain, to) {
  const t = ctx.currentTime + Math.max(0, when);
  for (const [ratio, level, life] of partials) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.value = freq * ratio;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain * level, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + life);
    osc.connect(env);
    env.connect(to);
    osc.start(t);
    osc.stop(t + life + 0.02);
  }
}
/** Lame de balafon : la note, son harmonique haute très brève, et le choc de la mailloche. */
const bar = (freq, when, gain, length = 0.34, to = out) => note([[1, 1, length], [3.93, 0.22, length * 0.28], [9.2, 0.05, 0.03]], freq, when, gain, to);
/** Clochette : plus ronde, plus longue, partiels légèrement désaccordés. */
const bell = (freq, when, gain, length = 0.7) => note([[1, 1, length], [2.01, 0.3, length * 0.6], [2.76, 0.16, length * 0.35], [5.4, 0.05, length * 0.15]], freq, when, gain, out);

/** Note d'un ajout : elle monte tant que les ajouts s'enchaînent. */
export function nextStep(previous, now) {
  const follows = now - previous.at < RUN_MS;
  return { step: follows ? Math.min(previous.step + 1, SCALE.length - 1) : 0, at: now };
}

/** Note du i-ième produit d'une cascade de `n` : toute la gamme est montée, quel que soit le nombre. */
export const cascadeStep = (i, n) => (n <= 1 ? 0 : Math.min(SCALE.length - 1, Math.floor((i * SCALE.length) / n)));

/** Bulle : une note ronde dont la hauteur glisse. */
function bubble(from, to, when, length, gain) {
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length * 0.7);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(env);
  env.connect(out);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

let noise = null;
/** Souffle d'air : du bruit dont la couleur monte de `from` à `to`. */
function air(from, to, length, gain) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime;
  const source = ctx.createBufferSource();
  const color = ctx.createBiquadFilter();
  const env = ctx.createGain();
  source.buffer = noise;
  color.type = 'bandpass';
  color.Q.value = 0.9;
  color.frequency.setValueAtTime(from, t);
  color.frequency.exponentialRampToValueAtTime(to, t + length);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + length * 0.6);
  env.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(color);
  color.connect(env);
  env.connect(out);
  source.start(t, Math.random() * 0.4);
  source.stop(t + length + 0.02);
}

/** Effleurements : ils s'effacent quand un son qui compte vient de partir. */
const QUIET = new Set(['select', 'open', 'close', 'swipe']);

const SOUNDS = {
  select: () => bar(783.99, 0, 0.09, 0.09),
  open: () => {
    bar(523.25, 0, 0.08, 0.12);
    bar(783.99, 0.055, 0.08, 0.18);
  },
  close: () => {
    bar(659.25, 0, 0.07, 0.1);
    bar(440, 0.055, 0.07, 0.15);
  },
  swipe: () => {
    air(900, 3200, 0.16, 0.4);
    note([[1, 1, 0.035], [2.7, 0.5, 0.018]], 1250, 0.165, 0.2, out);
  },
  pop: () => {
    bubble(360, 760, 0, 0.1, 0.34);
    bubble(540, 1180, 0.085, 0.12, 0.34);
  },
  send: () => {
    bubble(560, 640, 0, 0.14, 0.3);
    bubble(840, 960, 0.09, 0.22, 0.3);
  },
  add: (now) => {
    run = nextStep(run, now);
    bar(SCALE[run.step], 0, 0.32);
  },
  remove: () => {
    bar(392, 0, 0.2, 0.16);
    bar(293.66, 0.07, 0.2, 0.26);
  },
  love: () => {
    bell(1318.51, 0, 0.13, 0.5);
    bell(1975.53, 0.1, 0.13, 0.8);
  },
  // Gagné pendant une cascade : on l'entend une fois le dernier produit tombé.
  reward: (now) => [1046.5, 1318.51, 1567.98, 2093].forEach((f, i) => bell(f, Math.max(0.16, (fall.end - now) / 1000 + 0.08) + i * 0.08, 0.15, 0.7)),
  welcome: () => {
    bar(392, 0, 0.26, 0.5);
    bar(587.33, 0.13, 0.26, 0.5);
    bell(1174.66, 0.27, 0.14, 0.9);
  },
  success: () => {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => bar(f, i * 0.11, 0.32, 0.6));
    bar(523.25, 0.5, 0.22, 0.9);
    [1046.5, 1318.51, 1567.98].forEach((f) => bell(f, 0.5, 0.12, 1.3));
  },
  notice: () => {
    bell(1174.66, 0, 0.2, 0.9);
    bell(880, 0.2, 0.2, 1.1);
  },
  warn: () => {
    bar(220, 0, 0.24, 0.16);
    bar(207.65, 0.13, 0.24, 0.22);
  },
};

/**
 * Plusieurs produits tombent dans le panier : une note à chaque arrivée, calée sur l'animation.
 * `landings` : instants d'arrivée en millisecondes, à partir de maintenant. Tout est programmé
 * d'avance sur l'horloge audio : vingt notes rapides restent régulières même si l'écran travaille.
 */
export function playCascade(landings) {
  if (landings.length === 0) return;
  try {
    if (!engine(true)) return;
    const now = Date.now();
    // Une cascade encore en train de sonner s'efface devant la nouvelle.
    fall.out?.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    const own = ctx.createGain();
    own.connect(out);
    const n = landings.length;
    landings.forEach((ms, i) => bar(SCALE[cascadeStep(i, n)], ms / 1000, i === n - 1 ? 0.34 : 0.24, i === n - 1 ? 0.5 : 0.2, own));
    fall = { out: own, at: now, end: now + Math.max(...landings) };
  } catch {
    // Un son qui échoue ne doit jamais gêner un geste.
  }
}

/** Joue un son. `gesture` : faux pour un son qui n'est pas déclenché par un toucher (notification). */
export function play(name, gesture = true) {
  if (!SOUNDS[name]) return;
  const now = Date.now();
  if (name === last.name && now - last.at < 60) return;
  // Un seul son par geste : l'effleurement laisse la place à celui qui dit quelque chose.
  if (QUIET.has(name) && (now - last.at < 140 || now < fall.end)) return;
  // Ajout en cascade : chaque produit qui tombe a déjà sa note.
  if (name === 'add' && now - fall.at < 400) return;
  try {
    if (!engine(gesture)) return;
    last = { name, at: now };
    SOUNDS[name](now);
  } catch {
    // Un son qui échoue ne doit jamais gêner un geste.
  }
}
