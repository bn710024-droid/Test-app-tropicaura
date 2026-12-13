import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { pushState, readPrefs, turnOff, turnOn, type PushPrefs, type PushState } from '../lib/push';
import { play, setSoundsOn, soundsOn } from '../lib/sounds';
import { useStore } from '../lib/store';
import { C, F, R } from '../lib/theme';
import { useToast } from '../lib/toast';
import { Pressable } from './Tap';

/** Interrupteur de l'application : 44 px de haut, même sur un petit écran. */
export function SwitchRow({ title, detail, value, onChange, busy }: { title: string; detail?: string; value: boolean; onChange: (v: boolean) => void; busy?: boolean }) {
  return (
    <Pressable scaleTo={0.99} disabled={busy} onPress={() => onChange(!value)} accessibilityRole="switch" aria-checked={value} aria-busy={busy} accessibilityLabel={title} style={[styles.row, busy && { opacity: 0.6 }]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {!!detail && <Text style={styles.detail}>{detail}</Text>}
      </View>
      <View style={[styles.track, value && styles.trackOn]}>
        <View style={[styles.knob, value && styles.knobOn]} />
      </View>
    </Pressable>
  );
}

function usePush() {
  const { account } = useStore();
  const toast = useToast();
  const [state, setState] = useState<PushState | null>(null);
  const [prefs, setPrefs] = useState<PushPrefs>(() => readPrefs() ?? { orders: true, offers: true });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    pushState().then((s) => alive && setState(s));
    return () => {
      alive = false;
    };
  }, []);
  const apply = useCallback(
    async (next: PushPrefs) => {
      if (!account) return;
      setBusy(true);
      if (!next.orders && !next.offers) {
        await turnOff();
        setState('eteint');
      } else {
        const result = await turnOn({ id: account.id, type: account.type, country: account.country }, next);
        if (result === 'erreur') toast('Réglage non enregistré. Vérifiez votre connexion, puis réessayez.', { icon: 'alert-circle', tint: C.star });
        else {
          setState(result);
          if (result === 'allume') setPrefs(next);
        }
      }
      setBusy(false);
    },
    [account, toast],
  );
  return { state, prefs, busy, apply };
}

/** Profil : notifications du téléphone et sons de l'application. */
export function NotificationsCard({ style }: { style?: ViewStyle }) {
  const { isPro } = useStore();
  const { state, prefs, busy, apply } = usePush();
  const [sounds, setSounds] = useState(soundsOn);
  const on = state === 'allume';
  return (
    <View style={style}>
      <Text style={styles.head} accessibilityRole="header">
        {state && state !== 'absent' ? 'Notifications et sons' : 'Sons'}
      </Text>
      {state === 'installer' && (
        <View style={styles.hint}>
          <Ionicons name="share-outline" size={20} color={C.leaf} />
          <Text style={styles.hintText}>
            Sur iPhone, les notifications demandent l’application sur votre écran d’accueil : touchez Partager dans Safari, puis « Sur l’écran d’accueil ». Elle s’ouvre à part : vous y entrerez vos coordonnées une nouvelle fois.
          </Text>
        </View>
      )}
      {state === 'refuse' && (
        <View style={styles.hint}>
          <Ionicons name="notifications-off-outline" size={20} color={C.star} />
          <Text style={styles.hintText}>Les notifications sont bloquées dans les réglages de votre téléphone, pour ce navigateur. Autorisez-les là-bas pour les recevoir.</Text>
        </View>
      )}
      {(on || state === 'eteint') && (
        <>
          <SwitchRow title={isPro ? 'Suivi de mes demandes' : 'Suivi de mes commandes'} detail="À chaque étape, même application fermée." value={on && prefs.orders} busy={busy} onChange={(v) => apply({ orders: v, offers: on && prefs.offers })} />
          <SwitchRow title="Offres et nouveautés" detail="Seulement les vraies bonnes affaires." value={on && prefs.offers} busy={busy} onChange={(v) => apply({ orders: on && prefs.orders, offers: v })} />
        </>
      )}
      <SwitchRow
        title="Sons de l’application"
        detail="Ajout au panier, commande envoyée…"
        value={sounds}
        onChange={(v) => {
          setSoundsOn(v);
          setSounds(v);
          if (v) play('love');
        }}
      />
    </View>
  );
}

/** Après une commande : le seul moment où l'on propose les notifications, parce qu'elles servent tout de suite. */
export function NotifyAfterOrder() {
  const { state, busy, apply } = usePush();
  if (state === 'allume') {
    return (
      <View style={[styles.offer, styles.offerOn]}>
        <Ionicons name="notifications" size={22} color={C.leaf} />
        <Text style={[styles.title, { flex: 1 }]}>Vous serez prévenu à chaque étape.</Text>
      </View>
    );
  }
  if (state !== 'eteint') return null;
  return (
    <View style={styles.offer}>
      <Ionicons name="notifications-outline" size={22} color={C.leaf} />
      <Text style={[styles.title, { flex: 1 }]}>Être prévenu quand votre commande part ?</Text>
      <Pressable disabled={busy} onPress={() => apply({ orders: true, offers: false })} accessibilityRole="button" accessibilityLabel="Me prévenir" style={[styles.yes, busy && { opacity: 0.6 }]}>
        <Text style={styles.yesText}>Me prévenir</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { color: C.text, fontFamily: F.display, fontSize: 19, lineHeight: 25, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 8 },
  title: { color: C.text, fontFamily: F.bold, fontSize: 15, lineHeight: 20 },
  detail: { marginTop: 1, color: C.textDim, fontFamily: F.medium, fontSize: 13, lineHeight: 18 },
  track: { width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: C.surfaceStrong },
  trackOn: { backgroundColor: C.leaf },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.text },
  knobOn: { transform: [{ translateX: 20 }], backgroundColor: C.onLeaf },
  hint: { flexDirection: 'row', gap: 12, marginTop: 8, marginBottom: 6, padding: 14, borderRadius: R.md, backgroundColor: 'rgba(0,0,0,0.22)' },
  hintText: { flex: 1, color: C.textDim, fontFamily: F.semi, fontSize: 13.5, lineHeight: 19 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 12, paddingLeft: 16, borderRadius: R.lg, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  offerOn: { minHeight: 68, borderColor: 'rgba(168,213,79,0.4)' },
  yes: { height: 44, paddingHorizontal: 16, borderRadius: R.pill, backgroundColor: C.leaf, justifyContent: 'center' },
  yesText: { color: C.onLeaf, fontFamily: F.heavy, fontSize: 14 },
});
