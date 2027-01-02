import { readable } from '../lib/color';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { T } from './ui';
import { ms } from './speed';
import { font, useColors } from './theme';

type ToastState = { msg: string | null; action?: { label: string; run: () => void }; n: number };
const useToast = create<ToastState>(() => ({ msg: null, n: 0 }));
export const toast = (msg: string, action?: ToastState['action']) => useToast.setState((s) => ({ msg, action, n: s.n + 1 }));

export function Toast() {
  const c = useColors();
  const { msg, action, n } = useToast();
  const { bottom } = useSafeAreaInsets();
  const path = usePathname();
  // Sits above the tab bar, and above the add button on Home.
  const lift = path === '/' ? 164 : ['/calendar', '/reports', '/settings'].includes(path) ? 88 : path === '/message-review' ? 92 : 24;
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => useToast.setState({ msg: null }), action ? 7000 : 2800);
    return () => clearTimeout(t);
  }, [msg, n, action]);
  // On the add screen it would cover the keypad, and the review screen needs no pointer to itself.
  if (!msg || path === '/add' || (path === '/message-review' && action?.label === 'Review')) return null;
  return (
    <Animated.View key={n} entering={FadeInDown.duration(ms(220))} exiting={FadeOutDown.duration(ms(160))} style={[s.toast, { bottom: bottom + lift, backgroundColor: c.text }]} accessibilityLiveRegion="polite">
      <T style={{ color: c.bg, flex: 1, fontSize: 14 }}>{msg}</T>
      {action && (
        <Pressable hitSlop={12} accessibilityRole="button" onPress={() => { action.run(); useToast.setState({ msg: null }); }}>
          <T style={{ color: readable(c.accent, [c.text], 4.5), fontFamily: font.s, fontSize: 14 }}>{action.label}</T>
        </Pressable>
      )}
    </Animated.View>
  );
}
const s = StyleSheet.create({
  toast: { position: 'absolute', left: 16, right: 16, maxWidth: 560, alignSelf: 'center', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 14, flexDirection: 'row', gap: 16, alignItems: 'center' },
});
