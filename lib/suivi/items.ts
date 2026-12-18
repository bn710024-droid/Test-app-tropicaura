import { useMemo } from 'react';
import { euro, money, requestLineText } from '../format';
import { Order, ProRequest, orderView, requestView, useStore } from '../store';
import type { Follow } from '../transmission';
import type { Ware } from './geometry';
import { A } from './assets';
import { useT } from '../i18n';

const BOX = require('../../assets/suivi/v2/boite-fermee.webp');
import { isFreshFruit, isLive, transportOf, type Step, type Transport } from './model';

/**
 * Une commande (particuliers) ou une commande pro (demande prise en charge par l'équipe), prête
 * pour « En cours » et « Historique ». Particuliers et pros ne sont jamais mêlés.
 */
export type OrderItem = {
  id: string;
  ref: string;
  pro: boolean;
  status: Step;
  /** Libellé de l'application pour ce statut (« Livreur en route », « Prête à enlever »…). */
  label: string;
  message: string;
  createdAt: number;
  statusAt: number;
  times: Partial<Record<Step, string>>;
  wares: Ware<unknown>[];
  fresh: boolean;
  transport: Transport;
  /** Faux : le client organise lui-même l'enlèvement (pas de livreur, pas de voyage). */
  delivered: boolean;
  thumb: unknown;
  lines: { key: string; text: string; amount: string }[];
  total: string;
  facts: [string, string][];
  note: string;
  follow?: Follow;
  canReorder: boolean;
  lineSet: Order['lines'];
};

const DAY = 24 * 3600 * 1000;

/** Commandes visibles sur « En cours » : pas encore livrées, ou livrées depuis moins de 24 h. */
export const isOnLivePage = (o: OrderItem, now = Date.now()) => isLive(o.status) || (o.status === 'livree' && now - o.statusAt < DAY);

function timesOf(createdAt: number, status: Step, statusAt: number, notices?: { status: Step; at: string }[]) {
  const out: Partial<Record<Step, string>> = { attente: new Date(createdAt).toISOString() };
  for (const n of notices ?? []) if (n.at && !out[n.status]) out[n.status] = n.at;
  if (!out[status]) out[status] = new Date(statusAt).toISOString();
  return out;
}

export function useOrderItems(): OrderItem[] {
  const { isPro, orders, requests, byId, baseById, account } = useStore();
  // La langue fait partie des dépendances : les libellés se recalculent quand elle change.
  const { t } = useT();
  return useMemo(() => {
    const k = t.orders.facts;
    const product = (id: string) => baseById[id] ?? byId[id];
    const photo = (lineId: string, i: number) => {
      const [pid, fid] = lineId.split(':');
      const p = product(pid);
      // Box d'une annonce : un colis, même quand l'annonce est finie.
      if (p?.box || /^a-[0-9a-f]{8,}$/.test(pid)) return BOX;
      const f = fid ? p?.formats?.find((x) => x.id === fid) : undefined;
      return f?.preview ?? p?.image ?? A.mangoes[i % 6];
    };
    const wareOf = (lineId: string, qty: number, i: number): Ware<unknown> => {
      const [pid, fid] = lineId.split(':');
      const p = product(pid);
      const packed = !!p?.packed || !!(fid && p?.formats?.some((x) => x.id === fid));
      return { key: `${lineId}:${i}`, src: photo(lineId, i), qty: qty > 0 ? qty : 1, fresh: isFreshFruit(p?.category, packed) };
    };
    const available = (lines: Order['lines']) => lines.length > 0 && lines.every((l) => !!byId[l.id.split(':')[0]]);

    if (!isPro) {
      return orders.map((o: Order): OrderItem => {
        const wares = o.lines.map((l, i) => wareOf(l.id, l.qty, i));
        const view = orderView(o);
        return {
          id: o.id,
          ref: o.number,
          pro: false,
          status: o.status,
          label: view.label,
          message: view.message,
          createdAt: o.createdAt,
          statusAt: o.statusAt,
          times: timesOf(o.createdAt, o.status, o.statusAt, o.notifications),
          wares,
          fresh: wares.some((w) => w.fresh),
          transport: transportOf({ transport: o.follow?.transport, country: o.country }),
          delivered: o.transport,
          thumb: wares[0]?.src ?? A.mangoes[0],
          lines: o.lines.map((l) => ({
            key: l.id,
            text: `${l.qtyText ?? l.qty} · ${product(l.id.split(':')[0])?.name ?? l.name ?? l.id}${l.format ? ` (${l.format})` : ''}`,
            amount: money(l.price * l.qty, o.currency),
          })),
          total: money(o.total, o.currency),
          facts: [
            [k.payment, o.payment || '—'],
            [k.delivery, o.transport ? o.address : k.ownPickup],
            ...(o.transportCost > 0 ? ([[k.transport, money(o.transportCost, o.currency)]] as [string, string][]) : []),
          ],
          note: o.note,
          follow: o.follow,
          canReorder: available(o.lines),
          lineSet: o.lines,
        };
      });
    }
    // Pros : toute demande envoyée se suit ici, de la réception à la livraison.
    return requests
      .map((r: ProRequest): OrderItem => {
        const wares = r.lines.map((l, i) => wareOf(l.id, 1, i));
        const view = requestView(r);
        const containers = r.lines.some((l) => l.mode === 'bateau' || l.unit === 'conteneur');
        return {
          id: r.id,
          ref: r.number,
          pro: true,
          status: r.status,
          label: view.label,
          message: view.message,
          createdAt: r.createdAt,
          statusAt: r.statusAt,
          times: timesOf(r.createdAt, r.status, r.statusAt, r.notifications),
          wares,
          fresh: wares.some((w) => w.fresh),
          // Destination en texte libre : le pays du compte décide (comme sur le site).
          transport: transportOf({ transport: r.follow?.transport, containers, country: account?.country }),
          delivered: true,
          thumb: wares[0]?.src ?? A.mangoes[0],
          lines: r.lines.map((l) => ({ key: l.id, text: requestLineText(l, product(l.id.split(':')[0])?.name ?? l.name ?? l.id), amount: l.priced === false ? t.misc.priceToConfirm : euro(l.price * l.qty) })),
          total: euro(r.subtotal),
          facts: [
            [k.incoterm, r.incoterm],
            ...(r.destination ? ([[k.destination, r.destination]] as [string, string][]) : []),
          ],
          note: r.note,
          follow: r.follow,
          canReorder: available(r.lines),
          lineSet: r.lines,
        };
      });
  }, [isPro, orders, requests, byId, baseById, account, t]);
}
