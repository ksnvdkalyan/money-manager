import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { Easing, Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tick } from '../../components/haptics';
import { fadeIn, layout } from '../../components/motion';
import { ms } from '../../components/speed';
import { INK, useColors } from '../../components/theme';
import { Icon, T, WIDTH } from '../../components/ui';
import { useSettings } from '../../store';

const AP = Animated.createAnimatedComponent(Pressable);
const TABS: Record<string, [label: string, icon: string]> = {
  index: ['Home', 'home'], calendar: ['Calendar', 'calendar-month'], reports: ['Reports', 'chart-pie'], settings: ['Settings', 'cog'],
};

/** Grows to show its name when chosen. */
function Tab({ name, on, onPress }: { name: string; on: boolean; onPress: () => void }) {
  const c = useColors();
  const [label, icon] = TABS[name];
  return (
    <AP layout={layout()} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: on ? 1.9 : 1, height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, overflow: 'hidden', backgroundColor: on ? c.accent : 'transparent' }}>
      <Icon name={icon} size={24} color={on ? c.onAccent : c.sub} />
      {on && <Animated.View entering={fadeIn()}><T w="b" numberOfLines={1} maxFontSizeMultiplier={1.1} color={c.onAccent} style={{ fontSize: 14.5 }}>{label}</T></Animated.View>}
    </AP>
  );
}

function Bar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.bg, paddingHorizontal: 16, paddingTop: 8, paddingBottom: Math.max(bottom, 6) + 6 }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', width: '100%', maxWidth: WIDTH, alignSelf: 'center', padding: 6, borderRadius: 32, backgroundColor: c.dark ? INK.panel : c.card }}>
        {state.routes.map((r, i) => (
          <Tab key={r.key} name={r.name} on={state.index === i} onPress={() => {
            const e = emitter.emit({ type: 'tabPress', target: r.key, canPreventDefault: true });
            if (state.index !== i && !e.defaultPrevented) { tick(); navigateToTab(r.key); }
          }} />
        ))}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  const { motion } = useSettings();
  return (
    <Tabs tabBar={(p) => <Bar {...p} />} screenOptions={{ headerShown: false, animation: motion === 'off' ? 'none' : 'shift', transitionSpec: { animation: 'timing', config: { duration: ms(150), easing: Easing.inOut(Easing.ease) } }, sceneStyle: { backgroundColor: c.bg } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="calendar" />
      <Tabs.Screen name="reports" />
      <Tabs.Screen name="settings" />
    </Tabs>
  );
}
