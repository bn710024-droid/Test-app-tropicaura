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
};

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
};

const RATIO: Record<JVariant, number> = { mobile: 1672 / 941, desktop: 941 / 1672 };
const LIME = '#C8F25A';
const BOX_OPEN = 643 / 900;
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
    box: { x: 0.5, bottom: 0.652, w: 0.62 },
    moto: { x: 0.53, bottom: 0.705, h: 0.31 },
    plane: { x: 0.56, y: 0.465, w: 0.84 },
    ship: { x: 0.5, bottom: 0.545, w: 0.96 },
    ring: { x: 0.5, y: 0.43, r: 0.17 },
    arc: { y: 0.25, x0: 0.07, x1: 0.93, lift: 0.035 },
    text: { top: 0.69 },
  },
  desktop: {
    shift: 0,
    box: { x: 0.72, bottom: 0.805, w: 0.27 },
    moto: { x: 0.74, bottom: 0.985, h: 0.66 },
    plane: { x: 0.7, y: 0.33, w: 0.44 },
    ship: { x: 0.66, bottom: 0.62, w: 0.52 },
    ring: { x: 0.72, y: 0.42, r: 0.11 },
    arc: { y: 0.885, x0: 0.04, x1: 0.96, lift: 0.07 },
    text: { top: 0.4 },
  },
} as const;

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

/* ───────────── Ligne d'étapes en arc ───────────── */

function Arc({ W, H, variant, rank, transport, fonts, delay, minY }: { W: number; H: number; variant: JVariant; rank: number; transport: JTransport; fonts: JourneyFonts; delay: number; minY: number }) {
  const a = LAYOUT[variant].arc;
  const x0 = a.x0 * W;
  const x1 = a.x1 * W;
  const y0 = Math.max(a.y * H, minY);
  const cx = (x0 + x1) / 2;
  const cy = y0 - a.lift * H * 2;
  const pt = (t: number) => ({ x: (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y: (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y0 });
  const d = `M${x0},${y0} Q${cx},${cy} ${x1},${y0}`;
  let len = 0;
  for (let i = 1, prev = pt(0); i <= 40; i++) {
    const q = pt(i / 40);
    len += Math.hypot(q.x - prev.x, q.y - prev.y);
    prev = q;
  }
  len = Math.ceil(len) + 2;
  const reach = rank < 0 ? 0 : rank / 3;
  const label = ['Validée', 'Préparation', transport === 'avion' ? 'En vol' : transport === 'bateau' ? 'En mer' : 'En route', 'Livrée'];
  const size = variant === 'desktop' ? 15 : 12.5;
  return (
    <div style={{ ...abs, inset: 0, pointerEvents: 'none', animation: anim('j-fade', 700, delay) }} aria-hidden>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ ...abs, inset: 0, overflow: 'visible' }}>
        <defs>
          <filter id="j-blur" x="-20%" y="-200%" width="140%" height="500%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
          <clipPath id={`j-reach-${variant}`}>
            <rect x={0} y={0} width={x0 + (x1 - x0) * reach + 0.5} height={H} />
          </clipPath>
          <clipPath id={`j-rest-${variant}`}>
            <rect x={x0 + (x1 - x0) * reach} y={0} width={W} height={H} />
          </clipPath>
        </defs>
        <path d={d} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={1.4} strokeDasharray="3 6" strokeLinecap="round" clipPath={`url(#j-rest-${variant})`} />
        {reach > 0 && (
          <g clipPath={`url(#j-reach-${variant})`}>
            <path d={d} fill="none" stroke={LIME} strokeWidth={6} opacity={0.45} filter="url(#j-blur)" style={{ strokeDasharray: len, ['--len' as string]: len, animation: anim('j-draw', 1400, delay + 200, 'cubic-bezier(.65,0,.35,1)') }} />
            <path d={d} fill="none" stroke={LIME} strokeWidth={2.2} strokeLinecap="round" style={{ strokeDasharray: len, ['--len' as string]: len, animation: anim('j-draw', 1400, delay + 200, 'cubic-bezier(.65,0,.35,1)') }} />
          </g>
        )}
      </svg>
      {[0, 1, 2, 3].map((i) => {
        const p = pt(i / 3);
        const done = i <= rank;
        const current = i === rank;
        const dot = current ? 14 : 9;
        const below = variant === 'desktop' || i === 0 || i === 3;
        return (
          <div key={i} style={{ ...abs, left: p.x, top: p.y, width: 0, height: 0 }}>
            {current && <span style={{ ...abs, left: -dot / 2, top: -dot / 2, width: dot, height: dot, borderRadius: 99, background: LIME, animation: loop('j-pulse', 2200, delay + 1400, 'cubic-bezier(.2,.6,.3,1)') }} />}
            <span
              style={{
                ...abs,
                left: -dot / 2,
                top: -dot / 2,
                width: dot,
                height: dot,
                borderRadius: 99,
                background: done ? LIME : 'rgba(255,255,255,0.85)',
                boxShadow: done ? `0 0 ${current ? 18 : 10}px ${LIME}` : 'none',
                opacity: done ? 1 : 0.75,
              }}
            />
            <span
              style={{
                ...abs,
                left: i === 0 ? -dot : i === 3 ? undefined : 0,
                right: i === 3 ? -dot : undefined,
                top: below ? dot + 4 : undefined,
                bottom: below ? undefined : dot + 4,
                transform: i === 0 || i === 3 ? undefined : 'translateX(-50%)',
                whiteSpace: 'nowrap',
                fontFamily: current ? fonts.bold : fonts.sans,
                fontSize: size,
                fontWeight: current ? 800 : 600,
                letterSpacing: 0.1,
                color: current ? '#fff' : 'rgba(255,255,255,0.78)',
                textShadow: '0 1px 10px rgba(0,0,0,0.55)',
              }}
            >
              {label[i]}
            </span>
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

function PackScene({ W, H, variant, images, products, play, seed }: { W: number; H: number; variant: JVariant; images: JourneyImages; products: string[]; play: boolean; seed: number }) {
  const b = LAYOUT[variant].box;
  // Boîte ouverte : sa largeur inclut le couvercle appuyé à droite (bord droit = 900 px).
  const ow = b.w * W * 1.18;
  const oh = ow * BOX_OPEN;
  const bottom = b.bottom * H;
  const openLeft = b.x * W - ow * 0.39;
  const openTop = bottom - oh;
  // Boîte fermée : posée sur la même base que la caisse ouverte (sans le couvercle appuyé).
  const cw = ow * 0.78;
  const ch = cw * BOX_CLOSED;
  const closedLeft = openLeft + ow * 0.005;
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
      const fx = 0.24 + rand() * 0.36;
      // Bord avant intérieur de la caisse, en pente (gauche plus bas que droite).
      const rim = 0.59 - ((fx - 0.196) / (0.667 - 0.196)) * 0.14;
      const depth = 0.07 - (n > 1 ? i / (n - 1) : 1) * 0.1;
      const size = ow * (0.12 + rand() * 0.04);
      return { src, fx, fy: rim + depth, size, r0: rand() * 80 - 40, r1: rand() * 40 - 20, dx: (rand() - 0.5) * ow * 0.25, delay: 500 + i * step };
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

function Vehicle({ W, H, variant, transport, images, play }: { W: number; H: number; variant: JVariant; transport: JTransport; images: JourneyImages; play: boolean }) {
  const L = LAYOUT[variant];
  const intro = (name: string, ms: number) => (play ? anim(name, ms, 150) : undefined);
  if (transport === 'moto') {
    const h = L.moto.h * H;
    const w = h / MOTO;
    return (
      <div style={{ ...abs, left: L.moto.x * W - w / 2, top: L.moto.bottom * H - h, width: w, height: h, transformOrigin: '50% 100%', animation: intro('j-ride', 2400) }}>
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
          <div style={{ ...abs, right: '78%', top: '44%', width: W * 0.9, height: Math.max(4, h * 0.06), borderRadius: 99, background: `linear-gradient(90deg, rgba(200,242,90,0), rgba(200,242,90,0.5) 55%, ${LIME})`, boxShadow: `0 0 12px rgba(200,242,90,0.6)`, transformOrigin: '100% 50%', transform: 'rotate(-11deg)', animation: loop('j-trail', 3200) }} />
          <img src={images.plane} alt="" draggable={false} style={{ ...abs, inset: 0, width: '100%', height: '100%', filter: 'drop-shadow(0 14px 16px rgba(0,0,0,0.35))' }} />
        </div>
      </div>
    );
  }
  const w = L.ship.w * W;
  const h = w * SHIP;
  return (
    <div style={{ ...abs, left: L.ship.x * W - w / 2, top: L.ship.bottom * H - h, width: w, height: h, animation: intro('j-sail', 3200) }}>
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
  const H = Math.round(PH * (1 - shift));
  const fadeTo = p.fadeTo ?? '#05070A';
  const plate = plateOf(stage, transport);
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

  useEffect(() => {
    if (!p.play) return;
    const total = intro ? 4200 : packing ? 9000 : 2600;
    const id = setTimeout(() => p.onPlayed?.(), total);
    return () => clearTimeout(id);
    // Rejoué seulement quand l'étape change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.play, stage]);

  return (
    <div className="j-root" style={{ position: 'relative', width: W, height: H, overflow: 'hidden', background: '#05070A', isolation: 'isolate' }}>
      {/* Cadre du fond : les objets sont placés en fraction du fond, haut masqué compris. */}
      <div style={{ ...abs, left: 0, top: -shift * PH, width: W, height: PH }}>
      <div style={{ ...abs, inset: 0, opacity: 0, animation: anim('j-fade', intro ? 1400 : 700, bgDelay, 'ease-out') }}>
        <div style={{ ...abs, inset: 0, animation: `${anim('j-zoom', 2600, bgDelay)}, j-drift 22000ms ease-in-out ${bgDelay + 2600}ms infinite alternate` }}>
          <img
            src={images.plates[variant][plate]}
            alt=""
            draggable={false}
            style={{ ...abs, inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: dim ? 'saturate(0.45) brightness(0.55)' : undefined }}
          />
        </div>
      </div>

      {(stage === 'preparation' || stage === 'pret') && <PackScene W={W} H={PH} variant={variant} images={images} products={p.products} play={packing} seed={seed} />}
      {stage === 'vide' && (
        <div style={{ ...abs, inset: 0, animation: anim('j-up', 800, 200) }}>
          <img src={images.boxOpen} alt="" draggable={false} style={{ ...abs, left: LAYOUT[variant].box.x * W - LAYOUT[variant].box.w * W * 1.18 * 0.39, top: LAYOUT[variant].box.bottom * PH - LAYOUT[variant].box.w * W * 1.18 * BOX_OPEN, width: LAYOUT[variant].box.w * W * 1.18, height: LAYOUT[variant].box.w * W * 1.18 * BOX_OPEN, filter: 'brightness(0.8)' }} />
        </div>
      )}
      {stage === 'expediee' && <Vehicle W={W} H={PH} variant={variant} transport={transport} images={images} play={p.play} />}
      {stage === 'confirmee' && <Ring W={W} H={PH} variant={variant} play={intro} />}
      </div>

      {/* Voile : haut et bas assombris pour le titre et le texte, sans bord net. */}
      <div
        style={{
          ...abs,
          inset: 0,
          pointerEvents: 'none',
          background: desktop
            ? 'linear-gradient(90deg, rgba(5,7,10,0.72) 0%, rgba(5,7,10,0.35) 38%, rgba(5,7,10,0) 62%), linear-gradient(180deg, rgba(5,7,10,0.5) 0%, rgba(5,7,10,0) 22%, rgba(5,7,10,0) 70%, rgba(5,7,10,0.85) 100%)'
            : `linear-gradient(180deg, rgba(5,7,10,0.62) 0%, rgba(5,7,10,0.18) 20%, rgba(5,7,10,0) 34%, rgba(5,7,10,0) 56%, rgba(5,7,10,0.72) 74%, ${fadeTo} 100%)`,
          opacity: 0,
          animation: anim('j-fade', 900, bgDelay),
        }}
      />

      {rank >= -1 && stage !== 'annulee' && stage !== 'vide' && <Arc W={W} H={H} variant={variant} rank={rank} transport={transport} fonts={fonts} delay={uiDelay} minY={desktop ? 0 : (p.topInset ?? 0) + 172} />}

      {p.header && <div style={{ ...abs, left: 0, right: 0, top: 0, opacity: 0, animation: anim('j-up', 800, intro ? 2200 : 0) }}>{p.header}</div>}
      {p.belowHeader}

      <div
        style={{
          ...abs,
          left: desktop ? Math.max(48, (W - 1280) / 2 + 48) : 20,
          right: desktop ? '48%' : 20,
          top: t.top * H,
          bottom: desktop ? undefined : p.bottomInset ?? 0,
          opacity: 0,
          animation: anim('j-up', 800, uiDelay + 450),
        }}
      >
        {!!p.overline && (
          <div style={{ fontFamily: fonts.bold, fontWeight: 800, fontSize: desktop ? 15 : 12, letterSpacing: desktop ? 1.6 : 1.2, color: 'rgba(255,255,255,0.72)', textTransform: 'uppercase' }}>{p.overline}</div>
        )}
        <div role="heading" aria-level={2} data-step-title style={{ marginTop: desktop ? 10 : 6, fontFamily: fonts.display, fontWeight: 600, fontSize: desktop ? Math.min(68, W * 0.045) : Math.min(36, W * 0.092), lineHeight: 1.04, letterSpacing: -0.5, color: '#fff', textShadow: '0 2px 24px rgba(0,0,0,0.45)' }}>
          {p.title}
        </div>
        {!!p.sub && <div style={{ marginTop: desktop ? 14 : 10, fontFamily: fonts.sans, fontWeight: 600, fontSize: desktop ? 18 : 15, lineHeight: 1.45, color: 'rgba(255,255,255,0.86)' }}>{p.sub}</div>}
      </div>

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
