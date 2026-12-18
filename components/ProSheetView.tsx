import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GhostButton } from './Buttons';
import { Campaign } from './pro/Campaign';
import { Certificates } from './pro/Certificates';
import { C, F, R } from '../lib/theme';
import { PRO_STATUS_LABEL, type ProSheetDoc } from '../lib/pro';
import { useT } from '../lib/i18n';

/** En tête de fiche pro : disponibilité (quand elle n'est pas immédiate) et campagne agricole. */
export function ProSheetHead({ sheet }: { sheet: ProSheetDoc }) {
  return (
    <>
      {sheet.status !== 'disponible' && (
        <View style={styles.status}>
          <Text style={styles.statusText}>{PRO_STATUS_LABEL[sheet.status]}</Text>
        </View>
      )}
      <Campaign campaign={sheet.campaign} />
    </>
  );
}

/** Suite de la fiche pro : le produit en clair, certificats, conditions de paiement, programme. Une case vide ne s'affiche pas. */
export function ProSheetDetails({ sheet, onProgramme }: { sheet: ProSheetDoc; onProgramme: () => void }) {
  const { t, fmt } = useT();
  const k = t.pro.facts;
  const facts = (
    [
      [k.varieties, sheet.varieties.join(', ')],
      [k.calibres, sheet.calibres.join(', ')],
      [k.packaging, sheet.packaging],
      [k.quality, sheet.quality],
      [k.volume, sheet.volume ? `${fmt.number(sheet.volume.amount, 2)} ${t.pro.programme.units[sheet.volume.unit] ?? sheet.volume.unit}` : ''],
      [k.port, sheet.logistics.port],
      [k.airport, sheet.logistics.airport],
      [k.station, sheet.logistics.station],
    ] as [string, string][]
  ).filter(([, v]) => !!v);
  return (
    <View>
      {facts.length > 0 && (
        <View style={styles.block}>
          <Text style={styles.heading} accessibilityRole="header">
            {k.title}
          </Text>
          {facts.map(([k, v]) => (
            <View key={k} style={styles.kv}>
              <Text style={styles.k}>{k}</Text>
              <Text style={styles.v}>{v}</Text>
            </View>
          ))}
        </View>
      )}
      <Certificates list={sheet.certificates} />
      {!!sheet.terms && (
        <View style={styles.block}>
          <Text style={styles.heading} accessibilityRole="header">
            {t.pro.paymentTerms}
          </Text>
          <Text style={styles.terms}>{sheet.terms}</Text>
        </View>
      )}
      {sheet.programmes && <GhostButton label={t.pro.programme.title} icon="calendar-outline" onPress={onProgramme} style={{ marginTop: 24, alignSelf: 'stretch' }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  status: { marginTop: 12, alignSelf: 'flex-start', borderRadius: R.pill, borderWidth: 1, borderColor: 'rgba(245,195,68,0.5)', paddingHorizontal: 12, paddingVertical: 5 },
  statusText: { color: C.star, fontFamily: F.heavy, fontSize: 13 },
  block: { marginTop: 26 },
  heading: { color: C.text, fontFamily: F.display, fontSize: 21, marginBottom: 6 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 18, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: C.line },
  k: { color: C.textDim, fontFamily: F.medium, fontSize: 15 },
  v: { flexShrink: 1, textAlign: 'right', color: C.text, fontFamily: F.bold, fontSize: 15 },
  terms: { color: C.textDim, fontFamily: F.medium, fontSize: 15, lineHeight: 22 },
});
