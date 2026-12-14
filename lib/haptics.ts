import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { play, type SoundName } from './sounds';

/**
 * Vibrations de l'application, toujours actives (aucun réglage). Sur le web :
 *  - Android : `navigator.vibrate`, avec un dessin différent par geste ;
 *  - iPhone : Safari n'a pas cette fonction ; basculer un interrupteur système (iOS 18 et plus)
 *    donne sa petite secousse. Un seul dessin possible, et seulement pendant un vrai toucher.
 */
const WEB = Platform.OS === 'web';

let switchLabel: HTMLLabelElement | null = null;
function nudgeIphone() {
  if (typeof document === 'undefined') return;
  if (!switchLabel) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.head.appendChild(label);
    switchLabel = label;
  }
  switchLabel.click();
}
const IPHONE = WEB && typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);

let lastAt = 0;
function buzz(pattern: number | number[]) {
  lastAt = Date.now();
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    else if (IPHONE) nudgeIphone();
  } catch {
    // Une vibration refusée ne doit jamais gêner un geste.
  }
}

/** Tout ce qui se touche : la plus petite secousse. Sans effet si le geste a déjà la sienne. */
export function touch() {
  if (Date.now() - lastAt < 60) return;
  if (WEB) buzz(8);
  else {
    lastAt = Date.now();
    Haptics.selectionAsync().catch(() => {});
  }
}

/** Un choix : secousse légère et son très discret (`null` : le geste a déjà son propre son). */
export function tick(sound: SoundName | null = 'select') {
  touch();
  if (sound) play(sound);
}

/** Un produit part au panier, un cœur s'allume : on le sent nettement. */
export function thump() {
  if (WEB) buzz(18);
  else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

/** Une étape franchie : deux temps, le second plus long. */
export function success() {
  if (WEB) buzz([16, 60, 34]);
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** Saisie refusée (champ manquant, erreur) : trois secousses sèches. */
export function warn() {
  play('warn');
  if (WEB) buzz([28, 40, 28, 40, 28]);
  else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}
