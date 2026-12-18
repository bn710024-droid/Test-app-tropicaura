import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from '../components/Tap';
import { KeepsOwnSwipes, PAGE_SCROLL } from '../components/PageSwipe';
import { WareStrip } from '../components/suivi/WareStrip';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { TabHeader } from '../components/TabHeader';
import { PrimaryButton } from '../components/Buttons';
import { Journey, type JStage } from '../components/suivi/Journey';
import { CourierBlock, CourierNote, RatingSheet } from '../components/suivi/ui';
import { cascadeOf, markScenePlayed, scenePlayed, srcUri, useJourneyImages } from '../lib/suivi/journeyAssets';
import { TEST_TOOLS } from '../lib/config';
import type { Nav } from '../lib/navigation';
import { useStore, useTab } from '../lib/store';
import { ProTracking, ProTrackingEmpty } from '../components/pro/ProTracking';
import { useToast } from '../lib/toast';
import { sendCourierNote, sendProContact, sendReview } from '../lib/transmission';
import { isOnLivePage, useOrderItems, type OrderItem } from '../lib/suivi/items';
import { isLive, rankOf, stepTitle } from '../lib/suivi/model';
import { C, F, PAD, R } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import { useWanted } from '../lib/wanted';
import { useT } from '../lib/i18n';

/**
 * Commande en cours (§ 2.2) : la scène (4:5 de la largeur, 62 % de l'écran au plus), le titre
 * d'étape, la ligne d'étapes, le livreur (« En route »), le détail repliable. Plusieurs commandes
 * en cours : des cartes horizontales au-dessus, une scène par commande. L'historique est une
 * page à part (écran « Historique »).
 */

function LiveCards({ items, current, onSelect }: { items: OrderItem[]; current: string; onSelect: (id: string) => void }) {
  const { t } = useT();
  return (
    <KeepsOwnSwipes style={styles.cardsBleed}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards} accessibilityLabel={t.orders.liveList}>
      {items.map((o) => {
        const selected = o.id === current;
        return (
          <Pressable key={o.id} onPress={() => onSelect(o.id)} accessibilityRole="button" accessibilityState={{ selected }} style={[styles.cardMini, selected && styles.cardMiniOn]}>
            <Image source={o.thumb as number} style={styles.thumb} contentFit="contain" />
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
    </KeepsOwnSwipes>
  );
}

/** Étape montrée par la scène immersive. Enlèvement par le client : pas de voyage, la boîte attend. */
function stageOf(o: OrderItem): JStage {
  if (o.status === 'expediee' && !o.delivered) return 'pret';
  return o.status;
}

/** Produits de la commande, détourés, avec leur quantité (sous la scène). */
const FONTS = { poster: F.poster, display: F.display, sans: F.semi, bold: F.heavy };

export function OrdersScreen() {
  const nav = useNavigation<Nav>();
  const { isPro, account, setTab, advanceOrder, requests, reorder, setRequestWhatsapp, scenes } = useStore();
  const images = useJourneyImages(scenes);
  const toast = useToast();
  const { t } = useT();
  const tab = useTab();
  const { bottom, width, top } = useFrame();
  const items = useOrderItems();
  const live = items.filter((o) => isOnLivePage(o)).sort((a, b) => b.createdAt - a.createdAt);
  const past = items.filter((o) => !isLive(o.status));
  const [chosen, setChosen] = useState<string | null>(null);
  useWanted('commande', setChosen);
  // Décidé une fois par commande et par étape, au premier affichage de l'onglet : la scène ne se recharge jamais en cours de route.
  const decided = useRef(new Map<string, boolean>());
  const scrollRef = useRef<ScrollView>(null);
  const order = live.find((o) => o.id === chosen) ?? live[0];
  const scroll = { paddingBottom: TAB_BAR_SPACE + bottom + 16 };
  const visible = tab === 'orders';

  const header = (
    <TabHeader
      poster
      title={isPro ? t.orders.titleTopPro : t.orders.titleTop}
      accent={isPro ? t.orders.titleAccentPro : t.orders.titleAccent}
      right={
        <Pressable onPress={() => nav.navigate('History')} accessibilityRole="button" accessibilityLabel={t.orders.historyLabel(past.length, isPro)} style={styles.historyBtn}>
          <Ionicons name="time-outline" size={17} color={C.text} />
          <Text style={styles.historyText}>{t.orders.history}</Text>
        </Pressable>
      }
    />
  );

  const products = useMemo(() => (order ? cascadeOf(order.wares.map((w) => ({ src: srcUri(w.src), qty: w.qty })).filter((w) => !!w.src)) : []), [order]);

  if (!order) {
    if (isPro) {
      return (
        <ScrollView style={PAGE_SCROLL} contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
          <ProTrackingEmpty top={top} header={header} onBrowse={() => setTab('home')} />
        </ScrollView>
      );
    }
    return (
      <ScrollView style={PAGE_SCROLL} contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
        <Journey variant="mobile" width={width} stage="vide" transport="moto" images={images} fonts={FONTS} products={[]} title={t.orders.noneLive} header={header} play={false} topInset={top} fadeTo={C.bg} />
        <View style={styles.body}>
          <Text style={styles.lead}>{t.orders.noneLiveBody}</Text>
          <PrimaryButton label={t.orders.discover} onPress={() => setTab('home')} style={{ marginTop: 22, alignSelf: 'flex-start' }} />
        </View>
      </ScrollView>
    );
  }

  // Pros : un suivi à eux, sans scène ; l'équipe leur écrit sur WhatsApp, puis règle chaque étape.
  const request = isPro ? requests.find((r) => r.id === order.id) : undefined;
  if (request) {
    return (
      <ScrollView ref={scrollRef} style={PAGE_SCROLL} contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
        <ProTracking
          key={request.id}
          request={request}
          item={order}
          top={top}
          header={header}
          cards={live.length > 1 ? <LiveCards items={live} current={order.id} onSelect={setChosen} /> : null}
          onWhatsapp={async (v) => {
            const sent = await sendProContact(account?.id ?? '', request.number, v);
            if (sent) {
              setRequestWhatsapp(request.id, v);
              toast(t.orders.numberSaved);
            }
            return sent;
          }}
          onAgain={() => {
            reorder(request.lines);
            toast(t.orders.addedToRequest, { action: { label: t.orders.see, onPress: () => setTab('requests') } });
          }}
        />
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
        images={images}
        fonts={FONTS}
        products={products}
        overline={t.orders.orderRef(order.ref)}
        title={title}
        header={header}
        topInset={top}
        fadeTo={C.bg}
        times={order.times}
        play={play}
        onPlayed={() => markScenePlayed(sceneKey)}
      />
      <View style={styles.body}>
        {live.length > 1 && <LiveCards items={live} current={order.id} onSelect={setChosen} />}
        {!!order.message && <Text style={styles.lead}>{order.message}</Text>}
        {order.status === 'expediee' && f?.courier && <CourierBlock courier={f.courier} etaMin={f.etaMin} />}

        <Text style={styles.section}>{t.orders.inYourOrder}</Text>
      </View>
      <WareStrip order={order} padding={PAD} />
      <View style={styles.body}>
        <View style={styles.rule} />
        {order.lines.map((l) => (
          <View key={l.key} style={styles.line}>
            <Text style={styles.lineText}>{l.text}</Text>
            <Text style={styles.lineAmount}>{l.amount}</Text>
          </View>
        ))}
        <View style={[styles.line, styles.totalRow]}>
          <Text style={styles.totalLabel}>{t.orders.total}</Text>
          <Text style={styles.total}>{order.total}</Text>
        </View>
        <View style={styles.rule} />
        {order.facts.map(([k, v]) => (
          <View key={k} style={styles.line}>
            <Text style={styles.factKey}>{k}</Text>
            <Text style={styles.factVal}>{v}</Text>
          </View>
        ))}
        {!!order.note && <Text style={styles.message}>{t.orders.quote(order.note)}</Text>}
        {f?.canNote && !order.pro && !!account && (
          <CourierNote key={order.id} initial={f.courierNote ?? ''} editable={noteEditable} onSave={(text) => sendCourierNote(account?.id ?? '', order.ref, text)} />
        )}
        {TEST_TOOLS && isLive(order.status) && (
          <Pressable onPress={() => advanceOrder(order.id)} accessibilityRole="button" style={styles.testBtn}>
            <Text style={styles.testText}>{t.orders.testNext}</Text>
          </Pressable>
        )}
      </View>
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
  // La rangée va d'un bord de l'écran à l'autre : les cartes glissent sous les marges, sans coupure.
  cardsBleed: { marginHorizontal: -PAD },
  cards: { gap: 10, paddingBottom: 18, paddingHorizontal: PAD },
  cardMini: { width: 210, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: R.md, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  cardMiniOn: { borderColor: 'rgba(168,213,79,0.6)', backgroundColor: C.leafWash },
  thumb: { width: 46, height: 46 },
  cardRef: { color: C.text, fontFamily: F.heavy, fontSize: 14 },
  cardState: { color: C.textDim, fontFamily: F.medium, fontSize: 13 },
  body: { paddingHorizontal: PAD, paddingTop: 8 },
  lead: { color: C.text, fontFamily: F.semi, fontSize: 17, lineHeight: 25 },
  section: { marginTop: 34, color: C.textFaint, fontFamily: F.heavy, fontSize: 12, letterSpacing: 1.4 },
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
});
