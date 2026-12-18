/**
 * Suivi de commande : minutage des scènes composées, valeurs exactes du cahier (§ 4.3 à 4.5).
 * Fonctions pures du temps `t` (ms) : le site les appelle à chaque image (framer-motion),
 * l'application dans ses styles animés (react-native-reanimated, d'où « worklet »).
 * Distances en pixels de l'image d'origine : l'appelant multiplie par son échelle `k`.
 * Copie à l'identique du site (`site/src/lib/suivi/timeline.ts`).
 */

export type Pose = { x: number; y: number; sx: number; sy: number; r: number; o: number; blur: number };
const REST: Pose = { x: 0, y: 0, sx: 1, sy: 1, r: 0, o: 1, blur: 0 };

export function clamp01(v: number) {
  'worklet';
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
export function easeInOut(p: number) {
  'worklet';
  return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
}
export function easeOut(p: number) {
  'worklet';
  return 1 - (1 - p) * (1 - p) * (1 - p);
}
/** Oscillation amortie : amplitude `a`, période `period` ms, durée `life` ms. */
export function damped(s: number, a: number, period: number, life: number) {
  'worklet';
  if (s < 0 || s > life) return 0;
  return a * (1 - s / life) * Math.exp((-3 * s) / life) * Math.sin((2 * Math.PI * s) / period);
}

// ───────────── S1 « Validée » (et S0 « En validation » : la même entrée, sans tampon)

export const S1 = { rise: 700, stampIn: [600, 1200], slam: [1200, 1380], impact: 1380, out: [1440, 1940], sheen: [2400, 3600], zoom: 5000, end: 5000 };

/** Caméra : zoom lent 1 → 1,05 sur 5 s, secousse de 14 px amortie en 400 ms à l'impact. */
export function s1Camera(t: number, stamp: boolean): Pose {
  'worklet';
  const z = 1 + 0.05 * easeOut(clamp01(t / S1.zoom));
  const shake = stamp ? damped(t - S1.impact, 14, 90, 400) : 0;
  return { ...REST, x: shake, y: shake * 0.35, sx: z, sy: z };
}

/** Cagette : monte de 120 px en apparaissant (0–700 ms), s'écrase de 2,5 % à l'impact. */
export function s1Crate(t: number, stamp: boolean): Pose {
  'worklet';
  const p = easeInOut(clamp01(t / S1.rise));
  const s = t - S1.impact;
  const squash = stamp && s >= 0 && s < 260 ? 0.025 * Math.sin((Math.PI * s) / 260) : 0;
  return { ...REST, y: 120 * (1 - p), o: p, sy: 1 - squash, sx: 1 + squash * 0.4 };
}

/**
 * Tampon, position du bas de sa face (relative au centre de l'étiquette) :
 * arrive du haut à droite (600–1200), s'abat (1200–1380, t^2,2), repart (1440–1940).
 */
export function s1Stamp(t: number): Pose {
  'worklet';
  const hover = -420;
  if (t < S1.stampIn[0]) return { ...REST, o: 0, y: hover - 380, x: 520 };
  if (t < S1.stampIn[1]) {
    const p = easeOut(clamp01((t - S1.stampIn[0]) / 600));
    return { ...REST, x: 520 * (1 - p), y: hover - 380 * (1 - p), r: 14 * (1 - p), o: clamp01(p * 2.5) };
  }
  if (t < S1.slam[1]) {
    const p = Math.pow(clamp01((t - S1.slam[0]) / 180), 2.2);
    return { ...REST, y: hover * (1 - p), blur: 6 * p };
  }
  if (t < S1.out[0]) {
    const s = t - S1.impact;
    return { ...REST, sy: 1 - 0.05 * Math.sin(Math.PI * clamp01(s / 60)) };
  }
  const p = clamp01((t - S1.out[0]) / 500);
  const e = p * p;
  return { ...REST, y: -560 * e, x: 90 * e, r: 8 * e, o: 1 - clamp01((p - 0.35) / 0.65) };
}

/** Flash blanc radial à l'impact : 0,35 → 0 en 300 ms. */
export function s1Flash(t: number) {
  'worklet';
  const s = t - S1.impact;
  return s < 0 || s > 300 ? 0 : 0.35 * (1 - s / 300);
}

/** Onde circulaire verte : grandit et s'efface en 650 ms. */
export function s1Ring(t: number) {
  'worklet';
  const s = t - S1.impact;
  if (s < 0 || s > 650) return { scale: 0, o: 0 };
  const p = s / 650;
  return { scale: 0.2 + 1.6 * easeOut(p), o: 0.55 * (1 - p) };
}

/** Marque d'encre : apparaît en 120 ms à l'impact, puis le halo vert respire. */
export function s1Mark(t: number) {
  'worklet';
  const s = t - S1.impact;
  if (s < 0) return { o: 0, glow: 0 };
  const o = clamp01(s / 120);
  const glow = s < 400 ? 0.5 * (1 - s / 400) + 0.25 * (s / 400) : 0.25 + 0.15 * Math.sin(((s - 400) / 2200) * 2 * Math.PI);
  return { o, glow };
}

/** Reflet de lumière diagonal qui balaie la cagette (2400–3600 ms), position de -1 à 1. */
export function s1Sheen(t: number) {
  'worklet';
  const p = clamp01((t - S1.sheen[0]) / (S1.sheen[1] - S1.sheen[0]));
  return { pos: -1.2 + 2.4 * easeInOut(p), o: p > 0 && p < 1 ? Math.sin(Math.PI * p) : 0 };
}

/** Goutte d'encre (ou d'eau) : départ (0, 0), vitesse (vx, vy) px/ms, gravité g px/ms², durée `life`. */
export function droplet(s: number, vx: number, vy: number, g: number, life: number, alpha: number): Pose {
  'worklet';
  if (s < 0 || s > life) return { ...REST, o: 0 };
  return { ...REST, x: vx * s, y: vy * s + 0.5 * g * s * s, o: alpha * (1 - Math.pow(s / life, 2)) };
}

// ───────────── S2 « Préparation »

export const S2 = { first: 350, every: 270, fall: 420, lift: 720, leaves: [4100, 4350], leafFall: 900, zoom: 6000 };

/** Fin de chute du produit n°`i`. */
export function s2Land(i: number) {
  'worklet';
  return S2.first + S2.every * i + S2.fall;
}

/** Produit n°`i` : chute de 720 px (t²) en 420 ms, +60° → 0°, écrasement 7 %, rebond de 18 px. */
export function s2Piece(t: number, i: number): Pose {
  'worklet';
  const start = S2.first + S2.every * i;
  if (t < start) return { ...REST, o: 0, y: -S2.lift };
  const p = clamp01((t - start) / S2.fall);
  if (p < 1) return { ...REST, y: -S2.lift * (1 - p * p), r: 60 * (1 - p), blur: 3.5 * p };
  const s = t - start - S2.fall;
  const squash = s < 180 ? 0.07 * Math.sin((Math.PI * s) / 180) : 0;
  const bounce = s < 520 ? -18 * Math.exp(-s / 140) * Math.abs(Math.sin((Math.PI * s) / 200)) : 0;
  return { ...REST, y: bounce, sy: 1 - squash, sx: 1 + squash * 0.5 };
}

/** Rang du dernier produit tombé à l'instant `t` (-1 : aucun encore). */
export function s2LastImpact(t: number, count: number) {
  'worklet';
  let last = -1;
  for (let i = 0; i < count; i++) if (t >= s2Land(i)) last = i;
  return last;
}

/** Secousse de la cagette (3 px) à chaque impact. */
export function s2Crate(t: number, count: number): Pose {
  'worklet';
  const i = s2LastImpact(t, count);
  const s = i < 0 ? -1 : t - s2Land(i);
  return { ...REST, x: damped(s, 3, 70, 260), y: Math.abs(damped(s, 1.5, 70, 200)) };
}

/** Caméra : zoom lent 1 → 1,04 sur 6 s. */
export function s2Camera(t: number): Pose {
  'worklet';
  const z = 1 + 0.04 * easeOut(clamp01(t / S2.zoom));
  return { ...REST, sx: z, sy: z };
}

/** Feuille qui tombe en zigzag (900 ms) jusqu'à sa place sur le dessus. */
export function s2Leaf(t: number, start: number): Pose {
  'worklet';
  if (t < start) return { ...REST, o: 0, y: -600 };
  const p = clamp01((t - start) / S2.leafFall);
  const e = easeOut(p);
  return { ...REST, y: -600 * (1 - e), x: 70 * Math.sin(p * Math.PI * 3) * (1 - p), r: 40 * Math.sin(p * Math.PI * 2.5) * (1 - p), o: clamp01(p * 4) };
}

// ───────────── S4 « Livrée » (boucle)

export const S4 = { loop: 6000 };

/** Zoom 1 → 1,03 → 1 sur 6 s, va-et-vient horizontal de ±6 px. */
export function s4Camera(t: number): Pose {
  'worklet';
  const p = (t % S4.loop) / S4.loop;
  const z = 1 + 0.03 * Math.sin(Math.PI * p) * Math.sin(Math.PI * p);
  return { ...REST, sx: z, sy: z, x: 6 * Math.sin(2 * Math.PI * p) };
}

/** Feuille qui tombe en tournoyant sur un bord (cycle `period`, décalage `phase`). */
export function s4Leaf(t: number, period: number, phase: number, drift: number, fall: number): Pose {
  'worklet';
  const p = ((t + phase) % period) / period;
  return {
    ...REST,
    y: fall * p,
    x: drift * Math.sin(p * Math.PI * 4),
    r: 360 * p * (drift > 0 ? 1 : -1),
    sx: Math.cos(p * Math.PI * 6) * 0.6 + 0.4,
    o: p < 0.12 ? p / 0.12 : p > 0.85 ? (1 - p) / 0.15 : 1,
  };
}

/** Scintillement d'une goutte : bref éclat toutes les `period` ms. */
export function sparkle(t: number, period: number, phase: number) {
  'worklet';
  const p = ((t + phase) % period) / period;
  return p < 0.16 ? Math.sin((Math.PI * p) / 0.16) : 0;
}

/** Ombre de feuillage qui bouge doucement sur le mur et le sol. */
export function s4Foliage(t: number): Pose {
  'worklet';
  const a = (t / 7000) * 2 * Math.PI;
  return { ...REST, x: 14 * Math.sin(a), y: 6 * Math.sin(a * 1.7), r: 1.2 * Math.sin(a * 0.8), o: 0.85 + 0.15 * Math.sin(a * 2.3) };
}
