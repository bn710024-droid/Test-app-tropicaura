import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { GhostButton, PrimaryButton } from '../Buttons';
import { Field } from '../Field';
import { Pressable } from '../Tap';
import { PRO_NOW, dayOf, proSteps, stageOfStatus, stampOf } from '../../lib/proTrack';
import type { ProRequest } from '../../lib/store';
import type { OrderItem } from '../../lib/suivi/items';
import { isPhone } from '../../lib/identity';
import { C, F, PAD, R } from '../../lib/theme';

const BAND = 300;

/** Numéro WhatsApp auquel l'équipe écrit : donné par l'acheteur, corrigeable tant que la demande est ouverte. */
function WhatsappLine({ value, editable, onSave }: { value: string; editable: boolean; onSave: (v: string) => Promise<boolean> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!draft || !isPhone(draft)) return setError('Indiquez un numéro avec l’indicatif du pays.');
    setBusy(true);
    const ok = await onSave(draft.trim());
    setBusy(false);
    if (ok) return setDraft(null);
    setError('Le numéro n’a pas pu être envoyé. Vérifiez la connexion, puis réessayez.');
  };
  if (draft !== null) {
    return (
      <View style={styles.wa}>
        <View style={{ flex: 1 }}>
          <Field label="Votre numéro WhatsApp" value={draft} onChangeText={(t: string) => { setDraft(t); setError(''); }} error={error || undefined} keyboardType="phone-pad" maxLength={24} />
          <View style={{ flexDirection: 'row', gap: 18, marginTop: 4 }}>
            <Pressable onPress={save} disabled={busy} accessibilityRole="button" style={styles.waAction}>
              <Text style={styles.waLink}>{busy ? 'Envoi…' : 'Enregistrer'}</Text>
            </Pressable>
            <Pressable onPress={() => { setDraft(null); setError(''); }} accessibilityRole="button" style={styles.waAction}>
              <Text style={[styles.waLink, { color: C.textDim }]}>Annuler</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.wa}>
      <Ionicons name="logo-whatsapp" size={26} color="#63D486" />
      <View style={{ flex: 1 }}>
        <Text style={styles.waLabel}>Nous vous écrivons au</Text>
        <Text style={styles.waNumber}>{value || 'Numéro manquant'}</Text>
      </View>
      {editable && (
        <Pressable onPress={() => setDraft(value)} accessibilityRole="button" accessibilityLabel="Modifier mon numéro WhatsApp" style={styles.waAction}>
          <Text style={styles.waLink}>{value ? 'Modifier' : 'Ajouter'}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** Photo du champ derrière l'en-tête du suivi pro. */
function Band({ height }: { height: number }) {
  return (
    <View style={[styles.band, { height }]} aria-hidden>
      <Image source={require('../../assets/suivi/v2/validee-pro-mobile.webp')} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '40%' }} accessible={false} />
      <LinearGradient colors={['rgba(8,10,6,0.78)', 'rgba(8,10,6,0.25)', C.bg]} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
    </View>
  );
}

/** Aucune demande en cours : la même page, vide, et le chemin vers le catalogue. */
export function ProTrackingEmpty({ top, header, onBrowse }: { top: number; header: React.ReactNode; onBrowse: () => void }) {
  return (
    <View>
      <Band height={BAND + top} />
      {header}
      <View style={[styles.body, { paddingTop: 130 }]}>
        <Text style={styles.nowTitle} accessibilityRole="header">
          Aucune demande en cours
        </Text>
        <Text style={styles.nowText}>Votre prochaine demande se suivra ici : notre réponse, le contrat, puis la livraison.</Text>
        <PrimaryButton label="Voir le catalogue" onPress={onBrowse} style={{ marginTop: 22 }} />
      </View>
    </View>
  );
}

/** Suivi d'une demande pro : où elle en est, le contact WhatsApp, les sept étapes datées, les produits demandés. */
export function ProTracking({ request: r, item, top, header, cards, onWhatsapp, onAgain }: { request: ProRequest; item: OrderItem; top: number; header: React.ReactNode; cards: React.ReactNode; onWhatsapp: (v: string) => Promise<boolean>; onAgain: () => void }) {
  const stage = r.status === 'annulee' ? 'annulee' : (r.stage ?? stageOfStatus(r.status));
  const created = new Date(r.createdAt).toISOString();
  const steps = proSteps(stage, r.marks ?? [], created);
  const over = stage === 'livree' || stage === 'annulee';
  return (
    <View>
      <Band height={BAND + top} />
      {header}
      <Text style={styles.ref}>
        {r.number} · envoyée le {dayOf(created)}
      </Text>
      <View style={styles.body}>
        {cards}
        <View style={styles.now}>
          <Text style={styles.nowTitle} accessibilityRole="header">
            {PRO_NOW[stage].title}
          </Text>
          <Text style={styles.nowText}>{PRO_NOW[stage].text}</Text>
          <WhatsappLine value={r.whatsapp || r.phone} editable={!over} onSave={onWhatsapp} />
        </View>

        <View style={styles.steps} accessibilityLabel={`Étapes de la demande ${r.number}`}>
          {steps.map((s, i) => (
            <View key={s.id} style={styles.step} accessible accessibilityLabel={`${s.label}${s.state === 'now' ? ', étape en cours' : s.state === 'done' ? ', faite' : ', à venir'}${s.at ? `, ${stampOf(s.at)}` : ''}`}>
              {i < steps.length - 1 && <View style={[styles.wire, s.state === 'done' && steps[i + 1].state !== 'todo' && { backgroundColor: C.star }]} />}
              <View style={[styles.dot, s.state === 'done' && styles.dotDone, s.state === 'now' && styles.dotNow]} />
              <Text style={[styles.stepText, s.state === 'todo' && { color: C.textFaint }]}>{s.label}</Text>
              <Text style={styles.stepAt}>{stampOf(s.at)}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.heading} accessibilityRole="header">
          Ce que vous demandez
        </Text>
        {item.lines.map((l, i) => (
          <View key={`${l.key}-${i}`} style={styles.ware}>
            <Image source={item.wares[i]?.src as number} style={styles.thumb} contentFit="contain" accessible={false} />
            <Text style={styles.wareText}>{l.text}</Text>
            <Text style={styles.wareAmount}>{l.amount}</Text>
          </View>
        ))}
        <View style={styles.fact}>
          <Text style={styles.factKey}>Estimation {r.incoterm}</Text>
          <Text style={styles.total}>{r.unpriced && r.unpriced >= r.lines.length ? 'À confirmer' : item.total}</Text>
        </View>
        {!!r.destination && (
          <View style={styles.fact}>
            <Text style={styles.factKey}>Destination</Text>
            <Text style={styles.factVal}>{r.destination}</Text>
          </View>
        )}
        {!!r.note && <Text style={styles.note}>« {r.note} »</Text>}
        {item.canReorder && <GhostButton label="Refaire cette demande" icon="refresh" onPress={onAgain} style={{ marginTop: 22, alignSelf: 'stretch' }} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  ref: { marginTop: -10, paddingHorizontal: PAD, color: '#E6E3D8', fontFamily: F.semi, fontSize: 14.5, textShadowColor: 'rgba(0,0,0,0.8)', textShadowRadius: 8 },
  body: { paddingHorizontal: PAD, paddingTop: 96 },
  now: { padding: 18, borderRadius: R.lg, borderWidth: 1, borderColor: 'rgba(245,195,68,0.42)', backgroundColor: '#231C08' },
  nowTitle: { color: C.text, fontFamily: F.display, fontSize: 24, lineHeight: 30 },
  nowText: { marginTop: 7, color: '#DED5BB', fontFamily: F.medium, fontSize: 15.5, lineHeight: 23 },
  wa: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(245,195,68,0.22)', flexDirection: 'row', alignItems: 'center', gap: 12 },
  waLabel: { color: '#DED5BB', fontFamily: F.medium, fontSize: 14 },
  waNumber: { marginTop: 1, color: C.text, fontFamily: F.heavy, fontSize: 17, fontVariant: ['tabular-nums'] },
  waAction: { minHeight: 44, justifyContent: 'center' },
  waLink: { color: C.star, fontFamily: F.heavy, fontSize: 15 },
  steps: { marginTop: 28 },
  step: { minHeight: 48, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingLeft: 38 },
  wire: { position: 'absolute', left: 11, top: 14, bottom: -10, width: 2, backgroundColor: '#33382B' },
  dot: { position: 'absolute', left: 5, top: 5, width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: '#555B49', backgroundColor: C.bg },
  dotDone: { backgroundColor: C.star, borderColor: C.star },
  dotNow: { left: 1, top: 1, width: 22, height: 22, borderRadius: 11, borderWidth: 6, borderColor: C.star },
  stepText: { flex: 1, color: C.text, fontFamily: F.heavy, fontSize: 16.5, lineHeight: 24 },
  stepAt: { color: C.textDim, fontFamily: F.medium, fontSize: 13.5, lineHeight: 24, fontVariant: ['tabular-nums'] },
  heading: { marginTop: 22, marginBottom: 4, color: C.text, fontFamily: F.display, fontSize: 21 },
  ware: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  thumb: { width: 54, height: 54 },
  wareText: { flex: 1, color: C.text, fontFamily: F.bold, fontSize: 15, lineHeight: 21 },
  wareAmount: { color: C.text, fontFamily: F.heavy, fontSize: 15 },
  fact: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, paddingTop: 13 },
  factKey: { color: C.textDim, fontFamily: F.medium, fontSize: 15 },
  factVal: { flexShrink: 1, textAlign: 'right', color: C.text, fontFamily: F.bold, fontSize: 15 },
  total: { color: C.text, fontFamily: F.heavy, fontSize: 19 },
  note: { marginTop: 14, color: C.textDim, fontFamily: F.medium, fontSize: 15, lineHeight: 22 },
});
