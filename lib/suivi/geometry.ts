/**
 * Suivi de commande : géométrie des scènes composées (cagette S1/S2, porte S4).
 * Valeurs reprises telles quelles de `public/suivi/cagette/cagette.json` et `porte/porte.json`
 * (kit du 05/12/2026). Toutes les coordonnées sont en pixels de l'image d'origine.
 * Copie à l'identique du site (`site/src/lib/suivi/geometry.ts`).
 */

export type Pt = [number, number];
export type Quad = { tl: Pt; tr: Pt; br: Pt; bl: Pt };

type Slot = { layer: number; dy: number; shade: number; uv: Pt };

const SLOTS: Slot[] = [
  { layer: 1, dy: 110, shade: 0.6, uv: [0.18, 0.3] },
  { layer: 1, dy: 110, shade: 0.6, uv: [0.5, 0.28] },
  { layer: 1, dy: 110, shade: 0.6, uv: [0.82, 0.3] },
  { layer: 1, dy: 110, shade: 0.6, uv: [0.2, 0.75] },
  { layer: 1, dy: 110, shade: 0.6, uv: [0.52, 0.72] },
  { layer: 1, dy: 110, shade: 0.6, uv: [0.84, 0.74] },
  { layer: 2, dy: 10, shade: 0.9, uv: [0.3, 0.4] },
  { layer: 2, dy: 10, shade: 0.9, uv: [0.66, 0.38] },
  { layer: 2, dy: 10, shade: 0.9, uv: [0.16, 0.62] },
  { layer: 2, dy: 10, shade: 0.9, uv: [0.48, 0.6] },
  { layer: 2, dy: 10, shade: 0.9, uv: [0.8, 0.62] },
  { layer: 3, dy: -70, shade: 1.0, uv: [0.42, 0.5] },
  { layer: 3, dy: -70, shade: 1.0, uv: [0.62, 0.48] },
];

/** Cagette seule, image 1536×1024. */
export const CRATE = {
  size: [1536, 1024] as Pt,
  rim: { back: { l: [480, 150] as Pt, r: [1470, 300] as Pt }, front: { l: [70, 380] as Pt, r: [1240, 585] as Pt } },
  label: { tl: [348, 486], tr: [910, 578], br: [920, 826], bl: [358, 722] } as Quad,
  /** Plus grand côté d'un produit : 30 % de la largeur de la cagette. */
  piece: 0.3 * 1536,
  dyScale: 1,
};

/** Porte + cagette vide, image 1122×1402 (même cadrage que la scène 4:5). */
export const DOOR = {
  size: [1122, 1402] as Pt,
  rim: { back: { l: [360, 735] as Pt, r: [1070, 818] as Pt }, front: { l: [100, 865] as Pt, r: [905, 1000] as Pt } },
  label: { tl: [299, 940], tr: [692, 996], br: [697, 1172], bl: [302, 1104] } as Quad,
  piece: 235,
  dyScale: 0.7,
};

export type Geo = typeof CRATE;

/** Graine stable : la même commande donne toujours la même cagette. */
export function seedOf(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Tirage pseudo-aléatoire reproductible (mulberry32). */
export function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Point d'un emplacement (u, v) dans le bord intérieur de la cagette. */
export function slotPoint(geo: Geo, [u, v]: Pt): Pt {
  const top = lerp(geo.rim.back.l, geo.rim.back.r, u);
  const bottom = lerp(geo.rim.front.l, geo.rim.front.r, u);
  return lerp(top, bottom, v);
}

/** Un produit de la commande à poser dans la cagette (`S` : adresse sur le site, image embarquée dans l'application). */
export type Ware<S = string> = { key: string; src: S; qty: number; fresh: boolean };

export type Piece<S = string> = {
  id: string;
  src: S;
  /** Centre, en pixels de l'image de la scène. */
  x: number;
  y: number;
  /** Plus grand côté, en pixels de l'image. */
  size: number;
  rot: number;
  shade: number;
  layer: number;
  /** Rang de chute (S2) : couche 1 d'abord, puis du fond vers l'avant. */
  order: number;
};

/**
 * Répartit les 13 emplacements entre les produits, proportionnellement aux quantités, en boucle
 * (une commande de 2 mangues remplit quand même toute la cagette). Les produits sont mêlés d'un
 * emplacement à l'autre plutôt qu'empilés par couche.
 */
export function distribute<S>(wares: Ware<S>[], slots = SLOTS.length): number[] {
  const list = wares.filter((w) => w.qty > 0);
  if (list.length === 0) return [];
  const total = list.reduce((s, w) => s + w.qty, 0);
  const given = list.map(() => 0);
  const out: number[] = [];
  for (let i = 0; i < slots; i++) {
    // Le produit le plus en retard sur sa part reçoit l'emplacement suivant.
    let best = 0;
    let gap = -Infinity;
    list.forEach((w, j) => {
      const d = ((i + 1) * w.qty) / total - given[j];
      if (d > gap + 1e-9) {
        gap = d;
        best = j;
      }
    });
    given[best] += 1;
    out.push(wares.indexOf(list[best]));
  }
  return out;
}

/** Les 13 produits posés dans la cagette, triés de l'arrière vers l'avant (ordre d'affichage). */
export function layoutPieces<S>(geo: Geo, wares: Ware<S>[], seedText: string): Piece<S>[] {
  const random = rng(seedOf(seedText));
  const owner = distribute(wares);
  const pieces: Piece<S>[] = [];
  SLOTS.forEach((slot, i) => {
    const ware = wares[owner[i]];
    const [x, y] = slotPoint(geo, slot.uv);
    const size = geo.piece * (0.95 + random() * 0.1);
    const rot = (random() * 2 - 1) * 35;
    if (!ware) return;
    pieces.push({
      id: `p${i}`,
      src: ware.src,
      x,
      y: y + slot.dy * geo.dyScale,
      size,
      rot,
      shade: slot.shade,
      layer: slot.layer,
      order: 0,
    });
  });
  pieces.sort((a, b) => a.layer - b.layer || a.y - b.y);
  pieces.forEach((p, i) => (p.order = i));
  return pieces;
}

/** Deux feuilles posées sur le dessus (seulement si la commande contient un fruit frais). */
export function leafSpots(geo: Geo, length: number) {
  const a = slotPoint(geo, [0.34, 0.42]);
  const b = slotPoint(geo, [0.7, 0.46]);
  const lift = -80 * geo.dyScale;
  return [
    { id: 'f1', file: 'feuille-1', x: a[0], y: a[1] + lift, length, rot: -28 },
    { id: 'f4', file: 'feuille-4', x: b[0], y: b[1] + lift, length, rot: 22 },
  ];
}

/** Point du quadrilatère par interpolation bilinéaire (u, v dans [0, 1]). */
export function quadPoint(q: Quad, u: number, v: number): Pt {
  return lerp(lerp(q.tl, q.tr, u), lerp(q.bl, q.br, u), v);
}

/** Quadrilatère intérieur, avec une marge (fraction) de chaque côté. */
export function inset(q: Quad, m: number): Quad {
  return { tl: quadPoint(q, m, m), tr: quadPoint(q, 1 - m, m), br: quadPoint(q, 1 - m, 1 - m), bl: quadPoint(q, m, 1 - m) };
}

/**
 * Matrice 4×4 (ordre CSS `matrix3d`, colonne par colonne) qui envoie un rectangle w×h posé en
 * (0, 0) sur un quadrilatère quelconque : la marque d'encre épouse la perspective de l'étiquette.
 */
export function quadMatrix(w: number, h: number, q: Quad): number[] {
  const [x0, y0] = q.tl;
  const [x1, y1] = q.tr;
  const [x2, y2] = q.br;
  const [x3, y3] = q.bl;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + hh * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + hh * y3;
  return [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1];
}

/** Centre d'un quadrilatère. */
export function quadCenter(q: Quad): Pt {
  return quadPoint(q, 0.5, 0.5);
}
