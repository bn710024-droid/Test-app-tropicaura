import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

export type RootStackParamList = {
  Main: undefined;
  /** `fly` : ouverte depuis une carte du catalogue, la photo fait la transition. */
  Product: { id: string; fly?: boolean };
  /** Page d'une promotion (remise, cadeau, livraison offerte). */
  Promo: { id: string };
  Checkout: undefined;
  /** Professionnels : finalisation d'une demande, sans paiement. */
  Request: undefined;
  Success: { orderId?: string; requestId?: string };
  /** Commandes livrées ou annulées (lignes compactes, « Recommander »). */
  History: undefined;
};

export type Nav = NativeStackNavigationProp<RootStackParamList>;
