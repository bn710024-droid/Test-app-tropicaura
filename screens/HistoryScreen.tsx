import React, { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Backdrop } from '../components/Backdrop';
import { RoundButton } from '../components/Buttons';
import { WareStrip } from '../components/suivi/WareStrip';
import { Pressable } from '../components/Tap';
import type { Nav } from '../lib/navigation';
import { useStore } from '../lib/store';
import { useToast } from '../lib/toast';
import { useOrderItems, type OrderItem } from '../lib/suivi/items';
import { isLive } from '../lib/suivi/model';
import { C, F, PAD, R } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import { localeNow, useT } from '../lib/i18n';

/**
 * Historique (§ 2.1) : une commande livrée ou annulée par bloc, la plus récente en premier, 20 par
 * page (« Voir plus »). Sous l'en-tête, ses produits en rangée qui glisse de côté, comme dans
 * « Dans votre commande ». Aucune barre d'étapes ici.
 */

const PAGE = 20;
const day = (ms: number) => new Date(ms).toLocaleDateString(localeNow(), { day: 'numeric', month: 'short' });

function Row({ o, onAgain }: { o: OrderItem; onAgain: () => void }) {
  const { t } = useT();
  const cancelled = o.status === 'annulee';
  return (
    <View testID="history-row" style={styles.block}>
    <View style={styles.row}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 8 }}>
          {/* « Commande » au-dessus, le numéro sur une ligne : il ne se coupe jamais en deux. */}
          <Text style={styles.refOver}>{t.orders.orderOver}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 8 }}>
          <Text style={styles.ref} numberOfLines={1}>
            {o.ref}
          </Text>
          {cancelled && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{t.orders.cancelled}</Text>
            </View>
          )}
        </View>
        <Text style={styles.meta}>
          {day(o.createdAt)} · {o.total}
        </Text>
      </View>
      {o.canReorder && (
        <Pressable onPress={onAgain} accessibilityRole="button" accessibilityLabel={t.orders.reorderLabel(o.ref)} style={styles.again}>
          <Ionicons name="refresh" size={15} color={C.text} />
          <Text style={styles.againText}>{t.orders.reorder}</Text>
        </Pressable>
      )}
    </View>
    {o.wares.length > 0 && <WareStrip order={o} size={64} padding={PAD} style={[styles.strip, cancelled && { opacity: 0.5 }]} />}
    </View>
  );
}

export function HistoryScreen() {
  const nav = useNavigation<Nav>();
  const { isPro, reorder, setTab } = useStore();
  const toast = useToast();
  const { t } = useT();
  const { top, bottom } = useFrame();
  const past = useOrderItems()
    .filter((o) => !isLive(o.status))
    .sort((a, b) => b.createdAt - a.createdAt);
  const [shown, setShown] = useState(PAGE);

  return (
    <View style={styles.root}>
      <Backdrop />
      <View style={[styles.header, { paddingTop: top + 4 }]}>
        <RoundButton icon="chevron-back" label={t.common.back} onPress={() => nav.goBack()} />
        <Text style={styles.headerTitle} accessibilityRole="header">
          {t.orders.historyTitle}
        </Text>
        <View style={{ width: 46 }} />
      </View>
      <FlatList
        data={past.slice(0, shown)}
        keyExtractor={(o) => o.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: bottom + 24, flexGrow: 1 }}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        renderItem={({ item }) => (
          <Row
            o={item}
            onAgain={() => {
              reorder(item.lineSet);
              toast(isPro ? t.orders.addedToRequest : t.orders.addedToCart, {
                action: {
                  label: t.orders.see,
                  onPress: () => {
                    setTab('cart');
                    nav.goBack();
                  },
                },
              });
            }}
          />
        )}
        ListEmptyComponent={<Text style={styles.empty}>{t.orders.historyEmpty}</Text>}
        ListFooterComponent={
          shown < past.length ? (
            <Pressable onPress={() => setShown((n) => n + PAGE)} accessibilityRole="button" style={styles.more}>
              <Text style={styles.moreText}>{t.orders.seeMore(past.length - shown)}</Text>
            </Pressable>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: PAD, paddingBottom: 14 },
  headerTitle: { color: C.text, fontFamily: F.poster, fontSize: 30, letterSpacing: -0.3 },
  block: { paddingVertical: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  // La rangée de produits va d'un bord de l'écran à l'autre : elle glisse sous les marges.
  strip: { marginHorizontal: -PAD },
  refOver: { color: C.textFaint, fontFamily: F.bold, fontSize: 11, letterSpacing: 0.8 },
  ref: { flexShrink: 1, color: C.text, fontFamily: F.heavy, fontSize: 15 },
  meta: { marginTop: 2, color: C.textFaint, fontFamily: F.medium, fontSize: 13.5 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.09)' },
  badgeText: { color: C.textDim, fontFamily: F.bold, fontSize: 11.5 },
  again: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 38, paddingHorizontal: 12, borderRadius: R.pill, borderWidth: 1, borderColor: C.lineStrong },
  againText: { color: C.text, fontFamily: F.bold, fontSize: 13 },
  sep: { height: 1, backgroundColor: C.line },
  empty: { marginTop: 40, textAlign: 'center', color: C.textDim, fontFamily: F.medium, fontSize: 15 },
  more: { alignSelf: 'center', marginTop: 16, paddingHorizontal: 18, paddingVertical: 12, borderRadius: R.pill, backgroundColor: C.surface },
  moreText: { color: C.text, fontFamily: F.bold, fontSize: 14 },
});
