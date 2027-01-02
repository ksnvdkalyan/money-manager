import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { toast, Toast } from '../components/feedback';
import { ms } from '../components/speed';
import { useColors } from '../components/theme';
import { autoBackup } from '../lib/drive';
import { scheduleChecks } from '../sms/background';
import { summary, syncMessages } from '../sms/sync';
import { useSettings, useStore } from '../store';
import { syncWidgets, watchWidgets } from '../widgets/sync';

void SplashScreen.preventAutoHideAsync();
export const unstable_settings = { anchor: '(tabs)' };

// Android's own screen movements each have a fixed length, so the speed is chosen by picking between them.
const IOS = Platform.OS === 'ios';
const SCREENS = {
  smooth: { push: IOS ? 'default' : 'slide_from_right', up: 'slide_from_bottom', fade: 'fade' },
  normal: { push: IOS ? 'default' : 'ios_from_right', up: 'slide_from_bottom', fade: 'fade' },
  fast: { push: IOS ? 'simple_push' : 'fade', up: 'fade', fade: 'fade' },
  off: { push: 'none', up: 'none', fade: 'none' },
} as const;

export default function Layout() {
  const c = useColors();
  const motion = SCREENS[useSettings().motion] ?? SCREENS.normal;
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const ready = loaded || !!error;

  useEffect(() => { if (ready) SplashScreen.hide(); }, [ready]);
  useEffect(() => { if (Platform.OS !== 'web') void SystemUI.setBackgroundColorAsync(c.bg); }, [c.bg]);
  useEffect(() => {
    // Planned payments can fall due while the app sits in the background.
    const wake = () => {
      useStore.getState().runDue();
      void autoBackup();
      syncMessages().then((r) => {
        const text = r && summary(r);
        if (text) toast(text, r.waiting ? { label: 'Review', run: () => router.push('/message-review') } : undefined);
      }).catch((e) => console.warn('Messages were not checked', e));
      syncWidgets();
    };
    wake();
    void scheduleChecks().catch(() => {});
    const stop = watchWidgets();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') wake(); else if (st === 'background') syncWidgets(); });
    return () => { sub.remove(); stop(); };
  }, []);

  const theme = useMemo(() => {
    const base = c.dark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: c.bg, card: c.card, text: c.text, border: c.line, primary: c.accentText } };
  }, [c]);

  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: c.bg }}>
      <ThemeProvider value={theme}>
        <StatusBar style={c.dark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: motion.push, animationDuration: ms(350) }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="add" options={{ animation: motion.up }} />
          <Stack.Screen name="search" options={{ animation: motion.fade }} />
        </Stack>
        <Toast />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
