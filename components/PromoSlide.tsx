import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { Photo, Product } from '../lib/data';
import { money } from '../lib/format';
import { promoRule, promoTag, themeOf, type Promo } from '../lib/promotions';
import { C, F, R } from '../lib/theme';
import { Glow } from './Glow';
import { Countdown, kickerOf } from './PromoBits';
import { PressableScale } from './PressableScale';

const MOTO: Photo = require('../assets/suivi/v2/moto.webp');
const BOX: Photo = require('../assets/suivi/v2/boite-fermee.webp');

/** Ce que montre l'affiche à droite : le produit remisé, le colis (cadeau) ou le livreur. */
const artOf = (p: Promo, product?: Product): Photo | undefined => (p.kind === 'livraison' ? MOTO : p.kind === 'cadeau' ? BOX : product?.image);

/** Fond d'une affiche : photo de l'équipe, ou teinte du temps fort. */
export function PromoBackdrop({ promo }: { promo: Promo }) {
  const t = themeOf(promo.theme);
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      <LinearGradient colors={[t.deep, '#12160E', C.bg]} locations={[0, 0.62, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Glow color={t.accent} width={400} opacity={0.34} style={{ right: -170, top: -120 }} />
      {!!promo.imageUrl && (
        <>
          <Image source={{ uri: promo.imageUrl }} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} transition={250} />
          <LinearGradient colors={['rgba(10,13,8,0.94)', 'rgba(10,13,8,0.62)', 'rgba(10,13,8,0.06)']} locations={[0, 0.48, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
        </>
      )}
    </View>
  );
}

/** Affiche d'une promotion dans le bandeau du Marché : mêmes titres « affiche » que les pages. */
export function PromoSlide({ promo, product, currency, width, height, onPress }: { promo: Promo; product?: Product; currency: string; width: number; height: number; onPress: () => void }) {
  const t = themeOf(promo.theme);
  const art = artOf(promo, product);
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <PromoBackdrop promo={promo} />
      {!promo.imageUrl && (
        <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
          {!!art && <Image source={art} style={promo.kind === 'livraison' ? styles.moto : styles.art} contentFit="contain" accessible={false} />}
          {promo.kind === 'remise' && <Text style={[styles.percent, width < 345 && styles.percentSmall, { color: t.accent }]}>{promoTag(promo)}</Text>}
        </View>
      )}
      <View style={[styles.copy, { width: width * (promo.kind === 'remise' || promo.imageUrl ? 0.66 : 0.6) }]}>
        <Text style={[styles.kicker, { color: t.accent }]} numberOfLines={1}>
          {kickerOf(promo)}
        </Text>
        <Text style={styles.title} numberOfLines={2} accessibilityRole="header">
          {promo.name.toUpperCase()}
        </Text>
        <Text style={styles.body} numberOfLines={2}>
          {promo.body || promoRule(promo, currency, money)}
        </Text>
        <Countdown endsAt={promo.endsAt} color={t.accent} />
        <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`Voir l’offre ${promo.name}`} style={[styles.cta, { backgroundColor: t.accent }]}>
          <Text style={styles.ctaText}>Voir l’offre</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', right: -22, bottom: 14, width: 168, height: 150 },
  moto: { position: 'absolute', right: 10, top: 16, width: 126, height: 220 },
  percent: { position: 'absolute', right: 16, top: 10, fontFamily: F.poster, fontSize: 50, lineHeight: 54, letterSpacing: -0.5 },
  percentSmall: { right: 14, fontSize: 42, lineHeight: 46 },
  copy: { flex: 1, justifyContent: 'center', alignItems: 'flex-start', paddingLeft: 20, paddingTop: 10, paddingBottom: 18 },
  kicker: { fontFamily: F.heavy, fontSize: 11.5, lineHeight: 16, letterSpacing: 1.3, textTransform: 'uppercase' },
  title: { marginTop: 5, color: C.text, fontFamily: F.poster, fontSize: 34, lineHeight: 34, letterSpacing: -0.3 },
  body: { marginTop: 6, marginBottom: 8, color: '#E6E3D8', fontFamily: F.semi, fontSize: 13.5, lineHeight: 18 },
  cta: { marginTop: 11, height: 44, paddingHorizontal: 18, borderRadius: R.pill, justifyContent: 'center' },
  ctaText: { color: C.onLeaf, fontFamily: F.heavy, fontSize: 14 },
});
