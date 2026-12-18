import React, { useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { RoundButton } from '../components/Buttons';
import { EmptyState } from '../components/EmptyState';
import { PAGE_SCROLL } from '../components/PageSwipe';
import { ProductCard } from '../components/ProductCard';
import { TabHeader } from '../components/TabHeader';
import { addedMessage, inCartLabel } from '../lib/format';
import type { Nav } from '../lib/navigation';
import { useStore } from '../lib/store';
import { C, PAD } from '../lib/theme';
import { useToast } from '../lib/toast';
import { useFrame } from '../lib/useFrame';
import { useT } from '../lib/i18n';

const GAP = 12;

export function FavoritesScreen() {
  const nav = useNavigation<Nav>();
  const { favorites, cart, byId, isPro, toggleFavorite, addStep, setTab } =
    useStore();
  /** Cette page est posée sur les onglets : on la referme avant d'en ouvrir un. */
  const leave = useCallback(
    (tab: 'home' | 'cart') => {
      setTab(tab);
      nav.popToTop();
    },
    [setTab, nav],
  );
  const toast = useToast();
  const { t } = useT();
  const { width, top, bottom } = useFrame();
  const cardW = Math.floor((width - PAD * 2 - GAP) / 2);

  const list = useMemo(() => favorites.map((id) => byId[id]).filter(Boolean), [favorites, byId]);

  const open = useCallback(
    (id: string, fly?: boolean) => nav.navigate('Product', fly ? { id, fly: true } : { id }),
    [nav],
  );

  const onFav = useCallback(
    (id: string) => {
      const added = toggleFavorite(id);
      if (!added) {
        toast(t.product.favRemoved, {
          icon: 'heart-dislike-outline',
          tint: C.textDim,
          action: { label: t.common.cancel, onPress: () => toggleFavorite(id) },
        });
      }
    },
    [toggleFavorite, toast, t],
  );

  const onAdd = useCallback(
    (id: string) => {
      // Plusieurs offres (avion, bateau) : le choix se fait sur la fiche du produit.
      // Particuliers, produit sans prix : la fiche l'explique ; rien n'est ajouté.
      if ((byId[id]?.offers?.length ?? 0) > 1 || (!isPro && byId[id]?.noPrice)) {
        open(id);
        return;
      }
      const added = addStep(id);
      if (!added) return;
      toast(addedMessage(added.product, added.qty, isPro), {
        image: added.product.image,
        action: {
          label: isPro ? t.product.seeRequest : t.product.seeCart,
          onPress: () => leave('cart'),
        },
      });
    },
    [addStep, byId, open, isPro, toast, leave, t],
  );

  const header = (
    <View>
      <TabHeader
        poster
        title={t.home.favoritesPage.title}
        accent={t.home.favoritesPage.accent}
        scene="favoris"
        subtitle={
          list.length > 0 ? t.home.favoritesPage.count(list.length) : undefined
        }
      />
      <View style={[styles.back, { top: top + 12 }]}>
        <RoundButton icon="close" label={t.home.favoritesPage.close} onPress={() => nav.goBack()} />
      </View>
    </View>
  );

  return (
    <FlatList
      data={list}
      style={PAGE_SCROLL}
      keyExtractor={(p) => p.id}
      numColumns={2}
      showsVerticalScrollIndicator={false}
      columnWrapperStyle={styles.column}
      contentContainerStyle={{ paddingBottom: bottom + 32, flexGrow: 1 }}
      ListHeaderComponent={<View style={{ marginBottom: -6 }}>{header}</View>}
      renderItem={({ item, index }) => (
        <ProductCard
          product={item}
          width={cardW}
          index={index}
          fav
          qty={cart[(item.offers?.length === 1 ? item.offers[0] : item).id] ?? 0}
          cartLabel={inCartLabel(item, cart)}
          onOpen={open}
          onToggleFav={onFav}
          onAdd={onAdd}
        />
      )}
      ListEmptyComponent={
        <View style={{ marginTop: 34 }}>
          <EmptyState
            title={t.home.noFavoritesTitle}
            body={t.home.favoritesPage.emptyBody}
            cta={isPro ? t.home.favoritesPage.browseCatalog : t.home.favoritesPage.browseStall}
            onPress={() => leave('home')}
            bare
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  column: { gap: GAP, paddingHorizontal: PAD, marginBottom: 2 },
  back: { position: 'absolute', right: PAD },
});
