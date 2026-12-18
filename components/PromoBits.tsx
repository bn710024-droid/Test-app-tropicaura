import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type TextStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Product } from '../lib/data';
import { money } from '../lib/format';
import { type Promo, type PromoProgress } from '../lib/promotions';
import { leftText, progressText, promoTag, themeOf } from '../lib/sharedWords';
import { C, F, R, SCENE_CARD } from '../lib/theme';
import { tNow, useT } from '../lib/i18n';

/** Surtitre d'une affiche : le temps fort, sauf s'il répète le nom de la promotion. */
export const kickerOf = (p: Promo) => {
  const label = themeOf(p.theme).label;
  return p.name.toLowerCase().includes(label.toLowerCase()) ? tNow().home.promo.limitedOffer : label;
};

/** Étiquette « −20 % » posée sur la photo d'un produit remisé. */
export function PromoBadge({ product: p }: { product: Product }) {
  if (!p.promo || p.was === undefined) return null;
  return (
    <View style={[styles.badge, { backgroundColor: themeOf(p.promo.theme).accent }]}>
      <Text style={styles.badgeText}>{promoTag(p.promo)}</Text>
    </View>
  );
}

/** Prix normal, barré. */
export function WasPrice({ product: p, style }: { product: Product; style?: TextStyle }) {
  const { t } = useT();
  if (p.was === undefined) return null;
  return (
    <Text style={[styles.was, style]} numberOfLines={1} accessibilityLabel={t.home.promo.wasPrice(money(p.was, p.currency))}>
      {money(p.was, p.currency)}
    </Text>
  );
}

/** Compte à rebours, relu chaque demi-minute. */
export function Countdown({ endsAt, color = C.text }: { endsAt: string | null; color?: string }) {
  const { t } = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  if (!endsAt) return null;
  return (
    <View style={styles.clock}>
      <Ionicons name="time-outline" size={14} color={color} />
      <Text style={styles.clockText}>{t.home.promo.left(leftText(endsAt, now))}</Text>
    </View>
  );
}

const ICON = { cadeau: 'gift-outline', livraison: 'bicycle-outline', remise: 'pricetag-outline' } as const;

/** Avancement vers un cadeau ou la livraison offerte : « Plus que 3 500 F CFA : la livraison est offerte ». */
export function PromoProgressRow({ x, currency }: { x: PromoProgress; currency: string }) {
  const t = themeOf(x.promo.theme);
  const part = Math.min(1, x.value / x.target);
  return (
    <View style={[styles.progress, x.reached && { borderColor: `${t.accent}66` }]} accessible accessibilityLabel={progressText(x, currency, money)}>
      <View style={[styles.icon, { backgroundColor: x.reached ? t.accent : `${t.accent}26` }]}>
        <Ionicons name={x.reached ? 'checkmark' : ICON[x.promo.kind]} size={18} color={x.reached ? C.onLeaf : t.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.progressText}>{progressText(x, currency, money)}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${part * 100}%`, backgroundColor: t.accent }]} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', start: 8, top: 8, height: 26, paddingHorizontal: 9, borderRadius: 13, justifyContent: 'center', pointerEvents: 'none' },
  badgeText: { color: C.onLeaf, fontFamily: F.poster, fontSize: 16, lineHeight: 18, letterSpacing: 0.2 },
  was: { color: C.textFaint, fontFamily: F.semi, fontSize: 12.5, lineHeight: 16, textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  clockText: { color: C.text, fontFamily: F.bold, fontSize: 12.5, lineHeight: 17, fontVariant: ['tabular-nums'] },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: R.md, backgroundColor: SCENE_CARD, borderWidth: 1, borderColor: C.line },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  progressText: { color: C.text, fontFamily: F.bold, fontSize: 13.5, lineHeight: 18 },
  track: { marginTop: 7, height: 5, borderRadius: 3, backgroundColor: C.surfaceStrong, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3 },
});
