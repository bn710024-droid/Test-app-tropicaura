import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { C, F } from '../lib/theme';

/**
 * Emplacement du logo de la marque, en haut à gauche de l'accueil.
 *
 * Pour l'afficher : déposez le fichier dans assets/images/ puis remplacez `null`
 * par `require('../assets/images/logo.png')`. Le logo est ajusté sans déformation
 * dans l'emplacement (prévoir un PNG ou WebP à fond transparent, lisible sur fond sombre).
 */
const LOGO: number | null = null;

export const LOGO_HEIGHT = 48;

export function BrandLogo({ width }: { width: number }) {
  if (LOGO != null) {
    return (
      <Image
        source={LOGO}
        style={{ width, height: LOGO_HEIGHT }}
        contentFit="contain"
        contentPosition="left"
        accessibilityRole="image"
        accessibilityLabel="Logo de la marque"
      />
    );
  }
  // Sans fichier de logo : le nom de la marque en capitales étroites, comme la barre du site.
  // Jamais de cadre vide « Logo » visible par les clients.
  // Taille calculée pour que le mot tienne entier dans l'emplacement (jamais « TROPICAU… »).
  const size = Math.min(26, width / 7.4);
  return (
    <View style={[styles.slot, { width }]} accessible accessibilityRole="image" accessibilityLabel="Tropicaura">
      <Text style={[styles.word, { fontSize: size, letterSpacing: size * 0.12 }]} numberOfLines={1}>
        TROPICAURA
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { height: LOGO_HEIGHT, justifyContent: 'center' },
  word: { color: C.text, fontFamily: F.poster },
});
