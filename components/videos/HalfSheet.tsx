import React from 'react';
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { SlideInDown } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSheetSound } from '../Sheet';
import { Pressable } from '../Tap';
import { C, F, MAX_WIDTH, V } from '../../lib/theme';
import { useFrame } from '../../lib/useFrame';
import { useT } from '../../lib/i18n';

/** Part de l'écran gardée par la vidéo pendant qu'une fenêtre est ouverte. */
export const VIDEO_PART = 0.4;

/** Fenêtre de l'espace vidéo : elle prend le bas de l'écran, la vidéo continue au-dessus. */
export function HalfSheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const { bottom, height } = useFrame();
  const { t } = useT();
  useSheetSound(visible);
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        {/* Toucher la vidéo referme la fenêtre. */}
        <Pressable feedback="none" style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t.videos.backToVideo} />
        <Animated.View entering={SlideInDown.duration(280)} style={[styles.sheet, { height: height * (1 - VIDEO_PART) + 24, paddingBottom: bottom + 12 }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              {title}
            </Text>
            <Pressable onPress={onClose} hitSlop={8} scaleTo={0.9} accessibilityRole="button" accessibilityLabel={t.common.close} style={styles.close}>
              <Ionicons name="close" size={24} color={C.text} />
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    backgroundColor: V.sheet,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderColor: V.line,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)' },
  head: { flexDirection: 'row', alignItems: 'center', marginTop: 8, marginBottom: 4 },
  title: { flex: 1, color: C.text, fontFamily: F.display, fontSize: 22, lineHeight: 28 },
  close: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
});
