import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from '../components/Tap';
import { PAGE_SCROLL } from '../components/PageSwipe';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { TabHeader } from '../components/TabHeader';
import { PrimaryButton } from '../components/Buttons';
import { Journey, type JStage } from '../components/suivi/Journey';
import { CourierBlock, CourierNote, RatingSheet } from '../components/suivi/ui';
import { JOURNEY_IMAGES, cascadeOf, markScenePlayed, scenePlayed, srcUri } from '../lib/suivi/journeyAssets';
import { TEST_TOOLS } from '../lib/config';
import type { Nav } from '../lib/navigation';
import { useStore, useTab } from '../lib/store';
import { sendCourierNote, sendReview } from '../lib/transmission';
import { isOnLivePage, useOrderItems, type OrderItem } from '../lib/suivi/items';
import { isLive, rankOf, stepTitle } from '../lib/suivi/model';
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

/** Étape montrée par la scène immersive. Enlèvement par le client : pas de voyage, la boîte attend. */
function stageOf(o: OrderItem): JStage {
  if (o.status === 'expediee' && !o.delivered) return 'pret';
  return o.status;
}

/** Produits de la commande, détourés, avec leur quantité (sous la scène). */
function Wares({ order }: { order: OrderItem }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.wares} accessibilityLabel="Produits de la commande">
      {order.wares.map((w, i) => (
        <View key={w.key} style={styles.ware}>
          <Image source={w.src as number} style={styles.wareImg} contentFit="contain" accessible={false} />
          <Text style={styles.wareQty}>{order.lines[i]?.text.split(' · ')[0] ?? `×${w.qty}`}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const FONTS = { poster: F.poster, display: F.display, sans: F.semi, bold: F.heavy };

export function OrdersScreen() {
  const nav = useNavigation<Nav>();
  const { isPro, account, setTab, advanceOrder, advanceRequest } = useStore();
  const tab = useTab();
  const { bottom, width, top } = useFrame();
  const items = useOrderItems();
  const live = items.filter((o) => isOnLivePage(o)).sort((a, b) => b.createdAt - a.createdAt);
  const past = items.filter((o) => !isLive(o.status));
  const [chosen, setChosen] = useState<string | null>(null);
  // Décidé une fois par commande et par étape, au premier affichage de l'onglet : la scène ne se recharge jamais en cours de route.
  const decided = useRef(new Map<string, boolean>());
  const scrollRef = useRef<ScrollView>(null);
  const order = live.find((o) => o.id === chosen) ?? live[0];
  const scroll = { paddingBottom: TAB_BAR_SPACE + bottom + 16 };
  const visible = tab === 'orders';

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

  const products = useMemo(() => (order ? cascadeOf(order.wares.map((w) => ({ src: srcUri(w.src), qty: w.qty })).filter((w) => !!w.src)) : []), [order]);

  if (!order) {
    return (
      <ScrollView style={PAGE_SCROLL} contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
        <Journey variant="mobile" width={width} stage="vide" transport="moto" images={JOURNEY_IMAGES} fonts={FONTS} products={[]} title="Aucune commande en cours" header={header} play={false} topInset={top} fadeTo={C.bg} />
        <View style={styles.body}>
          <Text style={styles.lead}>{isPro ? 'Une demande passe ici dès que notre équipe l’a confirmée avec vous.' : 'Votre prochaine commande apparaîtra ici, de la validation à la livraison.'}</Text>
          <PrimaryButton label="Découvrir le catalogue" onPress={() => setTab('home')} style={{ marginTop: 22, alignSelf: 'flex-start' }} />
        </View>
        <Credits />
      </ScrollView>
    );
  }

  const stage = stageOf(order);
  const title = !order.delivered || (order.pro && order.status === 'attente') ? order.label : stepTitle(order.status, order.transport, order.pro);
  const f = order.follow;
  const noteEditable = !!f?.canNote && rankOf(order.status) >= 0 && rankOf(order.status) < rankOf('expediee');
  const sceneKey = `${order.ref}:${stage}`;
  // La scène complète se joue une seule fois, et seulement quand l'onglet est à l'écran.
  if (visible && !decided.current.has(sceneKey)) decided.current.set(sceneKey, !scenePlayed(sceneKey));
  const play = decided.current.get(sceneKey) ?? false;
  const phase = decided.current.has(sceneKey) ? 'vu' : 'cache';

  return (
    <ScrollView ref={scrollRef} style={PAGE_SCROLL} contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
      <Journey
        key={`${sceneKey}:${phase}`}
        variant="mobile"
        width={width}
        stage={stage}
        transport={order.transport}
        images={JOURNEY_IMAGES}
        fonts={FONTS}
        products={products}
        overline={`${order.pro ? 'Commande pro' : 'Commande'} ${order.ref}`}
        title={title}
        header={header}
        topInset={top}
        fadeTo={C.bg}
        play={play}
        onPlayed={() => markScenePlayed(sceneKey)}
      />
      <View style={styles.body}>
        {live.length > 1 && <LiveCards items={live} current={order.id} onSelect={setChosen} />}
        {!!order.message && <Text style={styles.lead}>{order.message}</Text>}
        {order.status === 'expediee' && f?.courier && <CourierBlock courier={f.courier} etaMin={f.etaMin} />}

        <Text style={styles.section}>{order.pro ? 'DANS VOTRE COMMANDE PRO' : 'DANS VOTRE COMMANDE'}</Text>
      </View>
      <Wares order={order} />
      <View style={styles.body}>
        <View style={styles.rule} />
        {order.lines.map((l) => (
          <View key={l.key} style={styles.line}>
            <Text style={styles.lineText}>{l.text}</Text>
            <Text style={styles.lineAmount}>{l.amount}</Text>
          </View>
        ))}
        <View style={[styles.line, styles.totalRow]}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.total}>{order.total}</Text>
        </View>
        <View style={styles.rule} />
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
        {TEST_TOOLS && isLive(order.status) && (
          <Pressable onPress={() => (order.pro ? advanceRequest(order.id) : advanceOrder(order.id))} accessibilityRole="button" style={styles.testBtn}>
            <Text style={styles.testText}>Mode test : simuler l’étape suivante</Text>
          </Pressable>
        )}
      </View>
      <Credits />
      {/* L'onglet reste monté quand on est ailleurs : la feuille ne s'ouvre que sur « Commandes » à l'écran. */}
      {visible && order.status === 'livree' && f?.canNote && !f.review && !order.pro && !!account && (
        <RatingSheet key={order.id} reference={order.ref} account={account?.id ?? ''} onSend={(stars, comment) => sendReview(account?.id ?? '', order.ref, stars, comment)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  historyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: 'rgba(5,7,10,0.38)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  historyText: { color: C.text, fontFamily: F.bold, fontSize: 14 },
  cards: { gap: 10, paddingBottom: 18 },
  cardMini: { width: 210, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  cardMiniOn: { borderColor: 'rgba(168,213,79,0.6)', backgroundColor: C.leafWash },
  thumb: { width: 48, height: 48, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cardRef: { color: C.text, fontFamily: F.heavy, fontSize: 14 },
  cardState: { color: C.textDim, fontFamily: F.medium, fontSize: 13 },
  body: { paddingHorizontal: PAD, paddingTop: 8 },
  lead: { color: C.text, fontFamily: F.semi, fontSize: 17, lineHeight: 25 },
  section: { marginTop: 34, color: C.textFaint, fontFamily: F.heavy, fontSize: 12, letterSpacing: 1.4 },
  wares: { gap: 18, paddingHorizontal: PAD, paddingTop: 14, paddingBottom: 6 },
  ware: { width: 88, alignItems: 'center' },
  wareImg: { width: 84, height: 84 },
  wareQty: { marginTop: 6, color: C.textDim, fontFamily: F.bold, fontSize: 13, fontVariant: ['tabular-nums'] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: C.line, marginVertical: 14 },
  totalLabel: { color: C.text, fontFamily: F.bold, fontSize: 15 },
  message: { marginTop: 6, color: C.textDim, fontFamily: F.medium, fontSize: 14.5, lineHeight: 21 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 },
  lineText: { flexShrink: 1, color: C.textDim, fontFamily: F.medium, fontSize: 14.5 },
  lineAmount: { color: C.text, fontFamily: F.bold, fontSize: 14.5 },
  totalRow: { marginTop: 8 },
  total: { color: C.text, fontFamily: F.heavy, fontSize: 18 },
  factKey: { color: C.textFaint, fontFamily: F.medium, fontSize: 13.5 },
  factVal: { flexShrink: 1, textAlign: 'right', color: C.text, fontFamily: F.semi, fontSize: 13.5 },
  testBtn: { marginTop: 18, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  testText: { color: C.textFaint, fontFamily: F.semi, fontSize: 13, textDecorationLine: 'underline' },
  credits: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 48, paddingHorizontal: 16, marginTop: 18 },
  creditsText: { color: C.textDim, fontFamily: F.semi, fontSize: 13.5, textDecorationLine: 'underline' },
});
