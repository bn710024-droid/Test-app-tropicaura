import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { C } from '../lib/theme';
import { useFrame } from '../lib/useFrame';

/**
 * Le rideau (vidéo de référence du 04/12/2026), pour « Commander » et « Envoyer ma demande » :
 * l'écran monte du bas comme un rideau (650 ms, très ralenti à la fin), coins du haut arrondis,
 * au-dessus de l'écran d'où l'on vient, qui reste visible et s'assombrit. À la fermeture, il
 * redescend plus vite (320 ms) avant de partir. Sur le web seulement : sur iPhone et Android,
 * l'écran monte déjà du bas avec l'animation native.
 */
const OPEN = Easing.bezier(0.32, 0.72, 0, 1);
const CLOSE = Easing.bezier(0.4, 0, 0.9, 0.6);
const GAP = 14;

export function Curtain({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return <WebCurtain>{children}</WebCurtain>;
}

function WebCurtain({ children }: { children: React.ReactNode }) {
  const nav = useNavigation();
  const reduced = useReducedMotion();
  const { height, top } = useFrame();
  const t = useSharedValue(reduced ? 1 : 0);
  const leaving = useRef(false);

  useEffect(() => {
    if (!reduced) t.value = withTiming(1, { duration: 650, easing: OPEN });
  }, [reduced, t]);

  // Toute sortie (bouton Fermer, retour) redescend d'abord le rideau ; le passage à l'écran de
  // confirmation (remplacement) part tout de suite : il apparaît en fondu par-dessus.
  useEffect(
    () =>
      nav.addListener('beforeRemove', (e) => {
        if (leaving.current || reduced || e.data.action.type === 'REPLACE') return;
        e.preventDefault();
        leaving.current = true;
        const go = () => nav.dispatch(e.data.action);
        t.value = withTiming(0, { duration: 320, easing: CLOSE }, (done) => {
          'worklet';
          if (done) runOnJS(go)();
        });
      }),
    [nav, reduced, t],
  );

  const scrim = useAnimatedStyle(() => ({ opacity: 0.5 * t.value }));
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - t.value) * height }] }));

  return (
    <View style={styles.host}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, scrim]} />
      <Animated.View style={[styles.panel, { top: top + GAP }, panel]}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { flex: 1, backgroundColor: 'transparent' },
  scrim: { backgroundColor: '#000' },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    backgroundColor: C.bg,
  },
});
