import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorText } from '../components/Motion';
import { Pressable } from '../components/Tap';
import { useNavigation } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AddressSheet } from '../components/AddressSheet';
import { GhostButton, PrimaryButton } from '../components/Buttons';
import { Field } from '../components/Field';
import { PAGE_SCROLL } from '../components/PageSwipe';
import { TAB_BAR_SPACE } from '../components/TabBar';
import { TabHeader } from '../components/TabHeader';
import { countryName } from '../lib/countries';
import { formatAddress, kgText } from '../lib/format';
import { initials, isEmail, isPhone } from '../lib/identity';
import type { Nav } from '../lib/navigation';
import { TEAM_ENDPOINT, TEST_TOOLS } from '../lib/config';
import { useStore } from '../lib/store';
import { useT, type Lang } from '../lib/i18n';
import { LanguageChips } from '../components/LanguageChoice';
import { NotificationsCard } from '../components/NotificationsCard';
import { C, F, PAD, R, SCENE_CARD } from '../lib/theme';
import { useToast } from '../lib/toast';
import { useFrame } from '../lib/useFrame';
import { mirror } from '../lib/rtl';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Errors = Partial<Record<'name' | 'email' | 'phone' | 'whatsapp' | 'form', string>>;

function Row({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const { t } = useT();
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={t.profile.row(label, value || t.profile.notSet)}
    >
      <Ionicons style={mirror(icon)} name={icon} size={18} color={C.textDim} />
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={[styles.rowValue, !value && { color: C.textFaint }]} numberOfLines={1}>
          {value || t.profile.notSet}
        </Text>
      </View>
    </View>
  );
}

export function ProfileScreen() {
  const nav = useNavigation<Nav>();
  const {
    account,
    favorites,
    byId,
    isPro,
    address,
    addresses,
    updateAccount,
    signOut,
    deleteAccount,
    usesModes,
    rules,
    catalogOrigin,
    catalogExample,
  } = useStore();
  const toast = useToast();
  const { t } = useT();
  const { bottom } = useFrame();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [sheet, setSheet] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!account) return null;

  // La langue suit le compte : elle s'applique tout de suite et reste enregistrée avec lui.
  const changeLang = (l: Lang) => {
    updateAccount({ lang: l });
  };

  const startEdit = () => {
    setName(account.name);
    setCompany(account.company);
    setEmail(account.email);
    setPhone(account.phone);
    setWhatsapp(account.whatsapp || account.phone);
    setErrors({});
    setEditing(true);
  };
  const edit = (setter: (t: string) => void) => (t: string) => {
    setter(t);
    setErrors({});
  };

  const save = () => {
    const next: Errors = {};
    const mail = email.trim();
    const tel = phone.trim();
    if (name.trim().length < 2) next.name = t.profile.errors.name;
    if (mail && !isEmail(mail)) next.email = t.profile.errors.email;
    if (tel && !isPhone(tel))
      next.phone = t.profile.errors.phone;
    if (isPro) {
      if (!mail) next.email = t.profile.errors.emailNeeded;
      if (!tel) next.phone = t.profile.errors.phoneNeeded;
      if (!isPhone(whatsapp)) next.whatsapp = t.profile.errors.whatsapp;
    } else if (!mail && !tel) {
      next.form = t.profile.errors.keepOne;
    }
    if (Object.keys(next).length > 0) return setErrors(next);
    const result = updateAccount({
      name: name.trim(),
      company: company.trim(),
      email: mail,
      phone: tel,
      whatsapp: isPro ? whatsapp : '',
    });
    if (!result.ok) return setErrors({ form: result.error });
    setEditing(false);
    toast(result.notice ?? t.profile.updated);
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={PAGE_SCROLL}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE + bottom + 16 }}
      >
        <TabHeader poster title={t.profile.headerTitle} accent={t.profile.headerAccent} scene="profil" />

        <View style={[styles.card, styles.identity]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(account.name)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {account.name}
            </Text>
            <View style={styles.badge}>
              <Ionicons
                name={isPro ? 'briefcase-outline' : 'person-outline'}
                size={13}
                color={C.leaf}
              />
              <Text style={styles.badgeText} numberOfLines={1}>
                {isPro
                  ? t.profile.proWith(t.profile.activities[account.activity ?? 'autre'])
                  : t.profile.particulier}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle} accessibilityRole="header">
              {t.profile.contact}
            </Text>
            {!editing && (
              <Pressable
                onPress={startEdit}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t.profile.editContact}
                style={({ pressed }) => [styles.linkHit, pressed && { opacity: 0.6 }]}
              >
                <Text style={styles.link}>{t.common.edit}</Text>
              </Pressable>
            )}
          </View>

          {editing ? (
            <View>
              <Field
                label={t.profile.name}
                value={name}
                onChangeText={edit(setName)}
                error={errors.name}
                autoCapitalize="words"
                maxLength={60}
                containerStyle={{ marginTop: -14 }}
              />
              {isPro && (
                <Field
                  label={t.profile.company}
                  optional
                  value={company}
                  onChangeText={edit(setCompany)}
                  autoCapitalize="words"
                  maxLength={60}
                />
              )}
              <Field
                label={t.profile.email}
                optional={!isPro}
                value={email}
                onChangeText={edit(setEmail)}
                error={errors.email}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={80}
              />
              <Field
                label={t.profile.phone}
                optional={!isPro}
                value={phone}
                onChangeText={edit(setPhone)}
                error={errors.phone}
                placeholder={t.profile.phonePlaceholder}
                keyboardType="phone-pad"
                maxLength={24}
              />
              {isPro && (
                <Field
                  label={t.profile.whatsapp}
                  value={whatsapp}
                  onChangeText={edit(setWhatsapp)}
                  error={errors.whatsapp}
                  placeholder={t.profile.whatsappPlaceholder}
                  keyboardType="phone-pad"
                  maxLength={24}
                />
              )}
              {!!errors.form && <ErrorText style={styles.error}>{errors.form}</ErrorText>}
              <PrimaryButton label={t.common.save} onPress={save} style={{ marginTop: 18 }} />
              <GhostButton
                label={t.common.cancel}
                onPress={() => setEditing(false)}
                style={{ marginTop: 10 }}
              />
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              {isPro && <Row icon="business-outline" label={t.profile.company} value={account.company} />}
              <Row icon="mail-outline" label={t.profile.email} value={account.email} />
              <Row icon="call-outline" label={t.profile.phone} value={account.phone} />
              <Row
                icon="globe-outline"
                label={t.profile.country}
                value={account.country ? countryName(account.country) : ''}
              />
              {isPro && (
                <Row
                  icon="logo-whatsapp"
                  label={t.profile.whatsapp}
                  value={account.whatsapp || (account.phone ? t.profile.sameNumber : '')}
                />
              )}
            </View>
          )}
        </View>

        {isPro ? (
          <View style={styles.card}>
            <Text style={[styles.cardTitle, { marginBottom: 12 }]} accessibilityRole="header">
              {t.profile.proSpace}
            </Text>
            {usesModes ? (
              <>
                <Text style={styles.bullet}>
                  {t.profile.ruleAir(kgText(rules.avion.minKg), kgText(rules.avion.stepKg))}
                </Text>
                <Text style={styles.bullet}>
                  {rules.bateau.containerKg
                    ? t.profile.ruleSeaRef(rules.bateau.minContainers, rules.bateau.containerLabel, kgText(rules.bateau.containerKg))
                    : t.profile.ruleSea(rules.bateau.minContainers)}
                </Text>
              </>
            ) : (
              <Text style={styles.bullet}>{t.profile.ruleStandard(kgText(rules.standard.minKg))}</Text>
            )}
            <Text style={styles.bullet}>{t.profile.ruleIncoterms}</Text>
            <Text style={styles.bullet}>{t.profile.ruleNoPayment}</Text>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle} accessibilityRole="header">
                {t.profile.delivery}
              </Text>
              <Pressable
                onPress={() => setSheet(true)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={address ? t.profile.manageAddresses : t.profile.addAddress}
                style={({ pressed }) => [styles.linkHit, pressed && { opacity: 0.6 }]}
              >
                <Text style={styles.link}>{address ? t.profile.manage : t.profile.add}</Text>
              </Pressable>
            </View>
            {address ? (
              <>
                <Text style={styles.rowValue}>{address.name}</Text>
                <Text style={styles.addressText}>{formatAddress(address)}</Text>
                {addresses.length > 1 && (
                  <Text style={styles.small}>{t.profile.otherAddresses(addresses.length - 1)}</Text>
                )}
              </>
            ) : (
              <Text style={styles.addressText}>{t.profile.noAddress}</Text>
            )}
          </View>
        )}

        <Pressable onPress={() => nav.navigate('Favorites')} accessibilityRole="button" accessibilityLabel={t.profile.myFavorites} style={[styles.card, styles.favorites]}>
          <Ionicons name="heart" size={22} color={C.heart} />
          <Text style={[styles.cardTitle, { flex: 1 }]}>{t.profile.myFavorites}</Text>
          <Text style={styles.favCount}>{favorites.filter((id) => byId[id]).length}</Text>
          <Ionicons style={mirror()} name="chevron-forward" size={18} color={C.textDim} />
        </Pressable>

        <NotificationsCard style={styles.card} />

        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 6 }]} accessibilityRole="header">
            {t.profile.language}
          </Text>
          <Text style={[styles.addressText, { marginBottom: 12 }]}>{t.profile.languageHint}</Text>
          <LanguageChips onChange={changeLang} pro={account?.type === 'pro'} />
        </View>

        <View style={styles.card}>
          <Text style={[styles.cardTitle, { marginBottom: 10 }]} accessibilityRole="header">
            {t.profile.yourData}
          </Text>
          <Text style={styles.addressText}>
            {TEAM_ENDPOINT ? t.profile.dataSynced(isPro) : t.profile.dataLocal(isPro)}
          </Text>
          {/* Origine du catalogue : détail technique, en test seulement. Un client voit juste s'il est hors réseau. */}
          {TEST_TOOLS ? (
            <Text style={[styles.addressText, { marginTop: 10 }]}>
              {catalogOrigin === 'base' ? t.profile.testCatalogTower(!!catalogExample) : t.profile.testCatalog(catalogOrigin)}
            </Text>
          ) : catalogOrigin !== 'base' ? (
            <Text style={[styles.addressText, { marginTop: 10 }]}>{t.profile.offlineCatalog}</Text>
          ) : null}
        </View>

        <View style={styles.actions}>
          <GhostButton label={t.profile.logout} icon="log-out-outline" onPress={signOut} />
          {deleting ? (
            <View style={styles.deleteBox}>
              <Text style={styles.deleteText}>{t.profile.deleteConfirm}</Text>
              <View style={styles.deleteRow}>
                <Pressable
                  onPress={deleteAccount}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.linkHit, pressed && { opacity: 0.6 }]}
                >
                  <Text style={[styles.link, { color: C.danger }]}>{t.profile.deleteYes}</Text>
                </Pressable>
                <Pressable
                  onPress={() => setDeleting(false)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.linkHit, pressed && { opacity: 0.6 }]}
                >
                  <Text style={styles.link}>{t.profile.deleteNo}</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setDeleting(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.center, pressed && { opacity: 0.6 }]}
            >
              <Text style={styles.muted}>{t.profile.deleteAccount}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
      {!isPro && <AddressSheet visible={sheet} onClose={() => setSheet(false)} />}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  favorites: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  favCount: { color: C.textDim, fontFamily: F.heavy, fontSize: 15, fontVariant: ['tabular-nums'] },
  card: {
    marginHorizontal: PAD,
    marginBottom: 14,
    padding: 18,
    borderRadius: R.lg,
    backgroundColor: SCENE_CARD,
    borderWidth: 1,
    borderColor: C.line,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  linkLabel: { color: C.text, fontFamily: F.bold, fontSize: 14.5, lineHeight: 19 },
  linkScope: { marginTop: 2, color: C.textFaint, fontFamily: F.medium, fontSize: 12.5, lineHeight: 17 },
  linkDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.textFaint },
  linkDotOn: { backgroundColor: C.leaf },
  linkState: { color: C.textFaint, fontFamily: F.semi, fontSize: 12 },
  linkStateOn: { color: C.leaf },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.leaf,
  },
  avatarText: { color: C.onLeaf, fontFamily: F.heavy, fontSize: 20 },
  name: { color: C.text, fontFamily: F.display, fontSize: 22, lineHeight: 28 },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: C.leafWash,
    maxWidth: '100%',
  },
  badgeText: { flexShrink: 1, color: C.leaf, fontFamily: F.bold, fontSize: 12.5 },

  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  cardTitle: { color: C.text, fontFamily: F.display, fontSize: 19, lineHeight: 24 },
  linkHit: { minHeight: 44, justifyContent: 'center' },
  link: { color: C.leaf, fontFamily: F.bold, fontSize: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowLabel: { color: C.textFaint, fontFamily: F.semi, fontSize: 12, lineHeight: 16 },
  rowValue: { color: C.text, fontFamily: F.bold, fontSize: 15, lineHeight: 21 },
  addressText: { color: C.textDim, fontFamily: F.medium, fontSize: 14, lineHeight: 21 },
  small: { marginTop: 8, color: C.textFaint, fontFamily: F.semi, fontSize: 12.5 },
  bullet: { color: C.textDim, fontFamily: F.medium, fontSize: 14, lineHeight: 22 },
  error: { marginTop: 12, color: C.danger, fontFamily: F.semi, fontSize: 13.5, lineHeight: 19 },

  actions: { paddingHorizontal: PAD, marginTop: 6, gap: 4 },
  center: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  muted: {
    color: C.textDim,
    fontFamily: F.semi,
    fontSize: 13.5,
    textDecorationLine: 'underline',
  },
  deleteBox: {
    marginTop: 10,
    padding: 14,
    borderRadius: R.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,132,117,0.4)',
  },
  deleteText: { color: C.text, fontFamily: F.semi, fontSize: 14, lineHeight: 20 },
  deleteRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, marginTop: 4 },
});
