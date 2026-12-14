import React, { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, GestureResponderEvent, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { VIDEO_PART } from './HalfSheet';
import { PlayerStatus, ReelPlayer } from './ReelPlayer';
import { ProductPill } from './VideoProducts';
import { shareVideo } from './share';
import { Pressable } from '../Tap';
import { WATCHED_AFTER_SEC } from '../../lib/config';
import type { Product } from '../../lib/data';
import { thump, tick } from '../../lib/haptics';
import { play } from '../../lib/sounds';
import { spring } from '../../lib/spring';
import { C, F, R, V } from '../../lib/theme';
import { TeamVideo, mediaSource } from '../../lib/videos';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const LEAF = require('../../assets/decor/leaf.webp');
/** Deux touchers plus rapprochés que cela : un J'aime. La pause attend ce délai, pour ne jamais couper la vidéo. */
const DOUBLE_TAP_MS = 300;

function Action({ icon, label, a11y, tint = C.text, selected, bump = 0, onPress }: {
  icon: IconName;
  label?: string;
  a11y: string;
  tint?: string;
  selected?: boolean;
  /** Change à chaque fois que l'icône doit « sauter » (J'aime). */
  bump?: number;
  onPress: () => void;
}) {
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pop.value = withSequence(withTiming(1.35, { duration: 110 }), spring(1, { damping: 8, stiffness: 240 }));
  }, [bump, pop]);
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Pressable onPress={onPress} scaleTo={0.84} accessibilityRole="button" accessibilityLabel={a11y} accessibilityState={selected === undefined ? undefined : { selected }} aria-pressed={selected} style={styles.action}>
      <Animated.View style={[styles.glyph, iconStyle]}>
        <Ionicons name={icon} size={31} color={tint} />
      </Animated.View>
      {!!label && <Text style={styles.actionLabel}>{label}</Text>}
    </Pressable>
  );
}

type Props = {
  video: TeamVideo;
  products: Product[];
  width: number;
  height: number;
  bottomSpace: number;
  /** Cette vidéo est à l'écran et l'onglet est ouvert : elle peut jouer. */
  playing: boolean;
  /** Une fenêtre (commentaires, produits) occupe le bas : la vidéo se range au-dessus. */
  small: boolean;
  muted: boolean;
  liked: boolean;
  commentCount: number;
  onMute: (muted: boolean) => void;
  onWatched: (id: string) => void;
  onLike: (id: string) => void;
  onComments: (id: string) => void;
  onProducts: (id: string) => void;
};

/** Une vidéo plein écran : le nom, le titre et le produit en bas à gauche, quatre gestes à droite. */
export const ReelItem = memo(function ReelItem({ video, products, width, height, bottomSpace, playing, small, muted, liked, commentCount, onMute, onWatched, onLike, onComments, onProducts }: Props) {
  const [paused, setPaused] = useState(false);
  const [status, setStatus] = useState<PlayerStatus>('loading');
  const [firstFrame, setFirstFrame] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [likeBump, setLikeBump] = useState(0);
  const [long, setLong] = useState(false);
  const progress = useSharedValue(0);
  const burst = useSharedValue(0);
  const shrink = useSharedValue(0);
  const lastTap = useRef(0);
  const pausing = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepPlaying = useCallback(() => {
    if (pausing.current) clearTimeout(pausing.current);
    pausing.current = null;
  }, []);
  useEffect(() => keepPlaying, [keepPlaying]);

  // En quittant la vidéo, tout revient à zéro : elle repartira du début, sans pause oubliée.
  useEffect(() => {
    if (playing) return;
    keepPlaying();
    setPaused(false);
    setStatus('loading');
    setFirstFrame(false);
    setLong(false);
    progress.value = 0;
  }, [playing, progress, keepPlaying]);
  useEffect(() => {
    shrink.value = withTiming(small ? 1 : 0, { duration: 280, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  }, [small, shrink]);

  const threshold = Math.min(WATCHED_AFTER_SEC, Math.max(1, video.durationSec - 0.5));
  const onTime = useCallback(
    (current: number, duration: number) => {
      if (duration > 0) progress.value = withTiming(Math.min(1, current / duration), { duration: current < 0.3 ? 0 : 250, easing: Easing.linear });
      // « Regardée » : quelques secondes de lecture réelle, pas un simple passage.
      if (current >= threshold) onWatched(video.id);
    },
    [progress, threshold, onWatched, video.id],
  );
  const onBlocked = useCallback(() => onMute(true), [onMute]);

  const like = (on = !liked) => {
    if (on) {
      thump();
      play('pop');
      burst.value = 0;
      burst.value = withSequence(spring(1, { damping: 9, stiffness: 220 }), withDelay(280, withTiming(0, { duration: 240 })));
    } else tick('close');
    setLikeBump((n) => n + 1);
    if (on !== liked) onLike(video.id);
  };

  // Un toucher : pause ou lecture (le premier donne le son). Deux touchers, ou plus : J'aime, la vidéo continue.
  const tap = (e: GestureResponderEvent) => {
    if (status === 'error') return;
    // L'heure du toucher, pas celle de son traitement : un téléphone lent compte juste aussi.
    const now = e.timeStamp || Date.now();
    const again = now - lastTap.current < DOUBLE_TAP_MS;
    lastTap.current = now;
    keepPlaying();
    if (again) {
      // Téléphone lent : la pause du premier toucher est peut-être déjà partie, on la lève.
      setPaused(false);
      like(true);
    } else if (paused) setPaused(false);
    else if (muted) onMute(false);
    else pausing.current = setTimeout(() => setPaused(true), DOUBLE_TAP_MS);
  };

  const frame = useAnimatedStyle(() => ({ height: height * (1 - shrink.value * (1 - VIDEO_PART)) }));
  const barStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));
  const burstStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, burst.value * 1.5), transform: [{ scale: 0.4 + burst.value * 0.8 }] }));
  const poster = mediaSource(video.poster);
  // Sur une ligne, « plus » montre la suite.
  const cut = video.description.length > 40;

  return (
    <View style={{ width, height, backgroundColor: V.night, overflow: 'hidden' }}>
      <Animated.View style={[styles.frame, frame]}>
        {!firstFrame && <Image source={poster} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />}
        {playing && status !== 'error' && (
          <ReelPlayer key={attempt} video={video} muted={muted} paused={paused} onStatus={setStatus} onFirstFrame={() => setFirstFrame(true)} onTime={onTime} onBlocked={onBlocked} />
        )}
        {/* Toute la vidéo est le bouton lecture / pause. */}
        <Pressable feedback="none" onPress={tap} accessibilityRole="button" accessibilityLabel={`${paused ? 'Lire' : 'Mettre en pause'} la vidéo : ${video.title}`} style={StyleSheet.absoluteFill} />
        <View style={[styles.center, styles.untouchable]}>
          {playing && status === 'loading' && !firstFrame && <ActivityIndicator size="large" color={V.sun} />}
          {paused && status !== 'error' && <Ionicons name="play" size={76} color="rgba(255,255,255,0.82)" />}
        </View>
        <View style={[styles.center, styles.untouchable]}>
          <Animated.View style={burstStyle}>
            <Ionicons name="heart" size={112} color={C.heart} />
          </Animated.View>
        </View>
        {status === 'error' && (
          <View style={styles.center}>
            <View style={styles.errorBox} accessibilityRole="alert">
              <Text style={styles.errorTitle}>Lecture impossible</Text>
              <Text style={styles.errorText}>La vidéo ne s’est pas chargée. Vérifiez votre connexion, puis réessayez.</Text>
              <Pressable
                onPress={() => {
                  setStatus('loading');
                  setFirstFrame(false);
                  setAttempt((n) => n + 1);
                }}
                accessibilityRole="button"
                style={styles.retry}
              >
                <Text style={styles.retryText}>Réessayer</Text>
              </Pressable>
            </View>
          </View>
        )}
      </Animated.View>

      {/* Rien ici n'arrête un toucher destiné à la vidéo, sauf les boutons. Une vue simple : Reanimated perdrait « box-none » sur le web. */}
      <View style={[styles.overlay, small ? styles.untouchable : styles.through, small && styles.gone]}>
        <LinearGradient colors={['rgba(12,8,4,0)', 'rgba(12,8,4,0.62)', 'rgba(12,8,4,0.9)']} locations={[0, 0.55, 1]} style={[styles.scrim, { height: bottomSpace + 260 }]} />
        <View style={[styles.actions, { bottom: bottomSpace + (products.length ? 96 : 24) }]}>
          <Action icon={liked ? 'heart' : 'heart-outline'} a11y={liked ? 'Retirer mon J’aime' : 'J’aime cette vidéo'} tint={liked ? C.heart : C.text} selected={liked} bump={likeBump} onPress={() => like()} />
          <Action icon="chatbubble-outline" label={commentCount > 0 ? String(commentCount) : undefined} a11y={commentCount > 0 ? `Commentaires, ${commentCount}` : 'Commentaires, écrire le premier'} onPress={() => onComments(video.id)} />
          <Action
            icon="arrow-redo-outline"
            a11y="Partager cette vidéo (WhatsApp, autres applications)"
            onPress={() => {
              tick('send');
              shareVideo(video);
            }}
          />
          <Action
            icon={muted ? 'volume-mute-outline' : 'volume-high-outline'}
            a11y={muted ? 'Activer le son' : 'Couper le son'}
            onPress={() => {
              tick();
              onMute(!muted);
            }}
          />
        </View>

        <View style={[styles.info, { bottom: bottomSpace + 20 }]}>
          <View style={styles.textBlock}>
            <View style={[styles.author, styles.untouchable]}>
              <View style={styles.avatar}>
                <Image source={LEAF} style={styles.leaf} contentFit="contain" accessible={false} />
              </View>
              <Text style={styles.authorName}>Tropicaura</Text>
            </View>
            <Text style={[styles.title, styles.untouchable]} numberOfLines={2}>
              {video.title.replace(/ ([:!?;])/g, '\u00a0$1')}
            </Text>
            {!!video.description && (
              <Pressable feedback="none" disabled={!cut} onPress={() => setLong((v) => !v)} accessibilityRole={cut ? 'button' : 'text'} accessibilityLabel={video.description} style={styles.about}>
                <Text style={[styles.description, cut && !long && { flexShrink: 1 }]} numberOfLines={long ? 5 : 1}>
                  {video.description}
                </Text>
                {cut && !long && <Text style={styles.more}>plus</Text>}
              </Pressable>
            )}
          </View>
          {products.length > 0 && <ProductPill products={products} onOpen={() => onProducts(video.id)} />}
        </View>
        <View style={[styles.track, { bottom: bottomSpace + 4 }]}>
          <Animated.View style={[styles.fill, barStyle]} />
        </View>
      </View>
    </View>
  );
});

const shade = Platform.OS === 'web' ? ({ textShadow: '0 1px 8px rgba(0,0,0,0.45)' } as object) : {};
// Titre sur deux lignes : jamais un mot seul sur la seconde.
const balanced = Platform.OS === 'web' ? ({ textWrap: 'balance' } as object) : {};
const styles = StyleSheet.create({
  frame: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 1, ...(Platform.OS === 'web' ? ({ transitionProperty: 'opacity', transitionDuration: '220ms' } as object) : null) },
  gone: { opacity: 0 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, pointerEvents: 'none' },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  untouchable: { pointerEvents: 'none' },
  through: { pointerEvents: 'box-none' },
  errorBox: { alignItems: 'center', maxWidth: 280, padding: 20, borderRadius: R.lg, backgroundColor: 'rgba(18,13,8,0.92)' },
  errorTitle: { color: C.text, fontFamily: F.bold, fontSize: 16 },
  errorText: { marginTop: 6, color: C.textDim, fontFamily: F.medium, fontSize: 13.5, lineHeight: 20, textAlign: 'center' },
  retry: { marginTop: 14, height: 44, justifyContent: 'center', paddingHorizontal: 22, borderRadius: R.pill, backgroundColor: V.sun },
  retryText: { color: V.onSun, fontFamily: F.heavy, fontSize: 14.5 },

  // Toute la colonne arrête les touchers : un doigt posé juste à côté du cœur ne met pas la vidéo en pause.
  actions: { position: 'absolute', right: 0, paddingLeft: 18, paddingRight: 8, paddingTop: 18, alignItems: 'center', gap: 8, pointerEvents: 'auto' },
  action: { width: 52, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  glyph: Platform.OS === 'web' ? ({ filter: 'drop-shadow(0 1px 5px rgba(0,0,0,0.45))' } as object) : {},
  actionLabel: { marginTop: -1, color: C.text, fontFamily: F.bold, fontSize: 12.5, fontVariant: ['tabular-nums'], ...shade },

  info: { position: 'absolute', left: 20, right: 20, gap: 14, pointerEvents: 'box-none' },
  textBlock: { paddingRight: 56, pointerEvents: 'box-none' },
  author: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(18,13,8,0.78)', borderWidth: 1, borderColor: 'rgba(255,226,190,0.3)' },
  leaf: { width: 19, height: 19 },
  authorName: { color: C.text, fontFamily: F.bold, fontSize: 15, ...shade },
  title: { marginTop: 9, color: C.text, fontFamily: F.display, fontSize: 20, lineHeight: 25, ...shade, ...balanced },
  about: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 3 },
  description: { color: 'rgba(245,242,233,0.88)', fontFamily: F.medium, fontSize: 14.5, lineHeight: 20, ...shade },
  more: { color: C.text, fontFamily: F.heavy, fontSize: 14.5, lineHeight: 20, ...shade },
  track: { position: 'absolute', left: 20, right: 20, height: 3, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(245,242,233,0.24)', pointerEvents: 'none' },
  fill: { width: '100%', height: 3, borderRadius: 2, backgroundColor: V.sun, transformOrigin: 'left' },
});
