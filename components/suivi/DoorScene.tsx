import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { SharedValue, useAnimatedStyle, useDerivedValue, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { DOOR, layoutPieces, leafSpots, quadCenter, rng, seedOf, type Piece, type Ware } from '../../lib/suivi/geometry';
import { s4Camera, s4Foliage, s4Leaf, sparkle } from '../../lib/suivi/timeline';
import { A } from '../../lib/suivi/assets';
import { brightness, InkMark, SoftShadow } from './parts';
import { tNow } from '../../lib/i18n';

/**
 * Scène S4 « Livrée » composée (§ 4.5) : porte-fond → produits de la commande → porte-avant →
 * marque « ✓ LIVRÉ ». Ni react-native-skia ni expo-image-manipulator ne sont installés : les
 * couches sont superposées telles quelles (même rendu ; expo-image garde les images en cache).
 * Par-dessus : zoom lent, va-et-vient, ombre du feuillage, 4 feuilles sur les bords, 28 éclats.
 */

type Src = Ware<unknown>['src'];
const [DW, DH] = DOOR.size;
const LEAF_LEN = 120;

function StaticPiece({ p }: { p: Piece<Src> }) {
  return (
    <>
      <SoftShadow cx={p.x} cy={p.y + p.size * 0.3} w={p.size * 0.8} h={p.size * 0.24} opacity={0.45} />
      <View style={[{ position: 'absolute', left: p.x - p.size / 2, top: p.y - p.size / 2, width: p.size, height: p.size, transform: [{ rotate: `${p.rot}deg` }] }, brightness(p.shade)]}>
        <Image source={p.src as number} style={{ width: '100%', height: '100%' }} contentFit="contain" />
      </View>
    </>
  );
}

function Spark({ s, t }: { s: { x: number; y: number; size: number; period: number; phase: number }; t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const v = sparkle(t.value, s.period, s.phase);
    return { opacity: v, transform: [{ scale: 0.4 + v * 0.8 }, { rotate: `${45 * v}deg` }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: s.x - s.size / 2, top: s.y - s.size / 2, width: s.size, height: s.size, alignItems: 'center', justifyContent: 'center', opacity: 0 }, style]}>
      <View style={{ position: 'absolute', width: s.size, height: s.size * 0.16, borderRadius: s.size, backgroundColor: 'rgba(255,255,255,0.9)' }} />
      <View style={{ position: 'absolute', width: s.size * 0.16, height: s.size, borderRadius: s.size, backgroundColor: 'rgba(255,255,255,0.9)' }} />
      <View style={{ width: s.size * 0.34, height: s.size * 0.34, borderRadius: s.size, backgroundColor: '#fff' }} />
    </Animated.View>
  );
}

function FallingLeaf({ l, t }: { l: { x: number; drift: number; period: number; phase: number; file: number; len: number }; t: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const pose = s4Leaf(t.value, l.period, l.phase, l.drift, DH + 200);
    return { opacity: pose.o, transform: [{ translateX: pose.x }, { translateY: pose.y }, { rotate: `${pose.r}deg` }, { scaleX: pose.sx }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: l.x, top: -160, width: l.len, height: l.len, opacity: 0 }, style]}>
      <Image source={A.leaves[l.file]} style={{ width: '100%', height: '100%' }} contentFit="contain" />
    </Animated.View>
  );
}

export function DoorScene({ wares, seed, fresh, width }: { wares: Ware<Src>[]; seed: string; fresh: boolean; width: number }) {
  const k = width / DW;
  const v = width / 720;
  const pieces = useMemo(() => layoutPieces(DOOR, wares, seed), [wares, seed]);
  const leaves = fresh ? leafSpots(DOOR, LEAF_LEN) : [];
  const center = quadCenter(DOOR.label);
  const fx = useMemo(() => {
    const r = rng(seedOf(`${seed}-porte`));
    const sparks = Array.from({ length: 28 }, (_, i) => {
      const p = pieces[i % Math.max(1, pieces.length)];
      return { x: (p?.x ?? DW / 2) + (r() * 2 - 1) * 70, y: (p?.y ?? 880) + (r() * 2 - 1) * 55, size: 10 + r() * 16, period: 1600 + r() * 2600, phase: r() * 4000 };
    });
    const falling = [0, 1, 2, 3].map((i) => ({ x: i < 2 ? 40 + r() * 170 : DW - 210 + r() * 170, drift: (i % 2 ? -1 : 1) * (25 + r() * 20), period: 5200 + r() * 2400, phase: r() * 6000, file: [0, 2, 3, 5][i], len: 70 + r() * 30 }));
    return { sparks, falling };
  }, [seed, pieces]);

  const t = useSharedValue(0);
  useFrameCallback((f) => {
    t.value = f.timeSinceFirstFrame;
  });
  const camera = useAnimatedStyle(() => {
    const c = s4Camera(t.value);
    return { transform: [{ translateX: c.x * v }, { scale: c.sx }] };
  });
  const foliage = useAnimatedStyle(() => {
    const f = s4Foliage(t.value);
    return { opacity: 0.6 * f.o, transform: [{ translateX: f.x }, { translateY: f.y }, { rotate: `${f.r}deg` }] };
  });
  const ink = useDerivedValue(() => Math.min(1, t.value / 500));
  const glow = useDerivedValue(() => (0.22 + 0.12 * Math.sin((t.value / 2200) * 2 * Math.PI)) * Math.min(1, t.value / 500));

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: '#2a1a10', overflow: 'hidden' }]} pointerEvents="none">
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${center[0] * k}px ${center[1] * k}px` }, camera]}>
        <View style={{ position: 'absolute', left: 0, top: 0, width: DW, height: DH, transformOrigin: 'left top', transform: [{ scale: k }] }}>
          <Image source={A.doorBack} style={StyleSheet.absoluteFill} contentFit="fill" />
          <Animated.View style={[{ position: 'absolute', left: -100, top: -100, width: DW + 200, height: DH + 200, mixBlendMode: 'multiply' } as object, foliage]}>
            <Image source={A.foliage} style={{ width: '100%', height: '100%' }} contentFit="fill" />
          </Animated.View>
          {pieces.map((p) => (
            <StaticPiece key={p.id} p={p} />
          ))}
          {leaves.map((l) => (
            <View key={l.id} style={{ position: 'absolute', left: l.x - l.length / 2, top: l.y - l.length / 2, width: l.length, height: l.length, transform: [{ rotate: `${l.rot}deg` }] }}>
              <Image source={A.leaves[l.file === 'feuille-1' ? 1 : 4]} style={{ width: '100%', height: '100%' }} contentFit="contain" />
            </View>
          ))}
          <Image source={A.doorFront} style={StyleSheet.absoluteFill} contentFit="fill" />
          <InkMark label={tNow().orders.ui.stampDelivered} quad={DOOR.label} ink={ink} glow={glow} max={0.88} />
          {fx.sparks.map((s, i) => (
            <Spark key={i} s={s} t={t} />
          ))}
          {fx.falling.map((l, i) => (
            <FallingLeaf key={i} l={l} t={t} />
          ))}
        </View>
      </Animated.View>
    </View>
  );
}
