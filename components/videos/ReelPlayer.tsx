import React, { useEffect, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useEventListener } from 'expo';
import { VideoView, useVideoPlayer } from 'expo-video';
import { TeamVideo, mediaSource } from '../../lib/videos';

/** Vidéo arrêtée sans que le client l'ait demandé : on la relance après ce délai. */
const RESUME_MS = 80;

export type PlayerStatus = 'loading' | 'ready' | 'error';

// Navigateur : une lecture interrompue (vidéo quittée avant de démarrer) rejette `play()` avec une
// « AbortError » que le lecteur ne rattrape pas. Elle est sans conséquence : on ne la signale pas.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (e) => {
    if ((e.reason as Error | undefined)?.name === 'AbortError') e.preventDefault();
  });
}

/** Lecteur de la vidéo affichée. Une seule vidéo est chargée à la fois. */
export function ReelPlayer({
  video,
  muted,
  paused,
  onStatus,
  onFirstFrame,
  onTime,
  onBlocked,
}: {
  video: TeamVideo;
  muted: boolean;
  paused: boolean;
  onStatus: (status: PlayerStatus) => void;
  onFirstFrame: () => void;
  onTime: (current: number, duration: number) => void;
  onBlocked: () => void;
}) {
  const player = useVideoPlayer(mediaSource(video.source), (p) => {
    p.loop = true;
    p.muted = muted;
    p.timeUpdateEventInterval = 0.25;
  });

  const started = useRef(false);
  useEffect(() => {
    player.muted = muted;
  }, [player, muted]);

  // Le téléphone arrête parfois la vidéo de lui-même (un son de l'application, un retour sur la page) :
  // sans pause demandée par le client, elle repart.
  const wanted = useRef(!paused);
  useEffect(() => {
    wanted.current = !paused;
    if (Platform.OS !== 'web') return;
    const back = () => {
      if (document.visibilityState === 'visible' && wanted.current && !player.playing) player.play();
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [player, paused]);
  useEventListener(player, 'playingChange', ({ isPlaying }) => {
    if (isPlaying) started.current = true;
    else if (started.current && wanted.current) setTimeout(() => wanted.current && !player.playing && player.status === 'readyToPlay' && player.play(), RESUME_MS);
  });

  // La lecture démarre une fois l'image à l'écran, et s'arrête dès que l'on met en pause.
  useEffect(() => {
    if (paused) player.pause();
    else player.play();
  }, [player, paused]);

  useEventListener(player, 'statusChange', ({ status }) => {
    onStatus(status === 'error' ? 'error' : status === 'readyToPlay' ? 'ready' : 'loading');
  });
  useEventListener(player, 'timeUpdate', ({ currentTime }) => {
    onTime(currentTime, player.duration);
  });

  // Certains navigateurs refusent de démarrer seuls une vidéo avec le son : on coupe alors le son.
  useEffect(() => {
    if (muted || paused) return;
    const timer = setTimeout(() => {
      if (player.status === 'readyToPlay' && !player.playing) onBlocked();
    }, 900);
    return () => clearTimeout(timer);
  }, [player, muted, paused, onBlocked]);

  return (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="cover"
      nativeControls={false}
      allowsPictureInPicture={false}
      fullscreenOptions={{ enable: false }}
      playsInline
      onFirstFrameRender={onFirstFrame}
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({
  // La balise vidéo du web ne se cale pas sur ses quatre bords : il lui faut une taille.
  video: { position: 'absolute', top: 0, start: 0, width: '100%', height: '100%' },
});
