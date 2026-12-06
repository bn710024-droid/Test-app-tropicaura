import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from '../components/Tap';
import { PAGE_SCROLL } from '../components/PageSwipe';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { TabHeader } from '../components/TabHeader';
import { PrimaryButton } from '../components/Buttons';
import { EmptyCrate, OrderScene } from '../components/suivi/OrderScene';
import { Collapsible, CourierBlock, CourierNote, RatingSheet, StepDots } from '../components/suivi/ui';
import { TEST_TOOLS } from '../lib/config';
import type { Nav } from '../lib/navigation';
import { useStore, useTab } from '../lib/store';
import { sendCourierNote, sendReview } from '../lib/transmission';
import { isOnLivePage, useOrderItems, type OrderItem } from '../lib/suivi/items';
import { isLive, rankOf, sceneOf, stepTitle } from '../lib/suivi/model';
import { C, F, PAD, R } from '../lib/theme';
import { useFrame } from '../lib/useFrame';

/**
 * Commande en cours (§ 2.2) : la scène (4:5 de la largeur, 62 % de l'écran au plus), le titre
 * d'étape, la ligne d'étapes, le livreur (« En route »), le détail repliable. Plusieurs commandes
 * en cours : des cartes horizontales au-dessus, une scène par commande. L'historique est une
 * page à part (écran « Historique »).
 */

function LiveCards({ items, current, onSelect }: { items: OrderItem[]; current: string; onSelect: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards} accessibilityLabel="Commandes en cours">
      {items.map((o) => {
        const selected = o.id === current;
        return (
          <Pressable key={o.id} onPress={() => onSelect(o.id)} accessibilityRole="button" accessibilityState={{ selected }} style={[styles.cardMini, selected && styles.cardMiniOn]}>
            <View style={styles.thumb}>
              <Image source={o.thumb as number} style={{ width: 40, height: 40 }} contentFit="contain" />
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.cardRef} numberOfLines={1}>
                {o.ref}
              </Text>
              <Text style={styles.cardState} numberOfLines={1}>
                {o.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function Credits() {
  const nav = useNavigation<Nav>();
  return (
    <Pressable onPress={() => nav.navigate('Credits')} accessibilityRole="button" style={({ pressed }) => [styles.credits, pressed && { opacity: 0.6 }]}>
      <Ionicons name="information-circle-outline" size={17} color={C.textDim} />
      <Text style={styles.creditsText}>Crédits photo et licences</Text>
    </Pressable>
  );
}

export function OrdersScreen() {
  const nav = useNavigation<Nav>();
  const { isPro, account, setTab, advanceOrder, advanceRequest } = useStore();
  const tab = useTab();
  const { bottom, width, height } = useFrame();
  const items = useOrderItems();
  const live = items.filter((o) => isOnLivePage(o)).sort((a, b) => b.createdAt - a.createdAt);
  const past = items.filter((o) => !isLive(o.status));
  const [chosen, setChosen] = useState<string | null>(null);
  const order = live.find((o) => o.id === chosen) ?? live[0];
  // Scène : 4:5 de la largeur, sans dépasser 62 % de la hauteur de l'écran.
  const sceneW = Math.round(Math.min(width - PAD * 2, (height * 0.62) / 1.25));
  const scroll = { paddingBottom: TAB_BAR_SPACE + bottom + 16 };

  const header = (
    <TabHeader
      poster
      title="Mes"
      accent="commandes"
      right={
        <Pressable onPress={() => nav.navigate('History')} accessibilityRole="button" accessibilityLabel={`Historique, ${past.length} commande${past.length > 1 ? 's' : ''}`} style={styles.historyBtn}>
          <Ionicons name="time-outline" size={17} color={C.text} />
          <Text style={styles.historyText}>Historique</Text>
        </Pressable>
      }
    />
  );

  if (!order) {
    return (
      <ScrollView style={PAGE_SCROLL} contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
        {header}
        <EmptyCrate width={sceneW} />
        <View style={styles.body}>
          <Text style={styles.stepTitle}>Aucune commande en cours</Text>
          <Text style={styles.message}>{isPro ? 'Une demande passe ici dès que notre équipe l’a confirmée avec vous.' : 'Votre prochaine commande apparaîtra ici, de la validation à la livraison.'}</Text>
          <PrimaryButton label="Découvrir le catalogue" onPress={() => setTab('home')} style={{ marginTop: 18 }} />
        </View>
        <Credits />
      </ScrollView>
    );
  }

  // Enlèvement par le client : pas de voyage à montrer, la cagette reste à l'entrepôt.
  const spec = order.delivered ? sceneOf(order.status, order.transport) : sceneOf(order.status === 'expediee' ? 'confirmee' : order.status, order.transport);
  const title = !order.delivered || (order.pro && order.status === 'attente') ? order.label : stepTitle(order.status, order.transport, order.pro);
  const f = order.follow;
  const noteEditable = !!f?.canNote && rankOf(order.status) >= 0 && rankOf(order.status) < rankOf('expediee');

  return (
    <ScrollView style={PAGE_SCROLL} contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
      {header}
      {live.length > 1 && <LiveCards items={live} current={order.id} onSelect={setChosen} />}
      <OrderScene spec={spec} wares={order.wares} seed={order.ref} fresh={order.fresh} width={sceneW} />
      <View style={styles.body}>
        <Text style={styles.over}>
          {order.pro ? 'COMMANDE PRO' : 'COMMANDE'} {order.ref}
        </Text>
        <Animated.Text key={`${order.id}:${order.status}`} entering={FadeIn.duration(450)} style={styles.stepTitle} accessibilityRole="header" testID="step-title">
          {title}
        </Animated.Text>
        {!!order.message && <Text style={styles.message}>{order.message}</Text>}
        {order.status === 'annulee' ? null : <StepDots status={order.status} transport={order.transport} times={order.times} />}
        {order.status === 'expediee' && f?.courier && <CourierBlock courier={f.courier} etaMin={f.etaMin} />}
        <Collapsible title={order.pro ? 'Détail de la commande pro' : 'Détail de la commande'}>
          {order.lines.map((l) => (
            <View key={l.key} style={styles.line}>
              <Text style={styles.lineText}>{l.text}</Text>
              <Text style={styles.lineAmount}>{l.amount}</Text>
            </View>
          ))}
          <View style={[styles.line, styles.totalRow]}>
            <Text style={styles.lineText}>Total</Text>
            <Text style={styles.total}>{order.total}</Text>
          </View>
          {order.facts.map(([k, v]) => (
            <View key={k} style={styles.line}>
              <Text style={styles.factKey}>{k}</Text>
              <Text style={styles.factVal}>{v}</Text>
            </View>
          ))}
          {!!order.note && <Text style={styles.message}>« {order.note} »</Text>}
          {f?.canNote && !order.pro && !!account && (
            <CourierNote key={order.id} initial={f.courierNote ?? ''} editable={noteEditable} onSave={(text) => sendCourierNote(account?.id ?? '', order.ref, text)} />
          )}
        </Collapsible>
        {TEST_TOOLS && isLive(order.status) && (
          <Pressable onPress={() => (order.pro ? advanceRequest(order.id) : advanceOrder(order.id))} accessibilityRole="button" style={styles.testBtn}>
            <Text style={styles.testText}>Mode test : simuler l’étape suivante</Text>
          </Pressable>
        )}
      </View>
      <Credits />
      {/* L'onglet reste monté quand on est ailleurs : la feuille ne s'ouvre que sur « Commandes » à l'écran. */}
      {tab === 'orders' && order.status === 'livree' && f?.canNote && !f.review && !order.pro && !!account && (
        <RatingSheet key={order.id} reference={order.ref} account={account?.id ?? ''} onSend={(stars, comment) => sendReview(account?.id ?? '', order.ref, stars, comment)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  historyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  historyText: { color: C.text, fontFamily: F.bold, fontSize: 14 },
  cards: { gap: 10, paddingHorizontal: PAD, paddingBottom: 14 },
  cardMini: { width: 210, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  cardMiniOn: { borderColor: 'rgba(168,213,79,0.6)', backgroundColor: C.leafWash },
  thumb: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardRef: { color: C.text, fontFamily: F.heavy, fontSize: 14 },
  cardState: { color: C.textDim, fontFamily: F.medium, fontSize: 13 },
  body: { paddingHorizontal: PAD, paddingTop: 16 },
  over: { color: C.textFaint, fontFamily: F.bold, fontSize: 12, letterSpacing: 0.8 },
  stepTitle: { marginTop: 4, color: C.text, fontFamily: F.display, fontSize: 26, lineHeight: 32 },
  message: { marginTop: 6, color: C.textDim, fontFamily: F.medium, fontSize: 14.5, lineHeight: 21 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  lineText: { flexShrink: 1, color: C.textDim, fontFamily: F.medium, fontSize: 14.5 },
  lineAmount: { color: C.text, fontFamily: F.bold, fontSize: 14.5 },
  totalRow: { marginTop: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
  total: { color: C.text, fontFamily: F.heavy, fontSize: 18 },
  factKey: { color: C.textFaint, fontFamily: F.medium, fontSize: 13.5 },
  factVal: { flexShrink: 1, textAlign: 'right', color: C.text, fontFamily: F.semi, fontSize: 13.5 },
  testBtn: { marginTop: 18, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  testText: { color: C.textFaint, fontFamily: F.semi, fontSize: 13, textDecorationLine: 'underline' },
  credits: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 48, paddingHorizontal: 16, marginTop: 18 },
  creditsText: { color: C.textDim, fontFamily: F.semi, fontSize: 13.5, textDecorationLine: 'underline' },
});
