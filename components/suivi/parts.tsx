import React from 'react';
import { Platform, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import Animated, { SharedValue, useAnimatedStyle } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { inset, type Quad } from '../../lib/suivi/geometry';
import { A, SCENE_COLORS } from '../../lib/suivi/assets';
import { F } from '../../lib/theme';

/** Dégradé (radial) peint par la vue : même écriture que components/Glow.tsx. */
export const paint = (gradient: string) =>
  (Platform.OS === 'web' ? { backgroundImage: gradient } : { experimental_backgroundImage: gradient }) as ViewStyle;

/** Assombrissement d'un produit selon sa couche (filtre `brightness`). */
export const brightness = (v: number) =>
  (Platform.OS === 'web' ? { filter: `brightness(${v})` } : { filter: [{ brightness: v }] }) as ViewStyle;

/** Fond de scène : dégradé radial vert profond, lumière chaude en haut à gauche (§ 4.1). */
export function SceneBackdrop() {
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: SCENE_COLORS.edge }, paint(`radial-gradient(ellipse 75% 70% at 50% 48%, ${SCENE_COLORS.center}, ${SCENE_COLORS.edge})`)]} />
      <View style={[StyleSheet.absoluteFill, paint(`radial-gradient(circle at 0% 0%, ${SCENE_COLORS.warm}, rgba(255,200,130,0) 45%)`)]} />
    </>
  );
}

/** Ombre floue (dégradé radial) : sous la cagette, ou ombre de contact sous un produit. */
export function SoftShadow({ cx, cy, w, h, opacity }: { cx: number; cy: number; w: number; h: number; opacity: number }) {
  return (
    <View
      pointerEvents="none"
      style={[
        { position: 'absolute', left: cx - w / 2, top: cy - h / 2, width: w, height: h },
        paint(`radial-gradient(ellipse closest-side, rgba(0,0,0,${opacity}) 0%, rgba(0,0,0,${opacity * 0.55}) 55%, rgba(0,0,0,0) 100%)`),
      ]}
    />
  );
}

/**
 * Pose le rectangle de la marque sur le quadrilatère de l'étiquette par une transformation
 * affine (trois coins : haut gauche, haut droit, bas gauche), décomposée en rotation,
 * inclinaison et échelles : comprise partout (iOS, Android, web), contrairement à `matrix`.
 */
function onQuad(q: Quad): ViewStyle['transform'] {
  const a = (q.tr[0] - q.tl[0]) / MARK_W;
  const b = (q.tr[1] - q.tl[1]) / MARK_W;
  const c = (q.bl[0] - q.tl[0]) / MARK_H;
  const d = (q.bl[1] - q.tl[1]) / MARK_H;
  const angle = Math.atan2(b, a);
  const sx = Math.hypot(a, b);
  const sy = -c * Math.sin(angle) + d * Math.cos(angle);
  const shear = (c * Math.cos(angle) + d * Math.sin(angle)) / sy;
  return [
    { translateX: q.tl[0] },
    { translateY: q.tl[1] },
    { rotate: `${angle}rad` },
    { skewX: `${Math.atan(shear)}rad` },
    { scaleX: sx },
    { scaleY: sy },
  ];
}

const MARK_W = 400;
const MARK_H = 170;
const INK = '#187032';

function MarkArt({ label, color, grain }: { label: string; color: string; grain: boolean }) {
  return (
    <View style={{ width: MARK_W, height: MARK_H, transform: [{ rotate: '-3deg' }] }}>
      <View style={{ position: 'absolute', left: 6, top: 6, right: 6, bottom: 6, borderWidth: 8, borderColor: color, borderRadius: 24 }} />
      <View style={{ position: 'absolute', left: 20, top: 20, right: 20, bottom: 20, borderWidth: 3.5, borderColor: color, borderRadius: 15 }} />
      <View style={{ position: 'absolute', left: 45, top: 42, width: 86, height: 86, borderRadius: 43, borderWidth: 8, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="checkmark-sharp" size={58} color={color} />
      </View>
      <Text numberOfLines={1} style={{ position: 'absolute', left: 146, top: 38, width: 228, color, fontFamily: F.heavy, fontSize: 64, lineHeight: 90, textAlign: 'center' }}>
        {label}
      </Text>
      {grain && <Image source={A.grain} style={StyleSheet.absoluteFill} contentFit="fill" />}
    </View>
  );
}

/**
 * Marque d'encre « ✓ VALIDÉ » / « ✓ LIVRÉ » : cadre double, cercle avec coche, texte en gras,
 * encre #187032 en multiply, texture irrégulière (grain de petits trous). Elle épouse le
 * quadrilatère de l'étiquette (marge 13 %, rotation −3°) par une matrice de perspective.
 * `ink` et `glow` : opacités animées (0 → valeur maximale).
 */
export function InkMark({ label, quad, ink, glow, max }: { label: string; quad: Quad; ink: SharedValue<number>; glow: SharedValue<number>; max: number }) {
  const place: ViewStyle = { position: 'absolute', left: 0, top: 0, width: MARK_W, height: MARK_H, transformOrigin: 'left top', transform: onQuad(inset(quad, 0.13)) };
  const inkStyle = useAnimatedStyle(() => ({ opacity: ink.value * max }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[place, { opacity: 0 }, glowStyle, Platform.OS === 'web' ? ({ filter: 'blur(12px)' } as ViewStyle) : null]}>
        <MarkArt label={label} color="#3CAA46" grain={false} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[place, { opacity: 0, mixBlendMode: 'multiply' } as ViewStyle, inkStyle]}>
        <MarkArt label={label} color={INK} grain />
      </Animated.View>
    </>
  );
}
