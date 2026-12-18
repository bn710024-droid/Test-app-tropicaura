import React, { useEffect, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { KeepsOwnSwipes } from '../PageSwipe';
import { Pressable } from '../Tap';
import type { ProMedia } from '../../lib/pro';
import { C } from '../../lib/theme';
import { tNow } from '../../lib/i18n';

const THUMB_W = 88;
const THUMB_H = 64;
const pictureOf = (m: ProMedia) => (m.kind === 'photo' ? m.url : m.poster);

function FullVideo({ url, onClose }: { url: string; onClose: () => void }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
  });
  // Lecture une fois la vidéo à l'écran : avant, le navigateur l'ignore.
  useEffect(() => {
    const t = setTimeout(() => player.play(), 60);
    return () => clearTimeout(t);
  }, [player]);
  return (
    <View style={styles.full}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={tNow().pro.media.closeVideo} style={styles.close}>
        <Ionicons name="close" size={22} color={C.text} />
      </Pressable>
    </View>
  );
}

/** Grande photo (ou vidéo) de la fiche pro, en haut de l'écran. */
export function ProMediaHero({ media, height }: { media: ProMedia; height: number }) {
  const [playing, setPlaying] = useState(false);
  const src = pictureOf(media);
  return (
    <View style={[styles.hero, { height }]}>
      {!!src && <Image source={{ uri: src }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel={media.caption || tNow().pro.media.productPhoto} />}
      <LinearGradient colors={['rgba(8,10,6,0.6)', 'rgba(8,10,6,0)', 'rgba(11,14,9,0)', C.bg]} locations={[0, 0.28, 0.55, 1]} style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]} />
      {media.kind === 'video' && (
        <Pressable onPress={() => setPlaying(true)} accessibilityRole="button" accessibilityLabel={tNow().pro.media.play(media.caption || '')} style={styles.play}>
          <Ionicons name="play" size={30} color="#1D1503" style={{ marginStart: 4 }} />
        </Pressable>
      )}
      <Modal visible={playing} transparent animationType="fade" onRequestClose={() => setPlaying(false)} statusBarTranslucent>
        {playing && <FullVideo url={media.url} onClose={() => setPlaying(false)} />}
      </Modal>
    </View>
  );
}

/** Les autres photos et vidéos : un toucher les met en grand. */
export function ProFilmstrip({ media, index, onSelect }: { media: ProMedia[]; index: number; onSelect: (i: number) => void }) {
  if (media.length < 2) return null;
  return (
    <KeepsOwnSwipes style={styles.bleed}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {media.map((m, i) => {
          const on = i === index;
          const src = pictureOf(m);
          return (
            <Pressable key={`${i}-${m.url}`} onPress={() => onSelect(i)} accessibilityRole="button" accessibilityState={{ selected: on }} aria-pressed={on} accessibilityLabel={tNow().pro.media.item(m.kind === 'video', i + 1, media.length, m.caption || '')} style={[styles.thumb, on && styles.thumbOn]}>
              {!!src && <Image source={{ uri: src }} style={styles.thumbImg} resizeMode="cover" />}
              {m.kind === 'video' && <Ionicons name="play" size={20} color="#FFFFFF" style={styles.thumbPlay} />}
            </Pressable>
          );
        })}
      </ScrollView>
    </KeepsOwnSwipes>
  );
}

const styles = StyleSheet.create({
  hero: { position: 'absolute', top: 0, start: 0, end: 0, backgroundColor: C.raised },
  play: { position: 'absolute', start: '50%', top: '46%', width: 72, height: 72, marginStart: -36, marginTop: -36, borderRadius: 36, backgroundColor: C.star, alignItems: 'center', justifyContent: 'center' },
  full: { flex: 1, backgroundColor: 'rgba(0,0,0,0.96)' },
  close: { position: 'absolute', top: 40, end: 18, width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(8,10,6,0.7)', alignItems: 'center', justifyContent: 'center' },
  bleed: { marginHorizontal: -24, marginTop: 14 },
  strip: { gap: 8, paddingHorizontal: 24, paddingVertical: 4 },
  thumb: { width: THUMB_W, height: THUMB_H, borderRadius: 14, borderWidth: 2, borderColor: 'transparent', padding: 2, opacity: 0.75 },
  thumbOn: { borderColor: C.star, opacity: 1 },
  thumbImg: { width: '100%', height: '100%', borderRadius: 10, backgroundColor: C.raised },
  thumbPlay: { position: 'absolute', start: THUMB_W / 2 - 10, top: THUMB_H / 2 - 10 },
});
