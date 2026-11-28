import React, { useEffect, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from './Tap';
import { GhostButton } from './Buttons';
import { C, F, R } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import { PRO_STATUS_LABEL, countdownOf, type ProMedia, type ProSheetDoc } from '../lib/pro';

/** Compte à rebours vivant (minute par minute) jusqu'au début de campagne. */
function Countdown({ start }: { start: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const left = countdownOf(start, now);
  if (!left) return null;
  const text = left.days > 0 ? `${left.days} j ${left.hours} h` : `${left.hours} h ${left.minutes} min`;
  return (
    <View style={styles.countdown} accessible accessibilityLabel={`Début de campagne dans ${text}`}>
      <Ionicons name="time-outline" size={15} color={C.star} />
      <Text style={styles.countdownText}>Début dans {text}</Text>
    </View>
  );
}

/** En tête de fiche pro : statut, compte à rebours, badge GlobalG.A.P, volume, variétés, calibres. */
export function ProSheetHead({ sheet }: { sheet: ProSheetDoc }) {
  const chips = [...sheet.varieties, ...sheet.calibres];
  return (
    <View style={styles.head}>
      <View style={styles.row}>
        <View style={[styles.status, sheet.status === 'disponible' && styles.statusOn]}>
          <Text style={[styles.statusText, sheet.status === 'disponible' && styles.statusTextOn]}>{PRO_STATUS_LABEL[sheet.status]}</Text>
        </View>
        {sheet.globalgap && (
          <View style={styles.gap} accessible accessibilityLabel="Certifié GlobalG.A.P">
            <View style={styles.gapDot} />
            <Text style={styles.gapText}>Certifié GlobalG.A.P</Text>
          </View>
        )}
      </View>
      {sheet.status === 'bientot' && <Countdown start={sheet.campaign.start} />}
      {sheet.volume && (
        <Text style={styles.volume}>
          Volume annoncé : {sheet.volume.amount.toLocaleString('fr-FR')} {sheet.volume.unit}
        </Text>
      )}
      {chips.length > 0 && (
        <View style={styles.chips}>
          {sheet.varieties.map((t) => (
            <View key={`v-${t}`} style={styles.chip}>
              <Text style={styles.chipText}>{t}</Text>
            </View>
          ))}
          {sheet.calibres.map((t) => (
            <View key={`c-${t}`} style={[styles.chip, styles.chipCal]}>
              <Text style={styles.chipText}>Calibre {t}</Text>
            </View>
          ))}
        </View>
      )}
      {!!sheet.packaging && <Text style={styles.line}>Conditionnement : {sheet.packaging}</Text>}
      {!!sheet.quality && <Text style={styles.line}>{sheet.quality}</Text>}
    </View>
  );
}

function FullVideo({ url, onClose }: { url: string; onClose: () => void }) {
  const player = useVideoPlayer(url, (p) => {
    p.loop = false;
    p.play();
  });
  return (
    <View style={styles.full}>
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls />
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fermer la vidéo" style={styles.fullClose}>
        <Ionicons name="close" size={22} color={C.text} />
      </Pressable>
    </View>
  );
}

/** Galerie de la fiche : défilement horizontal ; un toucher ouvre la photo ou la vidéo en plein écran. */
function Gallery({ media }: { media: ProMedia[] }) {
  const [open, setOpen] = useState<ProMedia | null>(null);
  const { width } = useFrame();
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
        {media.map((m, i) => (
          <Pressable key={`${i}-${m.url}`} onPress={() => setOpen(m)} accessibilityRole="button" accessibilityLabel={`${m.kind === 'video' ? 'Vidéo' : 'Photo'}${m.caption ? ` : ${m.caption}` : ''}, ouvrir en plein écran`} style={styles.tile}>
            {m.kind === 'video' ? (
              <View style={[styles.tileImg, styles.tileVideo]}>
                <Ionicons name="play" size={30} color={C.text} />
              </View>
            ) : (
              <Image source={{ uri: m.url }} style={styles.tileImg} resizeMode="cover" />
            )}
            {!!m.caption && (
              <Text style={styles.caption} numberOfLines={1}>
                {m.caption}
              </Text>
            )}
          </Pressable>
        ))}
      </ScrollView>
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)} statusBarTranslucent>
        {open?.kind === 'video' ? (
          <FullVideo url={open.url} onClose={() => setOpen(null)} />
        ) : open ? (
          <View style={styles.full}>
            <Image source={{ uri: open.url }} style={{ width, height: '100%' }} resizeMode="contain" accessibilityLabel={open.caption || 'Photo'} />
            <Pressable onPress={() => setOpen(null)} accessibilityRole="button" accessibilityLabel="Fermer la photo" style={styles.fullClose}>
              <Ionicons name="close" size={22} color={C.text} />
            </Pressable>
          </View>
        ) : null}
      </Modal>
    </>
  );
}

/** Suite de la fiche pro : logistique, conditions de paiement, galerie, « Faire un programme ». */
export function ProSheetDetails({ sheet, onProgramme }: { sheet: ProSheetDoc; onProgramme: () => void }) {
  const places = [
    ['Port de départ', sheet.logistics.port],
    ['Aéroport de départ', sheet.logistics.airport],
    ['Station de conditionnement', sheet.logistics.station],
  ].filter(([, v]) => !!v);
  return (
    <View style={styles.details}>
      {places.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle} accessibilityRole="header">Logistique</Text>
          {places.map(([label, value]) => (
            <View key={label} style={styles.kv}>
              <Text style={styles.k}>{label}</Text>
              <Text style={styles.v}>{value}</Text>
            </View>
          ))}
        </View>
      )}
      {!!sheet.terms && (
        <View style={styles.card}>
          <Text style={styles.cardTitle} accessibilityRole="header">Conditions de paiement</Text>
          <Text style={styles.terms}>{sheet.terms}</Text>
        </View>
      )}
      {sheet.media.length > 0 && <Gallery media={sheet.media} />}
      {sheet.programmes && <GhostButton label="Faire un programme" icon="calendar-outline" onPress={onProgramme} style={styles.programme} />}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { marginTop: 10, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  status: { borderRadius: R.pill, borderWidth: 1, borderColor: C.lineStrong, paddingHorizontal: 12, paddingVertical: 5 },
  statusOn: { borderColor: 'rgba(168,213,79,0.5)', backgroundColor: C.leafWash },
  statusText: { color: C.textDim, fontFamily: F.heavy, fontSize: 12.5 },
  statusTextOn: { color: C.leaf },
  gap: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: R.pill, borderWidth: 1, borderColor: 'rgba(95,176,74,0.6)', backgroundColor: 'rgba(95,176,74,0.15)', paddingHorizontal: 11, paddingVertical: 5 },
  gapDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#9FDC84' },
  gapText: { color: '#9FDC84', fontFamily: F.heavy, fontSize: 12 },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  countdownText: { color: C.star, fontFamily: F.heavy, fontSize: 14, fontVariant: ['tabular-nums'] },
  volume: { color: C.text, fontFamily: F.bold, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderRadius: R.pill, borderWidth: 1, borderColor: C.lineStrong, paddingHorizontal: 11, paddingVertical: 5 },
  chipCal: { backgroundColor: C.surface },
  chipText: { color: C.textDim, fontFamily: F.bold, fontSize: 12.5 },
  line: { color: C.textDim, fontFamily: F.semi, fontSize: 13.5, lineHeight: 19 },
  details: { marginTop: 18, gap: 12 },
  card: { borderRadius: R.lg, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, padding: 16, gap: 8 },
  cardTitle: { color: C.text, fontFamily: F.display, fontSize: 17 },
  kv: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  k: { color: C.textDim, fontFamily: F.medium, fontSize: 13.5 },
  v: { color: C.text, fontFamily: F.bold, fontSize: 13.5, flexShrink: 1, textAlign: 'right' },
  terms: { color: C.textDim, fontFamily: F.medium, fontSize: 13.5, lineHeight: 20 },
  gallery: { gap: 10, paddingRight: 4 },
  tile: { width: 168 },
  tileImg: { width: 168, height: 118, borderRadius: R.md, backgroundColor: C.raised },
  tileVideo: { alignItems: 'center', justifyContent: 'center' },
  caption: { marginTop: 5, color: C.textDim, fontFamily: F.semi, fontSize: 12.5 },
  full: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', alignItems: 'center', justifyContent: 'center' },
  fullClose: { position: 'absolute', top: 40, right: 18, width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  programme: { alignSelf: 'stretch' },
});
