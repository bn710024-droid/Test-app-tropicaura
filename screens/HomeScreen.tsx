import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, Text, View, type TextInput as RNTextInput } from 'react-native';
import { useCartDrop } from '../lib/cartDrop';
import { Pressable } from '../components/Tap';
import { TextInput } from '../components/Input';
import { useNavigation } from '@react-navigation/native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BrandLogo } from '../components/BrandLogo';
import { RoundButton } from '../components/Buttons';
import { EmptyState } from '../components/EmptyState';
import { Glow } from '../components/Glow';
import { DesktopHero } from '../components/DesktopHero';
import { WasPrice } from '../components/PromoBits';
import { PageScene } from '../components/PageScene';
import { SHELF_MEDALS } from '../lib/shelfMedals';
import { HomeHero, heroHeight } from '../components/HomeHero';
import { INCOTERM_SHORT, IncotermToggle } from '../components/IncotermToggle';
import { KeepsOwnSwipes, PAGE_SCROLL } from '../components/PageSwipe';
import { PressableScale } from '../components/PressableScale';
import { ProductCard } from '../components/ProductCard';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { FilterId, PRODUCT_BY_ID, Photo, Product } from '../lib/data';
import type { Shelf } from '../lib/catalog/build';
import { MissingProduct } from '../components/MissingProduct';
import {
  addedMessage,
  campaignActive,
  currentMonth,
  inCartLabel,
  isAllYear,
  isInSeason,
  normalize,
  priceText,
  proRulesText,
  unitTiny,
} from '../lib/format';
import type { Nav } from '../lib/navigation';
import { RATIO } from '../lib/ratios';
import { useStore } from '../lib/store';
import { C, F, PAD, R } from '../lib/theme';
import { useToast } from '../lib/toast';
import { useInbox } from '../lib/useInbox';
import { useFrame } from '../lib/useFrame';
import { tick } from '../lib/haptics';
import { useT } from '../lib/i18n';

const GAP = 12;
const LOGO_GAP = 10;
/** Hauteur du décor du Marché : de la barre du haut jusque sous les rayons. */
const SCENE_H = 400;

/** Photo de chaque rayon. « De saison » montre un produit réellement de saison ce mois-ci. */
const SEASON_PHOTO =
  ['kaki', 'abricot', 'radis', 'potimarron'].find((id) => isInSeason(PRODUCT_BY_ID[id])) ?? 'kaki';

const photo = (id: string) => ({ source: PRODUCT_BY_ID[id].image, ratio: RATIO[id] ?? 1 });

const FILTER_PHOTO: Record<string, { source: Photo; ratio: number }> = {
  tout: { source: require('../assets/categories/tout.webp'), ratio: 1.018 },
  saison: photo(SEASON_PHOTO),
  fruits: photo('pomme'),
  legumes: photo('brocoli'),
  agrumes: photo('orange'),
  rouges: photo('cerise'),
  exotiques: photo('kiwi'),
  seches: photo('mangue-sechee'),
  transformes: photo('baobab'),
  aromates: photo('basilic'),
};

const LEAF: Photo = require('../assets/decor/leaf.webp');

/**
 * Illustration d'un rayon : une photo publiée par l'équipe (adresse) passe en premier, puis le
 * produit d'illustration choisi dans la tour ; sans tour, l'illustration de l'application.
 */
function shelfPhoto(f: Shelf): { source: Photo; ratio: number } {
  if (f.image && !f.imageKey) return { source: f.image, ratio: 1 };
  // Rayon publié par la tour avec son produit d'illustration : celui que l'équipe a choisi.
  if (f.image && f.imageKey) return { source: f.image, ratio: RATIO[f.imageKey] ?? 1 };
  if (FILTER_PHOTO[f.id]) return FILTER_PHOTO[f.id];
  if (f.image) return { source: f.image, ratio: f.imageKey ? (RATIO[f.imageKey] ?? 1) : 1 };
  return { source: LEAF, ratio: 1 };
}

/** Médaillon du rayon ; une photo envoyée par l'équipe depuis la tour passe toujours en premier. */
const medalOf = (f: Shelf): Photo | undefined => (f.image && !f.imageKey ? undefined : SHELF_MEDALS[f.id]);

/** Taille d'affichage à « poids visuel » constant, quelle que soit la silhouette. */
function photoSize(ratio: number) {
  const w = Math.min(50, 38 * Math.sqrt(ratio));
  return { width: Math.round(w), height: Math.round(w / ratio) };
}

function SeasonCard({ product: p, onPress }: { product: Product; onPress: () => void }) {
  const { t } = useT();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t.home.seasonCard(`${p.name} ${p.variety}`, `${priceText(p)} ${unitTiny(p)}`)}
      style={styles.seasonCard}
    >
      <View style={styles.seasonArt}>
        <Glow color={p.tint} width={76} opacity={0.6} />
        <Image
          source={p.image}
          style={styles.seasonImage}
          contentFit="contain"
          accessible={false}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.seasonName} numberOfLines={1}>
          {p.name}
        </Text>
        <Text style={styles.seasonOrigin} numberOfLines={1}>
          {p.origin}
        </Text>
        {/* Sans prix : « Prix à compléter » en entier, sans unité (jamais coupé en « complét… »). */}
        {p.noPrice && (p.shownPrice ?? null) === null ? (
          <Text style={[styles.seasonPrice, styles.seasonMissing]} numberOfLines={1}>
            {priceText(p)}
          </Text>
        ) : (
          <Text style={styles.seasonPrice} numberOfLines={1}>
            {priceText(p)} <Text style={styles.seasonUnit}>{unitTiny(p)}</Text> <WasPrice product={p} />
          </Text>
        )}
      </View>
    </PressableScale>
  );
}

export function HomeScreen() {
  const nav = useNavigation<Nav>();
  const {
    favorites,
    cart,
    catalog,
    isPro,
    incoterm,
    setIncoterm,
    toggleFavorite,
    addStep,
    byId,
    rules,
    usesModes,
    campaigns,
    promotions,
    clientCurrency,
    shelves,
    setTab,
  } = useStore();
  const toast = useToast();
  const { t, fmt } = useT();
  const { drop } = useCartDrop();
  const { unread } = useInbox();
  const { width, height, top, bottom, desktop, page } = useFrame();
  const [filter, setFilter] = useState<FilterId>('tout');
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  // Recherche repliée en bouton rond : la photo du haut reste dégagée.
  const [searchOpen, setSearchOpen] = useState(false);
  const searchOpenedAt = useRef(0);
  const searchInput = useRef<RNTextInput>(null);

  const month = currentMonth();
  const monthName = fmt.date(new Date(2000, month - 1, 1), { month: 'long' });
  // Téléphone : deux colonnes. Ordinateur : autant de colonnes que la page en accueille.
  const gap = desktop ? 18 : GAP;
  const cols = desktop ? Math.max(3, Math.floor((width - PAD * 2 + gap) / (232 + gap))) : 2;
  const cardW = Math.floor((width - PAD * 2 - gap * (cols - 1)) / cols);
  const searching = query.trim().length > 0;

  // En saisie, la recherche prend toute la largeur : l'emplacement du logo se replie.
  const logoW = width < 350 ? 150 : 178;
  const searchWide = searchOpen || searchFocused || searching;
  const roomy = width >= 390;
  const logoOpen = useSharedValue(1);
  useEffect(() => {
    logoOpen.value = withTiming(searchWide ? 0 : 1, { duration: 200 });
  }, [searchWide, logoOpen]);
  const logoStyle = useAnimatedStyle(() => ({
    width: (logoW + LOGO_GAP) * logoOpen.value,
    opacity: logoOpen.value,
  }));

  // Produits de saison d'abord, puis le reste, dans l'ordre de l'étal.
  const stall = useMemo(
    () => [...catalog].sort((a, b) => Number(isInSeason(b)) - Number(isInSeason(a))),
    [catalog],
  );
  // Seuls les rayons qui ont des produits dans cet espace sont proposés.
  const filters = useMemo(
    () =>
      [
        ...shelves.slice(0, 1),
        { id: 'favoris', label: t.home.favorites, pro: false },
        // Rayon « En promo » : tant qu'un produit est remisé, jamais vide.
        ...(catalog.some((p) => p.promo) ? [{ id: 'promos', label: t.home.onSale, pro: false }] : []),
        ...shelves.slice(1),
      ].filter(
        (f) =>
          f.id === 'tout' ||
          f.id === 'favoris' ||
          f.id === 'promos' ||
          (f.id === 'saison'
            ? catalog.some((p) => isInSeason(p))
            : // Pas de familles de produits dans l'espace professionnel.
              !isPro && catalog.some((p) => p.category === f.id)),
      ),
    [catalog, isPro, shelves, t],
  );

  const list = useMemo(() => {
    const q = normalize(query);
    // Les favoris gardent l'ordre où le client les a choisis, le dernier d'abord.
    const from = filter === 'favoris' ? [...favorites].reverse().map((id) => byId[id]).filter(Boolean) : stall;
    return from.filter((p) => {
      if (filter === 'saison' && !isInSeason(p)) return false;
      if (filter === 'promos' && !p.promo) return false;
      if (!['tout', 'favoris', 'saison', 'promos'].includes(filter) && p.category !== filter) return false;
      if (!q) return true;
      return normalize(`${p.name} ${p.variety} ${p.origin}`).includes(q);
    });
  }, [stall, filter, query, favorites, byId]);

  // La recherche ne donne rien dans tout l'espace (pas seulement dans le rayon ouvert).
  const nowhere = useMemo(() => {
    const q = normalize(query);
    return !!q && !catalog.some((p) => normalize(`${p.name} ${p.variety} ${p.origin}`).includes(q));
  }, [catalog, query]);

  // Dernière promotion finie : son rayon n'existe plus, on revient à tout l'étal.
  useEffect(() => {
    if (filter === 'promos' && !catalog.some((p) => p.promo)) setFilter('tout');
  }, [filter, catalog]);
  const posters = useMemo(() => promotions.filter((p) => p.banner), [promotions]);
  const seasonal = useMemo(() => catalog.filter((p) => isInSeason(p) && !isAllYear(p)), [catalog]);

  // Annonces diffusées à la date courante : les éteintes ou périmées ne s'affichent pas.
  // … et seulement pour un produit visible dans l'espace du client (catalogue publié).
  const liveCampaigns = useMemo(
    () => campaigns.filter((c) => campaignActive(c) && (c.link === 'box' ? !!byId[c.key ?? ''] : c.id ? !!byId[c.id] : !!c.photo)),
    [campaigns, byId],
  );

  const hasHero = !desktop && liveCampaigns.length + posters.length > 0;
  const heroH = heroHeight(height, top);

  const open = useCallback(
    (id: string, fly?: boolean) => nav.navigate('Product', fly ? { id, fly: true } : { id }),
    [nav],
  );

  const onFav = useCallback(
    (id: string) => {
      const added = toggleFavorite(id);
      if (added) toast(t.product.favAdded, { icon: 'heart', tint: C.heart });
      // Dans le rayon Favoris, le produit disparaît aussitôt : on peut revenir en arrière.
      else if (filter === 'favoris') toast(t.product.favRemoved, { icon: 'heart-dislike-outline', tint: C.textDim, action: { label: t.common.cancel, onPress: () => toggleFavorite(id) } });
    },
    [toggleFavorite, toast, filter, t],
  );

  const onAdd = useCallback(
    (id: string, node?: View | null) => {
      // Plusieurs offres (avion, bateau) : le choix se fait sur la fiche du produit.
      // Particuliers, produit sans prix : la fiche l'explique ; rien n'est ajouté.
      if ((byId[id]?.offers?.length ?? 0) > 1 || (!isPro && byId[id]?.noPrice)) {
        open(id);
        return;
      }
      const added = addStep(id);
      if (!added) return;
      // Le produit tombe dans l'onglet du panier (vidéo de référence).
      drop(node ?? null, added.product.image);
      toast(addedMessage(added.product, added.qty, isPro), {
        image: added.product.image,
        action: {
          label: isPro ? t.product.seeRequest : t.product.seeCart,
          onPress: () => setTab('cart'),
        },
      });
    },
    [addStep, byId, open, isPro, toast, setTab, drop, t],
  );

  const activeFilter = filters.find((f) => f.id === filter) ?? shelves[0];
  const sectionTitle = searching
    ? t.home.results
    : filter === 'tout'
      ? isPro
        ? t.home.proCatalog
        : t.home.wholeStall
      : filter === 'saison'
        ? t.home.inSeasonIn(monthName)
        : filter === 'favoris'
          ? t.home.myFavorites
        : activeFilter.label;

  const searchField = (
    <KeepsOwnSwipes style={[styles.search, searchFocused && styles.searchFocused]}>
      <Ionicons name="search" size={19} color={C.textFaint} />
      <TextInput
        ref={searchInput}
        focusRing={false}
        value={query}
        onChangeText={setQuery}
        placeholder={
          roomy && searchWide
            ? t.home.searchLong
            : roomy || searchWide
              ? t.home.searchShort
              : t.common.search
        }
        placeholderTextColor={C.textFaint}
        style={styles.searchInput}
        returnKeyType="search"
        onFocus={() => setSearchFocused(true)}
        autoFocus={!desktop}
        onBlur={() => {
          // Ouverte juste après un changement d'onglet : la fin de l'animation reprend le curseur, on le rend.
          if (Date.now() - searchOpenedAt.current < 900) {
            searchInput.current?.focus();
            return;
          }
          setSearchFocused(false);
          setSearchOpen(false);
        }}
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={t.home.searchLabel}
      />
      {searching && (
        <Pressable
          scaleTo={0.85}
          onPress={() => setQuery('')}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t.home.clearSearch}
        >
          <Ionicons name="close-circle" size={21} color={C.textDim} />
        </Pressable>
      )}
    </KeepsOwnSwipes>
  );

  // Rangée des filtres : montée tout en haut sur téléphone (sous la recherche et le
  // panier) ; la mise en page « ordinateur » la conserve à sa place d'origine.
  const filtersList = (
    <KeepsOwnSwipes>
      <FlatList
        horizontal
        data={filters}
        keyExtractor={(f) => f.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        renderItem={({ item: f }) => {
          const on = f.id === filter;
          return (
            <Pressable
              scaleTo={0.93}
              onPress={() => {
                tick();
                setFilter(f.id);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.home.aisle(f.label)}
              style={({ pressed }) => [styles.filter, pressed && { opacity: 0.7 }]}
            >
              {f.id === 'favoris' ? (
                <View style={[styles.filterIcon, styles.heartIcon, on && styles.filterIconOn]}>
                  <Ionicons name={on || favorites.length > 0 ? 'heart' : 'heart-outline'} size={27} color={C.heart} />
                </View>
              ) : medalOf(f) ? (
                <View style={[styles.medal, on && (isPro ? styles.medalOnPro : styles.medalOn)]}>
                  <Image source={medalOf(f)} style={[styles.medalImage, !on && styles.medalOff]} contentFit="contain" accessible={false} />
                </View>
              ) : (
                <View style={[styles.filterIcon, on && styles.filterIconOn]}>
                  <Image
                    source={shelfPhoto(f).source}
                    style={photoSize(shelfPhoto(f).ratio)}
                    contentFit="contain"
                    accessible={false}
                  />
                </View>
              )}
              <Text style={[styles.filterLabel, on && styles.filterLabelOn]} numberOfLines={1}>
                {f.label}
              </Text>
            </Pressable>
          );
        }}
      />
    </KeepsOwnSwipes>
  );

  const header = (
    <View>
      {desktop ? (
        // Ordinateur : la marque, le panier et le compte sont dans la barre du haut.
        !searching && (
          <View style={[styles.hero, { marginTop: 26 }]}>
            <DesktopHero width={width - PAD * 2} onOpen={open} />
          </View>
        )
      ) : (
        <>
          {/* Annonces et promotions en grand, tout en haut ; sans elles, le décor du Marché. */}
          {!searching &&
            (hasHero ? (
              <KeepsOwnSwipes>
                <HomeHero
                  width={width}
                  height={heroH}
                  onOpen={open}
                  campaigns={liveCampaigns}
                  products={byId}
                  promos={posters}
                  currency={clientCurrency}
                  onPromo={(id) => nav.navigate('Promo', { id })}
                  onBox={(id) => nav.navigate('Box', { id })}
                />
              </KeepsOwnSwipes>
            ) : (
              <PageScene id="marche" height={top + SCENE_H} />
            ))}
          <View style={[styles.topBar, { paddingTop: top + 8 }, hasHero && !searching && styles.topBarOver]}>
            <Animated.View style={[styles.logoWrap, logoStyle]}>
              <BrandLogo width={logoW} />
            </Animated.View>
            {searchWide ? (
              searchField
            ) : (
              <>
                <View style={{ flex: 1 }} />
                <RoundButton
                  icon="search"
                  label={t.home.openSearch}
                  onPress={() => {
                    tick();
                    searchOpenedAt.current = Date.now();
                    setSearchOpen(true);
                  }}
                  size={48}
                  style={styles.glass}
                />
              </>
            )}
            <RoundButton
              icon="notifications-outline"
              label={t.home.notifications}
              badge={unread.length}
              badgeLabel={t.home.badge.unread}
              alert
              onPress={() => nav.navigate('Notifications')}
              size={48}
              style={styles.glass}
            />
          </View>

          {!searching && !hasHero && (
            <Text style={[styles.poster, isPro && { marginBottom: 14 }]} accessibilityRole="header">
              {t.home.poster}
            </Text>
          )}
          {filtersList}
        </>
      )}

      {isPro && !searching && (
        <View style={styles.proBar}>
          <View style={{ flex: 1 }}>
            <Text style={styles.proTitle}>{t.home.wholesaleTitle}</Text>
            <Text style={styles.proHelp}>{proRulesText(rules, usesModes)}</Text>
            <Text style={styles.proHelp}>
              {incoterm} : {INCOTERM_SHORT[incoterm].toLowerCase()}
            </Text>
          </View>
          <IncotermToggle value={incoterm} onChange={setIncoterm} />
        </View>
      )}

      {/* Ordinateur : les filtres restent sous la bannière, comme avant. */}
      {desktop && filtersList}

      {filter === 'tout' && !searching && seasonal.length > 0 && (
        <View>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {t.home.rightNow}
            </Text>
            <View style={styles.monthChip}>
              <Text style={styles.monthChipText}>{monthName}</Text>
            </View>
          </View>
          <KeepsOwnSwipes>
            <FlatList
              horizontal
              data={seasonal}
              keyExtractor={(p) => p.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.seasonList}
              renderItem={({ item }) => <SeasonCard product={item} onPress={() => open(item.id)} />}
            />
          </KeepsOwnSwipes>
        </View>
      )}

      <View style={[styles.sectionHead, { marginBottom: 2 }]}>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {sectionTitle}
        </Text>
        <Text style={styles.count}>
          {t.home.productCount(list.length)}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={list}
        style={PAGE_SCROLL}
        keyExtractor={(p) => p.id}
        numColumns={2}
        ListHeaderComponent={header}
        columnWrapperStyle={styles.column}
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + bottom + 16 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={8}
        renderItem={({ item, index }) => (
          <ProductCard
            product={item}
            width={cardW}
            index={index}
            fav={favorites.includes(item.id)}
            qty={cart[(item.offers?.length === 1 ? item.offers[0] : item).id] ?? 0}
            cartLabel={inCartLabel(item, cart)}
            onOpen={open}
            onToggleFav={onFav}
            onAdd={onAdd}
          />
        )}
        ListEmptyComponent={
          <View style={{ marginTop: 30 }}>
            <EmptyState
              title={filter === 'favoris' && !searching ? t.home.noFavoritesTitle : t.home.nothingNamed}
              body={
                searching
                  ? filter === 'tout'
                    ? t.home.noMatch(query.trim())
                    : t.home.noMatchInAisle(query.trim())
                  : filter === 'favoris'
                    ? t.home.favoritesHint
                    : t.home.emptyAisle
              }
              cta={t.home.seeWholeStall}
              onPress={() => {
                setQuery('');
                setFilter('tout');
              }}
            />
            {/* Rien dans TOUT le catalogue : le client peut nous dire ce qu'il cherche. */}
            {nowhere && <MissingProduct query={query.trim()} />}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAD,
  },
  // Posée sur l'affiche, qui commence tout en haut de l'écran.
  topBarOver: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2 },
  glass: { marginLeft: 10, backgroundColor: 'rgba(17,21,14,0.62)', borderColor: 'rgba(245,242,233,0.14)' },
  logoWrap: { height: 48, overflow: 'hidden' },

  hero: { paddingHorizontal: PAD, marginTop: 18 },
  proBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: PAD,
    marginTop: 14,
    padding: 14,
    borderRadius: R.lg,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  proTitle: { color: C.text, fontFamily: F.bold, fontSize: 14.5, lineHeight: 20 },
  proHelp: { marginTop: 2, color: C.textDim, fontFamily: F.medium, fontSize: 12.5, lineHeight: 18 },

  search: {
    flex: 1,
    minWidth: 0,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: R.pill,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  searchFocused: { borderColor: C.leaf, backgroundColor: 'rgba(255,255,255,0.08)' },
  searchInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    color: C.text,
    fontFamily: F.semi,
    fontSize: 16,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null),
  },

  // Même titre « affiche » que Mes commandes ; l'espace dessous laisse voir les étals.
  poster: {
    marginTop: 22,
    marginBottom: 62,
    paddingHorizontal: PAD,
    color: C.text,
    fontFamily: F.poster,
    fontSize: 40,
    lineHeight: 40,
    letterSpacing: -0.4,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowRadius: 24,
  },
  medal: { width: 62, height: 62, borderRadius: 31 },
  medalOn: { boxShadow: '0px 0px 0px 3px rgba(168,213,79,0.9), 0px 0px 22px rgba(168,213,79,0.55)' },
  medalOnPro: { boxShadow: '0px 0px 0px 3px rgba(245,195,68,0.9), 0px 0px 22px rgba(245,195,68,0.45)' },
  medalImage: { width: 62, height: 62 },
  medalOff: { opacity: 0.88 },
  filters: { paddingHorizontal: PAD - 6, paddingTop: 14, paddingBottom: 4 },
  filter: { width: 76, alignItems: 'center', gap: 8 },
  filterIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  // Même taille que les médaillons voisins.
  heartIcon: { width: 62, height: 62, borderRadius: 31, backgroundColor: 'rgba(24,18,15,0.86)', borderColor: 'rgba(196,152,66,0.75)' },
  filterIconOn: { backgroundColor: 'rgba(168,213,79,0.2)', borderColor: C.leaf, borderWidth: 2 },
  filterLabel: { color: '#E6E3D8', fontFamily: F.bold, fontSize: 12, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.95)', textShadowRadius: 6 },
  filterLabelOn: { color: C.text, fontFamily: F.heavy },

  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
    marginTop: 28,
  },
  sectionTitle: { color: C.text, fontFamily: F.display, fontSize: 22, lineHeight: 28 },
  count: { color: C.textFaint, fontFamily: F.semi, fontSize: 13 },
  monthChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.leafWash,
  },
  monthChipText: {
    color: C.leaf,
    fontFamily: F.bold,
    fontSize: 12.5,
    textTransform: 'capitalize',
  },

  seasonList: { paddingHorizontal: PAD, paddingTop: 14, gap: 12 },
  seasonCard: {
    width: 232,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    paddingRight: 14,
    borderRadius: R.lg,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  seasonArt: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' },
  seasonImage: { width: 64, height: 64 },
  seasonName: { color: C.text, fontFamily: F.bold, fontSize: 15.5, lineHeight: 20 },
  seasonOrigin: { marginTop: 1, color: C.textFaint, fontFamily: F.medium, fontSize: 12.5 },
  seasonPrice: {
    marginTop: 7,
    color: C.text,
    fontFamily: F.heavy,
    fontSize: 14.5,
    fontVariant: ['tabular-nums'],
  },
  seasonUnit: { color: C.textFaint, fontFamily: F.medium, fontSize: 12 },
  seasonMissing: { color: C.star, fontSize: 14 },

  column: { gap: GAP, paddingHorizontal: PAD, marginBottom: 2 },
});
