import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { campaignOf } from '../../lib/proTrack';
import type { ProSheetDoc } from '../../lib/pro';
import { C, F } from '../../lib/theme';

/** Campagne agricole : jours restants, dates, et sa place sur les douze mois à venir. */
export function Campaign({ campaign }: { campaign: ProSheetDoc['campaign'] }) {
  const [now, setNow] = useState(() => new Date());
  // Page laissée ouverte : le nombre change à minuit.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  const c = campaignOf(campaign, now);
  if (!c) return null;
  return (
    <View style={styles.root} accessible accessibilityLabel={`${c.days ?? ''} ${c.title}. ${c.detail}`}>
      <View style={styles.row}>
        {c.days !== null && <Text style={styles.days}>{c.days}</Text>}
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{c.title}</Text>
          <Text style={styles.detail}>{c.detail}</Text>
        </View>
      </View>
      <View style={styles.rule}>
        <View style={[styles.span, { left: `${c.from * 100}%`, width: `${Math.max(1.5, (c.to - c.from) * 100)}%` }]} />
        <View style={[styles.today, { left: `${c.today * 100}%` }]} />
      </View>
      <View style={styles.months}>
        {c.months.map((m, i) => (
          <Text key={i} style={[styles.month, m.on && { color: C.text }]}>
            {m.letter}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 22, paddingVertical: 20, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  days: { color: C.star, fontFamily: F.poster, fontSize: 84, lineHeight: 76, letterSpacing: -1.5 },
  title: { color: C.text, fontFamily: F.display, fontSize: 21, lineHeight: 26 },
  detail: { marginTop: 5, color: C.textDim, fontFamily: F.medium, fontSize: 14.5, lineHeight: 20 },
  rule: { marginTop: 20, height: 12, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)' },
  span: { position: 'absolute', top: 0, bottom: 0, borderRadius: 6, backgroundColor: C.star },
  today: { position: 'absolute', top: -5, bottom: -5, width: 3, borderRadius: 2, backgroundColor: '#FFFFFF' },
  months: { flexDirection: 'row', marginTop: 10 },
  month: { flex: 1, color: C.textFaint, fontFamily: F.bold, fontSize: 12.5 },
});
