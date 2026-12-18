import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Pressable } from '../Tap';
import type { Product } from '../../lib/data';
import { C, F, R, V } from '../../lib/theme';
import { useT } from '../../lib/i18n';

/** Pastille posée sur la vidéo : le produit principal, et combien d'autres on y voit. */
export function ProductPill({ products, onOpen }: { products: Product[]; onOpen: () => void }) {
  const [first, ...more] = products;
  const { t } = useT();
  return (
    <Pressable
      onPress={onOpen}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityLabel={more.length ? t.videos.seeProducts(products.length) : t.videos.seeProduct(first.name)}
      style={styles.pill}
    >
      <Image source={first.image} style={styles.pillImage} contentFit="contain" accessible={false} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.pillName} numberOfLines={1}>
          {first.name}
        </Text>
        <Text style={styles.pillMore} numberOfLines={1}>
          {more.length ? t.videos.andMore(more.length) : first.origin}
        </Text>
      </View>
      <View style={styles.see}>
        <Text style={styles.seeText}>{t.videos.see}</Text>
      </View>
    </Pressable>
  );
}

/** « Dans cette vidéo » : chaque produit mène à sa fiche. */
export function ProductList({ products, onOpen }: { products: Product[]; onOpen: (id: string) => void }) {
  const { t } = useT();
  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      {products.map((p, i) => (
        <Pressable key={p.id} onPress={() => onOpen(p.id)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={t.videos.seeProduct(p.name)} style={[styles.row, i > 0 && styles.rowLine]}>
          <View style={styles.rowArt}>
            <Image source={p.image} style={styles.rowImage} contentFit="contain" accessible={false} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.rowName} numberOfLines={1}>
              {p.name}
            </Text>
            <Text style={styles.rowOrigin} numberOfLines={1}>
              {p.origin}
            </Text>
          </View>
          <View style={styles.see}>
            <Text style={styles.seeText}>{t.videos.see}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  pill: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 10,
    paddingRight: 9,
    borderRadius: 18,
    backgroundColor: 'rgba(24,17,10,0.74)',
    borderWidth: 1,
    borderColor: 'rgba(255,226,190,0.2)',
  },
  pillImage: { width: 44, height: 44 },
  pillName: { color: C.text, fontFamily: F.heavy, fontSize: 15, lineHeight: 20 },
  pillMore: { color: 'rgba(245,242,233,0.78)', fontFamily: F.medium, fontSize: 12.5, lineHeight: 16 },
  see: { height: 42, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, borderRadius: R.pill, backgroundColor: V.sun },
  seeText: { color: V.onSun, fontFamily: F.heavy, fontSize: 14.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 92 },
  rowLine: { borderTopWidth: 1, borderTopColor: V.line },
  rowArt: { width: 72, height: 72, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  rowImage: { width: 60, height: 60 },
  rowName: { color: C.text, fontFamily: F.bold, fontSize: 16.5, lineHeight: 22 },
  rowOrigin: { color: C.textDim, fontFamily: F.medium, fontSize: 13.5, lineHeight: 18 },
});
