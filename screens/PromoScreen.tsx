import React, { useCallback } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { Image } from 'expo-image';
import { Backdrop } from '../components/Backdrop';
import { PrimaryButton, RoundButton } from '../components/Buttons';
import { EmptyState } from '../components/EmptyState';
import { PageScene } from '../components/PageScene';
import { ProductCard } from '../components/ProductCard';
import { Countdown, PromoProgressRow, kickerOf } from '../components/PromoBits';
import type { Photo } from '../lib/data';
import { addedMessage, inCartLabel, money } from '../lib/format';
import type { Nav, RootStackParamList } from '../lib/navigation';
import { promoRule, themeOf } from '../lib/promotions';
import { promoProducts } from '../lib/promos';
import { useStore } from '../lib/store';
import { C, F, PAD, R, SCENE_CARD } from '../lib/theme';
import { useToast } from '../lib/toast';
import { useFrame } from '../lib/useFrame';

const GAP = 12;
const SCENE_H = 400;

/** La page d'une promotion : sa règle, son compte à rebours, et les produits concernés. */
export function PromoScreen() {
  const nav = useNavigation<Nav>();
  const { id } = useRoute<RouteProp<RootStackParamList, 'Promo'>>().params;
  const { promotions, promoProgress, catalog, byId, favorites, cart, toggleFavorite, addStep, clientCurrency, setTab } = useStore();
  const toast = useToast();
  const { width, top, bottom } = useFrame();
  const promo = promotions.find((p) => p.id === id);
  const cardW = Math.floor((width - PAD * 2 - GAP) / 2);
  const open = useCallback((pid: string) => nav.navigate('Product', { id: pid }), [nav]);
  const goCart = () => {
    setTab('cart');
    nav.popToTop();
  };
  const onAdd = (pid: string) => {
    if (byId[pid]?.noPrice) return open(pid);
    const added = addStep(pid);
    if (added) toast(addedMessage(added.product, added.qty, false), { image: added.product.image, action: { label: 'Voir le panier', onPress: goCart } });
  };

  const close = <RoundButton icon="close" label="Fermer" onPress={() => nav.goBack()} style={[styles.close, { top: top + 10 }]} />;
  if (!promo) {
    return (
      <View style={[styles.root, { paddingTop: top + 90 }]}>
        <Backdrop />
        <EmptyState title="Cette offre est terminée" body="Les prix normaux sont revenus. D’autres offres arrivent : gardez un œil sur le marché." cta="Retour au marché" onPress={() => nav.goBack()} />
        {close}
      </View>
    );
  }
  const t = themeOf(promo.theme);
  const list = promoProducts(promo, catalog);
  const progress = promoProgress().find((x) => x.promo.id === id);
  const gift = promo.gift ? (byId[`${promo.gift.productId}:${promo.gift.formatId}`] ?? byId[promo.gift.productId]) : undefined;
  return (
    <View style={styles.root}>
      <Backdrop />
      <FlatList
        data={list}
        numColumns={2}
        keyExtractor={(p) => p.id}
        showsVerticalScrollIndicator={false}
        columnWrapperStyle={styles.column}
        contentContainerStyle={{ paddingBottom: bottom + 110 }}
        ListHeaderComponent={
          <View>
            <PageScene id="marche" photo={promo.imageUrl ? ({ uri: promo.imageUrl } as Photo) : undefined} height={top + SCENE_H} />
            <View style={[styles.head, { paddingTop: top + 92 }]}>
              <Text style={[styles.kicker, { color: t.accent }]}>{kickerOf(promo)}</Text>
              <Text style={styles.title} accessibilityRole="header">
                {promo.name.toUpperCase()}
              </Text>
              {!!promo.body && <Text style={styles.body}>{promo.body}</Text>}
            </View>
            <View style={[styles.rule, { borderColor: `${t.accent}55` }]}>
              {!!gift && <Image source={gift.image} style={styles.gift} contentFit="contain" accessible={false} />}
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={styles.ruleText}>{promoRule(promo, clientCurrency, money)}</Text>
                <Countdown endsAt={promo.endsAt} color={t.accent} />
              </View>
            </View>
            {!!progress && (
              <View style={{ paddingHorizontal: PAD, marginTop: 12 }}>
                <PromoProgressRow x={progress} currency={clientCurrency} />
              </View>
            )}
            {promo.kind !== 'remise' && (
              <Text style={styles.small}>
                {promo.kind === 'cadeau' ? 'Un cadeau par commande, joint à votre colis. ' : ''}
                {promo.includePromos ? '' : 'Les produits déjà en remise ne comptent pas.'}
              </Text>
            )}
            <View style={styles.sectionHead}>
              <Text style={styles.section}>{promo.kind === 'remise' ? 'Les produits en offre' : 'Les produits qui comptent'}</Text>
              <Text style={styles.count}>
                {list.length} produit{list.length > 1 ? 's' : ''}
              </Text>
            </View>
          </View>
        }
        renderItem={({ item, index }) => (
          <ProductCard product={item} width={cardW} index={index} fav={favorites.includes(item.id)} qty={cart[item.id] ?? 0} cartLabel={inCartLabel(item, cart)} onOpen={open} onToggleFav={toggleFavorite} onAdd={onAdd} />
        )}
      />
      {Object.keys(cart).length > 0 && (
        <View style={[styles.bar, { paddingBottom: bottom + 10 }]}>
          <PrimaryButton label="Voir mon panier" onPress={goCart} />
        </View>
      )}
      {close}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  close: { position: 'absolute', right: PAD, backgroundColor: 'rgba(11,14,9,0.72)' },
  head: { paddingHorizontal: PAD, minHeight: 260, justifyContent: 'flex-end', paddingBottom: 20 },
  kicker: { fontFamily: F.heavy, fontSize: 12, lineHeight: 17, letterSpacing: 1.4, textTransform: 'uppercase', textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  title: { marginTop: 6, color: C.text, fontFamily: F.poster, fontSize: 46, lineHeight: 45, letterSpacing: -0.5, textShadowColor: 'rgba(0,0,0,0.55)', textShadowRadius: 24 },
  body: { marginTop: 8, maxWidth: 320, color: '#E6E3D8', fontFamily: F.semi, fontSize: 15, lineHeight: 21, textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  rule: { marginHorizontal: PAD, padding: 16, borderRadius: R.lg, borderWidth: 1, backgroundColor: SCENE_CARD, flexDirection: 'row', alignItems: 'center', gap: 14 },
  ruleText: { color: C.text, fontFamily: F.bold, fontSize: 16, lineHeight: 22 },
  gift: { width: 64, height: 64 },
  small: { marginTop: 10, paddingHorizontal: PAD, color: C.textFaint, fontFamily: F.medium, fontSize: 12.5, lineHeight: 18 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: PAD, marginTop: 28 },
  section: { color: C.text, fontFamily: F.display, fontSize: 22, lineHeight: 28 },
  count: { color: C.textFaint, fontFamily: F.semi, fontSize: 13 },
  column: { gap: GAP, paddingHorizontal: PAD, marginBottom: 2 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: PAD, paddingTop: 12 },
});
