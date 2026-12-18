import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F } from '../lib/theme';
import { currentMonth } from '../lib/format';
import { useT } from '../lib/i18n';

const TWELVE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** Calendrier de saison : douze mois, ceux de récolte teintés, le mois courant cerclé. */
export function SeasonStrip({ season, tint }: { season: number[]; tint: string }) {
  const { t, fmt } = useT();
  const now = currentMonth();
  // Noms et initiales des mois dans la langue affichée.
  const monthOf = (m: number, month: 'long' | 'narrow') => fmt.date(new Date(2000, m - 1, 1), { month });
  const inSeason = season.map((m) => monthOf(m, 'long')).join(', ');
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={t.product.seasonMonths(season.length === 12 ? t.product.allYearLower : inSeason)}
    >
      {TWELVE.map((month) => {
        const letter = monthOf(month, 'narrow');
        const on = season.includes(month);
        const current = month === now;
        return (
          <View key={month} style={styles.cell}>
            <View
              style={[
                styles.bar,
                on ? { backgroundColor: tint } : styles.barOff,
                current && styles.barCurrent,
                current && { borderColor: C.text },
              ]}
            />
            <Text style={[styles.letter, on && styles.letterOn, current && styles.letterCurrent]}>
              {letter}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 5 },
  cell: { flex: 1, alignItems: 'center', gap: 7 },
  bar: { alignSelf: 'stretch', height: 30, borderRadius: 8 },
  barOff: { backgroundColor: 'rgba(255,255,255,0.07)' },
  barCurrent: { borderWidth: 2 },
  letter: { color: C.textFaint, fontFamily: F.semi, fontSize: 11.5 },
  letterOn: { color: C.textDim },
  letterCurrent: { color: C.text, fontFamily: F.heavy },
});
