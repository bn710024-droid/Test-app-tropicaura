import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Pressable } from '../Tap';
import { Sheet } from '../Sheet';
import { GhostButton, PrimaryButton } from '../Buttons';
import { DOTS, rankOf, telLink, waLink, type Step, type Transport } from '../../lib/suivi/model';
import { tick } from '../../lib/haptics';
import { C, F, R } from '../../lib/theme';
import { spring } from '../../lib/spring';
import { localeNow, useT } from '../../lib/i18n';

/**
 * Éléments de la page « Commande en cours » (§ 2.2 et § 5.1) : ligne d'étapes compacte, bloc
 * livreur, détail repliable, note au livreur, avis après livraison.
 */

const hour = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  if (new Date().toDateString() === d.toDateString()) return time;
  return `${d.toLocaleDateString(localeNow(), { day: 'numeric', month: 'short' })} ${time}`;
};

type Icon = React.ComponentProps<typeof Ionicons>['name'];
const iconOf = (id: Step, transport: Transport): Icon =>
  id === 'confirmee' ? 'checkmark' : id === 'preparation' ? 'cube-outline' : id === 'livree' ? 'home' : transport === 'avion' ? 'airplane' : 'boat';

/** 4 pastilles : l'étape en cours en cercle plein de 36 px avec son icône, les autres de 12 px. */
export function StepDots({ status, transport, times }: { status: Step; transport: Transport; times: Partial<Record<Step, string>> }) {
  const reached = rankOf(status);
  const { t } = useT();
  const k = t.orders.ui;
  return (
    <View style={styles.dots} accessibilityRole="list" accessibilityLabel={k.steps}>
      {DOTS.map((d, i) => {
        const r = rankOf(d.id);
        const done = r <= reached;
        const current = r === reached;
        return (
          <View key={d.id} style={styles.dot} accessibilityLabel={k.dotLabel(d.label, current, done)}>
            {i > 0 && <View style={[styles.link, { backgroundColor: done ? C.leaf : 'rgba(255,255,255,0.12)' }]} />}
            <View style={styles.dotBox}>
              {current ? (
                <Animated.View entering={FadeIn.duration(300)} style={styles.dotCurrent}>
                  {d.id === 'expediee' && transport === 'moto' ? (
                    <Image source={require('../../assets/icons/motorbike-fonce.png')} style={{ width: 23, height: 23 }} contentFit="contain" accessible={false} />
                  ) : (
                    <Ionicons name={iconOf(d.id, transport)} size={18} color={C.onLeaf} />
                  )}
                </Animated.View>
              ) : (
                <View style={[styles.dotSmall, done ? { backgroundColor: C.leaf } : styles.dotTodo]} />
              )}
            </View>
            <Text style={[styles.dotLabel, current ? { fontFamily: F.heavy, color: C.text } : done ? { color: C.textDim } : null]} numberOfLines={1}>
              {d.label}
            </Text>
            <Text style={styles.dotTime}>{done ? hour(times[d.id]) : ''}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** Bloc livreur (étape « En route » seulement). */
export function CourierBlock({ courier, etaMin }: { courier: { name: string; phone: string }; etaMin?: number }) {
  const { t } = useT();
  const k = t.orders.ui;
  return (
    <View style={styles.card}>
      <Text style={styles.over}>{k.yourCourier}</Text>
      <Text style={styles.courier} numberOfLines={1}>
        {courier.name}
      </Text>
      {etaMin ? <Text style={styles.eta}>{k.eta(etaMin)}</Text> : null}
      <View style={styles.row}>
        <PrimaryButton label={k.call} icon="call" onPress={() => Linking.openURL(telLink(courier.phone))} style={{ flex: 1 }} />
        <GhostButton label="WhatsApp" icon="logo-whatsapp" onPress={() => Linking.openURL(waLink(courier.phone))} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

/** Détail repliable (articles, total, adresse). */
export function Collapsible({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Animated.View layout={LinearTransition.duration(260)} style={styles.card}>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.collapseHead}>
        <Text style={styles.collapseTitle}>{title}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={C.textDim} />
      </Pressable>
      {open && (
        <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(150)} style={{ marginTop: 12 }}>
          {children}
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** Note pour le livreur : 200 caractères, modifiable jusqu'au statut « en route ». */
export function CourierNote({ initial, editable, onSave }: { initial: string; editable: boolean; onSave: (text: string) => Promise<boolean> }) {
  const [text, setText] = useState(initial);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const { t } = useT();
  const k = t.orders.ui;
  if (!editable) {
    return initial ? (
      <View style={{ marginTop: 14 }}>
        <Text style={styles.over}>{k.noteOver}</Text>
        <Text style={styles.noteText}>{t.orders.quote(initial)}</Text>
      </View>
    ) : null;
  }
  return (
    <View style={{ marginTop: 14 }}>
      <Text style={styles.over}>{k.noteOver}</Text>
      <TextInput
        value={text}
        onChangeText={(v) => {
          setText(v.slice(0, 200));
          setState('idle');
        }}
        maxLength={200}
        multiline
        placeholder={k.notePlaceholder}
        placeholderTextColor={C.textFaint}
        style={styles.input}
        accessibilityLabel={k.noteLabel}
      />
      <View style={[styles.row, { alignItems: 'center', justifyContent: 'space-between' }]}>
        <Text style={styles.count}>{text.length}/200</Text>
        {state === 'saved' && <Text style={[styles.eta, { marginTop: 0 }]}>{k.saved}</Text>}
        {state === 'error' && <Text style={styles.error}>{k.sendFailed}</Text>}
        <PrimaryButton
          label={t.common.save}
          loading={state === 'saving'}
          disabled={text.trim() === initial.trim()}
          onPress={async () => {
            setState('saving');
            setState((await onSave(text.trim())) ? 'saved' : 'error');
          }}
          style={{ minWidth: 140 }}
        />
      </View>
    </View>
  );
}

/** Étoile : même saut que le cœur des favoris (0,72 en 80 ms, puis ressort). */
function Star({ on, n, onPress }: { on: boolean; n: number; onPress: () => void }) {
  const scale = useSharedValue(1);
  const { t } = useT();
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      scaleTo={0.84}
      onPress={() => {
        tick();
        scale.value = withSequence(withTiming(0.72, { duration: 80 }), spring(1, { damping: 7, stiffness: 320 }));
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={t.orders.ui.stars(n)}
      style={styles.star}
    >
      <Animated.View style={style}>
        <Ionicons name={on ? 'star' : 'star-outline'} size={36} color={C.leaf} />
      </Animated.View>
    </Pressable>
  );
}

/**
 * Avis après livraison : feuille du bas qui s'ouvre une seule fois, 1 s après l'arrivée sur la
 * page ; 5 étoiles, commentaire facultatif de 300 caractères, « Envoyer » et « Plus tard ».
 */
export function RatingSheet({ reference, account, onSend }: { reference: string; account: string; onSend: (stars: number, comment: string) => Promise<boolean> }) {
  // Noté une fois l'avis bien reçu : « Plus tard » ou un envoi raté la laisse revenir à la visite suivante.
  const key = `tropicaura-avis:${account}:${reference}`;
  const [open, setOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'error'>('idle');
  const { t } = useT();
  const k = t.orders.ui;
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    AsyncStorage.getItem(key).then((seen) => {
      if (!alive || seen) return;
      timer = setTimeout(() => setOpen(true), 1000);
    });
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [key]);
  return (
    <Sheet visible={open} onClose={() => setOpen(false)} title={k.rateTitle}>
      <View style={styles.stars} accessibilityRole="radiogroup">
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} n={n} on={n <= stars} onPress={() => setStars(n)} />
        ))}
      </View>
      <TextInput
        value={comment}
        onChangeText={(v) => setComment(v.slice(0, 300))}
        maxLength={300}
        multiline
        placeholder={k.commentPlaceholder}
        placeholderTextColor={C.textFaint}
        style={styles.input}
        accessibilityLabel={k.comment}
      />
      <Text style={[styles.count, { textAlign: 'right' }]}>{comment.length}/300</Text>
      {state === 'error' && <Text style={[styles.error, { textAlign: 'center' }]}>{k.sendRetry}</Text>}
      <View style={[styles.row, { marginTop: 12 }]}>
        <GhostButton label={k.later} onPress={() => setOpen(false)} style={{ flex: 1 }} />
        <PrimaryButton
          label={t.common.send}
          disabled={stars === 0}
          loading={state === 'sending'}
          onPress={async () => {
            setState('sending');
            if (await onSend(stars, comment.trim())) {
              AsyncStorage.setItem(key, '1');
              setOpen(false);
            } else setState('error');
          }}
          style={{ flex: 1 }}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', marginTop: 18 },
  dot: { flex: 1, alignItems: 'center' },
  link: { position: 'absolute', right: '50%', top: 16.5, height: 3, width: '100%', borderRadius: 2 },
  dotBox: { height: 36, justifyContent: 'center', alignItems: 'center' },
  dotCurrent: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.leaf, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 0px 0px 5px rgba(168,213,79,0.18)' },
  dotSmall: { width: 12, height: 12, borderRadius: 6 },
  dotTodo: { borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)', backgroundColor: C.bg },
  dotLabel: { marginTop: 7, color: C.textFaint, fontFamily: F.bold, fontSize: 12.5 },
  dotTime: { marginTop: 2, minHeight: 16, color: C.textFaint, fontFamily: F.medium, fontSize: 11.5, fontVariant: ['tabular-nums'] },
  card: { marginTop: 16, padding: 16, borderRadius: R.lg, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line },
  over: { color: C.textFaint, fontFamily: F.bold, fontSize: 12, letterSpacing: 0.8 },
  courier: { marginTop: 4, color: C.text, fontFamily: F.heavy, fontSize: 19 },
  eta: { marginTop: 3, color: C.leaf, fontFamily: F.bold, fontSize: 14.5 },
  row: { flexDirection: 'row', gap: 10, marginTop: 14 },
  collapseHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 28 },
  collapseTitle: { color: C.text, fontFamily: F.heavy, fontSize: 16 },
  noteText: { marginTop: 4, color: C.textDim, fontFamily: F.medium, fontSize: 14.5 },
  input: {
    marginTop: 8,
    minHeight: 84,
    padding: 12,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: 'rgba(0,0,0,0.25)',
    color: C.text,
    fontFamily: F.medium,
    fontSize: 15,
    textAlignVertical: 'top',
  },
  count: { marginTop: 4, color: C.textFaint, fontFamily: F.medium, fontSize: 12.5 },
  error: { color: C.danger, fontFamily: F.bold, fontSize: 14 },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 4, marginBottom: 8 },
  star: { width: 50, height: 50, alignItems: 'center', justifyContent: 'center' },
});
