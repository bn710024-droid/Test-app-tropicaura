/** Type commun aux deux applications ; `image` et `open` ont leur propre forme de chaque côté. */
export type InboxItem<Image = unknown, Open = unknown> = {
  id: string;
  kind: 'commande' | 'offre' | 'video' | 'photo';
  title: string;
  body: string;
  /** `null` : la tour n'a pas donné de date, c'est le moment de l'arrivée sur l'appareil qui compte. */
  at: number | null;
  /** Seul le jour est connu, pas l'heure. */
  dayOnly?: boolean;
  image?: Image;
  open: Open;
};
export type Box = { since: number; seen: Record<string, number>; read: string[] };
export type InboxDay<T> = { key: string; label: string; rows: { item: T; at: number }[] };
export const EMPTY_BOX: Box;
export function parseBox(text: string | null): Box;
export function receive(box: Box, items: InboxItem[], now?: number): Box;
export function momentOf(item: InboxItem, box: Box, now?: number): number;
export function isUnread(item: InboxItem, box: Box, now?: number): boolean;
export function markRead(box: Box, ids: string[]): Box;
export function byDay<T extends InboxItem>(items: T[], box: Box, now?: number): InboxDay<T>[];
export function dayLabel(at: number, now?: number): string;
export function timeLabel(item: InboxItem, at: number, now?: number): string;
export function dayStart(iso: string): number | null;
export function moment(iso: string | null | undefined): number | null;
