/**
 * Sens de lecture. En arabe (de droite à gauche), les flèches et chevrons qui indiquent
 * « suivant » / « retour » sont retournés ; les autres icônes ne bougent pas.
 */
import { LANG_INFO, langNow } from './i18n';

const DIRECTIONAL = /(?:arrow|chevron|caret)-(?:forward|back)/;

/** Style à poser sur une icône : retournée en arabe si elle indique un sens. */
export function mirror(icon?: string | null) {
  if (LANG_INFO[langNow()].dir !== 'rtl') return undefined;
  if (icon !== undefined && icon !== null && !DIRECTIONAL.test(icon)) return undefined;
  return { transform: [{ scaleX: -1 }] };
}
