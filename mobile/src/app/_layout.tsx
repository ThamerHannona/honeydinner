import { DarkTheme, DefaultTheme, ThemeProvider as NavigationThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useFonts } from 'expo-font';
import { Fraunces_600SemiBold, Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces';
import { BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed';
import { Nunito_500Medium, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { CaveatBrush_400Regular } from '@expo-google-fonts/caveat-brush';
import { initPurchases } from '@/lib/purchases';
import { ToastHost } from '@/components/app';
import { LaunchIntro } from '@/components/launch-intro';
import { useApp } from '@/lib/store';
import { useShareInbox } from '@/lib/use-share-inbox';
import { ThemeProvider, themeVariables, useTheme } from '@/lib/theme-context';
import { useHouseholdSync } from '@/lib/household';
import { useExpiryNudges } from '@/lib/expiry-nudges';
import { useAutoPlan } from '@/lib/auto-plan';
import { useAiLinkSync } from '@/lib/ai-link';
import { useVoteAlerts } from '@/lib/vote-alerts';
import { useGeniePhotos } from '@/lib/use-genie-photos';
import { useCatalogSync } from '@/lib/catalog';
import { useSampleSync } from '@/lib/samples';

export const unstable_settings = { initialRouteName: '(tabs)' };
SplashScreen.preventAutoHideAsync().catch(() => {});
const queryClient = new QueryClient();

function ShareInboxListener() {
  useShareInbox();
  useHouseholdSync();
  useExpiryNudges();
  useAutoPlan();
  useAiLinkSync();
  useVoteAlerts();
  useGeniePhotos();
  useCatalogSync();
  useSampleSync();
  return null;
}

function RootLayoutNav() {
  const { C, isDark } = useTheme();
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => subscription.remove();
  }, []);
  const base = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = { ...base, colors: { ...base.colors, background: C.cream, card: C.cream, primary: C.leaf, text: C.ink, border: C.hairline, notification: C.alert } };
  const animation = reducedMotion ? 'none' : Platform.OS === 'android' ? 'fade_from_bottom' : 'default'; // iOS: native push with parallax + edge shadow
  // Sheets with a scrolling list use ONE detent and keep their header inside the ScrollView (sticky): iOS re-layout between
  // detents left the list drawn over a separate header (plan-add, builds 84–86). sheetExpandsWhenScrolledToEdge stays off.
  // iOS form sheets froze / drew their content at the bottom on this setup (builds 84–92), so every "sheet" is a standard modal.
  const sheet = { presentation: 'modal' as const, headerShown: false, contentStyle: { backgroundColor: C.cream } };
  return (
    <NavigationThemeProvider value={navigationTheme}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.cream }, animation, gestureEnabled: true, fullScreenGestureEnabled: Platform.OS === 'ios', animationMatchesGesture: true }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ animation: reducedMotion ? 'none' : 'fade' }} />
        <Stack.Screen name="invite" />
        <Stack.Screen name="how-to-share" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="guides" options={{ presentation: 'modal' }} />
        <Stack.Screen name="guide/[id]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="add-sheet" options={sheet} />
        <Stack.Screen name="pantry-add" options={sheet} />
        <Stack.Screen name="import" options={{ presentation: 'modal' }} />
        <Stack.Screen name="import-loading" options={{ presentation: 'fullScreenModal', animation: reducedMotion ? 'none' : 'fade' }} />
        <Stack.Screen name="import-review" options={{ presentation: 'modal' }} />
        <Stack.Screen name="import-failed" options={{ presentation: 'modal' }} />
        <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="scan-review" options={{ presentation: 'modal' }} />
        <Stack.Screen name="share-card" options={{ presentation: 'modal' }} />
        <Stack.Screen name="genie-chef" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="recipe/[id]" />
        <Stack.Screen name="cook/[id]" options={{ presentation: 'fullScreenModal', contentStyle: { backgroundColor: C.night } }} />
        <Stack.Screen name="ask-honey" options={{ presentation: 'modal' }} />
        <Stack.Screen name="partner-vote" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="profile" options={{ presentation: 'modal' }} />
        <Stack.Screen name="eating-style" options={{ presentation: 'modal' }} />
        <Stack.Screen name="auto-plan" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ai-connect" options={{ presentation: 'modal' }} />
        <Stack.Screen name="plus" options={{ presentation: 'modal' }} />
        <Stack.Screen name="plan" options={{ presentation: 'modal' }} />
        <Stack.Screen name="plan-setup" options={{ presentation: 'fullScreenModal', animation: reducedMotion ? 'none' : 'fade_from_bottom' }} />
        <Stack.Screen name="plan-add" options={{ presentation: 'modal' }} /> {/* standard modal: the form sheet froze / mis-drew here (builds 84–91) */}
        <Stack.Screen name="cookbook-pick" options={sheet} />
        <Stack.Screen name="cookbook-edit" options={sheet} />
        <Stack.Screen name="item-edit" options={sheet} />
        <Stack.Screen name="kroger" options={{ presentation: 'modal' }} />
      </Stack>
    </NavigationThemeProvider>
  );
}

function ThemedRoot() {
  const { C, isDark } = useTheme();
  const [introDone, setIntroDone] = useState<boolean>(false);
  const onIntroReady = useCallback(() => { SplashScreen.hideAsync().catch(() => {}); }, []);
  const onIntroComplete = useCallback(() => { setIntroDone(true); }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.cream }}>
      <View testID="app-theme-root" style={[{ flex: 1, backgroundColor: C.cream }, themeVariables(C)]}>
        <KeyboardProvider>
          <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={C.cream} />
          <RootLayoutNav />
          <ShareInboxListener />
          <ToastHost />
          {introDone ? null : <LaunchIntro onReady={onIntroReady} onComplete={onIntroComplete} />}
        </KeyboardProvider>
      </View>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Fraunces_600SemiBold, Fraunces_600SemiBold_Italic, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold, Nunito_500Medium, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, CaveatBrush_400Regular });
  const hydrated = useApp((s) => s.hydrated);
  useEffect(() => { if (hydrated) void initPurchases(); }, [hydrated]);
  if (!(fontsLoaded || !!fontError) || !hydrated) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider><ThemedRoot /></ThemeProvider>
    </QueryClientProvider>
  );
}
