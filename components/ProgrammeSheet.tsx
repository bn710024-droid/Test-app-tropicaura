import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Sheet } from './Sheet';
import { Field } from './Field';
import { PrimaryButton } from './Buttons';
import { Pressable } from './Tap';
import { C, F, R } from '../lib/theme';
import { useStore } from '../lib/store';
import { useToast } from '../lib/toast';
import { countryName, countryNameFr } from '../lib/countries';
import { useT } from '../lib/i18n';
import type { ProSheetDoc } from '../lib/pro';
import type { ProgrammeInput } from '../lib/transmission';

const UNITS: ProgrammeInput['unit'][] = ['kg', 'tonnes', 'conteneurs'];
const FREQ: ProgrammeInput['frequency'][] = ['hebdomadaire', 'mensuelle', 'ponctuelle'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function Chips<T extends string>({ label, options, value, onPick, multi }: { label: string; options: [T, string][]; value: T[]; onPick: (v: T) => void; multi?: boolean }) {
  return (
    <View style={styles.block}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips} accessibilityRole={multi ? undefined : 'radiogroup'} accessibilityLabel={label}>
        {options.map(([v, text]) => {
          const on = value.includes(v);
          return (
            <Pressable
              key={v}
              onPress={() => onPick(v)}
              accessibilityRole={multi ? 'checkbox' : 'radio'}
              accessibilityState={multi ? { checked: on } : { selected: on }}
              aria-checked={on}
              accessibilityLabel={text}
              style={[styles.chip, on && styles.chipOn]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{text}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/**
 * « Faire un programme » : une quantité étalée dans le temps (calibres, conditionnement, quantité,
 * début, fin, fréquence, destination). Envoyé à l'équipe ; compte pro obligatoire.
 */
export function ProgrammeSheet({ visible, onClose, productId, productName, sheet }: { visible: boolean; onClose: () => void; productId: string; productName: string; sheet: ProSheetDoc }) {
  const { account, sendProgramme } = useStore();
  const toast = useToast();
  const { t } = useT();
  const k = t.pro.programme;
  // Pays du compte proposé dans la langue affichée ; laissé tel quel, il part en français à notre équipe.
  const accountCountry = account?.country ? countryName(account.country) : '';
  const [calibres, setCalibres] = useState<string[]>([]);
  const [packaging, setPackaging] = useState(sheet.packaging);
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<ProgrammeInput['unit']>('tonnes');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [frequency, setFrequency] = useState<ProgrammeInput['frequency']>('hebdomadaire');
  const [country, setCountry] = useState(accountCountry);
  const [place, setPlace] = useState('');
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const qty = Number(quantity.replace(',', '.'));
    const e: Record<string, string> = {};
    if (!(qty > 0)) e.quantity = k.errQty;
    if (!DAY.test(start)) e.start = k.errStart;
    if (end && !DAY.test(end)) e.end = k.errEndFormat;
    if (end && DAY.test(start) && DAY.test(end) && end < start) e.end = k.errEnd;
    if (!country.trim()) e.country = k.errCountry;
    setErrors(e);
    if (Object.keys(e).length > 0) return;
    setBusy(true);
    const result = await sendProgramme({
      productId,
      product: productName,
      calibres,
      packaging: packaging.trim(),
      quantity: qty,
      unit,
      start,
      end: end || null,
      frequency,
      destination: {
        country: account?.country && country.trim() === accountCountry ? countryNameFr(account.country) : country.trim(),
        place: place.trim(),
      },
      details: details.trim(),
    });
    setBusy(false);
    toast(result.message);
    if (result.ok) onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={k.title}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
        <Text style={styles.intro}>{k.intro(productName)}</Text>
        {sheet.calibres.length > 0 && (
          <Chips label={k.calibres} multi options={sheet.calibres.map((c) => [c, k.calibre(c)] as [string, string])} value={calibres} onPick={(c) => setCalibres((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]))} />
        )}
        <Field label={k.packaging} optional value={packaging} onChangeText={setPackaging} maxLength={120} containerStyle={styles.block} />
        <Field label={k.totalQty} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" error={errors.quantity} containerStyle={styles.block} />
        <Chips label={k.unit} options={UNITS.map((u) => [u, k.units[u]] as [ProgrammeInput['unit'], string])} value={[unit]} onPick={setUnit} />
        <View style={styles.two}>
          <Field label={k.start} placeholder={k.datePlaceholder} value={start} onChangeText={setStart} maxLength={10} error={errors.start} containerStyle={styles.half} />
          <Field label={k.end} optional placeholder={k.datePlaceholder} value={end} onChangeText={setEnd} maxLength={10} error={errors.end} containerStyle={styles.half} />
        </View>
        <Chips label={k.frequency} options={FREQ.map((f) => [f, k.frequencies[f]] as [ProgrammeInput['frequency'], string])} value={[frequency]} onPick={setFrequency} />
        <View style={styles.two}>
          <Field label={k.country} value={country} onChangeText={setCountry} maxLength={60} error={errors.country} containerStyle={styles.half} />
          <Field label={k.place} optional value={place} onChangeText={setPlace} maxLength={80} containerStyle={styles.half} />
        </View>
        <Field label={k.details} optional value={details} onChangeText={setDetails} multiline maxLength={600} containerStyle={styles.block} />
        <PrimaryButton label={k.send} onPress={submit} loading={busy} loadingLabel={k.sending} style={styles.send} />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12, paddingBottom: 8 },
  intro: { color: C.textDim, fontFamily: F.medium, fontSize: 14, lineHeight: 20 },
  block: {},
  label: { color: C.textDim, fontFamily: F.bold, fontSize: 13, marginBottom: 7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', borderRadius: R.pill, borderWidth: 1, borderColor: C.lineStrong, paddingHorizontal: 14 },
  chipOn: { borderColor: C.leaf, backgroundColor: C.leafWash },
  chipText: { color: C.textDim, fontFamily: F.bold, fontSize: 13.5 },
  chipTextOn: { color: C.leaf },
  two: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  send: { marginTop: 6 },
});
