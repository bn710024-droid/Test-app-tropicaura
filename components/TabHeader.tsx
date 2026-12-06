import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F, PAD } from '../lib/theme';
import { useFrame } from '../lib/useFrame';

export function TabHeader({
  title,
  accent,
  subtitle,
  right,
  poster = false,
}: {
  title: string;
  accent?: string;
  subtitle?: string;
  right?: React.ReactNode;
  /** Titre « affiche » (Commandes, Favoris, Profil) : la police du nom de la fiche produit du site. */
  poster?: boolean;
}) {
  const { top } = useFrame();
  return (
    <View style={[styles.root, { paddingTop: top + 18 }]}>
      <View style={{ flex: 1 }}>
        {poster ? (
          <Text style={styles.poster} accessibilityRole="header">
            {`${title}${accent ? ` ${accent}` : ''}`.toUpperCase()}
          </Text>
        ) : (
          <Text style={styles.title} accessibilityRole="header">
            {title}
            {accent ? <Text style={styles.accent}> {accent}</Text> : null}
          </Text>
        )}
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    paddingHorizontal: PAD,
    paddingBottom: 18,
  },
  title: { color: C.text, fontFamily: F.display, fontSize: 32, lineHeight: 38 },
  accent: { fontFamily: F.displayItalic, color: C.textDim },
  // Big Shoulders Black, capitales, interlettrage −1 %, interligne 0,95, 40 px.
  poster: { color: C.text, fontFamily: F.poster, fontSize: 40, lineHeight: 38, letterSpacing: -0.4 },
  subtitle: {
    marginTop: 6,
    color: C.textDim,
    fontFamily: F.medium,
    fontSize: 14.5,
    lineHeight: 20,
  },
});
