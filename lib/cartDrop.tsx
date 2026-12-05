import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import type { Photo } from './data';

/**
 * Le produit qui « descend » dans le panier (vidéo de référence du 04/12/2026) : au « + » d'une
 * carte ou à « Ajouter » sur la fiche, une copie de la photo saute un peu, puis tombe en courbe
 * jusqu'à l'icône du panier (onglet du bas, ou bouton panier de la fiche) en rétrécissant
 * (700 ms). À l'arrivée, l'icône rebondit. Même geste que sur le site ordinateur.
 */
type Rect = { x: number; y: number; w: number; h: number };
type Api = {
  /** Depuis une vue (la photo d'une carte) ou un cadre déjà connu, en coordonnées de l'écran de l'app. */
  drop: (from: View | Rect | null, image: Photo) => void;
  /** Icône du panier visible en ce moment (la dernière inscrite gagne). */
  register: (node: View) => () => void;
  onLand: (fn: () => void) => () => void;
  /** Un produit est encore en l'air : les compteurs du panier attendent son arrivée. */
  isFlying: () => boolean;
};

const Ctx = createContext<Api>({ drop: () => {}, register: () => () => {}, onLand: () => () => {}, isFlying: () => false });

const DURATION = 700;
const MAX = 120;
const END = 22;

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

export function CartDropProvider({ children }: { children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const host = useRef<View>(null);
  const targets = useRef<View[]>([]);
  const landers = useRef(new Set<() => void>());
  const [flying, setFlying] = useState<{ image: Photo; from: Rect; to: Rect; key: number } | null>(null);
  const t = useSharedValue(0);
  // Produits partis et pas encore arrivés (compté dès l'appui, avant toute mesure).
  const pending = useRef(0);

  // Un produit est arrivé (ou n'a pas pu voler) : les compteurs peuvent changer, l'icône rebondit.
  const release = useCallback(() => {
    pending.current = Math.max(0, pending.current - 1);
    landers.current.forEach((fn) => fn());
  }, []);
  const land = useCallback(() => {
    setFlying(null);
    release();
  }, [release]);

  const api = useMemo<Api>(
    () => ({
      drop: (from, image) => {
        pending.current += 1;
        const target = targets.current[targets.current.length - 1];
        const hostNode = host.current;
        if (reduced || !target || !hostNode || !from) {
          release();
          return;
        }
        const go = (src: Rect) => {
          measure(target, hostNode, (dst) => {
            if (!(src.w > 0 && dst.w > 0)) return release();
            const size = Math.min(MAX, src.w, src.h);
            setFlying({
              image,
              from: { x: src.x + src.w / 2 - size / 2, y: src.y + src.h / 2 - size / 2, w: size, h: size },
              to: { x: dst.x + dst.w / 2, y: dst.y + dst.h / 2, w: 0, h: 0 },
              key: Date.now(),
            });
            t.value = 0;
            t.value = withTiming(1, { duration: DURATION, easing: Easing.linear }, (done) => {
              'worklet';
              // Vol remplacé par un nouveau (appuis rapides) : il compte quand même comme arrivé.
              if (done) runOnJS(land)();
              else runOnJS(release)();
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
    [reduced, land, release, t],
  );

  const style = useAnimatedStyle(() => {
    if (!flying) return { opacity: 0 };
    const { from, to } = flying;
    const p = t.value;
    const dx = to.x - (from.x + from.w / 2);
    const dy = to.y - (from.y + from.h / 2);
    // Saut puis chute en courbe : y suit une parabole (monte d'abord, accélère en tombant).
    const lift = Math.min(110, 60 + Math.abs(dy) * 0.12);
    const x = dx * p;
    const y = -lift * 4 * p * (1 - p) + dy * p * p;
    const end = END / from.w;
    const scale = p < 0.3 ? 1 + 0.08 * (p / 0.3) : 1.08 - (1.08 - end) * ((p - 0.3) / 0.7);
    return {
      opacity: p > 0.92 ? (1 - p) / 0.08 : 1,
      transform: [{ translateX: x }, { translateY: y }, { scale }, { rotate: `${-10 + 26 * p}deg` }],
    };
  });

  return (
    <Ctx.Provider value={api}>
      <View ref={host} style={styles.host} collapsable={false}>
        {children}
        {flying && (
          <Animated.View
            key={flying.key}
            style={[styles.flyer, { left: flying.from.x, top: flying.from.y, width: flying.from.w, height: flying.from.h }, style]}
          >
            <Image source={flying.image} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
          </Animated.View>
        )}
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
});
