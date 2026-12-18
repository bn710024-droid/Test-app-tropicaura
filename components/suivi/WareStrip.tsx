import React from 'react';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { KeepsOwnSwipes } from '../PageSwipe';
import type { OrderItem } from '../../lib/suivi/items';
import { C, F } from '../../lib/theme';
import { tNow } from '../../lib/i18n';

/**
 * Produits d'une commande en rangée qui glisse de côté : photos détourées, sans cadre, quantité
 * dessous. Le glissement appartient à la rangée : il ne fait jamais changer de page.
 */
export function WareStrip({ order, size = 84, padding, style }: { order: OrderItem; size?: number; padding: number; style?: StyleProp<ViewStyle> }) {
  return (
    <KeepsOwnSwipes style={style}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: padding, gap: Math.round(size * 0.2) }]} accessibilityLabel={tNow().orders.ui.wares}>
        {order.wares.map((w, i) => (
          <View key={w.key} style={{ width: size + 4, alignItems: 'center' }}>
            <Image source={w.src as number} style={{ width: size, height: size }} contentFit="contain" accessible={false} />
            <Text style={[styles.qty, { fontSize: size < 70 ? 12 : 13 }]} numberOfLines={1}>
              {order.lines[i]?.text.split(' · ')[0] ?? `×${w.qty}`}
            </Text>
          </View>
        ))}
      </ScrollView>
    </KeepsOwnSwipes>
  );
}

const styles = StyleSheet.create({
  row: { paddingTop: 14, paddingBottom: 6 },
  qty: { marginTop: 6, color: C.textDim, fontFamily: F.bold, fontVariant: ['tabular-nums'] },
});
