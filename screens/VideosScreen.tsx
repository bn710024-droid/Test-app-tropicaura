import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { PhotoPosts } from '../components/PhotoPosts';
import { Reels } from '../components/Reels';
import { Pressable } from '../components/Tap';
import { FILTERS, VideoSearch, type TopicFilter } from '../components/videos/VideoSearch';
import { opensVideos } from '../components/videos/share';
import { tick } from '../lib/haptics';
import { useStore, useTab } from '../lib/store';
import { C, F, R, V } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import { useWanted } from '../lib/wanted';
import { useT } from '../lib/i18n';

type Kind = 'videos' | 'photos';

/** Onglet Vidéos : le fil plein écran, les photos de l'équipe à côté, et la recherche par catégorie. */
export function VideosScreen() {
  const { videos, posts, byId, setTab } = useStore();
  const tab = useTab();
  const focused = useIsFocused();
  const { top } = useFrame();
  const { t } = useT();
  const [kind, setKind] = useState<Kind>('videos');
  const [topic, setTopic] = useState<TopicFilter>('tout');
  const [searching, setSearching] = useState(false);
  const [jump, setJump] = useState<{ id: string; n: number } | null>(null);
  const photos = kind === 'photos' && posts.length > 0;
  const kinds: Kind[] = posts.length > 0 ? ['videos', 'photos'] : ['videos'];
  const topicLabel = FILTERS.find((f) => f.id === topic)?.label;

  // Lien d'une vidéo partagée : l'application s'ouvre sur cet onglet, une seule fois.
  useEffect(() => {
    if (opensVideos()) setTab('videos');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Notification d'une vidéo ou d'une photo : on l'ouvre, quel que soit le filtre laissé avant.
  useWanted('video', (id) => {
    setKind('videos');
    setTopic('tout');
    setJump((j) => ({ id, n: (j?.n ?? 0) + 1 }));
  });
  useWanted('photo', () => setKind('photos'));

  const productName = useCallback((id: string) => byId[id]?.name ?? '', [byId]);
  const all = useCallback(() => {
    tick();
    setTopic('tout');
  }, []);

  return (
    <View style={styles.root}>
      {photos ? (
        <PhotoPosts top={top + 72} />
      ) : (
        <Reels active={tab === 'videos' && focused && !searching} top={top + 56} topic={topic} jump={jump} onAll={() => setTopic('tout')} />
      )}
      <LinearGradient colors={photos ? [C.bg, 'rgba(11,14,9,0)'] : ['rgba(12,8,4,0.6)', 'rgba(12,8,4,0)']} style={[styles.shade, { height: top + (photos ? 76 : 104) }]} />
      <View style={[styles.bar, { top: top + 4 }]}>
        <View style={styles.side}>
          {topic !== 'tout' && !photos && (
            <Pressable onPress={all} hitSlop={6} scaleTo={0.94} accessibilityRole="button" accessibilityLabel={t.videos.removeFilter(topicLabel ?? '')} style={styles.topic}>
              <Text style={styles.topicText}>{topicLabel}</Text>
              <Ionicons name="close" size={15} color={V.onSun} />
            </Pressable>
          )}
        </View>
        <View style={styles.kinds} accessibilityRole="tablist">
          {kinds.map((k) => {
            const on = (photos ? 'photos' : 'videos') === k;
            return (
              <Pressable
                key={k}
                onPress={() => {
                  if (on) return;
                  tick();
                  setKind(k);
                }}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                aria-selected={on}
                accessibilityLabel={k === 'videos' ? t.videos.feedLabel : t.videos.photos}
                style={styles.kind}
              >
                <Text style={[styles.kindText, !on && styles.kindOff]}>{k === 'videos' ? t.videos.videos : t.videos.photos}</Text>
                <View style={[styles.line, !on && { opacity: 0 }]} />
              </Pressable>
            );
          })}
        </View>
        <View style={[styles.side, { alignItems: 'flex-end' }]}>
          {!photos && videos.length > 0 && (
            <Pressable onPress={() => setSearching(true)} scaleTo={0.88} accessibilityRole="button" accessibilityLabel={t.videos.searchAndFilter} style={styles.search}>
              <Ionicons name="search" size={25} color={C.text} />
            </Pressable>
          )}
        </View>
      </View>
      <VideoSearch
        visible={searching}
        onClose={() => setSearching(false)}
        videos={videos}
        topic={topic}
        onTopic={setTopic}
        productName={productName}
        onPick={(id) => {
          setJump((j) => ({ id, n: (j?.n ?? 0) + 1 }));
          setSearching(false);
        }}
      />
    </View>
  );
}

const glow = { textShadow: '0 1px 8px rgba(0,0,0,0.45)' } as object;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: V.night },
  shade: { position: 'absolute', top: 0, left: 0, right: 0, pointerEvents: 'none' },
  bar: { position: 'absolute', left: 14, right: 10, height: 48, flexDirection: 'row', alignItems: 'center', pointerEvents: 'box-none' },
  side: { flex: 1, alignItems: 'flex-start', pointerEvents: 'box-none' },
  topic: { height: 36, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 12, paddingRight: 8, borderRadius: R.pill, backgroundColor: V.sun },
  topicText: { color: V.onSun, fontFamily: F.heavy, fontSize: 13 },
  kinds: { flexDirection: 'row', gap: 6 },
  kind: { height: 48, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  kindText: { color: C.text, fontFamily: F.heavy, fontSize: 17, lineHeight: 23, ...glow },
  kindOff: { color: 'rgba(245,242,233,0.72)', fontFamily: F.bold },
  line: { marginTop: 3, height: 3, width: 26, borderRadius: 2, backgroundColor: V.sun },
  search: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
