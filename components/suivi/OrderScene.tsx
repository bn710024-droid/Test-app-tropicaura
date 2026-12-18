import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useEventListener } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { Ware } from '../../lib/suivi/geometry';
import type { SceneSpec } from '../../lib/suivi/model';
import { A, SCENES } from '../../lib/suivi/assets';
import { useOnline } from '../../lib/suivi/online';
import { F } from '../../lib/theme';
import { CrateScene } from './CrateScene';
import { DoorScene } from './DoorScene';
import { SceneBackdrop } from './parts';
import { tNow } from '../../lib/i18n';

/**
 * Scène de la commande en cours (§ 3) : composée (cagette, porte) ou vidéo selon le statut.
 * Fondu enchaîné de 450 ms quand le statut change. Image WebP tant que la vidéo n'est pas prête :
 * jamais de fond noir. Hors connexion : l'image de la scène et la mention « Hors connexion ».
 * Animations toujours actives (la préférence « réduire les animations » n'est pas suivie).
 */

type Src = Ware<unknown>['src'];

function VideoScene({ name, loop }: { name: string; loop: boolean }) {
  const scene = SCENES[name] ?? SCENES.S1_valide;
  const [shown, setShown] = useState(false);
  const player = useVideoPlayer(scene.video, (p) => {
    p.loop = loop;
    p.muted = true;
  });
  // La lecture démarre une fois le lecteur relié à l'écran, puis dès que la vidéo est prête.
  useEffect(() => {
    player.play();
  }, [player]);
  useEventListener(player, 'statusChange', ({ status }) => {
    if (status === 'readyToPlay' && !player.playing) player.play();
  });
  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying) setShown(true);
  });
  return (
    <View style={StyleSheet.absoluteFill}>
      <SceneBackdrop />
      <Image source={scene.poster} style={StyleSheet.absoluteFill} contentFit="cover" />
      {/* Largeur et hauteur explicites : sur le web, une vidéo garde sinon sa taille d'origine. */}
      <VideoView
        player={player}
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: shown ? 1 : 0 }]}
        contentFit="cover"
        nativeControls={false}
        allowsPictureInPicture={false}
        fullscreenOptions={{ enable: false }}
        playsInline
        accessible={false}
        testID={`video-${name}`}
      />
    </View>
  );
}

export function OrderScene({ spec, wares, seed, fresh, width }: { spec: SceneSpec; wares: Ware<Src>[]; seed: string; fresh: boolean; width: number }) {
  const online = useOnline();
  const height = width * 1.25;
  // La connexion n'entre pas dans la clé : une relecture ratée ne relance pas la scène.
  const key = `${seed}:${spec.id}`;
  return (
    <View style={[styles.frame, { width, height }]} testID={`scene-${spec.id}`}>
      <SceneBackdrop />
      <Animated.View key={key} entering={FadeIn.duration(450)} exiting={FadeOut.duration(450)} style={StyleSheet.absoluteFill}>
        {spec.id === 'S4' ? (
          <DoorScene wares={wares} seed={seed} fresh={fresh} width={width} />
        ) : spec.composed ? (
          <CrateScene mode={spec.id as 'S0' | 'S1' | 'S2'} wares={wares} seed={seed} fresh={fresh} width={width} />
        ) : (
          <VideoScene name={spec.video} loop={spec.loop} />
        )}
      </Animated.View>
      {!online && <Image source={SCENES[spec.video]?.poster} style={StyleSheet.absoluteFill} contentFit="cover" />}
      {!online && (
        <View style={styles.offline}>
          <Ionicons name="cloud-offline-outline" size={15} color="#fff" />
          <Text style={styles.offlineText}>{tNow().orders.ui.offline}</Text>
        </View>
      )}
    </View>
  );
}

/** Aucune commande en cours : la cagette vide sur le fond de scène. */
export function EmptyCrate({ width }: { width: number }) {
  const height = width * 1.25;
  const cw = width * 0.88;
  const ch = (cw * 1024) / 1536;
  return (
    <View style={[styles.frame, { width, height }]}>
      <SceneBackdrop />
      <Image source={A.crateBack} style={{ position: 'absolute', left: (width - cw) / 2, top: height * 0.62 - ch / 2, width: cw, height: ch }} contentFit="fill" />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: 26, overflow: 'hidden', alignSelf: 'center', backgroundColor: '#060D08' },
  offline: {
    position: 'absolute',
    left: 12,
    top: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  offlineText: { color: '#fff', fontFamily: F.bold, fontSize: 13 },
});
