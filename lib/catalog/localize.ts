/**
 * Catalogue dans la langue du client : noms, variétés, origines et descriptions des produits
 * traduits dans la tour (Référencement). Sans traduction, le français reste. Le français : inchangé.
 */
import type { CatalogDocument } from './schema';

export function localizeCatalog(doc: CatalogDocument, lang: string): CatalogDocument {
  const tp = doc.translations?.products;
  if (lang === 'fr' || !tp || Object.keys(tp).length === 0) return doc;
  return {
    ...doc,
    products: doc.products.map((p) => {
      const t = tp[p.id]?.[lang];
      return t ? { ...p, ...Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === 'string' && v.trim())) } : p;
    }),
  };
}
