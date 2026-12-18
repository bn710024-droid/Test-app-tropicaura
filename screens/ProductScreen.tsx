import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, View } from 'react-native';
import { BumpText } from '../components/Motion';
import { Pressable } from '../components/Tap';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { RouteProp, useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeInDown,
  FadeOut,
  SharedValue,
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { cascadeDuration, useCartDrop, useCartTarget, useLandedValue, useOnCartLand } from '../lib/cartDrop';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ArcCarousel, ArcDims, REST_ANGLE, THUMB, ringHeight } from '../components/ArcCarousel';
import { RoundButton } from '../components/Buttons';
import { FormatPicker } from '../components/FormatPicker';
import { Glow } from '../components/Glow';
import { HeartButton } from '../components/HeartButton';
import { OfferPicker } from '../components/OfferPicker';
import { WasPrice } from '../components/PromoBits';
import { promoCovers } from '../lib/promotions';
import { remaining, promoRule, promoTag, themeOf } from '../lib/sharedWords';
import { PressableScale } from '../components/PressableScale';
import { SeasonStrip } from '../components/SeasonStrip';
import { Stepper } from '../components/Stepper';
import { useFlight } from '../lib/flight';
import { boxAmount } from '../lib/sharedWords';
import { CATEGORY_LABEL, Product } from '../lib/data';
import {
  money,
  addedMessage,
  contentsText,
  currentMonth,
  euro,
  isAllYear,
  isInSeason,
  lineTotalText,
  maxQty as maxOf,
  minQty as minOf,
  nextSeasonStart,
  priceText,
  qtyFull,
  qtyLabel,
  round2,
  selectedFormat,
  stepperLabel,
  unitShort,
  unitTiny,
} from '../lib/format';
import type { Nav, RootStackParamList } from '../lib/navigation';
import { ratioOf } from '../lib/ratios';
import { useStore } from '../lib/store';
import { C, CLIP, F, R, shadow } from '../lib/theme';
import { useToast } from '../lib/toast';
import { useFrame } from '../lib/useFrame';
import { success, tick } from '../lib/haptics';
import { ProFilmstrip, ProMediaHero } from '../components/pro/ProMediaHero';
import { campaignOf } from '../lib/proTrack';
import { ProSheetDetails, ProSheetHead } from '../components/ProSheetView';
import { ProgrammeSheet } from '../components/ProgrammeSheet';
import { spring } from '../lib/spring';
import { useT } from '../lib/i18n';
import { mirror } from '../lib/rtl';

const LEAF = require('../assets/decor/leaf.webp');
const LEAF_SOFT = require('../assets/decor/leaf-soft.webp');
const LEAF_BLUR = require('../assets/decor/leaf-blur.webp');

const SNAP = { damping: 26, stiffness: 210, mass: 1 };

function FloatingLeaf({
  source,
  size,
  rotate,
  drift,
  duration,
  delay,
  enter,
  style,
}: {
  source: number;
  size: number;
  rotate: number;
  drift: number;
  duration: number;
  delay: number;
  enter: SharedValue<number>;
  style: object;
}) {
  const t = useSharedValue(0.5);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) return;
    t.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  }, [reduced, delay, duration, t]);

  const animated = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [
      { translateY: (t.value - 0.5) * drift + (1 - enter.value) * 40 },
      { translateX: (t.value - 0.5) * drift * 0.45 },
      { rotate: `${rotate + (t.value - 0.5) * 14}deg` },
      { scale: 0.6 + enter.value * 0.4 },
    ],
  }));

  return (
    <Animated.View
      style={[
        { position: 'absolute', width: size, height: size, pointerEvents: 'none' },
        style,
        animated,
      ]}
    >
      <Image
        source={source}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        accessible={false}
      />
    </Animated.View>
  );
}

function SimilarCard({ product: p, onPress }: { product: Product; onPress: () => void }) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${p.name}, ${priceText(p)} ${unitTiny(p)}`}
      style={styles.similar}
    >
      <View style={styles.similarArt}>
        <Glow color={p.tint} width={124} opacity={0.5} style={{ start: 6, top: 0 }} />
        <Image
          source={p.image}
          style={styles.similarImage}
          contentFit="contain"
          accessible={false}
        />
      </View>
      <Text style={styles.similarName} numberOfLines={1}>
        {p.name}
      </Text>
      <Text style={styles.similarPrice} numberOfLines={1}>
        {priceText(p)} <Text style={styles.similarUnit}>{unitTiny(p)}</Text>
      </Text>
    </PressableScale>
  );
}

export function ProductScreen() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Product'>>();
  const {
    favorites,
    cart,
    cartCount,
    catalog,
    byId,
    isPro,
    incoterm,
    setIncoterm,
    toggleFavorite,
    addToCart,
    setTab,
    formats,
    setFormat,
    shelves,
    promotions,
    clientCurrency,
  } = useStore();
  const first = byId[params.id] ?? catalog[0];
  // L'anneau parcouru en glissant, en boucle, depuis le produit ouvert : tout le catalogue de
  // l'espace, sans restriction de rayon ni de famille.
  // Ouverte depuis une box : seulement ses produits, et rien à acheter ici.
  const box = params.box ? byId[params.box]?.box : undefined;
  const readOnly = !!params.box;
  const ring = useMemo(() => (box ? box.items.map((i) => byId[i.productId]).filter((x): x is Product => !!x) : catalog), [box, byId, catalog]);
  const count = ring.length;
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      ring.findIndex((x) => x.id === first.id),
    ),
  );
  const p = ring[index] ?? first;
  const { width, height, top, bottom, wide } = useFrame();
  // Sur grand écran, les lueurs tiennent dans la colonne : elles s'éteignent avant ses bords.
  const glowW = wide ? width : width * 1.6;
  const oliveW = wide ? width : width * 1.8;
  const toast = useToast();
  const { t, fmt } = useT();
  const monthName = (m: number) => fmt.date(new Date(2000, m - 1, 1), { month: 'long' });
  const reduced = useReducedMotion();

  // Quantité et confirmation sont propres à un produit : elles repartent de zéro
  // dès qu'un autre produit arrive au centre.
  // Professionnels : un produit peut avoir plusieurs offres (avion, bateau). `o` est l'offre
  // choisie ; pour un particulier ou une offre unique, c'est le produit lui-même.
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [programme, setProgramme] = useState(false);
  // Photos et vidéos de l'équipe : la première en grand en haut de la fiche pro, à la place du fruit détouré.
  const media = isPro ? (p.proSheet?.media ?? []) : [];
  const [shot, setShot] = useState({ id: '', i: 0 });
  const shotIndex = shot.id === p.id ? Math.min(shot.i, Math.max(0, media.length - 1)) : 0;
  const o = p.offers ? (p.offers.find((x) => x.id === choice[p.id]) ?? p.offers[0]) : p;
  // À l'ouverture, aucun emballage n'est présélectionné : le produit initial s'applique
  // (son visuel, son prix, son unité, ses minimums). Quand le client choisit un emballage,
  // c'est une autre ligne commandable (« produit:emballage ») avec son prix global par
  // emballage et ses propres règles de quantité.
  const selFormat = !isPro ? selectedFormat(p, formats) : null;
  const buy = selFormat ? byId[`${p.id}:${selFormat.id}`] ?? o : o;
  // Offres en cours qui concernent CE produit : sa remise, les cadeaux et livraisons où il compte.
  const offersHere = promotions.filter((x) =>
    x.kind === 'remise' ? p.promo?.id === x.id : !p.noPrice && promoCovers(x, { id: p.id, category: p.category }) && (!p.promo || x.includePromos),
  );
  const inBox = box?.items.find((i) => i.productId === p.id);
  const inCart = cart[buy.id] ?? 0;
  // Première mise au panier : la quantité minimale configurée. Ensuite : un palier de plus.
  // Changer de sélection repart du minimum : les règles ne sont pas les mêmes.
  const choiceKey = buy.id;
  const startQty = inCart > 0 ? buy.step : minOf(buy);
  const [qtyState, setQtyState] = useState({ id: choiceKey, qty: startQty });
  const qty = qtyState.id === choiceKey ? Math.max(qtyState.qty, startQty) : startQty;
  const setQty = (fn: (q: number) => number) =>
    setQtyState((s) => ({
      id: choiceKey,
      qty: fn(s.id === choiceKey ? Math.max(s.qty, startQty) : startQty),
    }));
  const [addedId, setAddedId] = useState<string | null>(null);
  const added = addedId === p.id;
  const addedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fav = favorites.includes(p.id);
  const maxQty = round2(maxOf(buy) - inCart);
  const month = currentMonth();
  const inSeason = isInSeason(p);
  const allYear = isAllYear(p);
  // Le visuel occupe la place que réclame sa silhouette : un citron large n'a pas
  // besoin de la même hauteur qu'un ananas.
  const maxH = Math.round(Math.min(Math.max(height * 0.43, 300), 410)) - 12;
  const dims = useMemo<ArcDims[]>(
    () =>
      ring.map((x) => {
        const ratio = ratioOf(x);
        const w = Math.round(Math.min(width * 0.82, maxH * ratio));
        const h = Math.round(w / ratio);
        return { w, h, heroH: Math.max(h + 12, 236) };
      }),
    [ring, width, maxH],
  );
  const heights = useMemo(() => dims.map((d) => d.heroH), [dims]);
  const heroH = heights[index];
  // La scène est dimensionnée pour le plus grand visuel du rayon ; le contenu remonte
  // sous les plus petits par simple translation (voir infoStyle).
  const stageH = Math.max(...heights);
  const leafH = (stageH + Math.min(...heights)) / 2;
  // Rayon du demi-cercle : les voisins restent dans l'écran et au-dessus du texte,
  // même sous le visuel le plus bas du rayon.
  const arcR = Math.min(
    width / 2 - 45,
    (Math.min(...heights) / 2 + 6) / (1 - Math.cos(REST_ANGLE)),
  );
  const dragW = width * 0.5;
  const compact = width < 350;
  // Le total du quai garde sa place : les grands montants (gros) s'écrivent plus petit.
  const totalText = lineTotalText(buy, qty);
  const totalSize = compact
    ? Math.max(11, Math.min(17, 120 / totalText.length))
    : Math.min(20, 175 / totalText.length);

  const similar = useMemo(
    () => catalog.filter((x) => x.id !== p.id && (isPro || x.category === p.category)).slice(0, 8),
    [isPro, catalog, p],
  );

  // Entrée en scène + flottement lent du produit.
  const enter = useSharedValue(0);
  // Ouverte depuis une carte : la photo arrive de la carte, la fiche l'attend sans bouger.
  const flight = useFlight();
  const flying = !!params.fly && flight.expects(first.id);
  const flew = useSharedValue(flying ? 1 : 0);
  const cloak = useSharedValue(flying ? 1 : 0);
  useLayoutEffect(() => {
    if (!flew.value) return;
    const d = dims[index];
    const landed = flight.arrive(
      first.id,
      { x: width / 2 - d.w / 2, y: top + 52 + d.heroH / 2 - d.h / 2, w: d.w, h: d.h },
      () => {
        cloak.value = 0;
      },
    );
    if (!landed) {
      flew.value = 0;
      cloak.value = 0;
    }
    // Une seule fois, à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const float = useSharedValue(0.5);
  const scrollY = useSharedValue(0);
  // Position continue dans l'anneau (non bornée : le modulo fait la boucle).
  const progress = useSharedValue(index);
  const dragStart = useSharedValue(0);
  const infoFade = useSharedValue(1);

  const onCentered = useCallback(
    (i: number) => {
      setIndex(i);
      tick();
      infoFade.value = 0;
      infoFade.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
    },
    [infoFade],
  );

  // Dès qu'un produit franchit le sommet de l'arc, sa fiche prend le relais.
  useAnimatedReaction(
    () => ((Math.round(progress.value) % count) + count) % count,
    (now, before) => {
      if (before !== null && now !== before) runOnJS(onCentered)(now);
    },
    [count, onCentered],
  );

  const lastDragAt = useSharedValue(0);
  const rootRef = useRef<View>(null);
  const similarRef = useRef<View>(null);
  // Rangée « Choisissez votre format » : elle défile seule. Un geste qui y commence ne change
  // jamais de produit (doigt, souris, molette) — sa position dans le bloc est suivie ici.
  const formatsRef = useRef<View>(null);
  const formatsY = useSharedValue(0);
  const formatsH = useSharedValue(0);
  const scrollRef = useRef<Animated.ScrollView | null>(null);

  // Aperçu du haut : chaque produit y paraît avec la photo « produit + emballage » de son
  // format choisi, dès que la base de contrôle l'a publiée ; sinon le produit détouré.
  const viewRing = useMemo(
    () =>
      ring.map((x) => {
        const f = readOnly ? undefined : selectedFormat(x, formats);
        const img = f?.preview ?? x.image;
        return img === x.image ? x : { ...x, image: img };
      }),
    [ring, formats, readOnly],
  );

  // Le même geste est posé sur deux zones : le visuel et le bloc d'informations.
  // On glisse donc n'importe où sur la fiche (hors liste « Dans le même rayon »).
  // Un geste commencé sur la rangée d'emballages est verrouillé : il ne déplace jamais le
  // carrousel (sur le web, `manager.fail()` n'interrompt pas le geste ; le verrou, si).
  const rowLock = useSharedValue(false);
  const makePan = useCallback(
    (onRow: boolean) =>
      Gesture.Pan()
        .enabled(count > 1)
        .activeOffsetX([-10, 10])
        .failOffsetY([-14, 14])
        .onTouchesDown((e, manager) => {
          'worklet';
          const t = e.allTouches[0];
          const inRow =
            onRow && !!t && formatsH.value > 0 && t.y >= formatsY.value && t.y <= formatsY.value + formatsH.value;
          rowLock.value = inRow;
          if (inRow) manager.fail();
        })
        .onStart(() => {
          'worklet';
          if (rowLock.value) return;
          cancelAnimation(progress);
          dragStart.value = progress.value;
        })
        .onUpdate((e) => {
          'worklet';
          if (rowLock.value) return;
          progress.value = dragStart.value - e.translationX / dragW;
        })
        .onEnd((e) => {
          'worklet';
          if (rowLock.value) return;
          // On prolonge un peu le geste selon sa vitesse, puis on se cale sur un produit
          // (au plus un cran au-delà de celui qui est sous le doigt).
          const near = Math.round(progress.value);
          const aimed = Math.round(progress.value - (e.velocityX * 0.16) / dragW);
          const target = Math.min(near + 1, Math.max(near - 1, aimed));
          lastDragAt.value = Date.now();
          progress.value = spring(target, { ...SNAP, velocity: -e.velocityX / dragW });
        }),
    [count, dragW, progress, dragStart, lastDragAt, formatsY, formatsH, rowLock],
  );
  const panStage = useMemo(() => makePan(false), [makePan]);
  const panBody = useMemo(() => makePan(true), [makePan]);

  // Web : le glissement à deux doigts d'un pavé tactile (ou Maj + molette) n'émet pas de
  // « toucher » mais des événements de défilement horizontal. On les suit de la même façon :
  // un geste = un produit, avec le même calage en fin de course.
  useEffect(() => {
    if (Platform.OS !== 'web' || count < 2) return;
    const el = rootRef.current as unknown as HTMLElement | null;
    if (!el || typeof el.addEventListener !== 'function') return;
    let start = 0;
    let active = false;
    let locked = false;
    let lastAbs = 0;
    let idle: ReturnType<typeof setTimeout> | null = null;

    const settle = () => {
      idle = null;
      if (active && !locked) {
        const moved = progress.value - start;
        progress.value = spring(start + (Math.abs(moved) > 0.2 ? Math.sign(moved) : 0), SNAP);
      }
      active = false;
      locked = false;
      lastAbs = 0;
    };

    const onWheel = (e: WheelEvent) => {
      const list = similarRef.current as unknown as HTMLElement | null;
      if (list && list.contains(e.target as Node)) return; // cette liste défile toute seule
      const row = formatsRef.current as unknown as HTMLElement | null;
      if (row && row.contains(e.target as Node)) return; // la rangée d'emballages aussi
      const unit = e.deltaMode === 1 ? 32 : 1;
      const dx = e.deltaX * unit;
      if (Math.abs(dx) <= Math.abs(e.deltaY * unit)) return; // vertical : la page défile
      e.preventDefault(); // évite aussi le « retour arrière » du navigateur
      if (idle) clearTimeout(idle);
      idle = setTimeout(settle, 140);
      const abs = Math.abs(dx);
      if (locked) {
        // L'inertie du pavé tactile décroît ; un sursaut signale un nouveau geste.
        if (abs <= lastAbs * 1.6 + 6) {
          lastAbs = abs;
          return;
        }
        locked = false;
        active = false;
      }
      lastAbs = abs;
      if (!active) {
        active = true;
        cancelAnimation(progress);
        start = Math.round(progress.value);
      }
      const next = Math.min(start + 1, Math.max(start - 1, progress.value + dx / dragW));
      if (Math.abs(next - start) >= 0.45) {
        locked = true;
        active = false;
        progress.value = spring(start + Math.sign(next - start), SNAP);
      } else {
        progress.value = next;
      }
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (idle) clearTimeout(idle);
    };
  }, [count, dragW, progress]);

  const step = (dir: 1 | -1) => {
    if (Date.now() - lastDragAt.value < 300) return; // fin de glissement : pas de double saut
    progress.value = spring(Math.round(progress.value) + dir, SNAP);
  };

  useEffect(() => {
    enter.value = withTiming(1, { duration: 720, easing: Easing.out(Easing.cubic) });
    if (!reduced) {
      float.value = withDelay(
        700,
        withRepeat(withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) }), -1, true),
      );
    }
    return () => {
      if (addedTimer.current) clearTimeout(addedTimer.current);
    };
  }, [enter, float, reduced]);

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });

  const heroStyle = useAnimatedStyle(() => {
    const shrink = interpolate(scrollY.value, [-120, 0, 300], [1.1, 1, 0.8], Extrapolation.CLAMP);
    // Avec la photo en vol, la scène est déjà en place ; sinon elle fait son entrée.
    const k = flew.value ? 1 : enter.value;
    return {
      opacity: k,
      transform: [
        { translateY: (1 - k) * 44 },
        { scale: (0.82 + k * 0.18) * shrink },
        { rotate: `${(1 - k) * -9}deg` },
      ],
    };
  });

  // Le contenu suit la hauteur du visuel en cours de passage, et se rafraîchit en fondu.
  const infoStyle = useAnimatedStyle(() => ({
    opacity: 0.2 + infoFade.value * 0.8,
    transform: [
      { translateY: ringHeight(heights, progress.value) - stageH + (1 - infoFade.value) * 10 },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    // La couleur du produit s'efface quand on fait défiler : la barre du haut, qui apparaît
    // alors, repose sur le même fond uni que le reste de la page.
    opacity:
      enter.value *
      interpolate(scrollY.value, [0, Math.max(60, heroH - 150)], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: 0.7 + enter.value * 0.3 }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [heroH - 150, heroH - 70], [0, 1], Extrapolation.CLAMP),
  }));

  const { drop } = useCartDrop();
  // Compteur du panier : change quand le produit tombe dedans, pas avant (lib/cartDrop.tsx).
  const shownCart = useLandedValue(cartCount);
  const focused = useIsFocused();
  const cartTarget = useCartTarget(focused);
  const cartBump = useSharedValue(1);
  useOnCartLand(() => {
    if (!focused) return;
    cartBump.value = withSequence(withTiming(1.25, { duration: 120 }), spring(1, { damping: 8, stiffness: 260 }));
  });
  const cartBumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: cartBump.value }] }));

  const goToCart = () => {
    setTab('cart');
    nav.popToTop();
  };

  const add = () => {
    if (maxQty <= 0) {
      toast(t.product.maxReached, {
        icon: 'information-circle-outline',
        tint: C.textDim,
      });
      return;
    }
    // Format sans prix fixé : rien n'est ajouté, aucun montant n'est inventé.
    if (!isPro && ((selFormat && selFormat.price === null) || (!selFormat && buy.noPrice))) {
      toast(selFormat ? t.product.formatNoPrice : t.product.productNoPrice, {
        icon: 'information-circle-outline',
        tint: C.textDim,
      });
      return;
    }
    const q = Math.min(qty, maxQty);
    // La sélection affichée est exactement ce qui rejoint le panier.
    setFormat(p.id, selFormat ? selFormat.id : null);
    addToCart(buy.id, q);
    // Le produit affiché en haut saute puis tombe dans le bouton panier de la fiche.
    const d = dims[index];
    if (d) {
      drop(
        { x: width / 2 - d.w / 2, y: top + 52 + d.heroH / 2 - d.h / 2 - scrollY.value, w: d.w, h: d.h },
        viewRing[index]?.image ?? p.image,
        // Autant de produits que d'unités ajoutées volent vers le panier (lib/cartDrop.tsx).
        { units: q, label: (v) => qtyLabel(buy, v) },
      );
    }
    success();
    setAddedId(p.id);
    if (addedTimer.current) clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAddedId(null), 1600);
    const announce = () =>
      toast(addedMessage(buy, q, isPro), {
        image: p.image,
        action: { label: isPro ? t.product.seeRequest : t.product.seeCart, onPress: goToCart },
      });
    // Plusieurs unités : le message attend la fin de la cascade, pour ne pas cacher les produits
    // qui volent ni la pastille « +N » du panier.
    if (d && !reduced && Math.round(q) > 1) {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(announce, cascadeDuration(q) + 150);
    } else announce();
  };

  const seasonStatus = allYear
    ? t.product.seasonStatus.allYear
    : inSeason
      ? t.product.seasonStatus.inSeason
      : t.product.seasonStatus.backIn(monthName(nextSeasonStart(p)));

  return (
    <View ref={rootRef} style={styles.root}>
      {/* La lumière de l'écran prend la couleur du produit. */}
      <View style={[StyleSheet.absoluteFill, styles.stage, { pointerEvents: 'none' }]}>
        <Glow
          color={C.olive}
          width={oliveW}
          height={height * 0.5}
          opacity={0.5}
          style={{ start: (width - oliveW) / 2, top: height * 0.28 }}
        />
        <Animated.View
          style={[
            {
              position: 'absolute',
              start: (width - glowW) / 2,
              top: top - width * 0.34,
              width: glowW,
              height: width * 1.6,
            },
            glowStyle,
          ]}
        >
          <Animated.View
            key={p.id}
            entering={FadeIn.duration(380)}
            exiting={FadeOut.duration(380)}
            style={StyleSheet.absoluteFill}
          >
            <Glow
              color={p.tint}
              width={glowW}
              height={width * 1.6}
              opacity={0.44}
              style={{ position: 'relative' }}
            />
          </Animated.View>
        </Animated.View>
      </View>

      <Animated.ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        // Pros : la fin de la fiche (prix, bouton programme) reste au-dessus du dégradé du quai.
        contentContainerStyle={{ paddingBottom: readOnly ? bottom + 40 : 150 + bottom + 44 + (isPro ? 56 : 0) }}
      >
        <GestureDetector gesture={panStage} touchAction="pan-y">
          <View style={[styles.stage, { height: stageH + top + 96 }]}>
            <FloatingLeaf
              source={LEAF_BLUR}
              size={170}
              rotate={118}
              drift={22}
              duration={5200}
              delay={0}
              enter={enter}
              style={{ start: -66, top: top + leafH * 0.44 }}
            />
            <FloatingLeaf
              source={LEAF_SOFT}
              size={96}
              rotate={-42}
              drift={16}
              duration={4300}
              delay={500}
              enter={enter}
              style={{ end: -20, top: top + leafH * 0.36 }}
            />
            <FloatingLeaf
              source={LEAF_BLUR}
              size={130}
              rotate={205}
              drift={20}
              duration={6100}
              delay={900}
              enter={enter}
              style={{ end: -48, top: top + leafH * 0.82 }}
            />
            <FloatingLeaf
              source={LEAF}
              size={40}
              rotate={28}
              drift={12}
              duration={3600}
              delay={300}
              enter={enter}
              style={{ start: 34, top: top + leafH * 0.2 }}
            />

            <Animated.View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }, heroStyle]}>
              <ArcCarousel
                ring={viewRing}
                dims={dims}
                heights={heights}
                progress={progress}
                float={float}
                radius={arcR}
                stageTop={top + 52}
                width={width}
                activeIndex={index}
                cloak={cloak}
                reveal={flying ? enter : undefined}
              />
            </Animated.View>
            {count > 1 &&
              ([-1, 1] as const).map((dir) => {
                const other = ring[(index + dir + count) % count];
                return (
                  <Pressable
                    key={dir}
                    feedback="none"
                    onPress={() => step(dir)}
                    accessibilityRole="button"
                    accessibilityLabel={dir < 0 ? t.product.prevOf(other.name) : t.product.nextOf(other.name)}
                    style={{
                      position: 'absolute',
                      width: THUMB + 16,
                      height: THUMB + 16,
                      start: width / 2 + dir * arcR * Math.sin(REST_ANGLE) - (THUMB + 16) / 2,
                      top:
                        top + 52 + heroH / 2 + arcR * (1 - Math.cos(REST_ANGLE)) - (THUMB + 16) / 2,
                    }}
                  />
                );
              })}
            {media.length > 0 && <ProMediaHero key={media[shotIndex].url} media={media[shotIndex]} height={stageH + top + 96} />}
            {!readOnly && (
            <HeartButton
              active={fav}
              name={p.name}
              variant="glass"
              size={22}
              onToggle={() => {
                const on = toggleFavorite(p.id);
                if (on) toast(t.product.favAdded, { icon: 'heart', tint: C.heart });
              }}
              style={{ position: 'absolute', end: 19, top: top + 66 }}
            />
            )}
          </View>
        </GestureDetector>

        <Animated.View style={[{ marginBottom: heroH - stageH }, infoStyle]}>
          {count > 1 && media.length === 0 && (
            <View
              style={styles.pager}
              accessible
              accessibilityLabel={t.product.pager(index + 1, count)}
            >
              {count <= 9 ? (
                ring.map((x, i) => (
                  <View key={x.id} style={[styles.pagerDot, i === index && styles.pagerDotOn]} />
                ))
              ) : (
                // Catalogue entier : un compteur remplace la rangée de points, trop longue.
                <Text style={styles.pagerCount}>
                  {index + 1} / {count}
                </Text>
              )}
            </View>
          )}
          <GestureDetector gesture={panBody} touchAction="pan-y">
            <View style={styles.body}>
              <Animated.View entering={FadeInDown.delay(120).duration(460)} style={styles.chips}>
                {p.bio && (
                  <View style={styles.chip}>
                    <Ionicons name="leaf-outline" size={13} color={C.textDim} />
                    <Text style={styles.chipText}>{t.product.bio}</Text>
                  </View>
                )}
                {isPro ? (
                  // Pas de familles dans l'espace professionnel : on indique où l'on en est.
                  count > 1 && media.length === 0 && (
                    <View style={styles.chip}>
                      <Ionicons name="swap-horizontal" size={13} color={C.textDim} />
                      <Text style={styles.chipText}>
                        {t.product.proPager(index + 1, count)}
                      </Text>
                    </View>
                  )
                ) : (
                  <View style={styles.chip}>
                    <Text style={styles.chipText}>
                      {shelves.find((s) => s.id === p.category)?.label ??
                        (p.category in t.home.categories
                          ? t.home.categories[p.category as keyof typeof t.home.categories]
                          : CATEGORY_LABEL[p.category])}
                    </Text>
                  </View>
                )}
              </Animated.View>

              <Animated.View entering={FadeInDown.delay(180).duration(460)}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, isPro && styles.titlePro]} accessibilityRole="header">
                    {p.name}
                  </Text>
                  {!isPro && p.reviews > 0 && (
                    <View
                      style={styles.rating}
                      accessible
                      accessibilityLabel={t.product.rating(fmt.number(p.rating, 1), p.reviews)}
                    >
                      <Ionicons name="star" size={17} color={C.star} />
                      <Text style={styles.ratingValue}>{new Intl.NumberFormat(fmt.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(p.rating)}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.variety}>
                  {selFormat
                    ? [selFormat.label + (selFormat.grams ? ` · ${t.product.contains(contentsText(selFormat.grams))}` : ''), p.origin].filter(Boolean).join(' · ')
                    : [p.variety, p.origin].filter(Boolean).join(' · ')}
                </Text>
                {inBox && (
                  <View style={styles.inBox}>
                    <Ionicons name="gift-outline" size={19} color={C.leaf} />
                    <Text style={styles.inBoxText}>{t.product.inBox}</Text>
                    <Text style={styles.inBoxAmount}>{boxAmount(inBox)}</Text>
                  </View>
                )}
                {/* Pros : le prix est dans l'offre, juste dessous. */}
                {!readOnly && !isPro && <View style={styles.priceRow}>
                  <Text style={styles.price}>{priceText(buy)}</Text>
                  <WasPrice product={buy} style={styles.was} />
                  <Text style={styles.priceUnit}>
                    {buy.noPrice && (buy.shownPrice ?? null) === null ? '' : unitShort(buy)}
                    {buy.mode ? ` · ${t.product.mode[buy.mode]}` : ''}
                  </Text>
                  {!isPro && p.reviews > 0 && <Text style={styles.reviews}>{t.product.reviews(p.reviews)}</Text>}
                </View>}
                {/* Offres en cours sur ce produit : chacune ouvre sa page, sauf la remise propre à ce produit (on y est déjà). */}
                {!readOnly && offersHere.map((promo) => (
                  <Pressable key={promo.id} disabled={!!promo.own} onPress={() => nav.navigate('Promo', { id: promo.id })} accessibilityRole={promo.own ? 'text' : 'button'} accessibilityLabel={t.product.offerOf(promo.name)} style={({ pressed }) => [styles.offer, { borderColor: `${themeOf(promo.theme).accent}55` }, pressed && { opacity: 0.75 }]}>
                    <View style={[styles.offerTag, { backgroundColor: themeOf(promo.theme).accent }]}>
                      <Text style={styles.offerTagText}>{promoTag(promo)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.offerName} numberOfLines={1}>{promo.own ? t.product.ownPrice : promo.name}</Text>
                      <Text style={styles.offerRule} numberOfLines={2}>
                        {promo.kind === 'remise' ? (remaining(promo) ?? t.product.rightNow) : promoRule(promo, clientCurrency, money)}
                      </Text>
                    </View>
                    {!promo.own && <Ionicons style={mirror()} name="chevron-forward" size={17} color={C.textDim} />}
                  </Pressable>
                ))}
                {!readOnly && selFormat?.grams ? (
                  <Text style={styles.contents}>
                    {t.product.contentsLine(contentsText(selFormat.grams), selFormat.noun[0], contentsText(selFormat.grams * qty))}
                  </Text>
                ) : null}
              </Animated.View>

              {media.length > 0 && <ProFilmstrip media={media} index={shotIndex} onSelect={(i) => setShot({ id: p.id, i })} />}
              {/* Espace Pros : disponibilité et campagne agricole. */}
              {isPro && p.proSheet && <ProSheetHead sheet={p.proSheet} />}

              {isPro && (
                <OfferPicker
                  product={p}
                  line={o}
                  onSelectLine={(id) => setChoice((c) => ({ ...c, [p.id]: id }))}
                  qty={qty}
                  onQty={(q) => setQty(() => q)}
                  inCart={inCart}
                  incoterm={incoterm}
                  onIncoterm={setIncoterm}
                />
              )}

              <Animated.View entering={FadeInDown.delay(240).duration(460)}>
                {/* Description propre à l'emballage choisi, la description générale reste
                    affichée en complément. */}
                {!readOnly && selFormat?.description && (
                  <Text style={[styles.description, styles.formatDescription]}>
                    {selFormat.description}
                  </Text>
                )}
                <Text style={styles.description}>{p.description}</Text>
              </Animated.View>

              {isPro && p.proSheet && (
                <ProSheetDetails sheet={p.proSheet} onProgramme={() => setProgramme(true)} />
              )}

              {/* Choix de l'emballage : seulement si le produit en a d'actifs. Produit frais :
                  aucun n'est coché, « Produit initial » revient au produit nu. Produit emballé :
                  ouvert sur son emballage par défaut. */}
              {!isPro && !readOnly && (p.formats?.length ?? 0) > 0 && (
                <View
                  ref={formatsRef}
                  style={styles.formats}
                  onLayout={(e) => {
                    formatsY.value = e.nativeEvent.layout.y;
                    formatsH.value = e.nativeEvent.layout.height;
                  }}
                >
                  <FormatPicker
                    product={p}
                    selected={selFormat}
                    onSelect={(id) => {
                      setFormat(p.id, id);
                      // L'aperçu vient de changer en haut : on y remonte automatiquement.
                      scrollRef.current?.scrollTo({ y: 0, animated: true });
                    }}
                  />
                </View>
              )}

              {/* La campagne de la fiche pro dit déjà quand le produit arrive. */}
              {!(isPro && campaignOf(p.proSheet?.campaign)) && <View style={styles.card}>
                <View style={styles.cardHead}>
                  <Text style={styles.cardTitle} accessibilityRole="header">
                    {t.product.season}
                  </Text>
                  <View style={styles.seasonStatus}>
                    <View
                      style={[styles.dot, { backgroundColor: inSeason ? C.leaf : C.textFaint }]}
                    />
                    <Text style={[styles.seasonStatusText, inSeason && { color: C.leaf }]}>
                      {seasonStatus}
                    </Text>
                  </View>
                </View>
                <SeasonStrip season={p.season} tint={p.tint} />
                {!inSeason && (
                  <Text style={styles.cardNote}>
                    {t.product.outOfSeason(monthName(month))}
                  </Text>
                )}
              </View>}
            </View>
          </GestureDetector>

          {!readOnly && similar.length > 0 && (
            <View ref={similarRef}>
              <Text style={[styles.cardTitle, styles.similarTitle]} accessibilityRole="header">
                {isPro ? t.product.otherProducts : t.product.sameAisle}
              </Text>
              <FlatList
                horizontal
                data={similar}
                keyExtractor={(x) => x.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.similarList}
                renderItem={({ item }) => (
                  <SimilarCard
                    product={item}
                    onPress={() => nav.push('Product', { id: item.id })}
                  />
                )}
              />
            </View>
          )}
        </Animated.View>
      </Animated.ScrollView>

      {/* Barre haute */}
      <View style={[styles.topBar, { paddingTop: top + 4 }]}>
        <Animated.View style={[StyleSheet.absoluteFill, barStyle, { pointerEvents: 'none' }]}>
          <LinearGradient
            colors={[C.bg, C.bg, 'rgba(11,14,9,0)']}
            locations={[0, 0.72, 1]}
            style={[StyleSheet.absoluteFill, { bottom: -30 }]}
          />
        </Animated.View>
        <RoundButton icon="chevron-back" label={t.common.back} onPress={() => nav.goBack()} />
        <Animated.Text style={[styles.barTitle, barStyle]} numberOfLines={1}>
          {p.name}
        </Animated.Text>
        {/* Bouton panier : c'est là que tombe le produit ajouté (lib/cartDrop.tsx), il rebondit à l'arrivée. */}
        {readOnly ? (
          <View style={{ width: 46 }} />
        ) : (
        <Animated.View ref={cartTarget} collapsable={false} style={cartBumpStyle}>
          <RoundButton
            icon={isPro ? 'document-text-outline' : 'bag-handle-outline'}
            label={isPro ? t.product.openRequest : t.product.openCart}
            badge={shownCart}
            onPress={goToCart}
          />
        </Animated.View>
        )}
      </View>

      {isPro && p.proSheet && (
        <ProgrammeSheet
          visible={programme}
          onClose={() => setProgramme(false)}
          productId={p.productId ?? p.id}
          productName={p.name}
          sheet={p.proSheet}
        />
      )}

      {/* Quai d'achat (absent d'une fiche ouverte depuis une box) */}
      {!readOnly && <View style={[styles.dock, { paddingBottom: bottom + 6 }]}>
        {/* Fond plein sous les boutons (rien ne transparaît), fondu court au-dessus : le titre reste lisible. */}
        <View style={styles.dockSolid} />
        <LinearGradient colors={['rgba(11,14,9,0)', C.bg]} style={styles.dockFade} />
        <View style={[styles.dockRow, { paddingStart: compact ? 14 : 20, gap: compact ? 8 : 12 }]}>
          <View>
            <Text style={styles.dockOver} numberOfLines={1}>
              {buy.mode
                ? buy.unit === 'kg'
                  ? t.product.quantityBy(t.product.mode[buy.mode])
                  : t.product.containersBy(t.product.mode[buy.mode])
                : buy.unit === 'unit'
                  ? t.product.quantityOf(buy.noun[qty > 1 ? 1 : 0])
                  : t.product.quantity}
            </Text>
            <Stepper
              compact
              labelMinWidth={compact ? 46 : undefined}
              label={stepperLabel(buy, qty)}
              canMinus={qty > startQty}
              canPlus={qty < Math.max(maxQty, startQty)}
              onMinus={() => setQty((q) => round2(Math.max(startQty, q - buy.step)))}
              onPlus={() => setQty((q) => round2(q + buy.step))}
            />
          </View>
          <View style={[styles.totalTile, compact && { paddingHorizontal: 8 }]}>
            <Text style={styles.dockOver}>{t.product.total}</Text>
            <BumpText
              value={totalText}
              style={[styles.total, { fontSize: totalSize }]}
              numberOfLines={1}
            >
              {totalText}
            </BumpText>
          </View>
          <PressableScale
            onPress={add}
            scaleTo={0.94}
            accessibilityRole="button"
            accessibilityLabel={t.product.addA11y(qtyFull(buy, qty), buy.mode ?? '', isPro, buy.noPrice ? '' : totalText)}
            style={[styles.buy, shadow(10, 28, 0.5)]}
          >
            <LinearGradient
              colors={isPro ? ['#FFD97A', '#E0A92C'] : ['#BDE365', '#86B833']}
              style={[StyleSheet.absoluteFill, styles.buyShape]}
            />
            <View style={styles.buyPlus}>
              <Ionicons name={added ? 'checkmark' : 'add'} size={24} color={C.onLeaf} />
            </View>
            <View style={styles.buyLabelBox}>
              <Text style={styles.buyLabel} numberOfLines={1}>
                {added ? t.product.added : t.product.add}
              </Text>
            </View>
          </PressableScale>
        </View>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  // Les feuilles du décor dépassent sur les côtés : la scène les coupe net, sans créer de zone
  // que le navigateur pourrait faire défiler latéralement.
  stage: CLIP,
  body: { paddingHorizontal: 24 },
  pager: {
    position: 'absolute',
    top: -25,
    start: 0,
    end: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    pointerEvents: 'none',
  },
  pagerDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'rgba(245,242,233,0.3)' },
  pagerDotOn: { width: 16, backgroundColor: C.leaf },
  pagerCount: {
    color: C.textDim,
    fontFamily: F.bold,
    fontSize: 12.5,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  chipText: { color: C.textDim, fontFamily: F.bold, fontSize: 12.5 },

  titleRow: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flex: 1,
    color: C.text,
    fontFamily: F.display,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.4,
  },
  titlePro: { fontFamily: F.poster, fontSize: 58, lineHeight: 54, letterSpacing: -0.5, textTransform: 'uppercase' },
  termRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
  },
  termName: { color: C.textDim, fontFamily: F.bold, fontSize: 14.5, letterSpacing: 0.3 },
  termPrice: { color: C.text, fontFamily: F.heavy, fontSize: 16, fontVariant: ['tabular-nums'] },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 11 },
  ratingValue: { color: C.text, fontFamily: F.heavy, fontSize: 18 },
  variety: { marginTop: 4, color: C.textDim, fontFamily: F.semi, fontSize: 15, lineHeight: 21 },
  priceRow: { marginTop: 14, flexDirection: 'row', alignItems: 'baseline', gap: 7 },
  inBox: { marginTop: 16, minHeight: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: R.md, borderWidth: 1, borderColor: 'rgba(168,213,79,0.4)', backgroundColor: C.surface },
  inBoxText: { flex: 1, color: C.textDim, fontFamily: F.bold, fontSize: 15 },
  inBoxAmount: { color: C.text, fontFamily: F.heavy, fontSize: 19, fontVariant: ['tabular-nums'] },
  price: { color: C.text, fontFamily: F.heavy, fontSize: 24, fontVariant: ['tabular-nums'] },
  was: { fontSize: 15, lineHeight: 20 },
  offer: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, paddingEnd: 12, borderRadius: R.md, borderWidth: 1, backgroundColor: C.surface },
  offerTag: { minWidth: 62, minHeight: 34, paddingHorizontal: 9, borderRadius: 12, alignItems: 'center', justifyContent: 'center', maxWidth: 96 },
  offerTagText: { color: C.onLeaf, fontFamily: F.poster, fontSize: 17, lineHeight: 18, textAlign: 'center' },
  offerName: { color: C.text, fontFamily: F.bold, fontSize: 14, lineHeight: 18 },
  offerRule: { marginTop: 1, color: C.textDim, fontFamily: F.medium, fontSize: 12.5, lineHeight: 17 },
  priceUnit: { flex: 1, color: C.textDim, fontFamily: F.medium, fontSize: 14 },
  reviews: { color: C.textFaint, fontFamily: F.semi, fontSize: 13 },

  description: {
    marginTop: 18,
    color: C.textDim,
    fontFamily: F.medium,
    fontSize: 15.5,
    lineHeight: 25,
  },

  formats: { marginTop: 20 },

  contents: { marginTop: 8, color: C.textDim, fontFamily: F.semi, fontSize: 13.5, lineHeight: 19 },
  formatDescription: { color: C.text },

  card: {
    marginTop: 14,
    padding: 18,
    borderRadius: R.lg,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 10,
  },
  cardTitle: { color: C.text, fontFamily: F.display, fontSize: 19, lineHeight: 24 },
  cardNote: {
    marginTop: 14,
    color: C.textFaint,
    fontFamily: F.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  seasonStatus: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  seasonStatusText: { color: C.textDim, fontFamily: F.bold, fontSize: 13 },

  similarTitle: { marginTop: 32, paddingHorizontal: 24, fontSize: 22, lineHeight: 28 },
  similarList: { paddingHorizontal: 24, paddingTop: 14, gap: 12 },
  similar: { width: 136 },
  similarArt: { height: 124, alignItems: 'center', justifyContent: 'center' },
  similarImage: { width: 100, height: 92 },
  similarName: { marginTop: 10, color: C.text, fontFamily: F.bold, fontSize: 14.5 },
  similarPrice: {
    marginTop: 2,
    color: C.text,
    fontFamily: F.heavy,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  similarUnit: { color: C.textFaint, fontFamily: F.medium, fontSize: 12 },

  topBar: {
    position: 'absolute',
    top: 0,
    start: 0,
    end: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  barTitle: {
    flex: 1,
    textAlign: 'center',
    color: C.text,
    fontFamily: F.display,
    fontSize: 18,
  },

  dock: { position: 'absolute', start: 0, end: 0, bottom: 0, pointerEvents: 'box-none' },
  dockFade: { position: 'absolute', start: 0, end: 0, top: -40, height: 40, pointerEvents: 'none' },
  dockSolid: { position: 'absolute', start: 0, end: 0, top: 0, bottom: 0, backgroundColor: C.bg, pointerEvents: 'none' },
  dockRow: { flexDirection: 'row', alignItems: 'center', pointerEvents: 'box-none' },
  dockOver: {
    marginBottom: 7,
    marginStart: 4,
    color: C.textDim,
    fontFamily: F.semi,
    fontSize: 12.5,
    lineHeight: 16,
  },
  totalTile: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 24,
    backgroundColor: '#22271B',
    borderWidth: 1,
    borderColor: C.line,
  },
  total: {
    marginStart: 4,
    color: C.text,
    fontFamily: F.heavy,
    fontSize: 20,
    lineHeight: 25,
    fontVariant: ['tabular-nums'],
  },
  buy: {
    width: 68,
    height: 140,
    alignItems: 'center',
    paddingTop: 9,
    borderTopStartRadius: 34,
    borderBottomStartRadius: 34,
  },
  buyShape: { borderTopStartRadius: 34, borderBottomStartRadius: 34 },
  buyPlus: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8F6EC',
  },
  // Le libellé vertical est plus large que le bouton avant sa rotation : on le contient, sinon
  // l'écran entier pouvait se décaler de quelques points sur le côté.
  buyLabelBox: {
    flex: 1,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  buyLabel: {
    width: 84,
    textAlign: 'center',
    color: C.onLeaf,
    fontFamily: F.heavy,
    fontSize: 15.5,
    letterSpacing: 0.2,
    transform: [{ rotate: '-90deg' }],
  },
});
