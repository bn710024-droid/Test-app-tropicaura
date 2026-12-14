import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { TextInput } from '../Input';
import { Pressable } from '../Tap';
import { TEAM_ENDPOINT } from '../../lib/config';
import { success } from '../../lib/haptics';
import { initials } from '../../lib/identity';
import { play } from '../../lib/sounds';
import type { VideoComment } from '../../lib/store';
import { C, F, R, V } from '../../lib/theme';
import type { PublicComment } from '../../lib/videos';

const firstName = (name: string) => name.trim().split(/\s+/)[0];

/**
 * Commentaires d'une vidéo ou d'une publication photo : les miens d'abord, puis ceux des autres
 * clients que l'équipe a choisi d'afficher. Remplit la hauteur que sa fenêtre lui donne.
 */
export function Comments({
  list,
  others = [],
  name,
  onAdd,
  onRemove,
}: {
  list: VideoComment[];
  others?: PublicComment[];
  name: string;
  onAdd: (text: string) => void;
  onRemove: (id: string) => void;
}) {
  const [text, setText] = useState('');
  const ready = text.trim().length > 0;
  const mine = new Set(list.map((c) => c.id));
  const shown = new Set(others.map((c) => c.id));
  const rest = others.filter((c) => !mine.has(c.id));
  const send = () => {
    if (!ready) return;
    onAdd(text);
    setText('');
    success();
    play('send');
  };
  return (
    <View style={styles.root}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {list.length + rest.length === 0 && (
          <View style={styles.none}>
            <Ionicons name="chatbubble-outline" size={30} color={V.sun} />
            <Text style={styles.noneTitle}>Soyez le premier à réagir</Text>
            <Text style={styles.noneText}>Une question, une idée de recette ? L’équipe lit tout.</Text>
          </View>
        )}
        {[...list].reverse().map((c) => (
          <Animated.View key={c.id} entering={FadeInDown.duration(220)} exiting={FadeOut.duration(140)} style={styles.row}>
            <View style={[styles.avatar, styles.avatarMine]}>
              <Text style={[styles.avatarText, { color: V.onSun }]}>{initials(name)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                Vous{TEAM_ENDPOINT && !shown.has(c.id) ? <Text style={styles.pending}> · envoyé à l’équipe</Text> : null}
              </Text>
              <Text style={styles.text}>{c.text}</Text>
            </View>
            <Pressable onPress={() => onRemove(c.id)} hitSlop={4} scaleTo={0.88} accessibilityRole="button" accessibilityLabel={`Supprimer mon commentaire : ${c.text}`} style={styles.remove}>
              <Ionicons name="trash-outline" size={18} color={C.textDim} />
            </Pressable>
          </Animated.View>
        ))}
        {rest.map((c) => (
          <View key={c.id} style={styles.row}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(c.name)}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{c.name}</Text>
              <Text style={styles.text}>{c.text}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.composer}>
        <TextInput
          focusRing={false}
          value={text}
          onChangeText={setText}
          placeholder="Ajouter un commentaire…"
          placeholderTextColor={C.textFaint}
          style={styles.input}
          maxLength={300}
          returnKeyType="send"
          onSubmitEditing={send}
          accessibilityLabel="Votre commentaire"
        />
        <Pressable onPress={send} disabled={!ready} scaleTo={0.88} accessibilityRole="button" accessibilityLabel="Envoyer le commentaire" accessibilityState={{ disabled: !ready }} style={[styles.send, !ready && { opacity: 0.4 }]}>
          <Ionicons name="paper-plane" size={20} color={V.onSun} />
        </Pressable>
      </View>
      {!!TEAM_ENDPOINT && (
        <Text style={styles.note}>
          Notre équipe lit chaque commentaire avant de l’afficher, signé de votre prénom{firstName(name) ? ` (${firstName(name)})` : ''}.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, minHeight: 260 },
  list: { paddingBottom: 12, flexGrow: 1 },
  none: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 20 },
  noneTitle: { marginTop: 10, color: C.text, fontFamily: F.bold, fontSize: 16 },
  noneText: { marginTop: 4, color: C.textDim, fontFamily: F.medium, fontSize: 14, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 11 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: V.sunWash },
  avatarMine: { backgroundColor: V.sun },
  avatarText: { color: V.sun, fontFamily: F.heavy, fontSize: 14 },
  name: { color: C.text, fontFamily: F.bold, fontSize: 14, lineHeight: 19 },
  pending: { color: C.textFaint, fontFamily: F.medium, fontSize: 12.5 },
  text: { marginTop: 1, color: C.textDim, fontFamily: F.medium, fontSize: 15, lineHeight: 21 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 10 },
  input: {
    flex: 1,
    minWidth: 0,
    height: 50,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: V.line,
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 18,
    color: C.text,
    fontFamily: F.semi,
    fontSize: 16,
    outlineStyle: 'none',
  } as object,
  send: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: V.sun },
  note: { marginTop: 8, color: C.textFaint, fontFamily: F.medium, fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
