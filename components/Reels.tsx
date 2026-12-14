import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, FlatList, NativeScrollEvent, NativeSyntheticEvent, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PrimaryButton } from './Buttons';
import { EmptyState } from './EmptyState';
import { PAGE_SCROLL } from './PageSwipe';
import { Comments } from './videos/Comments';
import { HalfSheet } from './videos/HalfSheet';
import { ReelItem } from './videos/ReelItem';
import { ProductList } from './videos/VideoProducts';
import { FILTERS, type TopicFilter } from './videos/VideoSearch';
import { sharedVideoId } from './videos/share';
import type { Nav } from '../lib/navigation';
import { keepVideoAhead } from '../lib/keepMedia';
import { play } from '../lib/sounds';
import { useStore } from '../lib/store';
import { C, F, V } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import type { TeamVideo } from '../lib/videos';

type Row = { kind: 'video'; id: string; video: TeamVideo } | { kind: 'end'; id: string };
type Open = { what: 'comments' | 'products'; id: string };

/** Hauteur réservée en bas à la barre de navigation, qui reste utilisable par-dessus. */
const BAR_SPACE = 72;

/** Vidéos dans l'ordre où on les a ouvertes : les nouvelles d'abord, puis celles déjà vues. */
function useFeed(topic: TopicFilter) {
  const { videos, watched } = useStore();
  // L'ordre est figé à l'ouverture : une vidéo ne change pas de place pendant qu'on la regarde.
  const order = useRef<string[]>([]);
  return useMemo<Row[]>(() => {
    const known = new Set(order.current);
    const fresh = videos.filter((v) => !known.has(v.id)).map((v) => v.id);
    order.current = [...order.current, ...fresh.filter((id) => !watched.includes(id)), ...fresh.filter((id) => watched.includes(id))];
    const byId = new Map(videos.filter((v) => topic === 'tout' || v.topic === topic).map((v) => [v.id, v]));
    const list: Row[] = order.current.flatMap((id) => {
      const video = byId.get(id);
      return video ? [{ kind: 'video' as const, id, video }] : [];
    });
    return list.length > 0 ? [...list, { kind: 'end', id: '__fin' }] : [];
    // L'ordre ne dépend que de la liste publiée, pas de ce qui est regardé entre-temps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos, topic]);
}

/** Mes commentaires et ceux affichés par l'équipe, sans compter deux fois un commentaire à moi. */
export function commentTotal(mine: { id: string }[] = [], others: { id: string }[] = []) {
  return new Set([...mine, ...others].map((c) => c.id)).size;
}

/**
 * Le fil des vidéos de l'équipe, plein écran, l'une sous l'autre. Ce n'est pas un fil sans fin :
 * la liste est celle de l'équipe, et elle se termine.
 */
export function Reels({ active, top, topic, jump, onAll }: {
  active: boolean;
  top: number;
  topic: TopicFilter;
  /** Vidéo choisie dans la recherche : on y va. `n` change à chaque choix. */
  jump: { id: string; n: number } | null;
  /** Retire le filtre. */
  onAll: () => void;
}) {
  const nav = useNavigation<Nav>();
  const { account, byId, videos, likes, comments, markWatched, toggleLike, addComment, removeComment } = useStore();
  const { width, bottom } = useFrame();
  const [height, setHeight] = useState(0);
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [open, setOpen] = useState<Open | null>(null);
  const [foreground, setForeground] = useState(true);
  const listRef = useRef<FlatList<Row>>(null);
  const rows = useFeed(topic);

  // La vidéo suivante est gardée d'avance sur le téléphone (lib/keepMedia.ts) : en 4G, elle démarre
  // sans attendre quand on glisse vers elle.
  useEffect(() => {
    if (!active) return;
    for (const i of [index, index + 1]) {
      const row = rows[i];
      if (row?.kind === 'video') keepVideoAhead(row.video.source);
    }
  }, [active, index, rows]);

  // Application en arrière-plan : la vidéo s'arrête.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);

  // Passer d'une vidéo à l'autre s'entend, sauf la première.
  const before = useRef(index);
  useEffect(() => {
    if (before.current === index) return;
    before.current = index;
    if (active) play('swipe');
  }, [index, active]);

  // Où aller dès que la liste est prête : lien partagé (une seule fois), puis choix de la recherche.
  const target = useRef<string | null>(sharedVideoId());
  const asked = useRef(0);
  const lastTopic = useRef(topic);
  // On rouvre la liste directement à la bonne vidéo. La faire défiler ne suffit pas : seules les
  // vidéos voisines existent dans la page, et l'aimantation du navigateur ramène à l'une d'elles.
  const [start, setStart] = useState({ index: 0, n: 0 });
  const goal = useRef<number | null>(null);
  const land = useCallback(() => {
    if (goal.current !== null) listRef.current?.scrollToOffset({ offset: goal.current, animated: false });
  }, []);
  useEffect(() => {
    if (jump && jump.n !== asked.current) {
      asked.current = jump.n;
      target.current = jump.id;
    }
    const filtered = lastTopic.current !== topic;
    lastTopic.current = topic;
    if (height <= 0 || (!target.current && !filtered)) return;
    const i = target.current ? rows.findIndex((r) => r.id === target.current) : 0;
    if (i < 0) return;
    target.current = null;
    before.current = i;
    setIndex(i);
    goal.current = i * height;
    setStart((s) => ({ index: i, n: s.n + 1 }));
  }, [rows, height, jump, topic]);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (height <= 0) return;
      const { y } = e.nativeEvent.contentOffset;
      if (goal.current !== null) {
        if (Math.abs(y - goal.current) > 2) return;
        goal.current = null;
      }
      setIndex(Math.max(0, Math.round(y / height)));
    },
    [height],
  );

  const productsOf = useCallback((v?: TeamVideo) => (v?.productIds ?? []).map((id) => byId[id]).filter(Boolean), [byId]);
  const onComments = useCallback((id: string) => setOpen({ what: 'comments', id }), []);
  const onProducts = useCallback(
    (id: string) => {
      const list = productsOf(videos.find((v) => v.id === id));
      if (list.length === 1) nav.navigate('Product', { id: list[0].id });
      else setOpen({ what: 'products', id });
    },
    [videos, productsOf, nav],
  );
  const close = useCallback(() => setOpen(null), []);
  const current = open ? videos.find((v) => v.id === open.id) : undefined;
  const label = FILTERS.find((f) => f.id === topic)?.label ?? '';
  const all = topic === 'tout';

  return (
    <View style={styles.root} onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
      {rows.length === 0 ? (
        <View style={{ paddingTop: top + 60 }}>
          <EmptyState
            title={all ? 'Aucune vidéo pour l’instant' : `Pas encore de vidéo dans ${label}`}
            body="Les vidéos publiées par notre équipe apparaîtront ici."
            {...(all ? null : { cta: 'Voir toutes les vidéos', onPress: onAll })}
          />
        </View>
      ) : height > 0 ? (
        <FlatList
          key={start.n}
          initialScrollIndex={start.index}
          ref={listRef}
          data={rows}
          keyExtractor={(r) => r.id}
          style={PAGE_SCROLL}
          pagingEnabled
          showsVerticalScrollIndicator={false}
          // Le doigt reprend la main tout de suite.
          onTouchStart={() => {
            goal.current = null;
          }}
          onContentSizeChange={land}
          scrollEventThrottle={16}
          onScroll={onScroll}
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          windowSize={3}
          accessibilityLabel="Vidéos de notre équipe"
          renderItem={({ item, index: i }) =>
            item.kind === 'video' ? (
              <ReelItem
                video={item.video}
                products={productsOf(item.video)}
                width={width}
                height={height}
                bottomSpace={bottom + BAR_SPACE}
                playing={active && foreground && i === index}
                small={open?.id === item.id}
                muted={muted}
                liked={likes.includes(item.id)}
                commentCount={commentTotal(comments[item.id], item.video.comments)}
                onMute={setMuted}
                onWatched={markWatched}
                onLike={toggleLike}
                onComments={onComments}
                onProducts={onProducts}
              />
            ) : (
              <View style={[styles.end, { width, height, paddingTop: top, paddingBottom: bottom + BAR_SPACE }]}>
                <Ionicons name="checkmark-done" size={36} color={V.sun} />
                <Text style={styles.endTitle} accessibilityRole="header">
                  Vous avez tout vu
                </Text>
                <Text style={styles.endText}>{all ? 'De nouvelles vidéos arrivent bientôt.' : `C’est tout pour ${label}. D’autres vidéos vous attendent.`}</Text>
                <PrimaryButton
                  label={all ? 'Revoir depuis le début' : 'Voir toutes les vidéos'}
                  icon={all ? 'refresh' : 'play'}
                  onPress={() => (all ? listRef.current?.scrollToOffset({ offset: 0, animated: true }) : onAll())}
                  style={{ marginTop: 24, alignSelf: 'stretch', backgroundColor: V.sun }}
                />
              </View>
            )
          }
        />
      ) : null}

      <HalfSheet visible={open?.what === 'comments' && !!current} onClose={close} title="Commentaires">
        {current && (
          <Comments
            list={comments[current.id] ?? []}
            others={current.comments}
            name={account?.name ?? ''}
            onAdd={(text) => addComment(current.id, text)}
            onRemove={(id) => removeComment(current.id, id)}
          />
        )}
      </HalfSheet>
      <HalfSheet visible={open?.what === 'products' && !!current} onClose={close} title="Dans cette vidéo">
        <ProductList
          products={productsOf(current)}
          onOpen={(id) => {
            close();
            nav.navigate('Product', { id });
          }}
        />
      </HalfSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V.night },
  end: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, backgroundColor: V.night },
  endTitle: { marginTop: 14, color: C.text, fontFamily: F.display, fontSize: 27, lineHeight: 33 },
  endText: { marginTop: 8, color: C.textDim, fontFamily: F.medium, fontSize: 15, lineHeight: 22, textAlign: 'center' },
});
