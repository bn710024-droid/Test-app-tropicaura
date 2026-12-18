import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Photo } from './data';
import { campaignActive } from './format';
import { campaignSlide, promoSlide } from './heroSlides';
import { EMPTY_BOX, dayStart, isUnread, markRead, moment, parseBox, receive, type Box, type InboxItem } from './inbox';
import { useStore } from './store';
import { isOnLivePage, useOrderItems } from './suivi/items';
import { mediaSource } from './videos';

/** Ce qu'un message ouvre. */
export type InboxOpen =
  | { to: 'commande' | 'historique' | 'demandes' | 'promo' | 'box' | 'produit' | 'video' | 'photo'; id: string }
  | { to: 'marche'; id: '' };
export type InboxMessage = InboxItem<Photo, InboxOpen>;

// ── État de lecture, gardé sur l'appareil, un par compte.
const key = (account: string) => `tropicaura.notifications.${account}`;
let owner = '';
let box: Box = EMPTY_BOX;
let ready = false;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const current = () => box;

function write(next: Box) {
  if (next === box) return;
  box = next;
  AsyncStorage.setItem(key(owner), JSON.stringify(box)).catch(() => {
    // Stockage plein ou refusé : l'état vaut pour cette visite.
  });
  listeners.forEach((l) => l());
}

async function openBox(account: string) {
  if (owner === account) return;
  owner = account;
  ready = false;
  box = EMPTY_BOX;
  const text = await AsyncStorage.getItem(key(account)).catch(() => null);
  if (owner !== account) return;
  box = parseBox(text);
  ready = true;
  listeners.forEach((l) => l());
}
const isReady = () => ready;

/** Messages du moment : étapes des commandes, offres et annonces en cours, vidéos et photos de l'équipe. */
function useMessages(): InboxMessage[] {
  const { isPro, orders, requests, promotions, campaigns, byId, clientCurrency, videos, posts } = useStore();
  const items = useOrderItems();
  return useMemo(() => {
    const shown = new Map(items.map((o) => [o.id, o]));
    const orderMessages = (isPro ? requests : orders).flatMap((o) =>
      (o.notifications ?? []).flatMap((n): InboxMessage[] => {
        const at = moment(n.at);
        if (at === null) return [];
        // Demande pas encore prise en charge : elle est dans « Demandes », pas dans « Commandes ».
        const item = shown.get(o.id);
        return [
          {
            id: `commande:${o.number}:${n.status}:${at}`,
            kind: 'commande',
            title: n.title,
            body: n.message.includes(o.number) ? n.message : [`${isPro ? 'Demande' : 'Commande'} ${o.number}`, n.message].filter(Boolean).join(' · '),
            at,
            image: item?.thumb as Photo | undefined,
            open: { to: !item ? 'demandes' : isOnLivePage(item) ? 'commande' : 'historique', id: o.id },
          },
        ];
      }),
    );
    const offers = promotions.map((p): InboxMessage => {
      const s = promoSlide(p, clientCurrency);
      return { id: `promo:${p.id}:${p.startsAt ?? ''}`, kind: 'offre', title: s.title, body: s.body, at: moment(p.startsAt), image: s.photo.source, open: { to: 'promo', id: p.id } };
    });
    const ads = campaigns.filter((c) => campaignActive(c)).flatMap((c, i): InboxMessage[] => {
      const s = campaignSlide(c, byId, i);
      if (!s?.title) return [];
      const open: InboxOpen = s.boxId ? { to: 'box', id: s.boxId } : s.productId ? { to: 'produit', id: s.productId } : { to: 'marche', id: '' };
      return [{ id: `annonce:${s.key}:${c.startsAt ?? ''}`, kind: 'offre', title: s.title, body: s.body, at: moment(c.startsAt), image: s.photo.source, open }];
    });
    const films = videos
      .filter((v) => !v.demo)
      .map((v): InboxMessage => ({ id: `video:${v.id}`, kind: 'video', title: v.title, body: v.description || 'Nouvelle vidéo', at: dayStart(v.publishedAt), dayOnly: true, image: (mediaSource(v.poster) ?? undefined) as Photo | undefined, open: { to: 'video', id: v.id } }));
    const photos = posts.map((p): InboxMessage => ({ id: `photo:${p.id}`, kind: 'photo', title: p.images.length > 1 ? 'Nouvelles photos' : 'Nouvelle photo', body: p.description, at: dayStart(p.publishedAt), dayOnly: true, image: { uri: p.images[0].url }, open: { to: 'photo', id: p.id } }));
    return [...orderMessages, ...offers, ...ads, ...films, ...photos];
  }, [isPro, orders, requests, promotions, campaigns, byId, clientCurrency, videos, posts, items]);
}

export function useInbox() {
  const { account } = useStore();
  const who = account?.id ?? '';
  const messages = useMessages();
  const state = useSyncExternalStore(subscribe, current, current);
  const loaded = useSyncExternalStore(subscribe, isReady, isReady);
  useEffect(() => {
    if (who) openBox(who);
  }, [who]);
  useEffect(() => {
    if (loaded && owner === who) write(receive(box, messages));
  }, [loaded, who, messages]);
  const unread = useMemo(() => messages.filter((m) => isUnread(m, state)).map((m) => m.id), [messages, state]);
  const readAll = useCallback(() => {
    if (ready) write(markRead(box, messages.map((m) => m.id)));
  }, [messages]);
  return { messages, box: state, unread, readAll };
}
