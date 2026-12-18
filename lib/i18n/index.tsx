/**
 * Traduction de l'application : `const { t, lang, setLang, fmt } = useT();` puis `t.common.back`.
 * La langue est choisie à la création du compte (et modifiable dans le Profil) ; avant, celle du
 * téléphone si nous la parlons. Gardée sur l'appareil. Le français est la langue de secours ; une
 * autre langue est chargée à la demande. Sur le web, le sens de lecture (arabe) suit la langue.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fr, type Dict } from './fr';
import { en } from './en';
import { LANG_INFO, browserLang, isLang, type Lang } from './langs';

export { LANGS, LANG_INFO, browserLang, isLang, type Lang, langsFor, LANG_ORDER } from './langs';
export type { Dict } from './fr';

const KEY = 'tropicaura:langue';
const LOADERS: Record<Exclude<Lang, 'fr' | 'en'>, () => Promise<Dict>> = {
  es: () => import('./es').then((m) => m.es),
  it: () => import('./it').then((m) => m.it),
  pt: () => import('./pt').then((m) => m.pt),
  ar: () => import('./ar').then((m) => m.ar),
  nl: () => import('./nl').then((m) => m.nl),
  de: () => import('./de').then((m) => m.de),
};
const loaded: Partial<Record<Lang, Dict>> = { fr, en };

/** Pour le code hors composants (messages calculés dans lib/) : la langue affichée. */
let current: { lang: Lang; t: Dict } = { lang: 'en', t: en };
export const tNow = () => current.t;
export const langNow = () => current.lang;
export const localeNow = () => LANG_INFO[current.lang].locale;

export function formatters(lang: Lang) {
  const locale = LANG_INFO[lang].locale;
  const rules = new Intl.PluralRules(locale);
  return {
    locale,
    number: (n: number, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n),
    date: (d: Date | string | number, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat(locale, opts).format(new Date(d)),
    plural: (n: number, forms: Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }) => forms[rules.select(n)] ?? forms.other,
  };
}

type Value = { t: Dict; lang: Lang; dir: 'ltr' | 'rtl'; setLang: (l: Lang) => void; fmt: ReturnType<typeof formatters> };
const Ctx = createContext<Value>({ t: en, lang: 'en', dir: 'ltr', setLang: () => {}, fmt: formatters('en') });

/**
 * Arabe : react-native-web donne `dir="auto"` aux textes, si bien qu'un nom en lettres latines
 * (« Pomme ») se range à gauche dans une page de droite à gauche. Ces textes suivent ici le sens
 * de la page, sauf ceux dont l'alignement est choisi (gauche, droite, centre : classes de
 * react-native-web 0.21 pour textAlign).
 */
const RTL_STYLE_ID = 'tropicaura-rtl-latin';
function alignLatinInRtl() {
  if (document.getElementById(RTL_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = RTL_STYLE_ID;
  style.textContent = 'html[dir="rtl"] .css-146c3p1[dir="auto"]:not(.r-fdjqy7):not(.r-1ff274t):not(.r-q4m81j){text-align:right}';
  document.head.appendChild(style);
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [wanted, setWanted] = useState<Lang>(() => browserLang());
  const [dict, setDict] = useState<{ lang: Lang; t: Dict }>(() => { const l = browserLang(); return loaded[l] ? { lang: l, t: loaded[l]! } : { lang: 'en', t: en }; });
  // Langue gardée sur l'appareil (choix de l'inscription ou du Profil).
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => {
        if (isLang(v)) setWanted(v);
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    let alive = true;
    if (loaded[wanted]) setDict({ lang: wanted, t: loaded[wanted]! });
    else
      LOADERS[wanted as Exclude<Lang, 'fr' | 'en'>]?.()
        .then((d) => {
          loaded[wanted] = d;
          if (alive) setDict({ lang: wanted, t: d });
        })
        .catch(() => {
          // Réseau coupé : le français reste affiché.
        });
    return () => {
      alive = false;
    };
  }, [wanted]);
  const shown = dict.lang;
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.lang = shown;
    document.documentElement.dir = LANG_INFO[shown].dir;
    alignLatinInRtl();
  }, [shown]);
  const setLang = useCallback((l: Lang) => {
    setWanted(l);
    AsyncStorage.setItem(KEY, l).catch(() => {});
  }, []);
  current = { lang: shown, t: dict.t };
  const value = useMemo(() => ({ t: dict.t, lang: shown, dir: LANG_INFO[shown].dir, setLang, fmt: formatters(shown) }), [dict, shown, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useT = () => useContext(Ctx);

/**
 * Racine dans le sens de lecture de la langue (arabe : de droite à gauche). Sur le web,
 * react-native-web n'applique début/fin (start, marginStart…) que sous une vue qui porte `dir`.
 */
export function DirectionRoot({ children }: { children: ReactNode }) {
  const { dir } = useT();
  return <View style={{ flex: 1 }} {...({ dir } as object)}>{children}</View>;
}
