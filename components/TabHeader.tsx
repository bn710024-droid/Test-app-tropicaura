import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F, PAD } from '../lib/theme';
import { useFrame } from '../lib/useFrame';

const POSTER_MAX = 40;
const POSTER_LINE = 0.95;
/** Largeur d'une capitale de Big Shoulders Black, en part de la taille (mesuré : 0,58 pour « COMMANDES »). */
const POSTER_CHAR = 0.6;

/** Taille du titre « affiche » : 40 px, réduite pour que le mot le plus long tienne sur une ligne (jamais « COMMANDE / S »).
 * Le titre reste caché tant que la place n'est pas mesurée : pas d'image coupée au premier affichage. */
function posterSize(text: string, room: number) {
  if (room <= 0) return POSTER_MAX;
  const longest = Math.max(...text.split(' ').map((w) => w.length));
  return Math.min(POSTER_MAX, Math.floor(room / (longest * POSTER_CHAR)));
}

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
  const [room, setRoom] = useState(0);
  const text = `${title}${accent ? ` ${accent}` : ''}`.toUpperCase();
  const size = posterSize(text, room);
  return (
    <View style={[styles.root, { paddingTop: top + 18 }]}>
      <View style={{ flex: 1 }} onLayout={poster ? (e) => setRoom(e.nativeEvent.layout.width) : undefined}>
        {poster ? (
          <Text style={[styles.poster, { fontSize: size, lineHeight: size * POSTER_LINE, opacity: room > 0 ? 1 : 0 }]} accessibilityRole="header">
            {text}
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
  // Big Shoulders Black, capitales, interlettrage −1 %, interligne 0,95, 40 px au plus.
  poster: { color: C.text, fontFamily: F.poster, fontSize: POSTER_MAX, lineHeight: POSTER_MAX * POSTER_LINE, letterSpacing: -0.4 },
  subtitle: {
    marginTop: 6,
    color: C.textDim,
    fontFamily: F.medium,
    fontSize: 14.5,
    lineHeight: 20,
  },
});
