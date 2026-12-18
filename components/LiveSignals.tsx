import { useEffect, useRef } from 'react';
import { refreshPush } from '../lib/push';
import { play } from '../lib/sounds';
import { useStore } from '../lib/store';
import { useToast } from '../lib/toast';
import { useT } from '../lib/i18n';

/**
 * Ce que l'application dit d'elle-même, sans qu'un écran s'en occupe :
 *  - le panier qui se remplit ou se vide s'entend, d'où que vienne l'ajout ; un cadeau ou une
 *    livraison offerte gagnés aussi ;
 *  - une nouvelle étape de commande s'annonce, où que soit le client dans l'application.
 */
export function LiveSignals() {
  const { account, cart, orders, requests, isPro, promoProgress, setTab } = useStore();
  const toast = useToast();
  const { t } = useT();
  const who = account?.id ?? '';

  // Panier : comparé à l'état d'avant. Un autre compte, ou un panier vidé d'un coup (commande), ne sonne pas.
  const won = promoProgress().filter((x) => x.reached).map((x) => x.promo.id).join('|');
  const placed = orders.length + requests.length;
  const before = useRef({ who: '', cart, won, placed });
  useEffect(() => {
    const prev = before.current;
    before.current = { who, cart, won, placed };
    if (prev.who !== who || prev.cart === cart || prev.placed !== placed) return;
    const ids = [...new Set([...Object.keys(prev.cart), ...Object.keys(cart)])];
    const more = ids.some((id) => (cart[id] ?? 0) > (prev.cart[id] ?? 0));
    if (more) play('add');
    else if (Object.keys(cart).length > 0 && ids.some((id) => (cart[id] ?? 0) < (prev.cart[id] ?? 0))) play('remove');
    const had = new Set(prev.won.split('|'));
    if (more && won.split('|').some((id) => id && !had.has(id))) play('reward');
  }, [who, cart, won, placed]);

  // Commandes : l'étape connue à l'ouverture sert de référence, seuls les changements s'annoncent.
  const steps = useRef<{ who: string; seen: Map<string, string> }>({ who: '', seen: new Map() });
  useEffect(() => {
    const list = isPro ? requests.map((r) => ({ id: r.id, step: `${r.status}:${r.stageLabel ?? ''}`, notices: r.notifications })) : orders.map((o) => ({ id: o.id, step: o.status, notices: o.notifications }));
    const known = steps.current;
    const same = known.who === who;
    const moved = same ? list.filter((x) => known.seen.has(x.id) && known.seen.get(x.id) !== x.step) : [];
    steps.current = { who, seen: new Map(list.map((x) => [x.id, x.step])) };
    const last = moved[0]?.notices?.at(-1);
    if (!last) return;
    play('notice', false);
    toast(last.title, { icon: 'notifications', action: { label: t.home.follow, onPress: () => setTab('orders') } });
  }, [who, orders, requests, isPro, toast, setTab, t]);

  // Notifications du téléphone : la tour garde la bonne adresse de cet appareil.
  const type = account?.type ?? '';
  const country = account?.country ?? '';
  useEffect(() => {
    if (who) refreshPush({ id: who, type, country });
  }, [who, type, country]);
  return null;
}
