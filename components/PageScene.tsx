import React from 'react';
import { Platform, StyleSheet, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { Photo } from '../lib/data';
import type { CatalogScenes } from '../lib/catalog/schema';
import { useStore } from '../lib/store';
import { C, CLIP } from '../lib/theme';

/** Décor de chaque onglet : les produits séchés et en poudre, photographiés de près. */
const SCENES = {
  marche: require('../assets/decor/marche-mobile.webp'),
  favoris: require('../assets/decor/favoris-mobile.webp'),
  panier: require('../assets/decor/panier-mobile.webp'),
  profil: require('../assets/decor/profil-mobile.webp'),
  notifications: require('../assets/decor/notifications-mobile.webp'),
} satisfies Record<string, Photo>;
export type SceneId = keyof typeof SCENES;

/** Espace pros : une photo seulement sur les demandes ; les autres pages restent sobres. */
const PRO_SCENES: Partial<Record<SceneId, Photo>> = { panier: require('../assets/decor/panier-pro-mobile.webp') };

/**
 * Le décor demandé, ou rien quand cette page n'en a pas : pas de photo dans cet espace, ou « aucune
 * photo » choisi dans la tour. Une photo de la tour donne une photo même là où l'application n'en a pas.
 */
export const sceneFor = (id: SceneId | undefined, isPro: boolean, scenes?: CatalogScenes | null) => {
  if (!id) return undefined;
  const own = scenes?.pages[id]?.phone;
  if (own === 'aucune') return undefined;
  return own || !isPro || PRO_SCENES[id] ? id : undefined;
};

const VEIL = ['rgba(11,14,9,0.92)', 'rgba(11,14,9,0.3)', 'rgba(11,14,9,0)', 'rgba(11,14,9,0.5)'] as const;

/** Web : le bas devient transparent, le fond de la page continue dessous (même fondu que Commandes). */
const FADE = 'linear-gradient(180deg, #000 0%, #000 52%, rgba(0,0,0,0.5) 76%, transparent 100%)';
const MASK = (Platform.OS === 'web' ? { maskImage: FADE, WebkitMaskImage: FADE } : null) as ViewStyle | null;

/** Décor d'un écran, derrière son titre ; il défile avec la page. */
export function PageScene({ id, height, photo, focus = 50 }: { id: SceneId; height: number; /** Image de l'équipe à la place du décor (promotion). */ photo?: Photo; /** Où est le sujet de cette image, de gauche (0) à droite (100). */ focus?: number }) {
  const { isPro, scenes } = useStore();
  // Photo réglée dans la tour (téléphone), sinon celle de l'application.
  const custom = scenes?.pages[id]?.phone;
  if (!photo && custom === 'aucune') return null;
  const source = photo ?? (custom ? { uri: custom } : (isPro ? PRO_SCENES : SCENES)[id]);
  if (!source) return null;
  return (
    <View style={[styles.root, { height }, MASK]} aria-hidden>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: `${focus}%`, top: '50%' }} accessible={false} transition={300} />
      {/* Haut : la couleur de la zone de l'heure sur iPhone, sans bande. */}
      <LinearGradient colors={VEIL} locations={[0, 0.24, 0.46, 1]} style={StyleSheet.absoluteFill} />
      {Platform.OS !== 'web' && <LinearGradient colors={['rgba(11,14,9,0)', C.bg]} locations={[0.55, 1]} style={StyleSheet.absoluteFill} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none', ...CLIP },
});
