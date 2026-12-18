import React, { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { CRATE, layoutPieces, leafSpots, quadCenter, rng, seedOf, type Piece, type Ware } from '../../lib/suivi/geometry';
import { droplet, s1Camera, s1Crate, s1Flash, s1Mark, s1Ring, s1Sheen, s1Stamp, s2Camera, s2Crate, s2Land, s2LastImpact, s2Leaf, s2Piece, S2 } from '../../lib/suivi/timeline';
import { A } from '../../lib/suivi/assets';
import { brightness, InkMark, paint, SceneBackdrop, SoftShadow } from './parts';
import { tNow } from '../../lib/i18n';

/**
 * Scènes composées de la cagette, avec les produits de la commande (§ 4), animées par
 * react-native-reanimated (fil de l'interface) :
 *  - `S0` « En validation » : la cagette vide arrive, étiquette vierge ;
 *  - `S1` « Validée » : le tampon s'abat sur la cagette vide, la marque « ✓ VALIDÉ » épouse l'étiquette ;
 *  - `S2` « Préparation » : la marque reste, les produits tombent un à un dans la cagette.
 * Coordonnées : pixels de l'image 1536×1024 (vue mise à l'échelle `k`). Les distances du cahier
 * sont en pixels de la vidéo de référence (720 px de large) : `U` les convertit.
 */

type Src = Ware<unknown>['src'];
const [CW, CH] = CRATE.size;
const U = CW / (0.88 * 720);
const STAMP_W = 210 * U;
const STAMP_H = (STAMP_W * 1304) / 1206;
const LEAF_LEN = 300;
/** Zone du reflet, en pixels de l'image de la cagette (toujours dans sa silhouette). */
const SHEEN_BOX = { left: 100, right: 1400, top: 360, bottom: 735 };

type Mode = 'S0' | 'S1' | 'S2';

function PieceView({ p, i, mode, t }: { p: Piece<Src>; i: number; mode: Mode; t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    if (mode !== 'S2') return { opacity: 1, transform: [{ rotate: `${p.rot}deg` }] };
    const pose = s2Piece(t.value, i);
    return {
      opacity: pose.o,
      transform: [{ translateX: pose.x * U }, { translateY: pose.y * U }, { rotate: `${pose.r}deg` }, { scaleX: pose.sx }, { scaleY: pose.sy }, { rotate: `${p.rot}deg` }],
    };
  });
  const shadow = useAnimatedStyle(() => ({ opacity: mode !== 'S2' || t.value >= s2Land(i) ? 1 : 0 }));
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, shadow]} pointerEvents="none">
        <SoftShadow cx={p.x} cy={p.y + p.size * 0.3} w={p.size * 0.8} h={p.size * 0.24} opacity={0.45} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: p.x - p.size / 2, top: p.y - p.size / 2, width: p.size, height: p.size, transformOrigin: '50% 80%' }, brightness(p.shade), style]}>
        <Image source={p.src as number} style={{ width: '100%', height: '100%' }} contentFit="contain" />
      </Animated.View>
    </>
  );
}

function LeafView({ l, i, mode, t }: { l: ReturnType<typeof leafSpots>[number]; i: number; mode: Mode; t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    if (mode !== 'S2') return { opacity: 1, transform: [{ rotate: `${l.rot}deg` }] };
    const pose = s2Leaf(t.value, S2.leaves[i]);
    return { opacity: pose.o, transform: [{ translateX: pose.x * U }, { translateY: pose.y * U }, { rotate: `${pose.r + l.rot}deg` }] };
  });
  return (
    <Animated.View style={[{ position: 'absolute', left: l.x - l.length / 2, top: l.y - l.length / 2, width: l.length, height: l.length }, style]}>
      <Image source={A.leaves[l.file === 'feuille-1' ? 1 : 4]} style={{ width: '100%', height: '100%' }} contentFit="contain" />
    </Animated.View>
  );
}

/** Gouttelette : d'encre (S1, au centre de l'étiquette) ou d'eau (S2, au dernier produit tombé). */
function Drop({ d, kind, t, at }: { d: { vx: number; vy: number; size: number }; kind: 'ink' | 'water'; t: SharedValue<number>; at: SharedValue<number[]> }) {
  const style = useAnimatedStyle(() => {
    const [x, y, s] = at.value;
    const pose = kind === 'ink' ? droplet(t.value - 1380, d.vx, d.vy, 0.0018, 700, 1) : droplet(s, d.vx, d.vy, 0.0016, 500, 0.7);
    return { opacity: s < -0.5 && kind === 'water' ? 0 : pose.o, transform: [{ translateX: x + pose.x * U - d.size / 2 }, { translateY: y + pose.y * U - d.size / 2 }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: d.size, height: kind === 'water' ? d.size * 1.25 : d.size, borderRadius: d.size, backgroundColor: kind === 'ink' ? '#3CAA46' : '#fff', opacity: 0 }, style]} />;
}

export function CrateScene({ mode, wares, seed, fresh, width }: { mode: Mode; wares: Ware<Src>[]; seed: string; fresh: boolean; width: number }) {
  const W = width;
  const H = width * 1.25;
  const k = (0.88 * W) / CW;
  const v = W / 720;
  const left = (W - CW * k) / 2;
  const top = 0.62 * H - (CH * k) / 2;
  const pieces = useMemo(() => layoutPieces(CRATE, wares, seed), [wares, seed]);
  const leaves = fresh ? leafSpots(CRATE, LEAF_LEN) : [];
  const label = quadCenter(CRATE.label);
  const drops = useMemo(() => {
    const r = rng(seedOf(`${seed}-gouttes`));
    const ink = Array.from({ length: 60 }, () => ({ vx: (r() * 2 - 1) * 0.5, vy: -0.1 - r() * 0.5, size: (3 + r() * 6) * U }));
    const water = Array.from({ length: 14 }, () => ({ vx: (r() * 2 - 1) * 0.22, vy: -0.22 - r() * 0.25, size: (2.5 + r() * 3) * U }));
    return { ink, water };
  }, [seed]);

  // Horloge de la scène (ms), sur le fil de l'interface.
  // Horloge arrêtée une fois la scène jouée (elle reste sur sa dernière image) : pas de calcul inutile.
  const t = useSharedValue(0);
  const end = mode === 'S2' ? 6500 : 8000;
  const clock = useFrameCallback((f) => {
    t.value = Math.min(f.timeSinceFirstFrame, end);
  });
  useEffect(() => {
    const id = setTimeout(() => clock.setActive(false), end + 300);
    return () => clearTimeout(id);
  }, [clock, end]);
  const stamped = mode === 'S1';
  const count = pieces.length;
  const px = pieces.map((p) => p.x);
  const py = pieces.map((p) => p.y - p.size * 0.25);
  const inkAt = useDerivedValue(() => [label[0], label[1], 0]);
  const waterAt = useDerivedValue(() => {
    const last = s2LastImpact(t.value, count);
    return last < 0 ? [0, 0, -1] : [px[last], py[last], t.value - s2Land(last)];
  });
  const markInk = useDerivedValue(() => s1Mark(t.value).o);
  const settledInk = useSharedValue(1);
  const noGlow = useSharedValue(0);
  const markGlow = useDerivedValue(() => {
    const m = s1Mark(t.value);
    return m.glow * m.o;
  });

  const camera = useAnimatedStyle(() => {
    const c = mode === 'S2' ? s2Camera(t.value) : s1Camera(t.value, stamped);
    return { transform: [{ translateX: c.x * v }, { translateY: c.y * v }, { scale: c.sx }] };
  });
  const crate = useAnimatedStyle(() => {
    const c = mode === 'S2' ? s2Crate(t.value, count) : s1Crate(t.value, stamped);
    return { opacity: c.o, transform: [{ translateX: c.x * U }, { translateY: c.y * U }, { scaleX: c.sx }, { scaleY: c.sy }] };
  });
  const sheen = useAnimatedStyle(() => {
    const s = s1Sheen(t.value);
    return { opacity: s.o * 0.4, transform: [{ translateX: s.pos * CW }, { skewX: '-22deg' }] };
  });
  const stamp = useAnimatedStyle(() => {
    const s = s1Stamp(t.value);
    return { opacity: s.o, transform: [{ translateX: s.x * U }, { translateY: s.y * U }, { rotate: `${s.r}deg` }, { scaleX: s.sx }, { scaleY: s.sy }] };
  });
  const flash = useAnimatedStyle(() => ({ opacity: s1Flash(t.value) }));
  const ring = useAnimatedStyle(() => {
    const r = s1Ring(t.value);
    return { opacity: r.o, transform: [{ scale: r.scale }] };
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <SceneBackdrop />
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: '50% 62%' }, camera]}>
        <View style={{ position: 'absolute', left, top, width: CW, height: CH, transformOrigin: 'left top', transform: [{ scale: k }] }}>
          <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: '50% 100%' }, crate]}>
            <SoftShadow cx={CW / 2} cy={CH - 40} w={CW * 0.9} h={150} opacity={0.55} />
            <Image source={A.crateBack} style={StyleSheet.absoluteFill} contentFit="fill" />
            {/* Récit logique : la cagette reste vide jusqu'à la préparation, où les produits tombent dedans. */}
            {mode === 'S2' &&
              pieces.map((p, i) => (
                <PieceView key={p.id} p={p} i={i} mode={mode} t={t} />
              ))}
            {mode === 'S2' &&
              leaves.map((l, i) => (
                <LeafView key={l.id} l={l} i={i} mode={mode} t={t} />
              ))}
            <Image source={A.crateFront} style={StyleSheet.absoluteFill} contentFit="fill" />
            {stamped && <InkMark label={tNow().orders.ui.stampValidated} quad={CRATE.label} ink={markInk} glow={markGlow} max={0.9} />}
            {/* Préparation : la commande a été validée, la marque reste sur l'étiquette. */}
            {mode === 'S2' && <InkMark label={tNow().orders.ui.stampValidated} quad={CRATE.label} ink={settledInk} glow={noGlow} max={0.9} />}
            {mode !== 'S2' && (
              // Reflet : découpé dans un rectangle mesuré entièrement à l'intérieur de la silhouette de
              // la cagette (x 100–1400, y 360–735 de l'image) : il ne déborde jamais sur le fond.
              <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', left: SHEEN_BOX.left, right: CW - SHEEN_BOX.right, top: SHEEN_BOX.top, bottom: CH - SHEEN_BOX.bottom }]}>
                <Animated.View style={[{ position: 'absolute', top: -200, bottom: -200, left: 0, width: CW * 0.28 }, paint('linear-gradient(90deg, rgba(255,240,210,0), rgba(255,240,210,0.7), rgba(255,240,210,0))'), sheen]} />
              </View>
            )}
            {mode === 'S2' && drops.water.map((d, i) => <Drop key={i} d={d} kind="water" t={t} at={waterAt} />)}
          </Animated.View>
          {stamped && (
            <>
              <Animated.View style={[{ position: 'absolute', left: label[0] - 380, top: label[1] - 380, width: 760, height: 760, borderRadius: 380, borderWidth: 10, borderColor: '#3CAA46', opacity: 0 }, ring]} />
              {drops.ink.map((d, i) => (
                <Drop key={i} d={d} kind="ink" t={t} at={inkAt} />
              ))}
              <Animated.View style={[{ position: 'absolute', left: label[0] - STAMP_W / 2, top: label[1] - STAMP_H + 12, width: STAMP_W, height: STAMP_H, opacity: 0, transformOrigin: '50% 100%' }, stamp]}>
                <Image source={A.stamp} style={{ width: '100%', height: '100%' }} contentFit="contain" />
              </Animated.View>
            </>
          )}
        </View>
      </Animated.View>
      {stamped && <Animated.View style={[StyleSheet.absoluteFill, { opacity: 0 }, paint(`radial-gradient(circle at 50% ${((top + label[1] * k) / H) * 100}%, #fff, rgba(255,255,255,0) 60%)`), flash]} />}
    </View>
  );
}
