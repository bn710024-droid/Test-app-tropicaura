import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { Pressable } from './Tap';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { C } from '../lib/theme';
import { useT } from '../lib/i18n';
import { thump, tick } from '../lib/haptics';
import { play } from '../lib/sounds';
import { spring } from '../lib/spring';

type Props = {
  active: boolean;
  onToggle: () => void;
  name: string;
  size?: number;
  /** 'bare' : icône seule. 'glass' : pastille translucide. */
  variant?: 'bare' | 'glass';
  style?: StyleProp<ViewStyle>;
};

export function HeartButton({ active, onToggle, name, size = 22, variant = 'bare', style }: Props) {
  const { t } = useT();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const box = variant === 'glass' ? size + 26 : size + 12;

  return (
    <Pressable
      scaleTo={0.84}
      onPress={() => {
        if (active) tick('close');
        else {
          thump();
          play('love');
        }
        scale.value = withSequence(
          withTiming(0.72, { duration: 80 }),
          spring(1, { damping: 7, stiffness: 320 }),
        );
        onToggle();
      }}
      hitSlop={variant === 'glass' ? 6 : 10}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={active ? t.product.removeFavoriteOf(name) : t.product.addFavoriteOf(name)}
      style={[
        { width: box, height: box, alignItems: 'center', justifyContent: 'center' },
        variant === 'glass' && styles.glass,
        variant === 'glass' && { borderRadius: box / 2 },
        style,
      ]}
    >
      <Animated.View style={animated}>
        <Ionicons
          name={active ? 'heart' : 'heart-outline'}
          size={size}
          color={active ? C.heart : C.text}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  glass: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
});
