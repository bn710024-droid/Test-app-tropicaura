import { Linking } from 'react-native';
import type { TeamVideo } from '../../lib/videos';

/** Lien d'une vidéo : la même adresse ouvre l'application sur téléphone et le site sur ordinateur. */
function videoLink(id: string) {
  const origin = typeof window !== 'undefined' && window.location ? window.location.origin : 'https://tropicaura-site.vercel.app';
  return `${origin}/videos/${encodeURIComponent(id)}`;
}

/** Vidéo demandée par un lien partagé (`/videos/<id>`, ou l'ancien `?video=<id>`), s'il y en a une. */
export function sharedVideoId(): string | null {
  if (typeof window === 'undefined' || !window.location) return null;
  const path = window.location.pathname.match(/^\/videos\/([A-Za-z0-9_-]{1,80})\/?$/);
  return path ? path[1] : new URLSearchParams(window.location.search).get('video');
}
/** Adresse de l'espace vidéo, avec ou sans vidéo précise. */
export const opensVideos = () =>
  !!sharedVideoId() || (typeof window !== 'undefined' && /^\/videos\/?$/.test(window.location?.pathname ?? ''));

/** Feuille de partage du téléphone (WhatsApp et les autres applications) ; à défaut, WhatsApp. */
export async function shareVideo(video: TeamVideo) {
  const url = videoLink(video.id);
  const text = `${video.title} — Tropicaura`;
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { share?: (d: ShareData) => Promise<void> }) : undefined;
  if (nav?.share) {
    try {
      await nav.share({ title: video.title, text, url });
      return;
    } catch (e) {
      // Partage refermé par le client : rien à faire.
      if ((e as Error)?.name === 'AbortError') return;
    }
  }
  Linking.openURL(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`);
}
