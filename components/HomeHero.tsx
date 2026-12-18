import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { Campaign, Product } from '../lib/data';
import { tick } from '../lib/haptics';
import { campaignSlide, promoSlide, slideTime, type HeroSlide } from '../lib/heroSlides';
import type { Promo } from '../lib/promotions';
import { C, CLIP, F, PAD, R } from '../lib/theme';
import { useT } from '../lib/i18n';
import { PressableScale } from './PressableScale';
import { Pressable } from './Tap';

const AUTO_MS = 6500;
/** En dessous, une photo est « verticale » : elle remplit toute l'affiche. */
const TALL = 1.15;
/** Part de l'affiche qu'occupe une photo couchée : le sujet reste entier, le texte vient dessous. */
const LYING_PART = 0.76;

const FADE = 'linear-gradient(180deg, #000 0%, #000 66%, transparent 100%)';
const MASK = (Platform.OS === 'web' ? { maskImage: FADE, WebkitMaskImage: FADE } : null) as ViewStyle | null;

/** L'affiche prend un peu plus de la moitié de l'écran : les rayons restent visibles dessous. */
export const heroHeight = (windowHeight: number, top: number) => Math.round(Math.min(560, Math.max(400, windowHeight * 0.58))) + Math.max(0, top - 14);

function Photo({ slide, index, height }: { slide: HeroSlide; index: number; height: number }) {
  const [ratio, setRatio] = useState<number | null>(null);
  const tall = (ratio ?? 1.78) < TALL;
  return (
    <View style={[styles.photo, { height: tall ? height : height * LYING_PART }, MASK]}>
      <Image
        source={slide.photo.source}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={tall ? { left: '50%', top: '22%' } : { left: `${slide.photo.focus}%`, top: '50%' }}
        priority={index === 0 ? 'high' : 'normal'}
        transition={250}
        accessible={false}
        onLoad={(e) => {
          const { width, height: h } = e.source ?? {};
          if (width && h) setRatio(width / h);
        }}
      />
      {Platform.OS !== 'web' && <LinearGradient colors={['rgba(11,14,9,0)', C.bg]} locations={[0.58, 1]} style={StyleSheet.absoluteFill} />}
    </View>
  );
}

function Poster({ slide, index, width, height, now, scrollX, onPress }: { slide: HeroSlide; index: number; width: number; height: number; now: number; scrollX: SharedValue<number>; onPress?: () => void }) {
  const { t } = useT();
  const bare = !slide.title && !slide.cta;
  const time = slideTime(slide, now);
  const near = [(index - 0.6) * width, index * width, (index + 0.6) * width];
  const copy = useAnimatedStyle(() => ({ opacity: interpolate(scrollX.value, near, [0, 1, 0], Extrapolation.CLAMP) }));
  return (
    <Pressable
      feedback="none"
      onPress={onPress}
      accessible={bare}
      accessibilityRole={onPress ? 'button' : 'image'}
      accessibilityLabel={bare ? slide.body || t.home.hero.announcement : undefined}
      style={{ width, height, overflow: 'hidden' }}
    >
      {/* Photo et voiles se fondent ensemble dans la page : aucune ligne sous l'affiche. */}
      <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }, MASK]}>
        <Photo slide={slide} index={index} height={height} />
        {/* En haut, la recherche reste lisible ; en bas, le texte se lit sur n'importe quelle photo. */}
        <LinearGradient colors={['rgba(11,14,9,0.78)', 'rgba(11,14,9,0)', 'rgba(11,14,9,0)', bare ? 'rgba(11,14,9,0)' : 'rgba(11,14,9,0.94)', 'rgba(11,14,9,0)']} locations={[0, 0.26, 0.38, 0.72, 1]} style={StyleSheet.absoluteFill} />
      </View>
      {!bare && (
        <Animated.View style={[styles.copy, copy]}>
          {(!!slide.tag || !!time || !!slide.kicker) && (
            <View style={styles.meta}>
              {!!slide.tag && (
                <View style={[styles.tag, { backgroundColor: slide.accent }]}>
                  <Text style={styles.tagText}>{slide.tag}</Text>
                </View>
              )}
              {!!slide.kicker && <Text style={[styles.metaText, { color: slide.accent }]} numberOfLines={1}>{slide.kicker}</Text>}
              {!!time && <Text style={styles.metaText}>{time}</Text>}
            </View>
          )}
          <Text style={[styles.title, width < 350 && styles.titleSmall]} numberOfLines={2} accessibilityRole="header">
            {slide.title.toUpperCase()}
          </Text>
          {!!slide.body && (
            <Text style={styles.body} numberOfLines={2}>
              {slide.body}
            </Text>
          )}
          {!!slide.cta && (
            <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={`${slide.cta}, ${slide.title}`} style={[styles.cta, { backgroundColor: slide.accent }]}>
              <Text style={styles.ctaText}>{slide.cta}</Text>
            </PressableScale>
          )}
        </Animated.View>
      )}
    </Pressable>
  );
}

function Segment({ index, total, width, scrollX, onPress }: { index: number; total: number; width: number; scrollX: SharedValue<number>; onPress: () => void }) {
  const { t } = useT();
  const near = [(index - 1) * width, index * width, (index + 1) * width];
  // Largeur fixe, remplissage en transparence : rien ne pousse les voisins.
  const on = useAnimatedStyle(() => ({ opacity: interpolate(scrollX.value, near, [0, 1, 0], Extrapolation.CLAMP) }));
  return (
    <Pressable onPress={onPress} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="button" accessibilityLabel={t.home.hero.showCampaign(index + 1, total)} style={styles.segmentHit}>
      <View style={styles.segment}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.segmentOn, on]} />
      </View>
    </Pressable>
  );
}

const NO_PROMOS: Promo[] = [];

/** Haut du Marché : les promotions, puis les annonces, en grand et bord à bord. `null` s'il n'y en a pas. */
export function HomeHero({ width, height, onOpen, campaigns, products, promos = NO_PROMOS, currency = 'EUR', onPromo, onBox }: {
  width: number;
  height: number;
  onOpen: (id: string) => void;
  campaigns: Campaign[];
  products: Record<string, Product>;
  promos?: Promo[];
  currency?: string;
  onPromo?: (id: string) => void;
  onBox: (id: string) => void;
}) {
  // Les boutons par défaut des affiches suivent la langue affichée.
  const { lang } = useT();
  const slides = useMemo(
    () => [...promos.map((p) => promoSlide(p, currency)), ...campaigns.map((c, i) => campaignSlide(c, products, i)).filter((s): s is HeroSlide => !!s)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [campaigns, products, promos, currency, lang],
  );
  const ref = useRef<ScrollView>(null);
  const scrollX = useSharedValue(0);
  const page = useRef(0);
  const touched = useRef(false);
  const reduced = useReducedMotion();
  const [now, setNow] = useState(() => Date.now());
  const count = slides.length;

  // Temps restant des promotions, relu chaque demi-minute.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  // Défilement automatique, abandonné dès que l'on prend la main.
  useEffect(() => {
    if (reduced || count < 2) return;
    const id = setInterval(() => {
      if (!touched.current) ref.current?.scrollTo({ x: ((page.current + 1) % count) * width, animated: true });
    }, AUTO_MS);
    return () => clearInterval(id);
  }, [reduced, count, width]);

  if (count === 0) return null;
  const press = (s: HeroSlide) => {
    if (!s.promoId && !s.productId && !s.boxId) return undefined;
    return () => {
      tick();
      touched.current = true;
      if (s.promoId) onPromo?.(s.promoId);
      else if (s.boxId) onBox(s.boxId);
      else if (s.productId) onOpen(s.productId);
    };
  };
  return (
    <View style={{ width, height }}>
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        decelerationRate="fast"
        onScrollBeginDrag={() => {
          touched.current = true;
        }}
        onScroll={(e) => {
          const x = e.nativeEvent.contentOffset.x;
          scrollX.value = x;
          page.current = Math.round(x / width);
        }}
      >
        {slides.map((s, i) => (
          <Poster key={s.key} slide={s} index={i} width={width} height={height} now={now} scrollX={scrollX} onPress={press(s)} />
        ))}
      </ScrollView>
      {count > 1 && (
        <View style={styles.segments}>
          {slides.map((s, i) => (
            <Segment
              key={s.key}
              index={i}
              total={count}
              width={width}
              scrollX={scrollX}
              onPress={() => {
                touched.current = true;
                ref.current?.scrollTo({ x: i * width, animated: true });
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none', ...CLIP },
  copy: { position: 'absolute', left: PAD, right: PAD, bottom: 34, alignItems: 'flex-start' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 8 },
  tag: { height: 27, paddingHorizontal: 10, borderRadius: 14, justifyContent: 'center' },
  tagText: { color: C.onLeaf, fontFamily: F.poster, fontSize: 18, lineHeight: 21, letterSpacing: 0.2 },
  metaText: { color: C.text, fontFamily: F.bold, fontSize: 13.5, lineHeight: 18, fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 6 },
  title: { color: C.text, fontFamily: F.poster, fontSize: 50, lineHeight: 48, letterSpacing: -0.5 },
  titleSmall: { fontSize: 42, lineHeight: 41 },
  body: { marginTop: 7, color: '#E6E3D8', fontFamily: F.semi, fontSize: 15.5, lineHeight: 21 },
  cta: { marginTop: 14, height: 48, minWidth: 132, paddingHorizontal: 24, borderRadius: R.pill, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: C.onLeaf, fontFamily: F.heavy, fontSize: 15.5 },
  segments: { position: 'absolute', left: 0, right: 0, bottom: 2, flexDirection: 'row', justifyContent: 'center', pointerEvents: 'box-none' },
  segmentHit: { paddingHorizontal: 3, paddingVertical: 9 },
  segment: { width: 20, height: 4, borderRadius: 2, backgroundColor: 'rgba(245,242,233,0.28)', overflow: 'hidden' },
  segmentOn: { backgroundColor: C.leaf },
});
