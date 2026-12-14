import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { RoundButton } from '../components/Buttons';
import { EmptyState } from '../components/EmptyState';
import { NotificationsCard } from '../components/NotificationsCard';
import { PAGE_SCROLL } from '../components/PageSwipe';
import { TabHeader } from '../components/TabHeader';
import { Pressable } from '../components/Tap';
import { byDay, timeLabel } from '../lib/inbox';
import type { Nav } from '../lib/navigation';
import { useStore, type TabId } from '../lib/store';
import { C, F, PAD, R, V } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import { useInbox, type InboxMessage } from '../lib/useInbox';
import { want } from '../lib/wanted';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
/** Pastille posée sur l'image : on sait d'un coup d'œil de quoi parle le message. */
const KIND: Record<InboxMessage['kind'], { icon: IconName; bg: string; ink: string; label: string }> = {
  commande: { icon: 'receipt', bg: C.leaf, ink: C.onLeaf, label: 'Commande' },
  offre: { icon: 'pricetag', bg: C.star, ink: C.onLeaf, label: 'Offre' },
  video: { icon: 'play', bg: V.sun, ink: V.onSun, label: 'Vidéo' },
  photo: { icon: 'image', bg: V.sun, ink: V.onSun, label: 'Photo' },
};

function Row({ message: m, time, fresh, onPress }: { message: InboxMessage; time: string; fresh: boolean; onPress: () => void }) {
  const kind = KIND[m.kind];
  return (
    <Pressable
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={[fresh ? 'Non lu' : '', kind.label, m.title, m.body, time].filter(Boolean).join('. ')}
      style={[styles.row, fresh && styles.rowFresh]}
    >
      <View>
        <View style={styles.art}>
          <Image source={m.image ?? require('../assets/decor/leaf.webp')} style={m.kind === 'commande' || !m.image ? styles.cutout : StyleSheet.absoluteFill} contentFit={m.kind === 'commande' || !m.image ? 'contain' : 'cover'} accessible={false} />
        </View>
        <View style={[styles.kind, { backgroundColor: kind.bg }]}>
          <Ionicons name={kind.icon} size={12} color={kind.ink} />
        </View>
      </View>
      <View style={styles.texts}>
        <Text style={styles.title} numberOfLines={2}>
          {m.title}
        </Text>
        {!!m.body && (
          <Text style={styles.body} numberOfLines={3}>
            {m.body}
          </Text>
        )}
        {!!time && <Text style={[styles.time, fresh && styles.timeFresh]}>{time}</Text>}
      </View>
      {fresh && <View style={styles.dot} />}
    </Pressable>
  );
}

/** Tout ce que Tropicaura a dit au client : ses commandes, les offres du moment, les nouvelles vidéos. */
export function NotificationsScreen() {
  const nav = useNavigation<Nav>();
  const { setTab, isPro } = useStore();
  const { top, bottom } = useFrame();
  const { messages, box, unread, readAll } = useInbox();
  // Ouvrir la page les marque comme lus ; leur point rouge reste le temps de la visite.
  const [fresh, setFresh] = useState<string[]>([]);
  useEffect(() => {
    if (unread.length === 0) return;
    setFresh((f) => [...f, ...unread]);
    readAll();
  }, [unread, readAll]);
  const days = useMemo(() => byDay(messages, box), [messages, box]);

  const leave = (tab: TabId) => {
    setTab(tab);
    nav.popToTop();
  };
  const open = ({ open: o }: InboxMessage) => {
    if (o.to === 'promo') return nav.navigate('Promo', { id: o.id });
    if (o.to === 'box') return nav.navigate('Box', { id: o.id });
    if (o.to === 'produit') return nav.navigate('Product', { id: o.id });
    if (o.to === 'historique') return nav.navigate('History');
    if (o.to === 'demandes') return leave('requests');
    if (o.to === 'marche') return leave('home');
    want(o.to, o.id);
    leave(o.to === 'commande' ? 'orders' : 'videos');
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={PAGE_SCROLL} contentContainerStyle={{ paddingBottom: bottom + 40 }} showsVerticalScrollIndicator={false}>
        <TabHeader poster title="Notifications" scene="notifications" />
        {days.length === 0 ? (
          <EmptyState bare title="Rien de nouveau" body="Les étapes de vos commandes, les offres et les nouvelles vidéos arriveront ici." cta={isPro ? 'Parcourir le catalogue' : 'Parcourir l’étal'} onPress={() => leave('home')} />
        ) : (
          days.map((d, i) => (
            <View key={d.key} style={[styles.day, i === 0 && !isPro && { marginTop: -56 }]}>
              <Text style={styles.dayLabel} accessibilityRole="header">
                {d.label}
              </Text>
              {d.rows.map(({ item, at }) => (
                <Row key={item.id} message={item} time={timeLabel(item, at)} fresh={fresh.includes(item.id)} onPress={() => open(item)} />
              ))}
            </View>
          ))
        )}
        <NotificationsCard style={styles.settings} />
      </ScrollView>
      <View style={[styles.close, { top: top + 12 }]}>
        <RoundButton icon="close" label="Fermer les notifications" onPress={() => nav.goBack()} style={styles.closeGlass} />
      </View>
    </View>
  );
}

const ART = 60;
const styles = StyleSheet.create({
  day: { marginTop: 26, paddingHorizontal: PAD, gap: 8 },
  dayLabel: { marginBottom: 4, color: C.text, fontFamily: F.display, fontSize: 21, lineHeight: 27 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: R.lg, backgroundColor: '#12160E', borderWidth: 1, borderColor: C.line },
  rowFresh: { backgroundColor: '#1C2214', borderColor: C.lineStrong },
  art: { width: ART, height: ART, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: C.surfaceStrong },
  cutout: { width: ART - 12, height: ART - 12 },
  kind: { position: 'absolute', right: -5, bottom: -5, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#12160E' },
  texts: { flex: 1, minWidth: 0 },
  title: { color: C.text, fontFamily: F.bold, fontSize: 15.5, lineHeight: 21 },
  body: { marginTop: 1, color: C.textDim, fontFamily: F.medium, fontSize: 14, lineHeight: 19.5 },
  time: { marginTop: 4, color: C.textFaint, fontFamily: F.semi, fontSize: 12.5 },
  timeFresh: { color: C.leaf },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.heart },
  settings: { marginTop: 30, marginHorizontal: PAD, padding: 18, borderRadius: R.lg, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  close: { position: 'absolute', right: PAD },
  closeGlass: { backgroundColor: 'rgba(17,21,14,0.72)' },
});
