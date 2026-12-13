import React, { useEffect } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { BumpText, RollingAmount } from '../components/Motion';
import { Pressable } from '../components/Tap';
import { useNavigation } from '@react-navigation/native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PromoProgressRow, WasPrice } from '../components/PromoBits';
import { PrimaryButton } from '../components/Buttons';
import { EmptyState } from '../components/EmptyState';
import { PAGE_SCROLL } from '../components/PageSwipe';
import { Glow } from '../components/Glow';
import { Stepper } from '../components/Stepper';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { TabHeader } from '../components/TabHeader';
import {
  lineTotalText,
  maxQty,
  minQty,
  money,
  priceText,
  qtyLabel,
  round2,
  stepperLabel,
  unitTiny,
} from '../lib/format';
import type { Nav } from '../lib/navigation';
import { useStore, useTab } from '../lib/store';
import { TEAM_ENDPOINT } from '../lib/config';
import { C, F, PAD, R, SCENE_CARD } from '../lib/theme';
import { useHideToast, useToast } from '../lib/toast';
import { useFrame } from '../lib/useFrame';

export function CartScreen() {
  // Panier (ou demande) ouvert : le message « ajouté » se retire, il ne chevauche pas le titre.
  const hideToast = useHideToast();
  const openTab = useTab();
  useEffect(() => {
    if (openTab === 'cart') hideToast();
  }, [openTab, hideToast]);
  const nav = useNavigation<Nav>();
  const { cartLines, totalsByCurrency, byId, setQty, setTab, promoProgress, clientCurrency } = useStore();
  const progress = cartLines.length > 0 ? promoProgress() : [];
  const toast = useToast();
  const { bottom, width } = useFrame();
  // Écran étroit : l'unité figure déjà sous le nom (« 0,60 € la pièce »), on ne la répète pas.
  const narrow = width < 360;

  const remove = (id: string, qty: number) => {
    const p = byId[id];
    setQty(id, 0);
    toast(`${p.name} retiré du panier`, {
      icon: 'trash-outline',
      tint: C.textDim,
      action: { label: 'Annuler', onPress: () => setQty(id, qty) },
    });
  };

  return (
    <FlatList
      data={cartLines}
      style={PAGE_SCROLL}
      keyExtractor={(l) => l.id}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + bottom + 16, flexGrow: 1 }}
      ListHeaderComponent={
        <View>
          <TabHeader
            poster
            title="Mon"
            accent="panier"
            scene="panier"
            subtitle={
              cartLines.length > 0
                ? `${cartLines.length} produit${cartLines.length > 1 ? 's' : ''} prêt${cartLines.length > 1 ? 's' : ''} à partir`
                : undefined
            }
          />
        </View>
      }
      renderItem={({ item, index }) => {
        // Chaque ligne porte déjà son prix et ses règles : produit initial, ou produit
        // + emballage (id « produit:emballage ») — les deux ne sont jamais mélangés.
        const p = byId[item.id];
        const openLine = () => (p.box ? nav.navigate('Box', { id: p.id }) : nav.navigate('Product', { id: p.id.split(':')[0] }));
        const atMin = item.qty <= minQty(p);
        return (
          <Animated.View
            entering={FadeInDown.delay(Math.min(index, 6) * 50).duration(360)}
            exiting={FadeOut.duration(160)}
            layout={LinearTransition.duration(220)}
            style={styles.line}
          >
            <Pressable
              onPress={openLine}
              accessibilityRole="button"
              accessibilityLabel={`Voir la fiche ${p.name}`}
              style={({ pressed }) => [styles.art, pressed && { opacity: 0.75 }]}
            >
              <Glow color={p.tint} width={84} opacity={0.6} />
              <Image
                source={p.image}
                style={[styles.image, !!p.box && styles.photo]}
                contentFit={p.box ? 'cover' : 'contain'}
                accessible={false}
              />
            </Pressable>
            <View style={styles.info}>
              <Pressable
                onPress={openLine}
                accessibilityRole="button"
                accessibilityLabel={`${p.name}${p.formatLabel ? `, emballage ${p.formatLabel}` : ''}, ${lineTotalText(p, item.qty)}. Voir la fiche`}
                style={({ pressed }) => [styles.infoTop, pressed && { opacity: 0.7 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {p.formatLabel ? `${p.formatLabel} · ` : ''}
                    {priceText(p)} {unitTiny(p)} <WasPrice product={p} />
                  </Text>
                </View>
                <BumpText value={lineTotalText(p, item.qty)} style={styles.lineTotal}>
                  {lineTotalText(p, item.qty)}
                </BumpText>
              </Pressable>
              <View style={styles.infoBottom}>
                <Stepper
                  compact
                  label={stepperLabel(p, item.qty)}
                  minusRemoves={atMin}
                  canPlus={item.qty < maxQty(p)}
                  onMinus={() =>
                    atMin ? remove(p.id, item.qty) : setQty(p.id, round2(item.qty - p.step))
                  }
                  onPlus={() => setQty(p.id, round2(item.qty + p.step))}
                />
                {p.unit === 'unit' && !narrow && (
                  <Text style={styles.qtyNoun} numberOfLines={1}>
                    {qtyLabel(p, item.qty).replace(/^\d+\s/, '')}
                  </Text>
                )}
              </View>
            </View>
          </Animated.View>
        );
      }}
      ListFooterComponent={
        cartLines.length > 0 ? (
          <View style={styles.footer}>
            {progress.length > 0 && (
              <View style={styles.offers}>
                {progress.map((x) => (
                  <PromoProgressRow key={x.promo.id} x={x} currency={clientCurrency} />
                ))}
              </View>
            )}
            <View style={styles.summary}>
              {/* Un sous-total par devise : jamais de somme entre devises différentes. */}
              {totalsByCurrency.map((t) => (
                <View key={t.currency} style={styles.sumRow}>
                  <Text style={styles.sumLabel}>
                    Sous-total{totalsByCurrency.length > 1 ? ` · ${t.currency}` : ''}
                  </Text>
                  <BumpText value={t.amount} style={styles.totalValue}>
                    <RollingAmount value={t.amount} format={(v) => money(v, t.currency)} />
                  </BumpText>
                </View>
              ))}
              <Text style={styles.sumNote}>
                Avec ou sans transport : vous choisissez à l’étape suivante.
                {TEAM_ENDPOINT ? ' Votre panier est visible par notre équipe, pour vous aider à finaliser votre commande.' : ''}
              </Text>
            </View>
            <PrimaryButton
              label="Commander"
              trailing={
                totalsByCurrency.length === 1
                  ? money(totalsByCurrency[0].amount, totalsByCurrency[0].currency)
                  : 'Plusieurs devises'
              }
              onPress={() => nav.navigate('Checkout')}
              style={{ marginTop: 16 }}
            />
          </View>
        ) : null
      }
      ListEmptyComponent={
        <EmptyState
          title="Votre panier est vide"
          body="Un kilo de pommes, une botte de carottes, un bouquet de basilic : commencez par ce qui vous fait envie."
          cta="Parcourir l’étal"
          onPress={() => setTab('home')}
          image={require('../assets/produce/carotte.webp')}
          tint="#B5622A"
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: 'row',
    gap: 14,
    marginHorizontal: PAD,
    marginBottom: 12,
    padding: 10,
    borderRadius: R.lg,
    backgroundColor: SCENE_CARD,
    borderWidth: 1,
    borderColor: C.line,
  },
  art: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  image: { width: 70, height: 70 },
  photo: { borderRadius: 14 },
  info: { flex: 1, justifyContent: 'space-between', paddingVertical: 2, paddingRight: 4 },
  infoTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  infoBottom: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  name: { color: C.text, fontFamily: F.bold, fontSize: 16, lineHeight: 21 },
  meta: { marginTop: 1, color: C.textFaint, fontFamily: F.medium, fontSize: 12.5, lineHeight: 17 },
  lineTotal: {
    color: C.text,
    fontFamily: F.heavy,
    fontSize: 16,
    lineHeight: 21,
    fontVariant: ['tabular-nums'],
  },
  qtyNoun: { flexShrink: 1, color: C.textDim, fontFamily: F.semi, fontSize: 13 },

  footer: { paddingHorizontal: PAD, marginTop: 8 },
  offers: { gap: 10, marginBottom: 12 },
  summary: {
    padding: 18,
    borderRadius: R.lg,
    backgroundColor: SCENE_CARD,
    borderWidth: 1,
    borderColor: C.line,
    gap: 12,
  },
  sumRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sumLabel: { color: C.textDim, fontFamily: F.semi, fontSize: 15 },
  sumNote: { color: C.textFaint, fontFamily: F.medium, fontSize: 13, lineHeight: 19 },
  totalValue: { color: C.text, fontFamily: F.heavy, fontSize: 24, fontVariant: ['tabular-nums'] },
});
