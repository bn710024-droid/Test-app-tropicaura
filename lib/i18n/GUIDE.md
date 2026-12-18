# Traduction de l'application Tropicaura — règles de travail

L'application (Expo / React Native, web et téléphones) doit s'afficher entièrement dans la langue du client :
**fr, en, es, it, pt, ar, nl, de**. Pas de traduction automatique : chaque phrase est écrite à la main, ton
d'une marque premium.

## Le socle (déjà en place, ne pas modifier)
- `lib/i18n/langs.ts`, `lib/i18n/index.tsx` (`useT` → `{ t, lang, setLang, fmt }`, `tNow()` hors composants),
  `lib/i18n/fr/index.ts` et `lib/i18n/<langue>/index.ts` (assemblage), `lib/i18n/*/common.ts`.
- Les parties du dictionnaire sont déjà déclarées (vides) : `lib/i18n/fr/<partie>.ts` et
  `lib/i18n/<langue>/<partie>.ts` (typées `Dict['<partie>']`).
- Modèle de méthode : le site, déjà converti de la même façon (`../site/src/components/Header.tsx`,
  `../site/src/pages/Auth.tsx`, `../site/src/i18n/GUIDE.md`). Même vocabulaire que le site : lis
  `../site/src/i18n/fr/*.ts` et reprends les mêmes formulations quand l'écran est le même.

## Méthode, pour chaque fichier de ton lot
1. Remplace chaque texte visible en français : `<Text>`, `accessibilityLabel`, `accessibilityHint`, `placeholder`,
   titres, messages d'erreur, toasts (`toast(...)`), alertes, textes renvoyés par une fonction et affichés.
   **Ne touche pas** : commentaires, styles, identifiants, clés de données, valeurs envoyées à la tour (types,
   statuts, champs du JSON), données venues de la tour (noms de produits, textes de l'équipe), catalogue
   d'exemple `lib/data.ts`.
2. Dans un composant : `const { t, fmt, lang } = useT();` (import depuis le chemin relatif de `lib/i18n`).
   Hors composant (`lib/`) : `tNow()`.
3. Clés dans TA partie : camelCase, courtes, groupées par écran. Reprends `t.common.*` (Retour, Continuer,
   Fermer, Prix sur demande, Prix à compléter…) au lieu de doublonner.
4. Texte variable = fonction (`(n: number) => …`). Jamais de phrase assemblée de morceaux dans le composant.
   Pluriels : règle écrite dans chaque langue (arabe : `new Intl.PluralRules('ar').select(n)` si utile).
5. Écris ensuite la même partie dans les 7 autres langues. Mêmes clés, mêmes fonctions : TypeScript refuse
   tout oubli.
6. Dates : `fmt.date(…)`. Nombres : `fmt.number(…)`. Noms de pays : `new Intl.DisplayNames([localeNow()],
   { type: 'region' }).of(code)` (via une petite fonction dans `lib/countries.ts` si ton lot la contient).
7. Ne change pas les styles pour l'arabe : le sens de lecture de l'application sera traité à part.
8. **Ne modifie que les fichiers de ton lot et tes parties du dictionnaire.** D'autres personnes travaillent en
   même temps sur les autres fichiers (et sur le site).

## Ton et vocabulaire (glossaire commun, identique au site)
- Français : vouvoiement. Anglais : britannique. Espagnol : Espagne, « usted ». Italien : « Lei ». Portugais du
  Portugal. Allemand : « Sie ». Néerlandais : « u ». Arabe : arabe standard moderne.
- Ne se traduisent pas : TROPICAURA / Tropicaura, F CFA, EXW, FOB, GlobalGAP, WhatsApp, Orange Money, Wave.
- Particuliers = Shoppers / Particulares / Privati / Particulares / الأفراد / Particulieren / Privatkunden.
- Grossistes et importateurs = Wholesalers & importers / Mayoristas e importadores / Grossisti e importatori /
  Grossistas e importadores / تجار الجملة والمستوردون / Groothandels en importeurs / Großhändler und Importeure.
- Commande = Order / Pedido / Ordine / Encomenda / طلب / Bestelling / Bestellung.
- Demande (pro) = Request / Solicitud / Richiesta / Pedido de cotação / طلب عرض / Aanvraag / Anfrage.
- Panier = Basket / Cesta / Carrello / Cesto / السلة / Winkelmand / Warenkorb.
- Marché (onglet) = Market / Mercado / Mercato / Mercado / السوق / Markt / Markt.
- Rayon = Aisle / Sección / Reparto / Secção / القسم / Afdeling / Abteilung.
- Emballage = Pack / Envase / Confezione / Embalagem / العبوة / Verpakking / Verpackung.

## Vérification avant de rendre
- `cd app && npx tsc --noEmit` : aucune erreur dans TES fichiers.
- Relis tes fichiers : plus aucun texte français visible hors dictionnaire.
- Rends : fichiers modifiés, parties remplies, nombre de clés, points incertains.
