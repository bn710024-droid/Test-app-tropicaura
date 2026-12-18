/**
 * Catalogue dans la langue du client : noms, variétés, origines et descriptions des produits
 * traduits dans la tour (Référencement). Sans traduction, le français reste. Le français : inchangé.
 */
import type { CatalogDocument } from './schema';
import { localizePayments, localizeUnits } from '../units-i18n';

export function localizeCatalog(doc: CatalogDocument, lang: string): CatalogDocument {
  if (lang === 'fr') return doc;
  const tp = doc.translations?.products ?? {};
  return {
    ...doc,
    ...(doc.payments ? { payments: localizePayments(doc.payments, lang) } : null),
    products: doc.products.map((p) => {
      const t = tp[p.id]?.[lang];
      const named = t ? { ...p, ...Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === 'string' && v.trim())) } : p;
      // Unités (« pièce », « sachet »…) dans la langue du client ; le français reste pour l'équipe.
      return localizeUnits(named, lang);
    }),
  };
}
