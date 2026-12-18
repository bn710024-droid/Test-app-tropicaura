/**
 * Langues du site et de l'application. Ajouter une langue : l'ajouter ici, puis écrire son
 * dictionnaire (`src/i18n/<code>/index.ts`) — le programme refuse de se construire tant qu'une
 * seule phrase manque.
 */
export const LANGS = ['fr', 'en', 'es', 'it', 'pt', 'ar', 'nl', 'de'] as const;
export type Lang = (typeof LANGS)[number];

export const LANG_INFO: Record<Lang, { name: string; dir: 'ltr' | 'rtl'; locale: string }> = {
  fr: { name: 'Français', dir: 'ltr', locale: 'fr-FR' },
  en: { name: 'English', dir: 'ltr', locale: 'en-GB' },
  es: { name: 'Español', dir: 'ltr', locale: 'es-ES' },
  it: { name: 'Italiano', dir: 'ltr', locale: 'it-IT' },
  pt: { name: 'Português', dir: 'ltr', locale: 'pt-PT' },
  ar: { name: 'العربية', dir: 'rtl', locale: 'ar' },
  nl: { name: 'Nederlands', dir: 'ltr', locale: 'nl-NL' },
  de: { name: 'Deutsch', dir: 'ltr', locale: 'de-DE' },
};

export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v);

/** Langue du navigateur si nous la parlons, sinon le français. */
/** Langue par défaut quand celle de l'appareil n'est pas proposée : l'anglais. */
export const DEFAULT_LANG: Lang = 'en';

/**
 * Langue de l'appareil (navigateur, ou téléphone via Intl) si elle fait partie des nôtres,
 * dans l'ordre de préférence de l'utilisateur ; sinon l'anglais.
 */
export function browserLang(): Lang {
  const list: string[] = typeof navigator === 'undefined' ? [] : [...(navigator.languages ?? []), navigator.language];
  try {
    list.push(Intl.DateTimeFormat().resolvedOptions().locale);
  } catch {
    // Intl absent : seules les langues du navigateur comptent.
  }
  for (const l of list) {
    const two = String(l || '').slice(0, 2).toLowerCase();
    if (isLang(two)) return two;
  }
  return DEFAULT_LANG;
}

/**
 * Ordre des langues dans les menus, selon l'espace : toutes les langues restent proposées partout.
 * Particuliers : diaspora sénégalaise (France, Italie, Espagne), Afrique de l'Ouest, Golfe.
 * Grossistes et importateurs : commerce international, ports d'entrée européens (Rotterdam…).
 */
export const LANG_ORDER = {
  particulier: ['fr', 'en', 'ar', 'es', 'it', 'pt', 'nl', 'de'],
  pro: ['en', 'fr', 'nl', 'es', 'de', 'it', 'pt', 'ar'],
} as const satisfies Record<string, readonly Lang[]>;
export const langsFor = (pro: boolean): readonly Lang[] => (pro ? LANG_ORDER.pro : LANG_ORDER.particulier);
