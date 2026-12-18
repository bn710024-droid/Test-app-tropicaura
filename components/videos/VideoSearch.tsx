import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { TextInput } from '../Input';
import { useSheetSound } from '../Sheet';
import { Pressable } from '../Tap';
import { normalize } from '../../lib/format';
import { tick } from '../../lib/haptics';
import { C, F, MAX_WIDTH, R, V } from '../../lib/theme';
import { useFrame } from '../../lib/useFrame';
import { tNow, useT } from '../../lib/i18n';
import { TOPICS, type TeamVideo, type Topic, mediaSource } from '../../lib/videos';

export type TopicFilter = Topic | 'tout';
/** « Tout », puis les catégories ; les noms suivent la langue affichée. */
const ALL = {
  id: 'tout' as const,
  get label() {
    return tNow().videos.all;
  },
};
export const FILTERS: { id: TopicFilter; label: string }[] = [ALL, ...TOPICS];
const GAP = 10;

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`;

/** Recherche de l'espace vidéo : les catégories, un mot, et les vidéos trouvées. En toucher une la lance. */
export function VideoSearch({
  visible,
  onClose,
  videos,
  topic,
  onTopic,
  productName,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  videos: TeamVideo[];
  topic: TopicFilter;
  onTopic: (t: TopicFilter) => void;
  productName: (id: string) => string;
  onPick: (id: string) => void;
}) {
  const { top, bottom, width } = useFrame();
  const { t } = useT();
  const [query, setQuery] = useState('');
  useSheetSound(visible);
  const found = useMemo(() => {
    const q = normalize(query.trim());
    return videos.filter(
      (v) =>
        (topic === 'tout' || v.topic === topic) &&
        (!q || normalize([v.title, v.description, ...(v.productIds ?? []).map(productName)].join(' ')).includes(q)),
    );
  }, [videos, topic, query, productName]);
  const cardW = Math.floor((Math.min(width, MAX_WIDTH) - 40 - GAP) / 2);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Animated.View entering={FadeIn.duration(180)} style={[styles.page, { paddingTop: top + 10 }]}>
          <View style={styles.bar}>
            <View style={styles.field}>
              <Ionicons name="search" size={19} color={C.textFaint} />
              <TextInput
                focusRing={false}
                value={query}
                onChangeText={setQuery}
                placeholder={t.videos.searchPlaceholder}
                placeholderTextColor={C.textFaint}
                style={styles.input}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                accessibilityLabel={t.videos.searchLabel}
              />
              {!!query && (
                <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel={t.videos.clearSearch}>
                  <Ionicons name="close-circle" size={21} color={C.textDim} />
                </Pressable>
              )}
            </View>
            <Pressable onPress={onClose} scaleTo={0.94} accessibilityRole="button" accessibilityLabel={t.videos.closeSearch} style={styles.close}>
              <Ionicons name="close" size={25} color={C.text} />
            </Pressable>
          </View>
          <View style={styles.filters} accessibilityRole="radiogroup" accessibilityLabel={t.videos.category}>
            {FILTERS.map((f) => {
              const on = f.id === topic;
              return (
                <Pressable
                  key={f.id}
                  onPress={() => {
                    tick();
                    onTopic(f.id);
                  }}
                  scaleTo={0.94}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  aria-checked={on}
                  style={[styles.filter, on && styles.filterOn]}
                >
                  <Text style={[styles.filterText, on && styles.filterTextOn]} numberOfLines={1}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.grid, { paddingBottom: bottom + 24 }]}>
            {found.length === 0 && (
              <View style={styles.none}>
                <Ionicons name="film-outline" size={34} color={V.sun} />
                <Text style={styles.noneTitle}>{t.videos.noneHere}</Text>
                <Text style={styles.noneText}>{query ? t.videos.tryOther : t.videos.nextSoon}</Text>
              </View>
            )}
            {found.map((v) => (
              <Pressable key={v.id} onPress={() => onPick(v.id)} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={t.videos.play(v.title)} style={{ width: cardW }}>
                <View style={[styles.poster, { height: Math.round(cardW * 1.45) }]}>
                  <Image source={mediaSource(v.poster)} style={StyleSheet.absoluteFill} contentFit="cover" transition={160} accessible={false} />
                  <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.72)']} style={styles.shade} />
                  {v.durationSec > 0 && <Text style={styles.time}>{clock(v.durationSec)}</Text>}
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {v.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
  page: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, backgroundColor: V.night },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 20, paddingRight: 8 },
  field: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, borderRadius: R.pill, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: V.line },
  input: { flex: 1, minWidth: 0, height: '100%', color: C.text, fontFamily: F.semi, fontSize: 16, outlineStyle: 'none' } as object,
  close: { width: 46, height: 48, alignItems: 'center', justifyContent: 'center' },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 16 },
  filter: { flexGrow: 1, height: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderRadius: R.pill, borderWidth: 1, borderColor: V.line, backgroundColor: 'rgba(255,255,255,0.05)' },
  filterOn: { backgroundColor: V.sun, borderColor: V.sun },
  filterText: { color: C.text, fontFamily: F.bold, fontSize: 14 },
  filterTextOn: { color: V.onSun, fontFamily: F.heavy },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 18, paddingHorizontal: 20 },
  poster: { borderRadius: 18, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.06)' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 64 },
  time: { position: 'absolute', right: 11, bottom: 9, color: C.text, fontFamily: F.bold, fontSize: 12.5, fontVariant: ['tabular-nums'] },
  cardTitle: { marginTop: 8, color: C.text, fontFamily: F.bold, fontSize: 14.5, lineHeight: 19 },
  none: { width: '100%', alignItems: 'center', paddingTop: 70 },
  noneTitle: { marginTop: 12, color: C.text, fontFamily: F.bold, fontSize: 17 },
  noneText: { marginTop: 4, color: C.textDim, fontFamily: F.medium, fontSize: 14.5 },
});
