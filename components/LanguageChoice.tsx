import React, { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from './Tap';
import { LANG_INFO, langsFor, useT, type Lang } from '../lib/i18n';
import { tick } from '../lib/haptics';
import { C, F, R } from '../lib/theme';

/**
 * Les huit langues, chacune écrite dans sa propre langue : un visiteur reconnaît la sienne sans
 * rien comprendre d'autre. Le choix s'applique tout de suite à toute l'application.
 */
export function LanguageChips({
  onChange,
  style,
  pro = false,
}: {
  onChange?: (l: Lang) => void;
  style?: StyleProp<ViewStyle>;
  /** Espace des grossistes et importateurs : ordre des langues du commerce international. */
  pro?: boolean;
}) {
  const { t, lang, setLang } = useT();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t.common.chooseLanguage} style={[styles.chips, style]}>
      {langsFor(pro).map((l) => {
        const on = l === lang;
        return (
          <Pressable
            key={l}
            onPress={() => {
              tick();
              setLang(l);
              onChange?.(l);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={LANG_INFO[l].name}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{LANG_INFO[l].name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Écran d'ouverture : un petit bouton discret (globe et langue affichée) qui déplie les langues. */
export function LanguagePill() {
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.pillWrap}>
      {open && <LanguageChips onChange={() => setOpen(false)} style={styles.pillChips} />}
      <Pressable
        onPress={() => {
          tick();
          setOpen((o) => !o);
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={t.auth.languageButton(LANG_INFO[lang].name)}
        style={styles.pill}
      >
        <Ionicons name="globe-outline" size={15} color={C.textDim} />
        <Text style={styles.pillText}>{LANG_INFO[lang].name}</Text>
        <Ionicons name={open ? 'chevron-down' : 'chevron-up'} size={13} color={C.textFaint} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: R.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  chipOn: { backgroundColor: C.leafWash, borderColor: 'rgba(168,213,79,0.5)' },
  chipText: { color: C.textDim, fontFamily: F.semi, fontSize: 14 },
  chipTextOn: { color: C.text, fontFamily: F.bold },
  pillWrap: { alignItems: 'center', gap: 10 },
  pillChips: { justifyContent: 'center' },
  pill: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: R.pill,
  },
  pillText: { color: C.textDim, fontFamily: F.semi, fontSize: 13 },
});
