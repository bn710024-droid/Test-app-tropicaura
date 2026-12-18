import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Main: undefined;
  /** `fly` : ouverte depuis une carte du catalogue, la photo fait la transition. */
  /** `box` : fiche ouverte depuis une box, en simple lecture (rien à acheter). */
  Product: { id: string; fly?: boolean; box?: string };
  /** Produits gardés (cœur du Marché, Profil). */
  Favorites: undefined;
  /** Messages reçus : commandes, offres, vidéos (cloche du Marché). */
  Notifications: undefined;
  /** Page d'une box vendue par une annonce. */
  Box: { id: string };
  /** Page d'une promotion (remise, cadeau, livraison offerte). */
  Promo: { id: string };
  /** `only` : commander cette seule ligne (une box) ; le reste du panier attend. */
  Checkout: { only?: string } | undefined;
  /** Professionnels : finalisation d'une demande, sans paiement. */
  Request: undefined;
  Success: { orderId?: string; requestId?: string };
  /** Commandes livrées ou annulées (lignes compactes, « Recommander »). */
  History: undefined;
};

export type Nav = NativeStackNavigationProp<RootStackParamList>;
