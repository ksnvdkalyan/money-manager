import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { Easing, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tick } from '../../components/haptics';
import { ms } from '../../components/speed';
import { useColors } from '../../components/theme';
import { Icon, T, WIDTH } from '../../components/ui';
import { useSettings } from '../../store';

const TABS: Record<string, [label: string, icon: string]> = {
  index: ['Home', 'home'], calendar: ['Calendar', 'calendar-month'], reports: ['Reports', 'chart-pie'], settings: ['Settings', 'cog'],
};

function Tab({ name, on, onPress }: { name: string; on: boolean; onPress: () => void }) {
  const c = useColors();
  const [label, icon] = TABS[name];
  const v = useSharedValue(on ? 1 : 0);
  useEffect(() => { v.value = withTiming(on ? 1 : 0, { duration: ms(220) }); }, [on, v]);
  const pill = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scaleX: 0.6 + v.value * 0.4 }] }));
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: 1, alignItems: 'center', gap: 4, paddingTop: 10 }}>
      <View style={{ width: 62, height: 34, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', inset: 0, borderRadius: 17, backgroundColor: c.raised }, pill]} />
        <Icon name={icon} size={24} color={on ? c.text : c.sub} />
      </View>
      <T v="small" w="m" color={on ? c.text : c.sub}>{label}</T>
    </Pressable>
  );
}

function Bar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.card, paddingBottom: bottom + 8 }}>
      <View accessibilityRole="tablist" style={{ flexDirection: 'row', width: '100%', maxWidth: WIDTH, alignSelf: 'center' }}>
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
