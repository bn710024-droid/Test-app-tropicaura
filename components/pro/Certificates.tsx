import React, { useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from '../Tap';
import { PrimaryButton } from '../Buttons';
import { liveCertificates, type ProCertificate } from '../../lib/pro';
import { longDate } from '../../lib/proTrack';
import { C, F, R } from '../../lib/theme';
import { useFrame } from '../../lib/useFrame';
import { tNow, useT } from '../../lib/i18n';

const ZOOM = 2.4;
const metaOf = (c: ProCertificate) => [c.until ? tNow().pro.cert.until(longDate(c.until)) : '', c.holder ? tNow().pro.cert.holder(c.holder) : ''].filter(Boolean).join(' · ');

function Viewer({ certificate: c, onClose }: { certificate: ProCertificate; onClose: () => void }) {
  const { width, top, bottom } = useFrame();
  const [area, setArea] = useState(0);
  const [big, setBig] = useState(false);
  const { t } = useT();
  const k = t.pro.cert;
  const w = width - 40;
  const facts: [string, string][] = [
    ...(c.number ? ([[k.numberKey, c.number]] as [string, string][]) : []),
    ...(c.holder ? ([[k.holderKey, c.holder]] as [string, string][]) : []),
    ...(c.until ? ([[k.untilKey, longDate(c.until)]] as [string, string][]) : []),
  ];
  return (
    <View style={[styles.viewer, { paddingTop: top + 14, paddingBottom: bottom + 16 }]}>
      <View style={styles.viewerHead}>
        <Text style={styles.viewerTitle} accessibilityRole="header" numberOfLines={2}>
          {c.name}
        </Text>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t.common.close} style={styles.close}>
          <Ionicons name="close" size={22} color={C.text} />
        </Pressable>
      </View>
      {/* Un toucher agrandit le document, un autre le ramène ; agrandi, on le fait défiler du doigt. */}
      <View style={{ flex: 1 }} onLayout={(e) => setArea(e.nativeEvent.layout.height)}>
        {area > 0 && (
          <ScrollView key={String(big)} scrollEnabled={big} showsVerticalScrollIndicator={false}>
            <ScrollView horizontal scrollEnabled={big} showsHorizontalScrollIndicator={false}>
              <Pressable onPress={() => setBig((v) => !v)} feedback="none" accessibilityRole="button" accessibilityLabel={big ? k.shrink : k.enlarge}>
                <Image source={{ uri: c.image }} style={[styles.paper, { width: w * (big ? ZOOM : 1), height: area * (big ? ZOOM : 1) }]} resizeMode="contain" accessibilityLabel={k.document(c.name)} />
              </Pressable>
            </ScrollView>
          </ScrollView>
        )}
      </View>
      <View style={{ marginTop: 14 }}>
        {facts.map(([k, v]) => (
          <View key={k} style={styles.fact}>
            <Text style={styles.factKey}>{k}</Text>
            <Text style={styles.factVal}>{v}</Text>
          </View>
        ))}
      </View>
      <PrimaryButton label={t.common.close} onPress={onClose} style={{ marginTop: 14 }} />
    </View>
  );
}

/** Certificats du produit. Avec un document : un toucher l'affiche en grand. */
export function Certificates({ list }: { list: ProCertificate[] }) {
  const [open, setOpen] = useState<ProCertificate | null>(null);
  const shown = liveCertificates(list);
  if (shown.length === 0) return null;
  return (
    <View style={{ marginTop: 26 }}>
      <Text style={styles.heading} accessibilityRole="header">
        {shown.length > 1 ? tNow().pro.cert.many : tNow().pro.cert.one}
      </Text>
      {shown.map((c, i) => (
        <Pressable key={`${i}-${c.name}`} disabled={!c.image} onPress={() => setOpen(c)} accessibilityRole={c.image ? 'button' : 'text'} accessibilityLabel={c.image ? tNow().pro.cert.showNamed(c.name) : tNow().pro.cert.dialog(c.name)} style={styles.card}>
          {c.image ? <Image source={{ uri: c.image }} style={styles.mini} resizeMode="contain" /> : <Ionicons name="ribbon-outline" size={26} color="#9FDC84" />}
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{c.name}</Text>
            {!!metaOf(c) && <Text style={styles.meta}>{metaOf(c)}</Text>}
          </View>
          {!!c.image && <Text style={styles.see}>{tNow().pro.cert.show}</Text>}
        </Pressable>
      ))}
      <Modal visible={!!open} animationType="fade" onRequestClose={() => setOpen(null)} statusBarTranslucent>
        {open && <Viewer certificate={open} onClose={() => setOpen(null)} />}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { color: C.text, fontFamily: F.display, fontSize: 21 },
  card: { marginTop: 12, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 16, borderRadius: R.md, borderWidth: 1, borderColor: 'rgba(159,220,132,0.35)', backgroundColor: 'rgba(95,176,74,0.10)' },
  mini: { width: 56, height: 76, borderRadius: 5, backgroundColor: '#F8F6EF' },
  name: { color: C.text, fontFamily: F.heavy, fontSize: 16 },
  meta: { marginTop: 2, color: C.textDim, fontFamily: F.medium, fontSize: 14, lineHeight: 19 },
  see: { color: '#9FDC84', fontFamily: F.heavy, fontSize: 15 },
  viewer: { flex: 1, backgroundColor: '#070905', paddingHorizontal: 20 },
  viewerHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 },
  viewerTitle: { flex: 1, color: C.text, fontFamily: F.display, fontSize: 22, lineHeight: 28 },
  close: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  // Papier clair : un certificat détouré, au texte noir, reste lisible sur le fond sombre.
  paper: { backgroundColor: '#F8F6EF', borderRadius: 6 },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.line },
  factKey: { color: C.textDim, fontFamily: F.medium, fontSize: 15 },
  factVal: { flexShrink: 1, textAlign: 'right', color: C.text, fontFamily: F.bold, fontSize: 15 },
});
