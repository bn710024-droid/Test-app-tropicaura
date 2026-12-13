import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  type SharedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import type { Photo } from './data';
import { playCascade } from './sounds';
import { C, F } from './theme';

/**
 * Le produit qui « descend » dans le panier (vidéo de référence du 04/12/2026) : au « + » d'une
 * carte ou à « Ajouter » sur la fiche, une copie de la photo saute un peu, puis tombe en courbe
 * jusqu'à l'icône du panier (onglet du bas, ou bouton panier de la fiche) en rétrécissant
 * (700 ms). À l'arrivée, l'icône rebondit. Même geste que sur le site ordinateur.
 *
 * Plusieurs unités d'un coup (20 pièces, 20 kg) : autant de produits que d'unités jaillissent de
 * la photo en gerbe, puis filent l'un après l'autre vers le panier, comme des pièces ramassées
 * dans un jeu ; une pastille « +1, +2… +20 » compte chaque arrivée. Au-delà de `MAX_FLYERS`
 * unités, `MAX_FLYERS` produits volent, de plus en plus vite, et la pastille monte jusqu'au vrai
 * nombre. Une seule horloge anime tous les vols (un seul calcul par image).
 */
type Rect = { x: number; y: number; w: number; h: number };
/** Nombre d'unités ajoutées (pièces, kilos, sachets) et leur libellé court pour la pastille. */
export type DropCount = { units: number; label?: (value: number) => string };
type Api = {
  /** Depuis une vue (la photo d'une carte) ou un cadre déjà connu, en coordonnées de l'écran de l'app. */
  drop: (from: View | Rect | null, image: Photo, count?: DropCount) => void;
  /** Icône du panier visible en ce moment (la dernière inscrite gagne). */
  register: (node: View) => () => void;
  onLand: (fn: () => void) => () => void;
  /** Un produit est encore en l'air : les compteurs du panier attendent son arrivée. */
  isFlying: () => boolean;
};

const Ctx = createContext<Api>({ drop: () => {}, register: () => () => {}, onLand: () => () => {}, isFlying: () => false });

const WEB = Platform.OS === 'web';
const DURATION = 700;
const MAX = 120;
const END = 22;
/** Vols en cascade : au plus ce nombre de produits en l'air pour un ajout. */
export const MAX_FLYERS = 30;
/** Durée d'un vol de la cascade, et étalement total des départs. */
const CASCADE_FLIGHT = 640;
const CASCADE_SPREAD = 1300;
/** Taille d'un produit de la cascade au départ (plus petit que le vol unique). */
const CASCADE_SIZE = 68;
/** Part du vol passée à jaillir de la photo avant de filer vers le panier. */
const BURST = 0.22;

type Flyer = { delay: number; dur: number; bx: number; by: number; spin: number };
type Flight = {
  image: Photo;
  from: Rect;
  to: Rect;
  key: number;
  flyers: Flyer[];
  total: number;
};

/** Départs de la cascade : réguliers jusqu'à `MAX_FLYERS`, puis de plus en plus serrés. */
export function cascadeDelays(n: number, units: number): number[] {
  if (n <= 1) return [0];
  const spread = Math.min(CASCADE_SPREAD, 70 * (n - 1));
  // Au-delà du plafond, les départs accélèrent (courbe en racine) : la cascade semble plus dense.
  const curve = units > MAX_FLYERS ? 0.7 : 1;
  return Array.from({ length: n }, (_, i) => Math.round(spread * Math.pow(i / (n - 1), curve)));
}

/** Durée totale d'un ajout de `units` unités, du premier départ à la dernière arrivée (ms). */
export function cascadeDuration(units: number): number {
  const n = Math.max(1, Math.min(MAX_FLYERS, Math.round(units)));
  if (n === 1) return DURATION;
  return Math.max(...cascadeDelays(n, units)) + CASCADE_FLIGHT;
}

/** Valeur de la pastille après l'arrivée du k-ième produit (sur n), pour `units` unités. */
export function tallyAt(k: number, n: number, units: number): number {
  if (k >= n) return units;
  return Math.max(1, Math.round((units * k) / n));
}

// Hasard reproductible (même gerbe pour un même ajout) : pas de Math.random dans le rendu.
function seeded(seed: number) {
  let x = seed % 2147483647 || 1;
  return () => {
    x = (x * 16807) % 2147483647;
    return (x - 1) / 2147483646;
  };
}

function makeFlyers(units: number, seed: number): Flyer[] {
  const n = Math.max(1, Math.min(MAX_FLYERS, Math.round(units)));
  if (n === 1) return [{ delay: 0, dur: DURATION, bx: 0, by: 0, spin: 0 }];
  const rnd = seeded(seed);
  const delays = cascadeDelays(n, units);
  return delays.map((delay, i) => {
    // Gerbe vers le haut : angle entre -160° et -20°, rayon 40 à 95 px.
    const a = (-160 + 140 * ((i + rnd() * 0.8) / n)) * (Math.PI / 180);
    const r = 40 + rnd() * 55;
    return { delay, dur: CASCADE_FLIGHT, bx: Math.cos(a) * r, by: Math.sin(a) * r, spin: (rnd() - 0.5) * 140 };
  });
}

type Measured = { x: number; y: number; w: number; h: number };
function measure(node: View, host: View, done: (r: Measured) => void) {
  const el = node as unknown as { getBoundingClientRect?: () => DOMRect };
  const hostEl = host as unknown as { getBoundingClientRect?: () => DOMRect };
  // Web : mesure immédiate.
  if (el.getBoundingClientRect && hostEl.getBoundingClientRect) {
    const r = el.getBoundingClientRect();
    const h = hostEl.getBoundingClientRect();
    done({ x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height });
    return;
  }
  node.measureInWindow((x, y, w, h) => host.measureInWindow((hx, hy) => done({ x: x - hx, y: y - hy, w, h })));
}

const isRect = (v: unknown): v is Rect => !!v && typeof (v as Rect).w === 'number' && typeof (v as Rect).x === 'number';

type Pose = { x: number; y: number; scale: number; rot: number; opacity: number };

/**
 * Position d'un produit à l'instant `p` (0 → 1) de son vol. Fonction pure, utilisée par le
 * navigateur (images clés calculées d'avance) et par le téléphone natif (Reanimated).
 */
function flyPose(p: number, single: boolean, f: Flyer, dx: number, dy: number, end: number): Pose {
  'worklet';
  if (single) {
    // Saut puis chute en courbe : y suit une parabole (monte d'abord, accélère en tombant).
    const lift = Math.min(110, 60 + Math.abs(dy) * 0.12);
    return {
      x: dx * p,
      y: -lift * 4 * p * (1 - p) + dy * p * p,
      scale: p < 0.3 ? 1 + 0.08 * (p / 0.3) : 1.08 - (1.08 - end) * ((p - 0.3) / 0.7),
      rot: -10 + 26 * p,
      opacity: p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1,
    };
  }
  // Cascade : la pièce jaillit (sortie amortie), puis file vers le panier en accélérant.
  if (p < BURST) {
    const q = p / BURST;
    const e = 1 - (1 - q) * (1 - q) * (1 - q);
    return { x: f.bx * e, y: f.by * e, scale: 0.35 + 0.75 * e, rot: f.spin * p, opacity: Math.min(1, q * 3) };
  }
  const q = (p - BURST) / (1 - BURST);
  const e = q * q;
  const lift = 50 + Math.abs(dy - f.by) * 0.08;
  return {
    x: f.bx + (dx - f.bx) * e,
    y: f.by + (dy - f.by) * e - lift * 4 * q * (1 - q),
    // Aspiré par le panier : rétrécit jusqu'à disparaître dedans, sans « pop » à l'arrivée.
    scale: Math.max(0.01, 1.1 - (1.1 - end * 0.55) * q),
    rot: f.spin * p * (1 - q * 0.6),
    opacity: p > 0.84 ? Math.max(0, (1 - p) / 0.16) : 1,
  };
}

const transformOf = (o: Pose) =>
  `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) scale(${o.scale.toFixed(3)}) rotate(${o.rot.toFixed(1)}deg)`;
/** Images clés par vol, pour le navigateur : assez pour une courbe sans facettes. */
const KEYFRAMES = 24;

type FlyerProps = { flight: Flight; f: Flyer; clock: SharedValue<number> };

/**
 * Un produit en vol. Dans le navigateur, sa trajectoire est confiée au moteur graphique (Web
 * Animations) : elle reste fluide même quand le téléphone est occupé par l'ajout au panier.
 */
const FlyerView = React.memo(function FlyerView({ flight, f, clock }: FlyerProps) {
  const { from, to } = flight;
  const single = flight.flyers.length === 1;
  const dx = to.x - (from.x + from.w / 2);
  const dy = to.y - (from.y + from.h / 2);
  const end = END / from.w;
  const ref = useRef<View>(null);
  useLayoutEffect(() => {
    if (!WEB) return;
    const el = ref.current as unknown as HTMLElement | null;
    if (!el?.animate) return;
    const frames = Array.from({ length: KEYFRAMES + 1 }, (_, i) => {
      const o = flyPose(i / KEYFRAMES, single, f, dx, dy, end);
      return { transform: transformOf(o), opacity: o.opacity };
    });
    const anim = el.animate(frames, { duration: f.dur, delay: f.delay, fill: 'both', easing: 'linear' });
    return () => anim.cancel();
  }, [single, f, dx, dy, end]);
  const style = useAnimatedStyle(() => {
    if (WEB) return {};
    const p = Math.min(1, Math.max(0, (clock.value - f.delay) / f.dur));
    if (p <= 0) return { opacity: 0, transform: [{ scale: 0 }] };
    const o = flyPose(p, single, f, dx, dy, end);
    return {
      opacity: o.opacity,
      transform: [{ translateX: o.x }, { translateY: o.y }, { scale: o.scale }, { rotate: `${o.rot}deg` }],
    };
  });
  return (
    <Animated.View
      ref={ref}
      style={[styles.flyer, { left: from.x, top: from.y, width: from.w, height: from.h }, WEB ? styles.flyerWeb : style]}
    >
      <Image source={flight.image} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
    </Animated.View>
  );
});

/**
 * Halo vert tilleul sous l'icône du panier pendant que les produits y tombent : il s'allume à la
 * première arrivée, respire, puis s'éteint après la dernière. Animé par le navigateur seul.
 */
function Halo({ to, first, total }: { to: Rect; first: number; total: number }) {
  const ref = useRef<View>(null);
  useLayoutEffect(() => {
    if (!WEB) return;
    const el = ref.current as unknown as HTMLElement | null;
    if (!el?.animate) return;
    const end = total + 420;
    const a = Math.max(0.01, Math.min(0.9, (first - 120) / end));
    const b = Math.min(0.97, total / end);
    const anim = el.animate(
      [
        { opacity: 0, transform: 'scale(0.5)', offset: 0 },
        { opacity: 0, transform: 'scale(0.5)', offset: a },
        { opacity: 0.95, transform: 'scale(1)', offset: Math.min(b, a + 0.08) },
        { opacity: 0.85, transform: 'scale(1.08)', offset: b },
        { opacity: 0, transform: 'scale(1.5)', offset: 1 },
      ],
      { duration: end, easing: 'ease-out', fill: 'both' },
    );
    return () => anim.cancel();
  }, [first, total]);
  if (!WEB) return null;
  return <View ref={ref} style={[styles.halo, { left: to.x - 34, top: to.y - 34 }]} />;
}

type TallyState = { to: Rect; text: string; pulse: number } | null;
type TallyHandle = { show: (to: Rect, text: string) => void };

/**
 * Pastille « +N » près du panier, qui saute à chaque arrivée. Elle tient son propre état : ses
 * mises à jour ne redessinent ni l'application ni les produits en vol.
 */
const TallyLayer = React.forwardRef<TallyHandle, { hostW: number }>(function TallyLayer({ hostW }, ref) {
  const [tally, setTally] = useState<TallyState>(null);
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useImperativeHandle(ref, () => ({
    show: (to, text) => {
      setTally((t) => ({ to, text, pulse: (t?.pulse ?? 0) + 1 }));
      if (hide.current) clearTimeout(hide.current);
      hide.current = setTimeout(() => setTally(null), 900);
    },
  }));
  useEffect(() => () => {
    if (hide.current) clearTimeout(hide.current);
  }, []);
  return tally ? <Tally to={tally.to} text={tally.text} pulse={tally.pulse} hostW={hostW} /> : null;
});

/** Pastille « +N » : ancrée sur le panier, en dessous s'il est en haut de l'écran. */
function Tally({ to, text, pulse, hostW }: { to: Rect; text: string; pulse: number; hostW: number }) {
  const s = useSharedValue(1);
  useEffect(() => {
    s.value = withSequence(withTiming(1.22, { duration: 70 }), withTiming(1, { duration: 140 }));
  }, [pulse, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const top = to.y < 90 ? to.y + 30 : to.y - 54;
  return (
    <Animated.View
      entering={FadeIn.duration(120)}
      exiting={FadeOut.duration(260)}
      // Ancrée par la droite : la pastille grandit vers la gauche, jamais hors de l'écran.
      style={[styles.tally, { right: Math.max(8, hostW - to.x - 22), top }, style]}
    >
      <Text style={styles.tallyText} accessibilityLiveRegion="polite">
        +{text}
      </Text>
    </Animated.View>
  );
}

export function CartDropProvider({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const host = useRef<View>(null);
  const targets = useRef<View[]>([]);
  const landers = useRef(new Set<() => void>());
  const [flight, setFlight] = useState<Flight | null>(null);
  const tallyRef = useRef<TallyHandle>(null);
  const clock = useSharedValue(0);
  const [hostW, setHostW] = useState(0);
  // Produits partis et pas encore arrivés (compté dès l'appui, avant toute mesure).
  const pending = useRef(0);
  // Arrivées programmées du vol en cours (annulées s'il est remplacé).
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Un produit est arrivé (ou n'a pas pu voler) : les compteurs peuvent changer, l'icône rebondit.
  const release = useCallback(() => {
    pending.current = Math.max(0, pending.current - 1);
    landers.current.forEach((fn) => fn());
  }, []);
  // Rebond de l'icône : au plus un toutes les 150 ms (vingt rebonds collés saccadaient la barre).
  const lastBounce = useRef(0);
  const bounce = useCallback(() => {
    const now = Date.now();
    if (now - lastBounce.current < 150) return;
    lastBounce.current = now;
    landers.current.forEach((fn) => fn());
  }, []);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  const api = useMemo<Api>(
    () => ({
      drop: (from, image, count) => {
        pending.current += 1;
        const target = targets.current[targets.current.length - 1];
        const hostNode = host.current;
        if (reduced || !target || !hostNode || !from) {
          release();
          return;
        }
        const units = Math.max(1, count?.units ?? 1);
        const go = (src: Rect) => {
          measure(target, hostNode, (dst) => {
            if (!(src.w > 0 && dst.w > 0)) return release();
            const key = Date.now();
            const flyers = makeFlyers(units, key);
            const n = flyers.length;
            const size = n === 1 ? Math.min(MAX, src.w, src.h) : Math.min(CASCADE_SIZE, src.w, src.h);
            const to = { x: dst.x + dst.w / 2, y: dst.y + dst.h / 2, w: 0, h: 0 };
            // Vol précédent encore en l'air : il compte comme arrivé tout de suite.
            if (timers.current.length) {
              timers.current.forEach(clearTimeout);
              timers.current = [];
              release();
            }
            const total = Math.max(...flyers.map((f) => f.delay + f.dur));
            setFlight({
              image,
              from: { x: src.x + src.w / 2 - size / 2, y: src.y + src.h / 2 - size / 2, w: size, h: size },
              to,
              key,
              flyers,
              total,
            });
            // Une note par produit, à l'instant où il tombe dans le panier (un seul : le son d'ajout suffit).
            if (n > 1) playCascade(flyers.map((f) => f.delay + f.dur));
            clock.value = 0;
            // Téléphone natif : une horloge commune anime tous les vols (le navigateur a les siens).
            if (!WEB) clock.value = withTiming(total, { duration: total, easing: Easing.linear });
            const label = count?.label ?? ((v: number) => String(v));
            flyers.forEach((f, i) => {
              const last = i === n - 1;
              timers.current.push(
                setTimeout(() => {
                  if (last) {
                    timers.current = [];
                    setFlight(null);
                    release();
                  } else bounce();
                  if (n > 1) tallyRef.current?.show(to, label(tallyAt(i + 1, n, units)));
                }, f.delay + f.dur),
              );
            });
          });
        };
        if (isRect(from)) go(from);
        else measure(from, hostNode, go);
      },
      register: (node) => {
        targets.current.push(node);
        return () => {
          targets.current = targets.current.filter((n) => n !== node);
        };
      },
      onLand: (fn) => {
        landers.current.add(fn);
        return () => {
          landers.current.delete(fn);
        };
      },
      isFlying: () => pending.current > 0,
    }),
    [reduced, release, bounce, clock],
  );

  return (
    <Ctx.Provider value={api}>
      <View ref={host} style={styles.host} collapsable={false} onLayout={(e) => setHostW(e.nativeEvent.layout.width)}>
        {children}
        {flight &&
          flight.flyers.map((f, i) => <FlyerView key={`${flight.key}-${i}`} flight={flight} f={f} clock={clock} />)}
        {flight && <Halo key={`halo-${flight.key}`} to={flight.to} first={Math.min(...flight.flyers.map((f) => f.delay + f.dur))} total={flight.total} />}
        <TallyLayer ref={tallyRef} hostW={hostW} />
      </View>
    </Ctx.Provider>
  );
}

export const useCartDrop = () => useContext(Ctx);

/** Inscrit une icône de panier comme point d'arrivée tant qu'elle est montée (et `active`). */
export function useCartTarget(active = true) {
  const { register } = useContext(Ctx);
  const ref = useRef<View>(null);
  useEffect(() => {
    if (!active || !ref.current) return;
    return register(ref.current);
  }, [active, register]);
  return ref;
}

/** Appelé quand un produit tombe dans le panier. */
export function useOnCartLand(fn: () => void) {
  const { onLand } = useContext(Ctx);
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => onLand(() => latest.current()), [onLand]);
}

/**
 * Valeur d'un compteur du panier telle qu'on la montre : elle ne change qu'à l'arrivée du produit
 * qui tombe dedans, comme s'il y entrait. Sans vol en cours, elle suit tout de suite.
 */
export function useLandedValue<T>(value: T): T {
  const { onLand, isFlying } = useContext(Ctx);
  const [shown, setShown] = useState(value);
  // La valeur réelle change : montrée tout de suite s'il n'y a rien en l'air, sinon à l'arrivée.
  const [seen, setSeen] = useState(value);
  if (!Object.is(seen, value)) {
    setSeen(value);
    if (!isFlying()) setShown(value);
  }
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  });
  useEffect(
    () =>
      onLand(() => {
        if (!isFlying()) setShown(latest.current);
      }),
    [onLand, isFlying],
  );
  return shown;
}

const styles = StyleSheet.create({
  host: { flex: 1 },
  flyer: { position: 'absolute', zIndex: 1000, pointerEvents: 'none' },
  // Invisible jusqu'au départ (l'animation du navigateur prend la main, `fill: both`).
  flyerWeb: { opacity: 0, willChange: 'transform, opacity' } as object,
  halo: {
    position: 'absolute',
    zIndex: 999,
    pointerEvents: 'none',
    width: 68,
    height: 68,
    borderRadius: 34,
    opacity: 0,
    backgroundImage: 'radial-gradient(34px 34px at 50% 50%, rgba(200,242,90,0.55) 0%, rgba(200,242,90,0.22) 45%, rgba(200,242,90,0) 100%)',
  } as object,
  tally: {
    position: 'absolute',
    zIndex: 1001,
    pointerEvents: 'none',
    minWidth: 52,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.leaf,
    boxShadow: '0px 6px 18px rgba(168,213,79,0.45)',
  },
  tallyText: { color: C.bg, fontFamily: F.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
});
