import { CONTROL_TOWER, VIDEOS_ENDPOINT } from './config';
import { tNow } from './i18n';

/**
 * Vidéos publiées par l'équipe, visibles dans l'onglet Vidéos.
 * Seule l'équipe publie : il n'y a aucune fonction d'envoi côté utilisateur.
 */
/**
 * Fichier embarqué (ce que renvoie `require` : un identifiant sur iOS et Android, un objet sur
 * le web) ou adresse d'un fichier publié.
 */
export type Media = number | string | { uri: string };

/** Source utilisable telle quelle par expo-image et expo-video. */
export const mediaSource = (media: Media) =>
  typeof media === 'string' ? (media ? { uri: media } : null) : media;

/** Commentaire d'un autre client, choisi par l'équipe : son prénom seulement. */
export type PublicComment = { id: string; name: string; text: string };

export type Topic = 'recolte' | 'recette' | 'coulisses';
/** Le nom de chaque catégorie est relu à chaque affichage : il suit la langue choisie. */
const topic = (id: Topic) => ({
  id,
  get label() {
    return tNow().videos.topics[id];
  },
});
export const TOPICS: { id: Topic; label: string }[] = [topic('recolte'), topic('recette'), topic('coulisses')];

/** Exemple embarqué : titre et description sont relus à chaque affichage (ils suivent la langue). */
type DemoId = keyof ReturnType<typeof tNow>['videos']['demo'];
function demo(v: Omit<TeamVideo, 'title' | 'description'> & { id: DemoId }): TeamVideo {
  const id = v.id;
  return Object.defineProperties({ ...v } as TeamVideo, {
    title: { enumerable: true, get: () => tNow().videos.demo[id].title },
    description: { enumerable: true, get: () => tNow().videos.demo[id].description },
  });
}

export type TeamVideo = {
  id: string;
  title: string;
  description: string;
  /** Date de publication, au format AAAA-MM-JJ. */
  publishedAt: string;
  durationSec: number;
  source: Media;
  poster: Media;
  audience: 'tous' | 'particulier' | 'pro';
  /** Catégorie choisie par l'équipe ; absente, la vidéo n'est que dans « Tout ». */
  topic?: Topic;
  /** Produits qu'on voit dans la vidéo, le principal d'abord. */
  productIds?: string[];
  comments?: PublicComment[];
  /** Vrai pour les exemples embarqués, montés à partir des photos du catalogue. */
  demo: boolean;
};

/** Exemples embarqués : ils tiennent lieu de publications tant que l'outil de l'équipe n'existe pas. */
export const DEMO_VIDEOS: TeamVideo[] = [
  demo({
    id: 'mangue-campagne',
    publishedAt: '2026-11-18',
    durationSec: 8,
    source: require('../assets/videos/mangue-campagne.mp4'),
    poster: require('../assets/videos/mangue-campagne.webp'),
    topic: 'recolte',
    productIds: ['mangue', 'mangue-sechee'],
    audience: 'tous',
    demo: true,
  }),
  demo({
    id: 'commander',
    publishedAt: '2026-11-12',
    durationSec: 8,
    source: require('../assets/videos/commander.mp4'),
    poster: require('../assets/videos/commander.webp'),
    topic: 'coulisses',
    audience: 'particulier',
    demo: true,
  }),
  demo({
    id: 'pro-exw-fob',
    publishedAt: '2026-11-12',
    durationSec: 8,
    source: require('../assets/videos/pro-exw-fob.mp4'),
    poster: require('../assets/videos/pro-exw-fob.webp'),
    audience: 'pro',
    demo: true,
  }),
  demo({
    id: 'melon-campagne',
    publishedAt: '2026-10-30',
    durationSec: 8,
    source: require('../assets/videos/melon-campagne.mp4'),
    poster: require('../assets/videos/melon-campagne.webp'),
    topic: 'recolte',
    productIds: ['melon'],
    audience: 'tous',
    demo: true,
  }),
];

/** Vidéos visibles pour un type de compte, de la plus récente à la plus ancienne. */
export function videosFor(list: TeamVideo[], pro: boolean) {
  const mine = pro ? 'pro' : 'particulier';
  return list
    .filter((v) => v.audience === 'tous' || v.audience === mine)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/**
 * Format attendu du futur outil de publication : `GET VIDEOS_ENDPOINT` renvoie un tableau de
 * `{ id, title, description, publishedAt, durationSec, videoUrl, posterUrl, audience? }`.
 */
type Published = {
  id?: unknown;
  title?: unknown;
  description?: unknown;
  publishedAt?: unknown;
  durationSec?: unknown;
  videoUrl?: unknown;
  posterUrl?: unknown;
  audience?: unknown;
  topic?: unknown;
  productIds?: unknown;
  comments?: unknown;
};

/** Commentaires reçus de la tour : seuls ceux qui sont bien formés sont gardés. */
export const readComments = (raw: unknown): PublicComment[] =>
  (Array.isArray(raw) ? raw : []).flatMap((c: Record<string, unknown> | null) =>
    typeof c?.id === 'string' && typeof c.text === 'string' && c.text
      ? [{ id: c.id, name: typeof c.name === 'string' && c.name ? c.name : tNow().videos.client, text: c.text }]
      : [],
  );

/**
 * Publications de l'équipe. Renvoie `null` tant que l'outil n'est pas connecté (ou injoignable) :
 * l'application garde alors les vidéos de démonstration.
 */
export async function fetchTeamVideos(space: 'b2c' | 'b2b' = 'b2c'): Promise<TeamVideo[] | null> {
  if (!VIDEOS_ENDPOINT) return null;
  try {
    // Chaque espace ses vidéos : celles des pros ne s'affichent que chez les pros.
    const response = await fetch(`${VIDEOS_ENDPOINT}&espace=${space}`);
    if (!response.ok) return null;
    const raw: unknown = await response.json();
    if (!Array.isArray(raw)) return null;
    return (raw as Published[])
      .filter((v) => typeof v.id === 'string' && typeof v.videoUrl === 'string')
      .map((v) => ({
        id: v.id as string,
        title: typeof v.title === 'string' ? v.title : tNow().videos.untitled,
        description: typeof v.description === 'string' ? v.description : '',
        publishedAt: typeof v.publishedAt === 'string' ? v.publishedAt.slice(0, 10) : '',
        durationSec: typeof v.durationSec === 'number' ? v.durationSec : 0,
        source: v.videoUrl as string,
        poster: typeof v.posterUrl === 'string' ? v.posterUrl : '',
        audience: v.audience === 'pro' || v.audience === 'particulier' ? v.audience : 'tous',
        topic: TOPICS.find((t) => t.id === v.topic)?.id,
        productIds: (Array.isArray(v.productIds) ? v.productIds : []).filter((id): id is string => typeof id === 'string'),
        comments: readComments(v.comments),
        demo: false,
      }));
  } catch {
    return null;
  }
}

type Sent = 'sent' | 'not_connected' | 'failed';

/** État complet d'un compte, tel que la tour l'attend (`<tour>/api/publications?public=reactions`). */
export type ReactionsState = {
  account: { id: string; name: string; type: 'particulier' | 'pro' };
  views: string[];
  likes: string[];
  comments: { id: string; publicationId: string; text: string; at: number }[];
};

/**
 * Envoie l'état complet des vues, J'aime et commentaires du compte. Renvoyer le même état ne
 * change rien côté tour : on peut réessayer sans risque. Seules les publications de la tour
 * sont comptées (les vidéos de démonstration sont ignorées par la tour).
 */
export async function sendReactions(state: ReactionsState): Promise<Sent> {
  if (!CONTROL_TOWER) return 'not_connected';
  try {
    const response = await fetch(`${CONTROL_TOWER}/api/publications?public=reactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/** Envoi d'un événement à l'outil de l'équipe. Sans adresse configurée, rien ne part. */
async function post(path: string, body: Record<string, unknown>): Promise<Sent> {
  // La tour de contrôle n'a pas de route par événement (`…?public=videos/views` n'existe pas) :
  // elle attend l'état complet du compte sur `?public=reactions` (voir LISEZ-MOI de la tour).
  // Tant que cet envoi n'est pas branché, rien ne part : vues, J'aime et commentaires restent
  // sur l'appareil.
  if (!VIDEOS_ENDPOINT || VIDEOS_ENDPOINT.includes('/api/publications')) return 'not_connected';
  try {
    const response = await fetch(`${VIDEOS_ENDPOINT}/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, at: new Date().toISOString() }),
    });
    return response.ok ? 'sent' : 'failed';
  } catch {
    return 'failed';
  }
}

/**
 * Vues, J'aime et commentaires. Rien de tout cela n'est connecté pour l'instant : ces appels
 * répondent « not_connected » et les données restent sur l'appareil. Les commentaires devront
 * passer par une modération côté équipe avant d'être visibles par d'autres.
 */
export const reportView = (videoId: string, accountId: string | null) =>
  post('views', { videoId, accountId });

export const reportLike = (videoId: string, liked: boolean, accountId: string | null) =>
  post('likes', { videoId, liked, accountId });

export const reportComment = (videoId: string, text: string, accountId: string | null) =>
  post('comments', { videoId, text, accountId });
