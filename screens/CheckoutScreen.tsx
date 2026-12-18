import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BumpText, ErrorText } from '../components/Motion';
import { Pressable } from '../components/Tap';
import { TextInput } from '../components/Input';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { AddressSheet } from '../components/AddressSheet';
import { Backdrop } from '../components/Backdrop';
import { PrimaryButton, RoundButton } from '../components/Buttons';
import { EmptyState } from '../components/EmptyState';
import { countryName, transportZone } from '../lib/countries';
import { TEAM_ENDPOINT } from '../lib/config';
import { euro, formatAddress, money, round2 } from '../lib/format';
import { isPhone } from '../lib/identity';
import { LocateError, locateCoords } from '../lib/locate';
import type { Nav, RootStackParamList } from '../lib/navigation';
import { promoGains } from '../lib/promotions';
import { OrderLocation, useStore } from '../lib/store';
import { C, F, PAD, R } from '../lib/theme';
import { useFrame } from '../lib/useFrame';
import { success, tick, warn } from '../lib/haptics';
import { play } from '../lib/sounds';
import { useT } from '../lib/i18n';

const NOTE_MAX = 140;
const MOPED_DARK = require('../assets/icons/moped-outline-fonce.png');
const MOPED_LIGHT = require('../assets/icons/moped-outline-clair.png');
/** Nom d'une devise pour le client : « F CFA », « € », sinon le code. */
const curName = (c: string) => (c === 'XOF' ? 'F CFA' : c === 'EUR' ? '€' : c === 'USD' ? '$' : c);

function Option({
  title,
  detail,
  price,
  icon,
  selected,
  onPress,
}: {
  title: string;
  detail: string;
  /** Ligne de prix, sous le détail. */
  price?: string;
  /** Icône Ionicons, ou `moto` (livraison à domicile au Sénégal, par nos livreurs à moto). */
  icon: React.ComponentProps<typeof Ionicons>['name'] | 'moto';
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        tick();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={[title, detail, price].filter(Boolean).join(', ')}
      style={({ pressed }) => [
        styles.option,
        selected && styles.optionOn,
        pressed && { opacity: 0.7 },
      ]}
    >
      <View style={[styles.optionIcon, selected && { backgroundColor: C.leaf }]}>
        {icon === 'moto' ? (
          // Mobylette en petite image (1,5 Ko) : pas de police d'icônes de 1,3 Mo pour une seule icône.
          <Image source={selected ? MOPED_DARK : MOPED_LIGHT} style={{ width: 21, height: 21 }} contentFit="contain" accessible={false} />
        ) : (
          <Ionicons name={icon} size={18} color={selected ? C.onLeaf : C.textDim} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.optionDetail}>{detail}</Text>
        {!!price && <Text style={styles.optionPrice}>{price}</Text>}
      </View>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={22}
        color={selected ? C.leaf : C.textFaint}
      />
    </Pressable>
  );
}

export function CheckoutScreen() {
  const nav = useNavigation<Nav>();
  const { t } = useT();
  const k = t.checkout;
  const only = useRoute<RouteProp<RootStackParamList, 'Checkout'>>().params?.only;
  const {
    account,
    cartLines: allLines,
    totalsByCurrency: allTotals,
    address,
    contact,
    placeOrder,
    setTab,
    delivery,
    payments,
    transportFees,
    clientCurrency,
    byId,
    promoProgress,
  } = useStore();
  // « Commander » depuis une box : elle seule, dans sa devise ; le reste du panier attend.
  const single = only ? byId[only] : undefined;
  const cartLines = useMemo(() => (only ? allLines.filter((l) => l.id === only) : allLines), [only, allLines]);
  const totalsByCurrency = useMemo(
    () => (single ? cartLines.map((l) => ({ currency: single.currency ?? 'EUR', amount: round2(single.price * l.qty) })) : allTotals),
    [single, cartLines, allTotals],
  );
  const { top, bottom } = useFrame();
  const [transport, setTransport] = useState(true);
  // Pour soi par défaut ; « C'est pour un proche ? » est un simple lien.
  const [forOther, setForOther] = useState(false);
  // Position pour le livreur : demandée d'elle-même à l'ouverture (commande pour soi, avec
  // transport). Beaucoup de clients ne connaissent pas leur rue : la position remplace l'adresse.
  // Refusée ou introuvable, la commande part quand même ; le livreur appelle le client.
  const [coords, setCoords] = useState<OrderLocation | null>(null);
  const [locState, setLocState] = useState<'idle' | 'locating' | 'ok' | 'denied' | 'unavailable'>('idle');
  const [landmark, setLandmark] = useState('');
  const [paymentId, setPaymentId] = useState<string>(payments[0].id);
  // Numéro de l'inscription, déjà rempli ; modifiable d'un appui.
  const knownPhone = contact.phone || account?.phone || '';
  const [phone, setPhone] = useState(knownPhone);
  const [editPhone, setEditPhone] = useState(!knownPhone);
  const [otherPhone, setOtherPhone] = useState('');
  const [locLink, setLocLink] = useState('');
  const [note, setNote] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [errors, setErrors] = useState<{ phone?: string; otherPhone?: string }>({});
  // Validation en cours : un second appui ne peut pas créer une seconde commande.
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  const scrollRef = useRef<ScrollView>(null);
  const contactY = useRef(0);

  // Devises : on n'additionne jamais des montants de devises différentes, et aucune
  // conversion n'est inventée. Total incertain → paiement bloqué, l'équipe confirme.
  const currencies = totalsByCurrency.map((t) => t.currency);
  // Panier en plusieurs devises : on commande une devise à la fois (jamais de somme entre devises).
  // Par défaut, celle du pays du client ; les autres produits restent au panier.
  const [payCur, setPayCur] = useState<string | null>(null);
  const multi = currencies.length > 1;
  const chosenCur = multi ? (payCur && currencies.includes(payCur) ? payCur : currencies.includes(clientCurrency) ? clientCurrency : currencies[0]) : null;
  const lineCur = (id: string) => byId[id]?.currency ?? 'EUR';
  const groupIds = only ? cartLines.map((l) => l.id) : chosenCur ? cartLines.filter((l) => lineCur(l.id) === chosenCur).map((l) => l.id) : undefined;
  const singleCur = chosenCur ?? (currencies.length === 1 ? currencies[0] : clientCurrency);
  // Pays de livraison : celui d'une adresse enregistrée, sinon celui du compte (inscription).
  const country = address?.country ?? account?.country ?? '';
  // Le transport est forfaitaire, selon le pays de destination, dans la devise du panier (celle
  // de la zone du compte pour les produits emballés). Sans transport, rien n'est ajouté.
  const zone = country ? transportZone(country, transportFees, singleCur ?? clientCurrency) : null;
  const fee = zone ? zone.fee : null;
  const feeCurrency = zone?.currency ?? clientCurrency;
  // Aucun montant réglé dans cette devise : tarif à confirmer, paiement en attente de l'équipe.
  const feeUnknown = transport && !!country && fee === null;
  const destination = country ? countryName(country) : '';
  // Cadeaux et livraison offerte, d'après ce qui est commandé et le pays de livraison.
  const gains = promoGains(promoProgress({ destination: country || null, currency: singleCur ?? clientCurrency, lineIds: groupIds }));
  const shipFree = transport && !!gains.shipping && !!fee;
  const transportCost = transport && !shipFree ? (fee ?? 0) : 0;
  const saved = round2(
    cartLines.filter((l) => !groupIds || groupIds.includes(l.id)).reduce((s, l) => s + (byId[l.id]?.was !== undefined ? (byId[l.id].was! - byId[l.id].price) * l.qty : 0), 0),
  );
  // Un forfait d'une autre devise que le panier n'est jamais additionné : total à confirmer.
  const mixed = singleCur === null || feeUnknown || (transportCost > 0 && feeCurrency !== singleCur);
  const goods = totalsByCurrency.find((t) => t.currency === singleCur)?.amount ?? 0;
  const payable = mixed ? 0 : round2(goods + transportCost);
  const totalText = mixed ? k.toConfirm : money(payable, singleCur ?? undefined);
  // Sénégal : livraison à domicile par nos livreurs (moto), coordonnée par notre équipe.
  const homeSN = country === 'SN';
  // Europe : GP — seules les modalités réellement configurées sont présentées.
  const gp = country ? delivery.gp.find((g) => g.country === country) : undefined;
  const europe = country ? transportZone(country, transportFees, clientCurrency).id === 'eu' : false;
  const wantsPosition = transport && !forOther;

  const sharePosition = useCallback(async () => {
    setLocState('locating');
    try {
      const c = await locateCoords();
      if (!alive.current) return;
      setCoords({ ...c, at: Date.now() });
      setLocState('ok');
    } catch (e) {
      if (!alive.current) return;
      setLocState(e instanceof LocateError && e.reason === 'denied' ? 'denied' : 'unavailable');
    }
  }, []);
  // Une seule demande automatique, dès que la commande est « pour moi, avec transport ».
  const asked = useRef(false);
  useEffect(() => {
    if (!wantsPosition || asked.current || cartLines.length === 0) return;
    asked.current = true;
    const id = setTimeout(sharePosition, 0);
    return () => clearTimeout(id);
  }, [wantsPosition, sharePosition, cartLines.length]);

  const confirm = () => {
    if (sending.current) return;
    const tel = phone.trim();
    const other = otherPhone.trim();
    const next: typeof errors = {};
    if (!tel) next.phone = k.errPhoneMissing;
    else if (!isPhone(tel)) next.phone = k.errPhoneIncomplete;
    if (forOther) {
      if (!other) next.otherPhone = k.errOtherMissing;
      else if (!isPhone(other)) next.otherPhone = k.errPhoneIncomplete;
    }
    setErrors(next);
    if (next.phone) setEditPhone(true);
    if (next.otherPhone) {
      warn();
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    if (next.phone) {
      warn();
      scrollRef.current?.scrollTo({ y: Math.max(0, contactY.current - 12), animated: true });
      return;
    }
    // Transport sans tarif dans cette devise : la commande part quand même, sans rien inventer ;
    // notre équipe confirme le transport avant le paiement (le bouton le dit : « Envoyer la commande »).
    const payment = payments.find((p) => p.id === paymentId) ?? payments[0];
    // Ce que le livreur doit savoir, en une ligne : repère (position non partagée), proche, mot du client.
    const words = [
      forOther ? `Commande pour un proche, commandée par ${tel}` : '',
      wantsPosition && locState !== 'ok' && landmark.trim() ? `Repère : ${landmark.trim()}` : '',
      note.trim(),
    ]
      .filter(Boolean)
      .join(' · ');
    sending.current = true;
    setBusy(true);
    // Aucun prestataire de paiement n'est branché : cette courte attente tient lieu de réponse.
    // L'écran de réussite ne s'ouvre qu'une fois la commande réellement enregistrée.
    setTimeout(() => {
      if (!alive.current) return;
      const order = placeOrder({
        transport,
        payment: payment.title,
        note: words,
        // Commande pour un proche : son numéro sert à la livraison, celui du client reste enregistré.
        contact: { email: contact.email || account?.email || '', phone: forOther ? other : tel },
        saveContact: !forOther,
        location: wantsPosition ? coords : null,
        forSelf: !forOther,
        locationLink: forOther && locLink.trim() ? locLink.trim() : undefined,
        country,
        lineIds: groupIds,
      });
      success();
      play('success');
      nav.replace('Success', { orderId: order.id });
    }, 600);
  };

  const header = (
    <View style={[styles.header, { paddingTop: top + 4 }]}>
      <RoundButton icon="close" label={t.common.close} onPress={() => nav.goBack()} />
      <Text style={styles.headerTitle} accessibilityRole="header">
        {k.title}
      </Text>
      <View style={{ width: 46 }} />
    </View>
  );

  if (cartLines.length === 0) {
    return (
      <View style={styles.root}>
        <Backdrop />
        {header}
        <EmptyState
          title={k.emptyTitle}
          body={k.emptyBody}
          cta={t.cart.emptyCta}
          onPress={() => {
            setTab('home');
            nav.popToTop();
          }}
        />
      </View>
    );
  }

  const position = {
    locating: { icon: 'navigate-outline', title: k.pos.locating, detail: k.pos.comeToYou },
    ok: {
      icon: 'location',
      title: k.pos.atPosition,
      detail: k.pos.saved(coords?.accuracy ? Math.round(coords.accuracy) : null),
    },
    denied: { icon: 'location-outline', title: k.pos.notShared, detail: k.pos.willCall },
    unavailable: { icon: 'location-outline', title: k.pos.notFound, detail: k.pos.willCall },
    idle: { icon: 'navigate-outline', title: k.pos.atPosition, detail: k.pos.comeToYou },
  }[locState] as { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; detail: string };

  return (
    <View style={styles.root}>
      <Backdrop />
      {header}
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: 24 }}
        >
          {multi && (
            <>
              <Text style={[styles.section, { marginTop: 8 }]} accessibilityRole="header">
                {k.whichNow}
              </Text>
              <Text style={styles.sectionHint}>
                {k.multiHint(currencies.map(curName))}
              </Text>
              <View accessibilityRole="radiogroup" style={[styles.group, { marginTop: 12 }]}>
                {totalsByCurrency.map((tot) => {
                  const n = cartLines.filter((l) => lineCur(l.id) === tot.currency).length;
                  return (
                    <Option
                      key={tot.currency}
                      title={k.productsIn(curName(tot.currency))}
                      detail={k.nProducts(n)}
                      price={money(tot.amount, tot.currency)}
                      icon="bag-handle-outline"
                      selected={chosenCur === tot.currency}
                      onPress={() => setPayCur(tot.currency)}
                    />
                  );
                })}
              </View>
            </>
          )}
          <Text style={[styles.section, { marginTop: multi ? 26 : 8 }]} accessibilityRole="header">
            {k.delivery}
          </Text>
          <View accessibilityRole="radiogroup" style={styles.group}>
            <Option
              title={k.withTransport}
              detail={homeSN ? k.homeSN : k.weShip(destination)}
              price={fee == null ? (country ? k.rateToConfirm : k.rateByCountry) : `+ ${money(fee, feeCurrency)}`}
              icon={homeSN ? 'moto' : 'airplane-outline'}
              selected={transport}
              onPress={() => setTransport(true)}
            />
            <Option
              title={k.withoutTransport}
              detail={k.pickupDetail}
              price={k.noTransportFee}
              icon="cube-outline"
              selected={!transport}
              onPress={() => setTransport(false)}
            />
          </View>
          {!transport && (
            <Text style={styles.hint}>
              {k.warehouseHint}
            </Text>
          )}

          {wantsPosition && (
            <View style={[styles.option, styles.locCard]} accessibilityLiveRegion="polite" testID="position-livreur">
              <View style={[styles.optionIcon, { backgroundColor: locState === 'ok' ? C.leaf : C.leafWash }]}>
                <Ionicons name={position.icon} size={18} color={locState === 'ok' ? C.onLeaf : C.leaf} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>{position.title}</Text>
                <Text style={styles.optionDetail}>{position.detail}</Text>
              </View>
              {(locState === 'ok' || locState === 'denied' || locState === 'unavailable') && (
                <Pressable onPress={sharePosition} accessibilityRole="button" accessibilityLabel={locState === 'ok' ? k.pos.updateLabel : k.pos.retryLabel} hitSlop={8}>
                  <Text style={styles.edit}>{locState === 'ok' ? k.pos.update : k.pos.retry}</Text>
                </Pressable>
              )}
            </View>
          )}
          {wantsPosition && (locState === 'denied' || locState === 'unavailable') && (
            <TextInput
              value={landmark}
              onChangeText={setLandmark}
              placeholder={k.landmarkPlaceholder}
              placeholderTextColor={C.textFaint}
              style={[styles.input, { marginTop: 10 }]}
              maxLength={120}
              accessibilityLabel={k.landmarkLabel}
            />
          )}

          {transport && forOther && (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.fieldLabel}>{k.otherPhone}</Text>
              <TextInput
                value={otherPhone}
                onChangeText={(t) => {
                  setOtherPhone(t);
                  setErrors((e) => ({ ...e, otherPhone: undefined }));
                }}
                placeholder={k.withCountryCode}
                placeholderTextColor={C.textFaint}
                style={[styles.input, !!errors.otherPhone && { borderColor: C.danger }]}
                keyboardType="phone-pad"
                maxLength={24}
                accessibilityLabel={k.otherPhone}
              />
              {!!errors.otherPhone && <ErrorText style={styles.error}>{errors.otherPhone}</ErrorText>}
              <Text style={styles.fieldLabel}>
                {k.locLink}<Text style={styles.optional}> · {k.optionalTag}</Text>
              </Text>
              <TextInput
                value={locLink}
                onChangeText={setLocLink}
                placeholder={k.locLinkPlaceholder}
                placeholderTextColor={C.textFaint}
                style={styles.input}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={300}
                accessibilityLabel={k.locLinkLabel}
              />
              <Text style={styles.hint}>{k.locLinkHint}</Text>
            </View>
          )}

          {transport && (
            <View style={styles.links}>
              <Pressable
                onPress={() => {
                  tick();
                  setForOther((v) => !v);
                  setErrors((e) => ({ ...e, otherPhone: undefined }));
                }}
                accessibilityRole="button"
                hitSlop={6}
              >
                <Text style={styles.link}>{forOther ? k.forMeAfterAll : k.forOther}</Text>
              </Pressable>
              <Pressable onPress={() => setSheet(true)} accessibilityRole="button" hitSlop={6} accessibilityLabel={address ? k.addressEdit(formatAddress(address)) : k.addAddressLabel}>
                <Text style={styles.link} numberOfLines={1}>
                  {address ? k.address(formatAddress(address)) : k.addAddress}
                </Text>
              </Pressable>
            </View>
          )}
          {transport && gp && (
            <Text style={styles.hint}>
              {k.gp(destination, gp.options.includes('domicile'), gp.options.some((o) => o !== 'domicile'))}
            </Text>
          )}
          {transport && !gp && europe && (
            <Text style={styles.hint}>
              {k.gpEurope}
            </Text>
          )}

          <View
            onLayout={(e) => {
              contactY.current = e.nativeEvent.layout.y;
            }}
          >
            <Text style={styles.section} accessibilityRole="header">
              {k.yourNumber}
            </Text>
            {editPhone ? (
              <TextInput
                value={phone}
                onChangeText={(t) => {
                  setPhone(t);
                  setErrors((e) => ({ ...e, phone: undefined }));
                }}
                placeholder={k.withCountryCode}
                placeholderTextColor={C.textFaint}
                style={[styles.input, !!errors.phone && { borderColor: C.danger }]}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                returnKeyType="done"
                maxLength={24}
                accessibilityLabel={k.phoneLabel}
              />
            ) : (
              <Pressable
                onPress={() => setEditPhone(true)}
                accessibilityRole="button"
                accessibilityLabel={k.phoneEdit(phone)}
                style={({ pressed }) => [styles.option, styles.phoneRow, pressed && { opacity: 0.7 }]}
              >
                <View style={styles.optionIcon}>
                  <Ionicons name="call-outline" size={18} color={C.textDim} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionTitle}>{phone}</Text>
                  <Text style={styles.optionDetail}>{k.phoneFor}</Text>
                </View>
                <Text style={styles.edit}>{t.common.edit}</Text>
              </Pressable>
            )}
            {!!errors.phone && <ErrorText style={styles.error}>{errors.phone}</ErrorText>}
          </View>

          <Text style={styles.section} accessibilityRole="header">
            {k.payment}
          </Text>
          <View accessibilityRole="radiogroup" style={styles.group}>
            {payments.map((p) => (
              <Option
                key={p.id}
                title={p.title}
                detail={p.detail}
                icon={
                  (p.icon in Ionicons.glyphMap ? p.icon : 'card-outline') as keyof typeof Ionicons.glyphMap
                }
                selected={paymentId === p.id}
                onPress={() => setPaymentId(p.id)}
              />
            ))}
          </View>

          {noteOpen ? (
            <>
              <View style={styles.noteHead}>
                <Text style={[styles.section, { marginTop: 0, marginBottom: 0 }]} accessibilityRole="header">
                  {transport ? k.noteCourier : k.noteTeam}
                </Text>
                <Text style={styles.counter}>
                  {note.length}/{NOTE_MAX}
                </Text>
              </View>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder={transport ? k.noteCourierPlaceholder : k.noteTeamPlaceholder}
                placeholderTextColor={C.textFaint}
                style={styles.note}
                multiline
                autoFocus
                maxLength={NOTE_MAX}
                textAlignVertical="top"
                accessibilityLabel={transport ? k.noteCourierLabel : k.noteTeamLabel}
              />
            </>
          ) : (
            <Pressable onPress={() => setNoteOpen(true)} accessibilityRole="button" hitSlop={6} style={styles.addNote}>
              <Ionicons name="add" size={18} color={C.leaf} />
              <Text style={styles.link}>{transport ? k.addNoteCourier : k.addNoteTeam}</Text>
            </Pressable>
          )}

          <View style={styles.summary}>
            {totalsByCurrency.length > 0 ? (
              totalsByCurrency.filter((tot) => !chosenCur || tot.currency === chosenCur).map((tot) => (
                <View key={tot.currency} style={styles.sumRow}>
                  <Text style={styles.sumLabel} numberOfLines={1}>
                    {multi ? k.productsIn(curName(tot.currency)) : k.products}
                  </Text>
                  <Text style={styles.sumValue}>{money(tot.amount, tot.currency)}</Text>
                </View>
              ))
            ) : (
              <View style={styles.sumRow}>
                <Text style={styles.sumLabel}>
                  {k.productsCount(cartLines.length)}
                </Text>
                <Text style={styles.sumValue}>{money(goods, singleCur ?? undefined)}</Text>
              </View>
            )}
            {transport && (
              <Animated.View
                entering={FadeInDown.duration(200)}
                exiting={FadeOut.duration(120)}
                style={styles.sumRow}
              >
                <Text style={styles.sumLabel} numberOfLines={1}>
                  {destination ? k.transportTo(destination) : k.transport}
                </Text>
                {shipFree && <Text style={styles.sumWas}>{money(fee ?? 0, feeCurrency)}</Text>}
                <Text style={[styles.sumValue, fee == null && styles.sumMuted, shipFree && styles.sumFree]}>
                  {fee == null ? (country ? k.toConfirm : k.byCountry) : shipFree ? k.free : money(fee, feeCurrency)}
                </Text>
              </Animated.View>
            )}
            {gains.gifts.map((g) => (
              <View key={g.promoId} style={styles.sumRow}>
                <Text style={styles.sumLabel} numberOfLines={2}>
                  {k.gift(g.qty, g.name, g.label ?? '')}
                </Text>
                <Text style={[styles.sumValue, styles.sumFree]}>{k.free}</Text>
              </View>
            ))}
            <View style={styles.divider} />
            <View style={styles.sumRow}>
              <Text style={styles.totalLabel}>
                {transport ? k.totalToPay : k.totalNoTransport}
              </Text>
              <BumpText value={payable} style={styles.totalValue}>
                {totalText}
              </BumpText>
            </View>
            {saved > 0 && !mixed && <Text style={[styles.sumNote, styles.sumFree]}>{k.youSave(money(saved + (shipFree ? (fee ?? 0) : 0), singleCur ?? undefined))}</Text>}
            {mixed && (
              <Text style={styles.sumNote}>
                {k.mixedNote(destination)}
              </Text>
            )}
          </View>

          <View style={styles.demo}>
            <Ionicons name="information-circle-outline" size={17} color={C.textDim} />
            <Text style={styles.demoText}>
              {TEAM_ENDPOINT
                ? k.noCharge
                : k.demo}
            </Text>
          </View>
        </ScrollView>

        <View style={[styles.bar, { paddingBottom: bottom + 4 }]}>
          <PrimaryButton
            label={mixed ? k.sendOrder : k.payConfirm}
            trailing={totalText}
            onPress={confirm}
            loading={busy}
            loadingLabel={TEAM_ENDPOINT ? k.sending : k.simulated}
          />
        </View>
      </KeyboardAvoidingView>
      <AddressSheet visible={sheet} onClose={() => setSheet(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  headerTitle: { color: C.text, fontFamily: F.display, fontSize: 20 },
  section: {
    marginTop: 26,
    marginBottom: 12,
    color: C.text,
    fontFamily: F.display,
    fontSize: 19,
    lineHeight: 24,
  },
  sectionHint: {
    marginTop: -6,
    color: C.textDim,
    fontFamily: F.medium,
    fontSize: 13.5,
    lineHeight: 19,
  },
  group: { gap: 10 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    minHeight: 66,
    borderRadius: R.lg,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  optionOn: { borderColor: 'rgba(168,213,79,0.5)', backgroundColor: C.leafWash },
  addAddress: { borderStyle: 'dashed', borderColor: C.lineStrong },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.surfaceStrong,
  },
  optionTitle: { color: C.text, fontFamily: F.bold, fontSize: 15, lineHeight: 20 },
  optionDetail: {
    marginTop: 1,
    color: C.textDim,
    fontFamily: F.medium,
    fontSize: 13.5,
    lineHeight: 19,
  },
  optionPrice: {
    marginTop: 5,
    color: C.text,
    fontFamily: F.heavy,
    fontSize: 14,
    lineHeight: 19,
    fontVariant: ['tabular-nums'],
  },
  edit: { color: C.leaf, fontFamily: F.bold, fontSize: 14, paddingHorizontal: 4 },
  hint: {
    marginTop: 10,
    paddingHorizontal: 4,
    color: C.textDim,
    fontFamily: F.medium,
    fontSize: 13.5,
    lineHeight: 20,
  },
  beneRow: { flexDirection: 'row', gap: 10 },
  bene: {
    flex: 1,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.lineStrong,
  },
  beneOn: { borderColor: C.leaf, backgroundColor: C.leafWash },
  beneText: { color: C.textDim, fontFamily: F.bold, fontSize: 13.5, textAlign: 'center' },
  beneTextOn: { color: C.leaf, fontFamily: F.heavy },
  snTitle: { color: C.text, fontFamily: F.bold, fontSize: 14.5, lineHeight: 20 },
  snText: {
    marginTop: 6,
    color: C.textDim,
    fontFamily: F.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  snOk: {
    marginTop: 10,
    color: C.leaf,
    fontFamily: F.semi,
    fontSize: 13,
    lineHeight: 19,
  },
  snNote: {
    marginTop: 10,
    color: C.star,
    fontFamily: F.semi,
    fontSize: 12.5,
    lineHeight: 18,
  },
  locateBtn: {
    alignSelf: 'flex-start',
    marginTop: 12,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 15,
    borderRadius: R.pill,
    borderWidth: 1,
    borderColor: 'rgba(168,213,79,0.6)',
    backgroundColor: C.leafWash,
  },
  locateBtnText: { color: C.text, fontFamily: F.bold, fontSize: 13.5 },
  error: {
    marginTop: 8,
    paddingHorizontal: 4,
    color: C.danger,
    fontFamily: F.semi,
    fontSize: 13.5,
    lineHeight: 19,
  },

  fieldLabel: {
    marginTop: 14,
    marginBottom: 7,
    color: C.textDim,
    fontFamily: F.semi,
    fontSize: 13,
  },
  optional: { color: C.textFaint, fontFamily: F.medium },
  input: {
    height: 52,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: C.lineStrong,
    backgroundColor: C.surface,
    paddingHorizontal: 16,
    color: C.text,
    fontFamily: F.semi,
    fontSize: 16,
  },

  noteHead: {
    marginTop: 26,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  counter: {
    color: C.textFaint,
    fontFamily: F.semi,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  note: {
    minHeight: 92,
    padding: 16,
    paddingTop: 14,
    borderRadius: R.lg,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.lineStrong,
    color: C.text,
    fontFamily: F.semi,
    fontSize: 16,
    lineHeight: 22,
  },

  summary: {
    marginTop: 26,
    padding: 18,
    gap: 12,
    borderRadius: R.lg,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.line,
  },
  sumRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  sumLabel: { flexShrink: 1, color: C.textDim, fontFamily: F.semi, fontSize: 15 },
  sumValue: { color: C.text, fontFamily: F.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  sumMuted: { color: C.textDim },
  sumWas: { marginLeft: 'auto', marginRight: 8, color: C.textFaint, fontFamily: F.semi, fontSize: 14, textDecorationLine: 'line-through' },
  sumFree: { color: C.leaf },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 2 },
  totalLabel: { color: C.text, fontFamily: F.display, fontSize: 20 },
  totalValue: { color: C.text, fontFamily: F.heavy, fontSize: 24, fontVariant: ['tabular-nums'] },
  sumNote: { color: C.textFaint, fontFamily: F.medium, fontSize: 13, lineHeight: 19 },

  locCard: { marginTop: 12 },
  phoneRow: { minHeight: 62 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginTop: 14, paddingHorizontal: 4 },
  link: { flexShrink: 1, color: C.leaf, fontFamily: F.bold, fontSize: 14, textDecorationLine: 'underline' },
  addNote: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 22, minHeight: 44, paddingHorizontal: 4 },
  demo: { flexDirection: 'row', gap: 9, marginTop: 16, paddingHorizontal: 4 },
  demoText: { flex: 1, color: C.textFaint, fontFamily: F.medium, fontSize: 13, lineHeight: 19 },

  bar: {
    paddingHorizontal: PAD,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: C.line,
    backgroundColor: 'rgba(11,14,9,0.92)',
  },
});
