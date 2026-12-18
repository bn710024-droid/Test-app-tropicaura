import { withSpring } from 'react-native-reanimated';

/**
 * Ressort de l'application. Reanimated 4 a changé ses valeurs par défaut : une masse de 4 (contre 1
 * avant) et un arrêt seulement quand l'énergie tombe à 6e-9 de celle du départ. Nos ressorts,
 * réglés pour une masse de 1, rebondissaient alors deux fois plus lentement et oscillaient
 * encore, invisibles, une dizaine de secondes : l'écran entier était recalculé 60 fois par
 * seconde après chaque appui, ce qui rendait le téléphone lent. Ici, la masse vaut 1 par défaut
 * et le ressort s'arrête dès que le mouvement restant est imperceptible (un millième de l'écart
 * de départ).
 */
export const SPRING_BASE = { mass: 1, energyThreshold: 1e-6 } as const;

type SpringConfig = NonNullable<Parameters<typeof withSpring>[1]>;
type SpringDone = Parameters<typeof withSpring>[2];

export function spring(toValue: number, config: SpringConfig = {}, done?: SpringDone) {
  'worklet';
  return withSpring(toValue, { ...SPRING_BASE, ...config } as SpringConfig, done);
}
