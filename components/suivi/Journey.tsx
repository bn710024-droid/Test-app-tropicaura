/**
 * Suivi de commande, scène immersive (§ refonte 12/2026). Fichier PARTAGÉ, copié à l'identique
 * dans l'application (`app/components/suivi/Journey.tsx`) et dans le site
 * (`site/src/components/suivi/Journey.tsx`) : ne dépend que de React et du DOM.
 *
 * La scène a la proportion exacte de son fond (9:16 sur téléphone, 16:9 sur ordinateur) : chaque
 * objet est placé en fraction du fond, donc toujours posé au même endroit (boîte sur la table,
 * navire sur l'horizon), quelle que soit la largeur. Les mouvements passent par des animations
 * CSS (transform et opacity seulement) : fluides sur Safari iPhone, sans JavaScript à chaque image.
 */
import React, { useEffect, useMemo } from 'react';

export type JStage = 'vide' | 'attente' | 'confirmee' | 'preparation' | 'pret' | 'expediee' | 'livree' | 'annulee';
export type JTransport = 'moto' | 'avion' | 'bateau';
export type JVariant = 'mobile' | 'desktop';
type Plate = 'validee' | 'preparation' | 'route' | 'ciel' | 'mer' | 'livree';

export type JourneyImages = {
  plates: Record<JVariant, Record<Plate, string>>;
  boxOpen: string;
  boxFront: string;
  lid: string;
  boxClosed: string;
  seal: string;
  moto: string;
  plane: string;
  ship: string;
  /** Médaillons de la ligne d'étapes (disques détourés, fond transparent). */
  medals: Record<'validee' | 'preparation' | JTransport | 'livree', string>;
};

/** Heures réelles de chaque étape (ISO), quand elles sont connues : jamais inventées. */
export type JourneyTimes = Partial<Record<'confirmee' | 'preparation' | 'pret' | 'expediee' | 'livree', string>>;

export type JourneyFonts = { poster: string; display: string; sans: string; bold: string };

export type JourneyProps = {
  variant: JVariant;
  width: number;
  stage: JStage;
  transport: JTransport;
  images: JourneyImages;
  fonts: JourneyFonts;
  /** Photos détourées des produits qui tombent dans la boîte (déjà comptées, 18 au plus). */
  products: string[];
  /** Ligne au-dessus du titre (« COMMANDE TA-1234 »). */
  overline?: string;
  title: string;
  sub?: string;
  /** En-tête posé en haut de la scène (« MES COMMANDES » et le bouton Historique). */
  header?: React.ReactNode;
  /** Contenu sous l'en-tête (choix entre plusieurs commandes en cours). */
  belowHeader?: React.ReactNode;
  /** Joue l'apparition complète (anneau validé, boîte qui se remplit). Faux : état final direct. */
  play: boolean;
  onPlayed?: () => void;
  /** Hauteur réservée en bas (barre d'onglets de l'application) : le texte reste au-dessus. */
  bottomInset?: number;
  onScrollCue?: () => void;
  cueLabel?: string;
  /** Marge du haut (encoche) : la ligne d'étapes reste sous le titre de l'en-tête. */
  topInset?: number;
  /** Couleur de la page sous la scène : le bas de la scène s'y fond, sans bord net. */
  fadeTo?: string;
  /** Heures des étapes, affichées sous les médaillons (« — » quand l'heure n'est pas connue). */
  times?: JourneyTimes;
  /**
   * Ordinateur : hauteur visible voulue (écran sous la barre du haut). La scène garde toute la
   * largeur et son fond est recadré en hauteur (68 % du fond au moins), au lieu de rétrécir.
   */
  height?: number;
};

const RATIO: Record<JVariant, number> = { mobile: 1672 / 941, desktop: 941 / 1672 };
const LIME = '#C8F25A';
const BOX_OPEN = 671 / 900;
const BOX_CLOSED = 647 / 900;
const LID = 549 / 900;
const MOTO = 1224 / 700;
const PLANE = 286 / 1100;
const SHIP = 424 / 1100;

/** Placement des objets, en fraction du fond (x, y = point d'ancrage ; w = largeur). */
const LAYOUT = {
  mobile: {
    /** Part du haut du fond masquée : la scène tient au-dessus de la barre d'onglets. */
    shift: 0.08,
    box: { x: 0.5, bottom: 0.655, w: 0.6 },
    moto: { x: 0.53, bottom: 0.705, h: 0.29 },
    plane: { x: 0.56, y: 0.465, w: 0.84 },
    ship: { x: 0.5, bottom: 0.545, w: 0.96 },
    ring: { x: 0.5, y: 0.43, r: 0.17 },
    /** Ligne d'étapes : bande à elle, sous l'en-tête (px sous l'encoche), marges latérales. */
    rail: { top: 110, side: 12 },
    text: { top: 0.69 },
  },
  desktop: {
    shift: 0,
    box: { x: 0.71, bottom: 0.81, w: 0.27 },
    moto: { x: 0.74, bottom: 0.95, h: 0.58 },
    plane: { x: 0.7, y: 0.46, w: 0.44 },
    ship: { x: 0.66, bottom: 0.66, w: 0.46 },
    ring: { x: 0.72, y: 0.42, r: 0.11 },
    /** Ligne d'étapes à hauteur fixe (fraction de la scène) : le titre pousse vers le haut, jamais elle. */
    rail: { top: 0.655, side: 0 },
    text: { top: 0.36 },
  },
} as const;

/** Décalage vertical d'un fond (fraction du fond) : sur « livrée », le carton de la photo passe sous la ligne d'étapes. */
const PLATE_DY: Record<JVariant, Partial<Record<Plate, number>>> = { mobile: { livree: 0.075 }, desktop: {} };

/** Hauteur (fraction du fond) qui reste en place quand le fond est agrandi : le haut de la boîte. */
const PLATE_ANCHOR = 0.36;

const plateOf = (stage: JStage, transport: JTransport): Plate =>
  stage === 'preparation' || stage === 'pret' || stage === 'vide'
    ? 'preparation'
    : stage === 'expediee'
      ? transport === 'moto'
        ? 'route'
        : transport === 'avion'
          ? 'ciel'
          : 'mer'
      : stage === 'livree'
        ? 'livree'
        : 'validee';

/** Partie visible du fond, en pixels du fond : haut, bas (scène recadrée sur un écran peu haut). */
type View = { top: number; bottom: number };

/** Rang sur la ligne d'étapes : 0 validée … 3 livrée ; -1 avant validation. */
const rankOf = (stage: JStage) =>
  ({ vide: -1, attente: -1, annulee: -1, confirmee: 0, preparation: 1, pret: 1, expediee: 2, livree: 3 })[stage];

const CSS = `
@keyframes j-fade{from{opacity:0}to{opacity:1}}
@keyframes j-hide{from{opacity:1}to{opacity:0}}
@keyframes j-out{from{opacity:1;transform:scale(1)}to{opacity:0;transform:scale(.86)}}
@keyframes j-up{from{opacity:0;transform:translate3d(0,18px,0)}to{opacity:1;transform:none}}
@keyframes j-draw{from{stroke-dashoffset:var(--len)}to{stroke-dashoffset:0}}
@keyframes j-zoom{from{transform:scale(1.09)}to{transform:scale(1)}}
@keyframes j-drift{from{transform:scale(1) translate3d(0,0,0)}to{transform:scale(1.045) translate3d(-1%,-.6%,0)}}
@keyframes j-pulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(2.6);opacity:0}}
@keyframes j-glow{0%,100%{opacity:.55}50%{opacity:1}}
@keyframes j-fall{0%{transform:translate3d(var(--dx),var(--from),0) rotate(var(--r0));opacity:0}8%{opacity:1}100%{transform:translate3d(0,0,0) rotate(var(--r1));opacity:1}}
@keyframes j-lid{0%{transform:translate3d(0,-120%,0);opacity:0}25%{opacity:1}100%{transform:translate3d(0,0,0);opacity:1}}
@keyframes j-thud{0%,100%{transform:scale(1)}40%{transform:scale(1.025,.975)}}
@keyframes j-stamp{0%{transform:translate(-50%,-50%) scale(2.2) rotate(-14deg);opacity:0}60%{transform:translate(-50%,-50%) scale(.92) rotate(2deg);opacity:1}100%{transform:translate(-50%,-50%) scale(1) rotate(0);opacity:1}}
@keyframes j-glint{from{transform:translate3d(-120%,0,0) skewX(-18deg)}to{transform:translate3d(320%,0,0) skewX(-18deg)}}
@keyframes j-ride{from{transform:translate3d(18%,-34%,0) scale(.22);opacity:0}15%{opacity:1}to{transform:translate3d(0,0,0) scale(1);opacity:1}}
@keyframes j-idle{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,-.6%,0)}}
@keyframes j-fly{from{transform:translate3d(-70%,26%,0) rotate(5deg);opacity:0}20%{opacity:1}to{transform:translate3d(0,0,0) rotate(0);opacity:1}}
@keyframes j-float{0%,100%{transform:translate3d(0,0,0) rotate(0)}50%{transform:translate3d(0,-3%,0) rotate(-.8deg)}}
@keyframes j-sail{from{transform:translate3d(-14%,0,0);opacity:0}to{transform:translate3d(0,0,0);opacity:1}}
@keyframes j-bob{0%,100%{transform:translate3d(0,0,0) rotate(0)}50%{transform:translate3d(0,1.2%,0) rotate(.45deg)}}
@keyframes j-trail{0%,100%{opacity:.55;transform:rotate(-11deg) scaleX(1)}50%{opacity:1;transform:rotate(-11deg) scaleX(1.06)}}
@keyframes j-medal{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}
@keyframes j-ring{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.55);opacity:0}}
@keyframes j-cue{0%,100%{transform:translate3d(0,0,0)}50%{transform:translate3d(0,4px,0)}}
.j-root *{box-sizing:border-box}
.j-cue:focus-visible{outline:2px solid ${LIME};outline-offset:4px;border-radius:999px}
`;

function useStyleSheet() {
  useEffect(() => {
    if (typeof document === 'undefined' || document.getElementById('journey-css')) return;
    const el = document.createElement('style');
    el.id = 'journey-css';
    el.textContent = CSS;
    document.head.appendChild(el);
  }, []);
}

const abs: React.CSSProperties = { position: 'absolute' };
const anim = (name: string, ms: number, delay = 0, ease = 'cubic-bezier(.22,1,.36,1)', extra = 'both') => `${name} ${ms}ms ${ease} ${delay}ms ${extra}`;
const loop = (name: string, ms: number, delay = 0, ease = 'ease-in-out') => `${name} ${ms}ms ${ease} ${delay}ms infinite`;

/** Petit générateur pseudo-aléatoire stable (même chute à chaque affichage d'une commande). */
function rng(seed: number) {
  let s = seed || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/* ───────────── Ligne d'étapes : médaillons sur un fil lumineux ───────────── */

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
/** « 10 déc. · 14:32 » (heure de l'appareil), ou rien si la date est illisible. */
function stamp(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

type RailProps = { width: number; variant: JVariant; rank: number; transport: JTransport; fonts: JourneyFonts; delay: number; images: JourneyImages; times?: JourneyTimes; medal: number };

function Rail({ width, variant, rank, transport, fonts, delay, images, times, medal }: RailProps) {
  const desktop = variant === 'desktop';
  const col = width / 4;
  const big = Math.round(medal * 1.16);
  const labelSize = desktop ? Math.min(12.5, col / 10) : Math.min(9.5, col / 9.4);
  const timeSize = desktop ? Math.min(14, col / 9.2) : Math.min(10.5, col / 8.4);
  const lift = desktop ? medal * 0.32 : medal * 0.28;
  const cy = big / 2 + lift;
  // Fil en légère courbe : les extrémités plus basses que le centre, comme un horizon.
  const yAt = (x: number) => cy - lift * 4 * (x / width) * (1 - x / width);
  const xs = [0, 1, 2, 3].map((i) => col * (i + 0.5));
  const N = 48;
  const path = Array.from({ length: N + 1 }, (_, k) => {
    const x = (width * k) / N;
    return `${k ? 'L' : 'M'}${x.toFixed(1)},${yAt(x).toFixed(1)}`;
  }).join(' ');
  // Partie parcourue : jusqu'à l'étape en cours, puis un peu vers la suivante (la comète).
  const head = rank < 0 ? 0 : rank >= 3 ? width : xs[rank] + col * 0.5;
  let len = 0;
  for (let k = 1; k <= N; k++) len += Math.hypot(width / N, yAt((width * k) / N) - yAt((width * (k - 1)) / N));
  len = Math.ceil(len) + 2;
  const keys: (keyof JourneyTimes)[] = ['confirmee', 'preparation', 'expediee', 'livree'];
  const label = ['Validée', 'Préparation', transport === 'avion' ? 'En vol' : transport === 'bateau' ? 'En mer' : 'En route', 'Livrée'];
  const medals = [images.medals.validee, images.medals.preparation, images.medals[transport], images.medals.livree];
  const id = `j-rail-${variant}`;
  const drawMs = 1300;
  // Libellés et heures sur une même rangée, sous le médaillon le plus bas : alignés au cordeau.
  const rowTop = Math.ceil(big + lift * 0.6 + (desktop ? 14 : 10));
  const h = Math.ceil(rowTop + labelSize * 1.25 + 5 + timeSize * 1.3);
  return (
    <div data-rail style={{ position: 'relative', width, height: h, pointerEvents: 'none' }} aria-label={`Étape ${Math.max(0, rank) + 1} sur 4 : ${label[Math.max(0, rank)]}`}>
      <svg width={width} height={big + lift} viewBox={`0 0 ${width} ${big + lift}`} style={{ ...abs, left: 0, top: 0, overflow: 'visible', animation: anim('j-fade', 600, delay) }} aria-hidden>
        <defs>
          <filter id={`${id}-glow`} x="-10%" y="-400%" width="120%" height="900%">
            <feGaussianBlur stdDeviation={desktop ? 4 : 3} />
          </filter>
          <linearGradient id={`${id}-rest`} x1="0" x2={width} y1="0" y2="0" gradientUnits="userSpaceOnUse">
            <stop offset={Math.min(0.99, head / width)} stopColor={LIME} stopOpacity={0.55} />
            <stop offset="1" stopColor={LIME} stopOpacity={0.08} />
          </linearGradient>
          <clipPath id={`${id}-done`}>
            <rect x={-20} y={-40} width={head + 20} height={big + lift + 80} />
          </clipPath>
          <clipPath id={`${id}-todo`}>
            <rect x={head} y={-40} width={width} height={big + lift + 80} />
          </clipPath>
        </defs>
        {head < width && <path d={path} fill="none" stroke={`url(#${id}-rest)`} strokeWidth={desktop ? 1.6 : 1.3} strokeDasharray={desktop ? '1.5 7' : '1.2 5.5'} strokeLinecap="round" clipPath={`url(#${id}-todo)`} />}
        {head > 0 && (
          <g clipPath={`url(#${id}-done)`}>
            <path d={path} fill="none" stroke={LIME} strokeWidth={desktop ? 7 : 5} opacity={0.5} filter={`url(#${id}-glow)`} style={{ strokeDasharray: len, ['--len' as string]: len, animation: anim('j-draw', drawMs * (width / Math.max(1, head)), delay + 150, 'cubic-bezier(.45,0,.3,1)') }} />
            <path d={path} fill="none" stroke={LIME} strokeWidth={desktop ? 2.6 : 2} strokeLinecap="round" style={{ strokeDasharray: len, ['--len' as string]: len, animation: anim('j-draw', drawMs * (width / Math.max(1, head)), delay + 150, 'cubic-bezier(.45,0,.3,1)') }} />
          </g>
        )}
      </svg>
      {head > 0 && head < width && (
        // Tête de comète : point blanc-vert qui respire au bout de la partie parcourue.
        <div style={{ ...abs, left: head, top: yAt(head), width: 0, height: 0, opacity: 0, animation: anim('j-fade', 400, delay + 150 + drawMs) }}>
          <span style={{ ...abs, left: -14, top: -14, width: 28, height: 28, borderRadius: 99, background: `radial-gradient(closest-side, rgba(200,242,90,0.85), rgba(200,242,90,0))`, animation: loop('j-glow', 2200) }} />
          <span style={{ ...abs, left: -4.5, top: -4.5, width: 9, height: 9, borderRadius: 99, background: '#F4FFD6', boxShadow: `0 0 10px ${LIME}, 0 0 3px #fff` }} />
        </div>
      )}
      {xs.map((x, i) => {
        const done = i <= rank;
        const current = i === rank;
        const size = current ? big : medal;
        const y = yAt(x);
        const t = stamp(times?.[keys[i]] ?? (i === 1 ? times?.pret : undefined));
        return (
          <div key={i} style={{ ...abs, left: x, top: y, width: 0, height: 0 }}>
            <div style={{ ...abs, left: -size / 2, top: -size / 2, width: size, height: size, opacity: 0, animation: anim('j-medal', 700, delay + 120 + i * 110, 'cubic-bezier(.3,1.3,.5,1)') }}>
              {current && (
                <>
                  <span style={{ ...abs, inset: -size * 0.09, borderRadius: 999, border: `1.5px solid rgba(200,242,90,0.85)`, boxShadow: `0 0 ${size * 0.35}px rgba(200,242,90,0.55), inset 0 0 ${size * 0.15}px rgba(200,242,90,0.35)` }} />
                  <span style={{ ...abs, inset: -size * 0.09, borderRadius: 999, border: `1.5px solid ${LIME}`, animation: loop('j-ring', 2400, delay + 900, 'cubic-bezier(.2,.6,.3,1)') }} />
                </>
              )}
              <img
                src={medals[i]}
                alt=""
                draggable={false}
                style={{
                  ...abs,
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  borderRadius: 999,
                  filter: done ? `drop-shadow(0 ${size * 0.08}px ${size * 0.14}px rgba(0,0,0,0.55))` : 'grayscale(1) brightness(0.62) contrast(0.9) drop-shadow(0 4px 8px rgba(0,0,0,0.5))',
                }}
              />
            </div>
            <div
              style={{
                ...abs,
                left: -col / 2,
                width: col,
                top: rowTop - y,
                textAlign: 'center',
                opacity: 0,
                animation: anim('j-fade', 600, delay + 300 + i * 110),
              }}
            >
              <div style={{ fontFamily: fonts.bold, fontWeight: 700, fontSize: labelSize, lineHeight: 1.25, letterSpacing: labelSize * 0.2, paddingLeft: labelSize * 0.2, textTransform: 'uppercase', whiteSpace: 'nowrap', color: current ? '#fff' : done ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.5)', textShadow: '0 1px 8px rgba(0,0,0,0.6)' }}>
                {label[i]}
              </div>
              <div style={{ marginTop: 5, fontFamily: fonts.sans, fontWeight: 600, fontSize: timeSize, lineHeight: 1.3, whiteSpace: 'nowrap', color: t ? LIME : 'rgba(255,255,255,0.4)', textShadow: '0 1px 8px rgba(0,0,0,0.6)', fontVariantNumeric: 'tabular-nums' }}>
                {t || '—'}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ───────────── Anneau « validé » ───────────── */

function Ring({ W, H, variant, play }: { W: number; H: number; variant: JVariant; play: boolean }) {
  const g = LAYOUT[variant].ring;
  const r = g.r * (variant === 'desktop' ? H : W);
  const cx = g.x * W;
  const cy = g.y * H;
  const circ = 2 * Math.PI * r;
  const check = `M${cx - r * 0.38},${cy + r * 0.02} L${cx - r * 0.1},${cy + r * 0.3} L${cx + r * 0.42},${cy - r * 0.26}`;
  const checkLen = r * 1.15;
  if (!play) return null;
  return (
    <div style={{ ...abs, inset: 0, pointerEvents: 'none', transformOrigin: `${cx}px ${cy}px`, animation: anim('j-out', 600, 1900, 'cubic-bezier(.4,0,.2,1)') }} aria-hidden>
      <svg width={W} height={H} style={{ ...abs, inset: 0, overflow: 'visible' }}>
        <defs>
          <filter id="j-ring-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation={r * 0.08} />
          </filter>
        </defs>
        {[true, false].map((glow) => (
          <g key={String(glow)} filter={glow ? 'url(#j-ring-glow)' : undefined} opacity={glow ? 0.9 : 1}>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={LIME} strokeWidth={glow ? r * 0.09 : r * 0.045} strokeLinecap="round" transform={`rotate(-90 ${cx} ${cy})`} style={{ strokeDasharray: circ, ['--len' as string]: circ, animation: anim('j-draw', 950, 250, 'cubic-bezier(.65,0,.35,1)') }} />
            <path d={check} fill="none" stroke={LIME} strokeWidth={glow ? r * 0.12 : r * 0.07} strokeLinecap="round" strokeLinejoin="round" style={{ strokeDasharray: checkLen, ['--len' as string]: checkLen, animation: anim('j-draw', 480, 1050, 'cubic-bezier(.3,0,.2,1)') }} />
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ───────────── Boîte (préparation) ───────────── */

function PackScene({ W, H, variant, images, products, play, seed, view }: { W: number; H: number; variant: JVariant; images: JourneyImages; products: string[]; play: boolean; seed: number; view: View }) {
  const b = LAYOUT[variant].box;
  // Boîte ouverte et boîte nouée : même largeur, même base (les deux images ont le même angle).
  const ow = b.w * W;
  const oh = ow * BOX_OPEN;
  // Toujours au-dessus du fondu du bas, même quand le fond est recadré.
  const bottom = Math.min(b.bottom * H, view.bottom - (view.bottom - view.top) * 0.1);
  const openLeft = b.x * W - ow / 2;
  const openTop = bottom - oh;
  const cw = ow;
  const ch = cw * BOX_CLOSED;
  const closedLeft = openLeft;
  const closedTop = bottom - ch;
  const fallMs = 1150;
  const step = Math.max(150, Math.min(320, 2600 / Math.max(1, products.length)));
  const lastLand = products.length ? (products.length - 1) * step + fallMs : 0;
  const lidAt = 500 + lastLand + 250;
  const closeAt = lidAt + 650;
  const sealAt = closeAt + 380;

  const drops = useMemo(() => {
    const rand = rng(seed);
    const n = products.length;
    return products.map((src, i) => {
      const fx = 0.3 + rand() * 0.42;
      // Bord avant intérieur de la boîte, en pente (gauche plus bas que droite).
      const rim = 0.522 - ((fx - 0.217) / (0.972 - 0.217)) * 0.142;
      const depth = 0.07 - (n > 1 ? i / (n - 1) : 1) * 0.1;
      const size = ow * (0.15 + rand() * 0.05);
      return { src, fx, fy: rim + depth, size, r0: rand() * 80 - 40, r1: rand() * 40 - 20, dx: (rand() - 0.5) * ow * 0.2, delay: 500 + i * step };
    });
  }, [products, seed, ow]);

  if (!play) {
    // État final : boîte fermée, nouée, scellée.
    return (
      <div style={{ ...abs, inset: 0 }}>
        <ClosedBox left={closedLeft} top={closedTop} w={cw} h={ch} images={images} sealDelay={-1} />
      </div>
    );
  }
  return (
    <div style={{ ...abs, inset: 0 }}>
      <div style={{ ...abs, left: openLeft, top: openTop, width: ow, height: oh, animation: `${anim('j-up', 700, 0)}, ${anim('j-hide', 420, closeAt, 'ease-out', 'forwards')}` }}>
        <img src={images.boxOpen} alt="" draggable={false} style={{ ...abs, inset: 0, width: '100%', height: '100%' }} />
        {drops.map((p, i) => (
          <img
            key={i}
            src={p.src}
            alt=""
            draggable={false}
            style={{
              ...abs,
              left: p.fx * ow - p.size / 2,
              top: p.fy * oh - p.size,
              width: p.size,
              height: p.size,
              objectFit: 'contain',
              ['--from' as string]: `${-(openTop + p.fy * oh) - p.size * 1.5}px`,
              ['--dx' as string]: `${p.dx}px`,
              ['--r0' as string]: `${p.r0}deg`,
              ['--r1' as string]: `${p.r1}deg`,
              filter: 'drop-shadow(0 6px 8px rgba(0,0,0,0.35))',
              animation: anim('j-fall', fallMs, p.delay, 'cubic-bezier(.5,0,.75,.5)'),
            }}
          />
        ))}
        <img src={images.boxFront} alt="" draggable={false} style={{ ...abs, inset: 0, width: '100%', height: '100%' }} />
      </div>
      {/* Le couvercle descend sur la boîte, puis la boîte nouée et scellée prend le relais. */}
      <img
        src={images.lid}
        alt=""
        draggable={false}
        style={{ ...abs, left: closedLeft, top: closedTop - ch * 0.01, width: cw, height: cw * LID, animation: `${anim('j-lid', 650, lidAt, 'cubic-bezier(.55,0,.3,1)')}, ${anim('j-hide', 380, closeAt + 120, 'ease-out', 'forwards')}`, opacity: 0 }}
      />
      <div style={{ ...abs, inset: 0, opacity: 0, animation: anim('j-fade', 380, closeAt, 'ease-out') }}>
        <ClosedBox left={closedLeft} top={closedTop} w={cw} h={ch} images={images} sealDelay={sealAt} thudAt={closeAt} />
      </div>
    </div>
  );
}

function ClosedBox({ left, top, w, h, images, sealDelay, thudAt }: { left: number; top: number; w: number; h: number; images: JourneyImages; sealDelay: number; thudAt?: number }) {
  const seal = w * 0.2;
  return (
    <div style={{ ...abs, left, top, width: w, height: h, transformOrigin: '50% 100%', animation: thudAt != null ? anim('j-thud', 420, thudAt, 'ease-out') : undefined }}>
      <img src={images.boxClosed} alt="" draggable={false} style={{ ...abs, inset: 0, width: '100%', height: '100%', filter: 'drop-shadow(0 22px 26px rgba(0,0,0,0.45))' }} />
      <img
        src={images.seal}
        alt=""
        draggable={false}
        style={{
          ...abs,
          left: w * 0.622,
          top: h * 0.735,
          width: seal,
          height: seal * (410 / 400),
          transform: 'translate(-50%,-50%)',
          filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.35))',
          animation: sealDelay >= 0 ? anim('j-stamp', 520, sealDelay, 'cubic-bezier(.3,1.4,.5,1)') : undefined,
        }}
      />
      {/* Reflet qui balaie le bois une fois la boîte scellée. */}
      <div style={{ ...abs, inset: 0, overflow: 'hidden', WebkitMaskImage: `url(${images.boxClosed})`, maskImage: `url(${images.boxClosed})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%' } as React.CSSProperties}>
        <div style={{ ...abs, top: 0, bottom: 0, width: '30%', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,240,210,0.35), rgba(255,255,255,0))', animation: anim('j-glint', 1300, Math.max(0, sealDelay) + 600, 'ease-in-out', 'backwards'), transform: 'translate3d(-120%,0,0)' }} />
      </div>
    </div>
  );
}

/* ───────────── Véhicules ───────────── */

function Vehicle({ W, H, variant, transport, images, play, view }: { W: number; H: number; variant: JVariant; transport: JTransport; images: JourneyImages; play: boolean; view: View }) {
  const vh = view.bottom - view.top;
  // Fond recadré : le véhicule reste entier, roues au-dessus du fondu, tête sous les onglets.
  const floor = view.bottom - vh * 0.09;
  const ceiling = view.top + vh * (variant === 'desktop' ? 0.25 : 0);
  const L = LAYOUT[variant];
  const intro = (name: string, ms: number) => (play ? anim(name, ms, 150) : undefined);
  if (transport === 'moto') {
    const motoBottom = Math.min(L.moto.bottom * H, floor);
    const h = Math.min(L.moto.h * H, motoBottom - ceiling);
    const w = h / MOTO;
    return (
      <div style={{ ...abs, left: L.moto.x * W - w / 2, top: motoBottom - h, width: w, height: h, transformOrigin: '50% 100%', animation: intro('j-ride', 2400) }}>
        <div style={{ ...abs, inset: 0, animation: loop('j-idle', 420) }}>
          <img src={images.moto} alt="" draggable={false} style={{ ...abs, inset: 0, width: '100%', height: '100%', filter: 'drop-shadow(0 18px 18px rgba(0,0,0,0.5))' }} />
          {/* Phare : halo froid qui respire. */}
          <div style={{ ...abs, left: '18%', top: '45%', width: '64%', height: '14%', borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(190,215,255,0.55), rgba(190,215,255,0))', mixBlendMode: 'screen', animation: loop('j-glow', 2600) }} />
        </div>
      </div>
    );
  }
  if (transport === 'avion') {
    const w = L.plane.w * W;
    const h = w * PLANE;
    return (
      <div style={{ ...abs, left: L.plane.x * W - w / 2, top: L.plane.y * H - h / 2, width: w, height: h, animation: intro('j-fly', 2600) }}>
        <div style={{ ...abs, inset: 0, animation: loop('j-float', 6000) }}>
          {/* Traînée lumineuse vert tilleul derrière l'avion. */}
          <div style={{ ...abs, right: '78%', top: '44%', width: W * (variant === 'desktop' ? 0.2 : 0.9), height: Math.max(4, h * 0.06), borderRadius: 99, background: `linear-gradient(90deg, rgba(200,242,90,0), rgba(200,242,90,0.5) 55%, ${LIME})`, boxShadow: `0 0 12px rgba(200,242,90,0.6)`, transformOrigin: '100% 50%', transform: 'rotate(-11deg)', animation: loop('j-trail', 3200) }} />
          <img src={images.plane} alt="" draggable={false} style={{ ...abs, inset: 0, width: '100%', height: '100%', filter: 'drop-shadow(0 14px 16px rgba(0,0,0,0.35))' }} />
        </div>
      </div>
    );
  }
  const w = L.ship.w * W;
  const h = w * SHIP;
  return (
    <div style={{ ...abs, left: L.ship.x * W - w / 2, top: Math.min(L.ship.bottom * H, floor) - h, width: w, height: h, animation: intro('j-sail', 3200) }}>
      <div style={{ ...abs, inset: 0, transformOrigin: '50% 90%', animation: loop('j-bob', 5200) }}>
        <img src={images.ship} alt="" draggable={false} style={{ ...abs, inset: 0, width: '100%', height: '100%' }} />
      </div>
    </div>
  );
}

/* ───────────── Scène complète ───────────── */

export function Journey(p: JourneyProps) {
  useStyleSheet();
  const { variant, width: W, stage, transport, images, fonts } = p;
  const PH = W * RATIO[variant];
  const shift = LAYOUT[variant].shift;
  // Encoche (application installée) : toute la scène descend d'autant, l'en-tête garde sa place.
  const off = variant === 'mobile' ? Math.min(p.topInset ?? 0, shift * PH) : 0;
  const full = Math.round(PH * (1 - shift) + off);
  // Ordinateur peu haut : on recadre le fond (plus en haut qu'en bas, la table et le sol restent).
  const H = variant === 'desktop' && p.height ? Math.round(Math.max(PH * 0.68, Math.min(full, p.height))) : full;
  const cropTop = (full - H) * 0.62;
  // Partie du fond réellement à l'écran (pixels du fond).
  const view: View = { top: shift * PH - off + cropTop, bottom: shift * PH - off + cropTop + H };
  const fadeTo = p.fadeTo ?? '#05070A';
  // Fondu du bas : le dernier pan de la scène devient transparent (le fond de la page continue dessous).
  const blendFrom = Math.round(H * (variant === 'desktop' ? 0.8 : 0.84));
  const blend = `linear-gradient(180deg, #000 0, #000 ${blendFrom}px, rgba(0,0,0,0.55) ${Math.round((blendFrom + H) / 2)}px, transparent ${H}px)`;
  const plate = plateOf(stage, transport);
  // Fond descendu (livrée) : agrandi juste assez pour toucher le haut de l'écran, encoche comprise,
  // autour du haut de la boîte, qui ne bouge pas.
  const plateDy = (PLATE_DY[variant][plate] ?? 0) * PH;
  const plateGap = Math.max(0, plateDy - view.top);
  const rank = rankOf(stage);
  const intro = p.play && stage === 'confirmee';
  const packing = p.play && stage === 'preparation';
  // Validée : l'anneau d'abord, sur fond noir ; le décor et le texte ensuite.
  const bgDelay = intro ? 2150 : 0;
  const uiDelay = intro ? 2350 : 250;
  const seed = useMemo(() => [...(p.overline ?? 'x')].reduce((s, c) => s + c.charCodeAt(0) * 31, 7), [p.overline]);
  const dim = stage === 'attente' || stage === 'annulee' || stage === 'vide';
  const t = LAYOUT[variant].text;
  const desktop = variant === 'desktop';
  const showRail = rank >= -1 && stage !== 'annulee' && stage !== 'vide';
  const textLeft = desktop ? Math.max(48, (W - 1280) / 2 + 48) : 20;
  const textWidth = desktop ? W * 0.52 - textLeft : W - 40;

  useEffect(() => {
    if (!p.play) return;
    const total = intro ? 4200 : packing ? 9000 : 2600;
    const id = setTimeout(() => p.onPlayed?.(), total);
    return () => clearTimeout(id);
    // Rejoué seulement quand l'étape change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.play, stage]);

  return (
    <div className="j-root" style={{ position: 'relative', width: W, height: H, overflow: 'hidden', isolation: 'isolate' }}>
      {/* Fond (noir, image, voile) : son bas se fond en transparence dans le fond de la page, sans trait. */}
      <div style={{ ...abs, inset: 0, pointerEvents: 'none', WebkitMaskImage: blend, maskImage: blend } as React.CSSProperties}>
      <div style={{ ...abs, inset: 0, background: '#05070A' }} />
      {/* Cadre du fond : les objets sont placés en fraction du fond, haut masqué compris. */}
      <div style={{ ...abs, left: 0, top: -shift * PH + off - cropTop, width: W, height: PH }}>
      <div style={{ ...abs, left: 0, right: 0, top: plateDy - plateGap, bottom: -plateDy - plateGap * (1 / PLATE_ANCHOR - 1), opacity: 0, animation: anim('j-fade', intro ? 1400 : 700, bgDelay, 'ease-out') }}>
        {/* Zoom d'arrivée seulement : la dérive infinie du fond redessinait flou, fondu et fond à
            chaque image (mesuré : 8 à 20 images/s au lieu de 60 sur Commandes). */}
        <div style={{ ...abs, inset: 0, animation: anim('j-zoom', 2600, bgDelay) }}>
          <img
            src={images.plates[variant][plate]}
            alt=""
            draggable={false}
            style={{ ...abs, inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: dim ? 'saturate(0.45) brightness(0.55)' : undefined }}
          />
        </div>
      </div>
      </div>
      </div>

      {/* Objets (boîte, véhicule, anneau) hors du fondu : toujours entiers. */}
      <div style={{ ...abs, left: 0, top: -shift * PH + off - cropTop, width: W, height: PH }}>
      {(stage === 'preparation' || stage === 'pret') && <PackScene W={W} H={PH} variant={variant} images={images} products={p.products} play={packing} seed={seed} view={view} />}
      {stage === 'vide' && (
        <div style={{ ...abs, inset: 0, animation: anim('j-up', 800, 200) }}>
          <img src={images.boxOpen} alt="" draggable={false} style={{ ...abs, left: LAYOUT[variant].box.x * W - (LAYOUT[variant].box.w * W) / 2, top: LAYOUT[variant].box.bottom * PH - LAYOUT[variant].box.w * W * BOX_OPEN, width: LAYOUT[variant].box.w * W, height: LAYOUT[variant].box.w * W * BOX_OPEN, filter: 'brightness(0.8)' }} />
        </div>
      )}
      {stage === 'expediee' && <Vehicle W={W} H={PH} variant={variant} transport={transport} images={images} play={p.play} view={view} />}
      {stage === 'confirmee' && <Ring W={W} H={PH} variant={variant} play={intro} />}
      </div>

      {/* Voile : haut et bas assombris pour le titre et le texte, sans bord net. */}
      <div
        style={{
          ...abs,
          inset: 0,
          pointerEvents: 'none',
          WebkitMaskImage: blend,
          maskImage: blend,
          background: desktop
            ? `linear-gradient(90deg, rgba(5,7,10,0.72) 0%, rgba(5,7,10,0.35) 38%, rgba(5,7,10,0) 62%), linear-gradient(180deg, rgba(5,7,10,0.5) 0%, rgba(5,7,10,0) 22%, rgba(5,7,10,0) 66%, rgba(5,7,10,0.6) 86%, ${fadeTo} 100%)`
            : `linear-gradient(180deg, rgba(5,7,10,0.66) 0%, rgba(5,7,10,0.36) 26%, rgba(5,7,10,0) 40%, rgba(5,7,10,0) 56%, rgba(5,7,10,0.72) 74%, ${fadeTo} 100%)`,
          opacity: 0,
          animation: anim('j-fade', 900, bgDelay),
        }}
      />

      {showRail && !desktop && (
        <div style={{ ...abs, left: LAYOUT.mobile.rail.side, top: (p.topInset ?? 0) + LAYOUT.mobile.rail.top }}>
          <Rail width={W - LAYOUT.mobile.rail.side * 2} variant={variant} rank={rank} transport={transport} fonts={fonts} delay={uiDelay} images={images} times={p.times} medal={Math.round(Math.min(44, (W - 24) / 8.4))} />
        </div>
      )}

      {p.header && <div style={{ ...abs, left: 0, right: 0, top: 0, opacity: 0, animation: anim('j-up', 800, intro ? 2200 : 0) }}>{p.header}</div>}
      {p.belowHeader}

      <div
        style={{
          ...abs,
          left: textLeft,
          right: desktop ? '48%' : 20,
          // Ordinateur : le texte se pose au-dessus de la ligne d'étapes (ou à sa place sans elle).
          top: desktop ? undefined : t.top * (H - off) + off,
          bottom: desktop ? H - LAYOUT.desktop.rail.top * H + Math.round(H * 0.045) - (showRail ? 0 : Math.round(H * 0.12)) : p.bottomInset ?? 0,
          opacity: 0,
          animation: anim('j-up', 800, uiDelay + 450),
        }}
      >
        {!!p.overline && (
          <div style={{ fontFamily: fonts.bold, fontWeight: 800, fontSize: desktop ? 15 : 12, letterSpacing: desktop ? 1.6 : 1.2, color: 'rgba(255,255,255,0.72)', textTransform: 'uppercase' }}>{p.overline}</div>
        )}
        <div role="heading" aria-level={2} data-step-title style={{ marginTop: desktop ? 10 : 6, fontFamily: fonts.display, fontWeight: 600, fontSize: desktop ? Math.min(68, W * 0.045, H * 0.085) : Math.min(36, W * 0.092), lineHeight: 1.04, letterSpacing: -0.5, color: '#fff', textShadow: '0 2px 24px rgba(0,0,0,0.45)' }}>
          {p.title}
        </div>
        {/* Message de l'équipe : 2 lignes au plus sur un écran peu haut (3 sinon), le détail complet est plus bas. */}
        {!!p.sub && (
          <div style={{ marginTop: desktop ? 12 : 10, fontFamily: fonts.sans, fontWeight: 600, fontSize: desktop ? (H < 700 ? 16 : 18) : 15, lineHeight: 1.45, color: 'rgba(255,255,255,0.86)', ...(desktop ? { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: H < 700 ? 2 : 3, overflow: 'hidden' } : null) } as React.CSSProperties}>
            {p.sub}
          </div>
        )}
      </div>

      {showRail && desktop && (
        <div style={{ ...abs, left: textLeft, top: LAYOUT.desktop.rail.top * H }}>
          <Rail width={Math.min(640, textWidth + 12)} variant={variant} rank={rank} transport={transport} fonts={fonts} delay={uiDelay} images={images} times={p.times} medal={Math.round(Math.max(46, Math.min(62, H * 0.074)))} />
        </div>
      )}

      {p.onScrollCue && (
        <button
          type="button"
          className="j-cue"
          onClick={p.onScrollCue}
          style={{
            ...abs,
            left: '50%',
            bottom: (p.bottomInset ?? 0) + (desktop ? 26 : 10),
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 16px',
            border: 0,
            background: 'transparent',
            color: 'rgba(255,255,255,0.75)',
            fontFamily: fonts.bold,
            fontWeight: 700,
            fontSize: desktop ? 16 : 14,
            cursor: 'pointer',
            opacity: 0,
            animation: anim('j-fade', 700, uiDelay + 900),
          }}
        >
          {p.cueLabel ?? 'Voir ma commande'}
          <svg width="14" height="14" viewBox="0 0 24 24" style={{ animation: loop('j-cue', 1800) }} aria-hidden>
            <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
