import { Platform } from 'react-native';
import { CONTROL_TOWER } from './config';

/**
 * Notifications sur le téléphone (Web Push), reçues même application fermée : suivi des commandes
 * et, si le client le veut, offres. Rien n'est demandé tout seul : l'autorisation part d'un geste.
 *
 * iPhone : Apple ne les permet que si l'application est posée sur l'écran d'accueil (iOS 16.4).
 */
export type PushPrefs = { orders: boolean; offers: boolean };
export type PushState =
  /** Navigateur trop ancien, ou tour sans clé de notification : on ne propose rien. */
  | 'absent'
  /** iPhone dans Safari : il faut d'abord poser l'application sur l'écran d'accueil. */
  | 'installer'
  /** Le client a refusé : seul le réglage du téléphone peut revenir en arrière. */
  | 'refuse'
  | 'eteint'
  | 'allume';
type Who = { id: string; type: string; country: string };

const PREFS = 'tropicaura-notifications';
const ENDPOINT = CONTROL_TOWER ? `${CONTROL_TOWER}/api/publications?push=1` : null;
const web = Platform.OS === 'web' && typeof window !== 'undefined';

const isIPhone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isCapable = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export function readPrefs(): PushPrefs | null {
  try {
    const p = JSON.parse(window.localStorage.getItem(PREFS) ?? 'null');
    return p ? { orders: p.orders !== false, offers: p.offers !== false } : null;
  } catch {
    return null;
  }
}
function writePrefs(p: PushPrefs | null) {
  try {
    if (p) window.localStorage.setItem(PREFS, JSON.stringify(p));
    else window.localStorage.removeItem(PREFS);
  } catch {
    // Navigation privée : le réglage vaut pour cette visite.
  }
}

let serverKey: Promise<string | null> | null = null;
/** Clé publique de la tour ; `null` tant que l'équipe n'a pas ouvert les notifications. */
function keyOf(): Promise<string | null> {
  if (!ENDPOINT) return Promise.resolve(null);
  serverKey ??= fetch(ENDPOINT)
    .then((r) => (r.ok ? r.json() : null))
    .then((b: { key?: string | null } | null) => b?.key || null)
    .catch(() => null)
    .then((k) => {
      if (!k) serverKey = null; // réseau coupé ou clé pas encore posée : on redemandera
      return k;
    });
  return serverKey;
}

export async function pushState(): Promise<PushState> {
  if (!web || !(await keyOf())) return 'absent';
  if (!isCapable()) return isIPhone() && !isInstalled() ? 'installer' : 'absent';
  if (Notification.permission === 'denied') return 'refuse';
  if (Notification.permission !== 'granted' || !readPrefs()) return 'eteint';
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ? 'allume' : 'eteint';
}

const bytes = (base64: string) => Uint8Array.from(atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Le service de notification du navigateur refuse parfois la toute première demande : un second essai suffit. */
async function subscribe(reg: ServiceWorkerRegistration, key: string): Promise<PushSubscription> {
  const options = { userVisibleOnly: true, applicationServerKey: bytes(key) };
  try {
    return await reg.pushManager.subscribe(options);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 2500));
    return reg.pushManager.subscribe(options);
  }
}

async function tell(body: object): Promise<boolean> {
  if (!ENDPOINT) return false;
  try {
    return (await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).ok;
  } catch {
    return false;
  }
}

/** Demande l'accord du téléphone (à appeler depuis un toucher), puis abonne cet appareil. */
export async function turnOn(who: Who, prefs: PushPrefs): Promise<PushState | 'erreur'> {
  if (!web || !isCapable()) return pushState();
  // L'accord d'abord : après une attente réseau, Safari ne reconnaît plus le toucher.
  const answer = await Notification.requestPermission();
  if (answer === 'denied') return 'refuse';
  if (answer !== 'granted') return 'eteint';
  try {
    const key = await keyOf();
    if (!key) return 'absent';
    const reg = await navigator.serviceWorker.ready;
    const subscription = (await reg.pushManager.getSubscription()) ?? (await subscribe(reg, key));
    const ok = await tell({ subscription: subscription.toJSON(), account: who.id, space: who.type === 'pro' ? 'b2b' : 'b2c', country: who.country, ...prefs });
    if (!ok) return 'erreur';
    writePrefs(prefs);
    return 'allume';
  } catch {
    return 'erreur';
  }
}

/** Désabonne cet appareil (réglage, ou déconnexion : le suivi d'un compte ne reste pas sur le téléphone). */
export async function turnOff(): Promise<void> {
  if (!web || !isCapable()) return;
  writePrefs(null);
  const reg = await navigator.serviceWorker.getRegistration();
  const subscription = await reg?.pushManager.getSubscription();
  if (!subscription) return;
  await tell({ subscription: subscription.toJSON(), off: true });
  await subscription.unsubscribe().catch(() => false);
}

/** À l'ouverture : l'abonnement peut avoir changé, ou le compte ; la tour est remise à jour en silence. */
export async function refreshPush(who: Who): Promise<void> {
  const prefs = web ? readPrefs() : null;
  if (prefs && isCapable() && Notification.permission === 'granted') await turnOn(who, prefs);
}

/** Ce qu'une notification touchée demande d'ouvrir : `commandes`, `marche`, `promo:<id>`, `produit:<id>`. */
export function onOpenAsked(open: (target: string) => void): () => void {
  if (!web) return () => {};
  const url = new URL(window.location.href);
  const asked = url.searchParams.get('ouvrir');
  if (asked) {
    url.searchParams.delete('ouvrir');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    open(asked);
  }
  const onMessage = (e: MessageEvent) => {
    if (e.data?.type === 'ouvrir' && typeof e.data.target === 'string') open(e.data.target);
  };
  navigator.serviceWorker?.addEventListener('message', onMessage);
  return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
}
