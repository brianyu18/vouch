import { Gabarito_400Regular, Gabarito_500Medium, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold, useFonts } from '@expo-google-fonts/gabarito';
import { QueryClientProvider } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queries, refresh } from '@/lib/api';
import { useHome, useSession, useSessionStart } from '@/lib/session';
import { Load, Sheets, Toaster } from '@/ui/kit';

SplashScreen.preventAutoHideAsync().catch(() => {});
if (Platform.OS !== 'web') Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }) });

function Routes() {
  useSessionStart();
  const { ready, uid } = useSession(), { data, isError } = useHome(), me = !!uid && !!data?.me;
  // wait until it's known who's signed in, or an address like /settings would land on the first tab
  const known = useRef(false); if (ready && (!uid || data || isError)) known.current = true;
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  useEffect(() => { const s = AppState.addEventListener('change', (x) => { if (x === 'active') refresh(); }); return () => s.remove(); }, []);
  // signing out takes every page behind the sign-in away, so say where to go next
  const was = useRef(uid);
  useEffect(() => { if (was.current && !uid) router.replace('/welcome'); was.current = uid; }, [uid]);
  // a tap on a notification opens the page it's about, and only a page inside the app
  useEffect(() => {
    if (Platform.OS === 'web' || !me) return;
    const go = (r: Notifications.NotificationResponse | null) => { const to = r?.notification.request.content.data?.go; if (typeof to === 'string' && /^\/[a-z0-9/?=_-]*$/i.test(to)) router.push(to as any); };
    const first = Notifications.getLastNotificationResponse(); if (first) { go(first); Notifications.clearLastNotificationResponse(); }
    const s = Notifications.addNotificationResponseReceivedListener(go); return () => s.remove();
  }, [me]);
  if (!known.current) return <Load />;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#fff' } }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Protected guard={!uid}><Stack.Screen name="welcome" options={{ animation: 'fade' }} /></Stack.Protected>
      <Stack.Protected guard={!!uid && !me}><Stack.Screen name="basics" /></Stack.Protected>
      <Stack.Protected guard={me}><Stack.Screen name="(app)" options={{ animation: 'fade' }} /></Stack.Protected>
      <Stack.Screen name="join/[code]" />
      <Stack.Screen name="guide" options={{ animation: 'fade' }} />
    </Stack>
  );
}
export default function Root() {
  const [ok, bad] = useFonts({ Gabarito_400Regular, Gabarito_500Medium, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold });
  if (!ok && !bad) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><QueryClientProvider client={queries}><Sheets><Routes /><Toaster /><StatusBar style="dark" /></Sheets></QueryClientProvider></SafeAreaProvider></GestureHandlerRootView>;
}
