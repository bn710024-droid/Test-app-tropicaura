/*
 * Cache hors ligne de l'application web (11/12/2026, 4G lente).
 *
 * Après une première visite, tout ce qui a été vu reste sur le téléphone : le code, les polices,
 * les photos et les vidéos de l'application reviennent sans réseau.
 *
 * - Code, polices, photos et vidéos de l'application (/_expo/, /assets/) : leurs noms changent à
 *   chaque nouvelle version, donc une copie gardée est toujours la bonne. Pris dans le cache,
 *   sinon téléchargés puis gardés.
 * - Page d'accueil (navigation) : toujours demandée au réseau, pour recevoir la dernière version
 *   (et laisser l'adresse du site choisir entre site et application). La copie gardée ne sert que
 *   sans réseau.
 * - Vidéos : le navigateur les demande par morceaux. Une vidéo gardée en entier est servie
 *   morceau par morceau depuis le téléphone ; sinon le morceau vient du réseau, et la vidéo
 *   entière est gardée en arrière-plan pour la prochaine fois.
 * - Vidéo suivante du flux « Découvrir » : l'application demande de la garder d'avance
 *   (message `garder-video`), elle démarre alors sans attendre le réseau.
 * - Tour de contrôle (catalogue, listes) : jamais touchée ici (l'application garde elle-même sa
 *   dernière copie du catalogue et des publications).
 */
const VERSION = 'tropicaura-1';
const STATIC = `${VERSION}-fichiers`;
const PAGES = `${VERSION}-pages`;
/** Au-delà, une vidéo n'est pas gardée (place limitée sur le téléphone). */
const MAX_VIDEO_BYTES = 12 * 1024 * 1024;
/** Fichiers gardés au plus ; les plus anciens partent d'abord. */
const MAX_ENTRIES = 400;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => !n.startsWith(VERSION)).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

const isStatic = (url) => url.origin === self.location.origin && /^\/(_expo|assets)\//.test(url.pathname);
const isVideo = (url) => /\.(mp4|webm|mov)$/i.test(url.pathname);

async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_ENTRIES) return;
  await Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map((k) => cache.delete(k)));
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.status === 200) {
    cache.put(request, response.clone()).then(() => trim(cache)).catch(() => {});
  }
  return response;
}

/** Garde une vidéo entière, en arrière-plan, sans gêner sa lecture. */
const pendingVideos = new Set();
async function keepVideo(url) {
  if (pendingVideos.has(url)) return;
  pendingVideos.add(url);
  try {
    const cache = await caches.open(STATIC);
    if (await cache.match(url)) return;
    const response = await fetch(url);
    const length = Number(response.headers.get('content-length') || 0);
    if (response.status !== 200 || (length && length > MAX_VIDEO_BYTES)) return;
    await cache.put(url, response);
    await trim(cache);
  } catch {
    // Réseau coupé : la vidéo sera gardée à la prochaine lecture.
  } finally {
    pendingVideos.delete(url);
  }
}

/** Morceau demandé (`Range`) d'une vidéo gardée en entier. */
async function videoRange(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request.url);
  const range = request.headers.get('range');
  if (!hit) {
    keepVideo(request.url);
    return fetch(request);
  }
  if (!range) return hit;
  const blob = await hit.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const size = blob.size;
  let start = m && m[1] ? Number(m[1]) : 0;
  let end = m && m[2] ? Number(m[2]) : size - 1;
  if (m && !m[1] && m[2]) {
    start = size - Number(m[2]);
    end = size - 1;
  }
  if (start >= size || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  end = Math.min(end, size - 1);
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': hit.headers.get('content-type') || 'video/mp4',
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put('/', response.clone()).catch(() => {});
    return response;
  } catch {
    return (await cache.match('/')) || Response.error();
  }
}

// Vidéos que l'application demande de garder d'avance (la suivante du flux « Découvrir »).
const kept = new Set();
self.addEventListener('message', (event) => {
  const data = event.data || {};
  // Première visite : les fichiers déjà chargés par la page, avant que ce cache ne soit actif.
  if (data.type === 'garder-fichiers' && Array.isArray(data.urls)) {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(STATIC);
        for (const u of data.urls) {
          try {
            const url = new URL(u, self.location.origin);
            if (!isStatic(url) || isVideo(url) || (await cache.match(url.href))) continue;
            const response = await fetch(url.href);
            if (response.status === 200) await cache.put(url.href, response);
          } catch {
            // Fichier injoignable : il sera gardé à sa prochaine demande.
          }
        }
        await trim(cache);
      })(),
    );
    return;
  }
  if (data.type !== 'garder-video' || typeof data.url !== 'string') return;
  try {
    const url = new URL(data.url, self.location.origin);
    if (url.protocol !== 'https:' && url.origin !== self.location.origin) return;
    kept.add(url.href);
    keepVideo(url.href);
  } catch {
    // Adresse illisible : rien à garder.
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith(networkFirstPage(request));
    return;
  }
  // Vidéos (de l'application ou publiées par l'équipe) : servies depuis le téléphone si gardées.
  if (isVideo(url) || kept.has(request.url)) {
    event.respondWith(videoRange(request));
    return;
  }
  if (!isStatic(url)) return;
  event.respondWith(cacheFirst(request));
});

// ───────────── Notifications (api/_push.js de la tour) : suivi de commande, offres.
self.addEventListener('push', (event) => {
  let m = {};
  try {
    m = event.data.json();
  } catch {
    // Message illisible : on affiche tout de même quelque chose, le navigateur l'exige.
  }
  event.waitUntil(
    self.registration.showNotification(m.title || 'Tropicaura', {
      body: m.body || '',
      icon: '/icone-192.png',
      badge: '/badge-96.png',
      tag: m.tag || undefined,
      renotify: !!m.tag,
      lang: 'fr',
      data: { open: typeof m.open === 'string' ? m.open : 'marche' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data?.open || 'marche';
  event.waitUntil(
    (async () => {
      const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0];
      if (open) {
        open.postMessage({ type: 'ouvrir', target });
        return open.focus();
      }
      return self.clients.openWindow(`/?ouvrir=${encodeURIComponent(target)}`);
    })(),
  );
});
