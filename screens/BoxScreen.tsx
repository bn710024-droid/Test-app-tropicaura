import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { Backdrop } from '../components/Backdrop';
import { PrimaryButton, RoundButton } from '../components/Buttons';
import { EmptyState } from '../components/EmptyState';
import { PageScene } from '../components/PageScene';
import { Countdown } from '../components/PromoBits';
import { Pressable } from '../components/Tap';
import { type BoxItem } from '../lib/box';
import { boxAmount, boxWeight } from '../lib/sharedWords';
import { money } from '../lib/format';
import type { Nav, RootStackParamList } from '../lib/navigation';
import { useStore } from '../lib/store';
import { C, F, PAD, R, SCENE_CARD } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import { useT } from '../lib/i18n';
import { mirror } from '../lib/rtl';

const SCENE_H = 430;

/** Un produit de la box : sa photo, sa quantité ; toucher montre sa fiche, sans rien y acheter. */
function Item({ item, last, onOpen }: { item: BoxItem; last: boolean; onOpen?: () => void }) {
  const { byId } = useStore();
  const { t } = useT();
  const p = byId[item.productId];
  return (
    <Pressable scaleTo={0.985} disabled={!onOpen} onPress={onOpen} accessibilityRole={onOpen ? 'button' : 'text'} accessibilityLabel={onOpen ? t.home.box.itemOpen(`${item.name}, ${boxAmount(item)}`) : `${item.name}, ${boxAmount(item)}`} style={[styles.item, last && { borderBottomWidth: 0 }]}>
      <View style={styles.art}>{!!p && <Image source={p.image} style={styles.image} contentFit="contain" accessible={false} />}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.name} numberOfLines={1}>
          {p?.name ?? item.name}
        </Text>
        {!!p && !!(p.variety || p.origin) && (
          <Text style={styles.origin} numberOfLines={1}>
            {[p.variety, p.origin].filter(Boolean).join(' · ')}
          </Text>
        )}
      </View>
      <Text style={styles.amount}>{boxAmount(item)}</Text>
      <Ionicons style={mirror()} name="chevron-forward" size={17} color={onOpen ? C.textDim : 'transparent'} />
    </Pressable>
  );
}

/** La page d'une box : ce qu'elle contient, son prix, « Commander ». Elle vit autant que son annonce. */
export function BoxScreen() {
  const nav = useNavigation<Nav>();
  const { id } = useRoute<RouteProp<RootStackParamList, 'Box'>>().params;
  const { byId, cart, addToCart } = useStore();
  const { top, bottom } = useFrame();
  const { t } = useT();
  const p = byId[id];
  const close = <RoundButton icon="close" label={t.common.close} onPress={() => nav.goBack()} style={[styles.close, { top: top + 10 }]} />;
  if (!p?.box) {
    return (
      <View style={[styles.root, { paddingTop: top + 90 }]}>
        <Backdrop />
        <EmptyState title={t.home.box.endedTitle} body={t.home.box.endedBody} cta={t.home.promo.backToMarket} onPress={() => nav.popToTop()} />
        {close}
      </View>
    );
  }
  const { items, details } = p.box;
  const weight = boxWeight(items);
  // « Commander » : cette box seulement ; le reste du panier attend.
  const order = () => {
    if (!cart[p.id]) addToCart(p.id, 1);
    nav.navigate('Checkout', { only: p.id });
  };
  return (
    <View style={styles.root}>
      <Backdrop />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottom + 130 }}>
        <PageScene id="marche" photo={p.image} focus={68} height={top + SCENE_H} />
        <View style={[styles.head, { paddingTop: top + 92 }]}>
          <Text style={styles.title} accessibilityRole="header">
            {p.name.toUpperCase()}
          </Text>
          {!!p.boxText && <Text style={styles.body}>{p.boxText}</Text>}
          {!!p.boxEnds && (
            <View style={{ marginTop: 10 }}>
              <Countdown endsAt={p.boxEnds} color={C.leaf} />
            </View>
          )}
        </View>
        {!!details && <Text style={styles.details}>{details}</Text>}
        <View style={styles.sectionHead}>
          <Text style={styles.section} accessibilityRole="header">
            {t.home.box.inTheBox}
          </Text>
          <Text style={styles.count}>
            {t.home.productCount(items.length)}
            {weight ? ` · ${weight}` : ''}
          </Text>
        </View>
        <View style={styles.card}>
          {items.map((i, n) => (
            <Item key={i.productId} item={i} last={n === items.length - 1} onOpen={byId[i.productId] ? () => nav.navigate('Product', { id: i.productId, box: p.id }) : undefined} />
          ))}
        </View>
      </ScrollView>
      <View style={[styles.dock, { paddingBottom: bottom + 10 }]}>
        <LinearGradient colors={['rgba(11,14,9,0)', C.bg]} style={styles.fade} />
        <PrimaryButton label={t.home.box.order} trailing={money(p.price, p.currency)} onPress={order} />
      </View>
      {close}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  close: { position: 'absolute', end: PAD, backgroundColor: 'rgba(11,14,9,0.72)' },
  head: { paddingHorizontal: PAD, minHeight: 330, justifyContent: 'flex-end', paddingBottom: 18 },
  title: { color: C.text, fontFamily: F.poster, fontSize: 50, lineHeight: 48, letterSpacing: -0.5, textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 24 },
  body: { marginTop: 8, color: '#E6E3D8', fontFamily: F.semi, fontSize: 15.5, lineHeight: 21, textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  details: { paddingHorizontal: PAD, color: C.textDim, fontFamily: F.medium, fontSize: 15, lineHeight: 23 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: PAD, marginTop: 26 },
  section: { color: C.text, fontFamily: F.display, fontSize: 22, lineHeight: 28 },
  count: { color: C.textDim, fontFamily: F.semi, fontSize: 13 },
  card: { marginHorizontal: PAD, marginTop: 12, paddingHorizontal: 14, borderRadius: R.lg, backgroundColor: SCENE_CARD, borderWidth: 1, borderColor: C.line },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 74, borderBottomWidth: 1, borderBottomColor: C.line },
  art: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center' },
  image: { width: 50, height: 50 },
  name: { color: C.text, fontFamily: F.bold, fontSize: 16, lineHeight: 21 },
  origin: { marginTop: 1, color: C.textFaint, fontFamily: F.medium, fontSize: 13, lineHeight: 17 },
  amount: { color: C.text, fontFamily: F.heavy, fontSize: 15.5, fontVariant: ['tabular-nums'] },
  dock: { position: 'absolute', start: 0, end: 0, bottom: 0, paddingHorizontal: PAD, backgroundColor: C.bg },
  fade: { position: 'absolute', start: 0, end: 0, top: -44, height: 44, pointerEvents: 'none' },
});
