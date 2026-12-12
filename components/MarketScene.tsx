import React from 'react';
import { Platform, StyleSheet, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { C, CLIP } from '../lib/theme';

const PLATE = require('../assets/decor/marche-mobile.webp');

const VEIL = ['rgba(11,14,9,0.92)', 'rgba(11,14,9,0.3)', 'rgba(11,14,9,0)', 'rgba(11,14,9,0.5)'] as const;

/** Web : le bas devient transparent, le fond de la page continue dessous (même fondu que Commandes). */
const FADE = 'linear-gradient(180deg, #000 0%, #000 52%, rgba(0,0,0,0.5) 76%, transparent 100%)';
const MASK = (Platform.OS === 'web' ? { maskImage: FADE, WebkitMaskImage: FADE } : null) as ViewStyle | null;

/** Décor du Marché : le marché au lever du jour, derrière la barre du haut et les rayons. */
export function MarketScene({ height }: { height: number }) {
  return (
    <View style={[styles.root, { height }, MASK]} aria-hidden>
      <Image source={PLATE} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" accessible={false} transition={300} />
      {/* Haut : la couleur de la zone de l'heure sur iPhone, sans bande. */}
      <LinearGradient colors={VEIL} locations={[0, 0.24, 0.46, 1]} style={StyleSheet.absoluteFill} />
      {Platform.OS !== 'web' && <LinearGradient colors={['rgba(11,14,9,0)', C.bg]} locations={[0.55, 1]} style={StyleSheet.absoluteFill} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none', ...CLIP },
});
