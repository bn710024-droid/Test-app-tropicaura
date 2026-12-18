import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_300Light_Italic } from '@expo-google-fonts/fraunces/300Light_Italic';
import { Fraunces_900Black_Italic } from '@expo-google-fonts/fraunces/900Black_Italic';
import { BigShoulders_700Bold } from '@expo-google-fonts/big-shoulders/700Bold';
import { BigShoulders_900Black } from '@expo-google-fonts/big-shoulders/900Black';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import {
  DarkTheme,
  NavigationContainer,
  StackActions,
  Theme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DesktopBar } from './components/DesktopBar';
import type { RootStackParamList } from './lib/navigation';
import { StoreProvider, TabId, useStore, useTab } from './lib/store';
import { DirectionRoot, I18nProvider } from './lib/i18n';
import { useBrowserBack } from './lib/useBrowserBack';
import { DESKTOP_MIN, useFrame } from './lib/useFrame';
import { FlightProvider } from './lib/flight';
import { CartDropProvider } from './lib/cartDrop';
import { Curtain } from './components/Curtain';
import { LiveSignals } from './components/LiveSignals';
import { onOpenAsked } from './lib/push';
import { play } from './lib/sounds';
import { C, CLIP, MAX_WIDTH } from './lib/theme';
import { ToastProvider } from './lib/toast';
import { AuthScreen } from './screens/AuthScreen';
import { BoxScreen } from './screens/BoxScreen';
import { PromoScreen } from './screens/PromoScreen';
import { FavoritesScreen } from './screens/FavoritesScreen';
import { CheckoutScreen } from './screens/CheckoutScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { MainScreen } from './screens/MainScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { ProductScreen } from './screens/ProductScreen';
import { RequestScreen } from './screens/RequestScreen';
import { SuccessScreen } from './screens/SuccessScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();
const navigation = createNavigationContainerRef<RootStackParamList>();

const theme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: C.bg,
    card: C.bg,
    text: C.text,
    primary: C.leaf,
    border: 'transparent',
  },
};

/** Sans compte ouvert, l'application s'arrête à l'inscription ; ensuite, elle s'ouvre en entier. */
function Root() {
  const { hydrated, account, setTab, byId } = useStore();
  const { desktop } = useFrame();
  const tab = useTab();
  // Écrans ouverts par-dessus les onglets (fiche, commande, historique…).
  const [opened, setOpened] = useState(0);
  const last = useRef({ depth: 0, name: 'Main' });
  const onNav = useCallback(() => {
    const now = navigation.isReady() ? (navigation.getRootState()?.index ?? 0) : 0;
    const name = navigation.getCurrentRoute()?.name ?? 'Main';
    const opening = now > last.current.depth;
    // Une page qui s'ouvre ou se referme s'entend, très doucement ; pas une fiche produit, qu'on ouvre sans cesse.
    if (now !== last.current.depth && (opening ? name : last.current.name) !== 'Product') play(opening ? 'open' : 'close');
    last.current = { depth: now, name };
    setOpened(now);
  }, []);
  // Retour du téléphone : referme l'écran du dessus, puis revient au Marché, puis quitte le site.
  useBrowserBack(account ? opened + (tab === 'home' ? 0 : 1) : 0, () => {
    if (navigation.isReady() && navigation.canGoBack()) navigation.goBack();
    else setTab('home');
  });
  // Notification touchée : elle ouvre la commande, l'offre ou le produit dont elle parle.
  const accountId = account?.id;
  const [asked, setAsked] = useState<string | null>(null);
  useEffect(() => onOpenAsked(setAsked), []);
  useEffect(() => {
    if (!asked || !accountId || !hydrated) return;
    const id = setTimeout(() => {
      setAsked(null);
      if (!navigation.isReady()) return;
      const [kind, value] = asked.split(/:(.+)/);
      if (navigation.canGoBack()) navigation.dispatch(StackActions.popToTop());
      setTab(kind === 'commandes' ? 'orders' : 'home');
      if (kind === 'promo' && value) navigation.navigate('Promo', { id: value });
      if (kind === 'box' && value) navigation.navigate('Box', { id: value });
      if (kind === 'produit' && value && byId[value]) navigation.navigate('Product', { id: value });
    }, 700);
    return () => clearTimeout(id);
  }, [asked, accountId, hydrated, setTab, byId]);
  if (!hydrated) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  // Ordinateur : la barre du haut reste en place ; choisir une destination referme la page
  // ouverte par-dessus (fiche produit, commande…) et affiche l'onglet demandé.
  const go = (tab: TabId) => {
    setTab(tab);
    if (navigation.isReady() && navigation.canGoBack())
      navigation.dispatch(StackActions.popToTop());
  };

  if (!account) {
    return (
      <>
        {desktop && <DesktopBar />}
        <AuthScreen />
      </>
    );
  }
  return (
    <>
      {desktop && <DesktopBar onNavigate={go} />}
      <LiveSignals />
      <View style={{ flex: 1 }}>{stack(account.id, onNav)}</View>
    </>
  );
}

/**
 * « Commander » et « Envoyer ma demande » montent en rideau (components/Curtain.tsx). Sur le web,
 * l'écran d'où l'on vient reste affiché dessous (modale transparente) ; sur iPhone et Android,
 * l'animation native du bas vers le haut.
 */
const CURTAIN_OPTIONS =
  Platform.OS === 'web'
    ? ({ presentation: 'transparentModal', animation: 'none', contentStyle: { backgroundColor: 'transparent' } } as const)
    : ({ animation: 'slide_from_bottom' } as const);
function CheckoutCurtain() {
  return (
    <Curtain>
      <CheckoutScreen />
    </Curtain>
  );
}
function RequestCurtain() {
  return (
    <Curtain>
      <RequestScreen />
    </Curtain>
  );
}

function stack(accountId: string, onNav: () => void) {
  return (
    <NavigationContainer
      key={accountId}
      ref={navigation}
      onReady={onNav}
      onStateChange={onNav}
      theme={theme}
      documentTitle={{ formatter: () => 'Tropicaura — fruits & légumes du Sénégal et d’Afrique' }}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Main" component={MainScreen} />
        <Stack.Screen
          name="Product"
          component={ProductScreen}
          // Ouverte depuis une carte, la fiche apparaît en fondu : sa photo arrive de la carte.
          options={({ route }) => ({ animation: route.params.fly ? 'fade' : 'slide_from_right' })}
        />
        <Stack.Screen name="Favorites" component={FavoritesScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Promo" component={PromoScreen} />
        <Stack.Screen name="Box" component={BoxScreen} />
        <Stack.Screen name="Checkout" component={CheckoutCurtain} options={CURTAIN_OPTIONS} />
        <Stack.Screen name="Request" component={RequestCurtain} options={CURTAIN_OPTIONS} />
        <Stack.Screen
          name="Success"
          component={SuccessScreen}
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="History" component={HistoryScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  // Polices d'icônes préchargées : indispensable pour leur affichage sur le web.
  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
    Fraunces_600SemiBold,
    Fraunces_300Light_Italic,
    Fraunces_900Black_Italic,
    BigShoulders_700Bold,
    BigShoulders_900Black,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  // Écran plus large que la colonne de l'application (tablette, ordinateur) : les bords de la
  // colonne se fondent dans le fond, sans bande ni coupure.
  const { width: windowWidth } = useWindowDimensions();
  const desktop = Platform.OS === 'web' && windowWidth >= DESKTOP_MIN;
  const wide = !desktop && windowWidth > MAX_WIDTH;

  // Web : l'écran d'ouverture en HTML (scripts/web-polish.mjs) s'efface quand l'application est prête.
  useEffect(() => {
    if (!fontsLoaded || Platform.OS !== 'web' || typeof document === 'undefined') return;
    const splash = document.getElementById('ecran-ouverture');
    if (!splash) return;
    splash.classList.add('fin');
    const id = setTimeout(() => splash.remove(), 400);
    return () => clearTimeout(id);
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return <View style={styles.outer} />;
  }

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <SafeAreaProvider>
        <View style={styles.outer}>
          <View style={[styles.frame, desktop && styles.frameDesktop]}>
            <I18nProvider>
            <DirectionRoot>
            <StoreProvider>
              <ToastProvider>
                <FlightProvider>
                  <CartDropProvider>
                    <Root />
                  </CartDropProvider>
                </FlightProvider>
              </ToastProvider>
            </StoreProvider>
            </DirectionRoot>
            </I18nProvider>
            {wide && (
              <>
                <LinearGradient
                  colors={[C.bg, 'rgba(11,14,9,0)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.edge, { start: 0 }]}
                />
                <LinearGradient
                  colors={['rgba(11,14,9,0)', C.bg]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.edge, { end: 0 }]}
                />
              </>
            )}
          </View>
        </View>
        <StatusBar style="light" />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  gestureRoot: { flex: 1 },
  outer: { flex: 1, backgroundColor: C.bg, alignItems: 'center', ...CLIP },
  // Ordinateur : l'application occupe toute la fenêtre, sous sa barre de navigation.
  frameDesktop: { maxWidth: undefined },
  edge: { position: 'absolute', top: 0, bottom: 0, width: 18, zIndex: 60, pointerEvents: 'none' },
  frame: {
    flex: 1,
    width: '100%',
    maxWidth: MAX_WIDTH,
    backgroundColor: C.bg,
    ...CLIP,
  },
});
