import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MONTHS, type YM, ymOf, shiftYM, todayKey } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Category } from '../lib/types';
import { useSettings, useStore } from '../store';
import { tick } from './haptics';
import { moves, ms } from './speed';
import { font, INK, pop, tint, useColors } from './theme';

export const WIDTH = 640;

type Variant = 'body' | 'sub' | 'small' | 'title' | 'hero' | 'label';
export function T({ v = 'body', w, color, style, ...p }: TextProps & { v?: Variant; w?: keyof typeof font; color?: string }) {
  const c = useColors();
  const base = {
    body: { fontSize: 16, color: c.text, fontFamily: font.r }, sub: { fontSize: 14, color: c.sub, fontFamily: font.r }, small: { fontSize: 12, color: c.sub, fontFamily: font.r },
    title: { fontSize: 18, color: c.text, fontFamily: font.b, letterSpacing: -0.3 }, hero: { fontSize: 38, color: c.text, fontFamily: font.b, letterSpacing: -0.8 }, label: { fontSize: 13, color: c.sub, fontFamily: font.s },
  }[v];
  return <Text maxFontSizeMultiplier={1.4} {...p} style={[base, w && { fontFamily: font[w] }, color ? { color } : null, style]} />;
}

export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const c = useColors();
  return <MaterialCommunityIcons name={name as ComponentProps<typeof MaterialCommunityIcons>['name']} size={size} color={color ?? c.sub} />;
}

const AP = Animated.createAnimatedComponent(Pressable);
/** Pressable that dips slightly under the finger. */
export function Press({ style, onPress, scale = 0.97, children, ...p }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scale?: number }) {
  const v = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <AP accessibilityRole="button" {...p} onPress={(e) => { tick(); onPress?.(e); }}
      onPressIn={() => { v.value = withTiming(scale, { duration: 90 }); }} onPressOut={() => { v.value = withSpring(1, { damping: 18, stiffness: 320 }); }}
      style={[style, a, p.disabled ? { opacity: 0.45 } : null]}>
      {children}
    </AP>
  );
}

export function IconButton({ icon, label, onPress, color, size = 24 }: { icon: string; label: string; onPress: () => void; color?: string; size?: number }) {
  const c = useColors();
  return (
    <Press accessibilityLabel={label} onPress={onPress} scale={0.86} hitSlop={6} style={s.iconBtn}>
      <Icon name={icon} size={size} color={color ?? c.text} />
    </Press>
  );
}

export function Button({ title, onPress, kind = 'primary', disabled, icon, style }: { title: string; onPress: () => void; kind?: 'primary' | 'plain' | 'danger'; disabled?: boolean; icon?: string; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const [bg, fg] = { primary: [c.accent, c.onAccent], plain: [c.raised, c.text], danger: [c.dangerBg, c.danger] }[kind];
  return (
    <Press onPress={onPress} disabled={disabled} style={[s.btn, { backgroundColor: bg }, style]}>
      {icon && <Icon name={icon} size={20} color={fg} />}
      <T w="b" color={fg}>{title}</T>
    </Press>
  );
}

export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress: () => void; icon?: string }) {
  const c = useColors();
  return (
    <Press onPress={onPress} accessibilityState={{ selected: !!on }} style={[s.chip, { backgroundColor: on ? c.accent : c.raised }]}>
      <T w="m" color={on ? c.onAccent : c.text} style={{ fontSize: 14 }}>{label}</T>
      {icon && <Icon name={icon} size={16} color={on ? c.onAccent : c.sub} />}
    </Press>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[s.card, { backgroundColor: c.card }, style]}>{children}</View>;
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={{ gap: 12 }}>
      <View style={[s.row, { justifyContent: 'space-between', paddingHorizontal: 6, minHeight: 24 }]}>
        <T v="title" accessibilityRole="header">{title}</T>
        {right}
      </View>
      {children}
    </View>
  );
}

export const Divider = ({ inset = 0 }: { inset?: number }) => {
  const c = useColors();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginLeft: inset }} />;
};

/** A bright tile with a black icon. Each icon always gets the same color. */
export function Badge({ icon, color, size = 40 }: { icon: string; color?: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size * 0.34, alignItems: 'center', justifyContent: 'center', backgroundColor: color ?? pop(icon) }}><Icon name={icon} size={size * 0.54} color={INK.panel} /></View>;
}

/** A choice between a few things, as one pill with the chosen part filled. */
export function Segments<V extends string>({ options, value, onChange, tabs }: { options: readonly (readonly [V, string])[]; value: V; onChange: (v: V) => void; tabs?: boolean }) {
  const c = useColors();
  return (
    <View accessibilityRole={tabs ? 'tablist' : 'radiogroup'} style={{ flexDirection: 'row', padding: 5, borderRadius: 26, backgroundColor: c.dark ? c.raised : c.card }}>
      {options.map(([k, label]) => {
        const on = k === value;
        return (
          <Press key={k} scale={0.95} accessibilityRole={tabs ? 'tab' : 'button'} accessibilityState={{ selected: on }} onPress={() => onChange(k)} style={{ flex: 1, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.text : 'transparent' }}>
            <T w={on ? 'b' : 'm'} numberOfLines={1} maxFontSizeMultiplier={1.15} color={on ? c.bg : c.sub} style={{ fontSize: 14.5 }}>{label}</T>
          </Press>
        );
      })}
    </View>
  );
}

export function Row({ icon, iconColor, title, sub, value, onPress, danger, right, left }: { icon?: string; iconColor?: string; title: string; sub?: string; value?: string; onPress?: () => void; danger?: boolean; right?: ReactNode; left?: ReactNode }) {
  const c = useColors();
  const inner = (
    <>
      {left ?? (icon && <Badge icon={icon} color={danger ? c.danger : iconColor} />)}
      <View style={{ flex: 1, gap: 2 }}>
        <T w="m" color={danger ? c.danger : undefined}>{title}</T>
        {sub ? <T v="sub" style={{ fontSize: 13 }}>{sub}</T> : null}
      </View>
      {value ? <T v="sub" numberOfLines={1} style={{ maxWidth: '45%' }}>{value}</T> : null}
      {right ?? (onPress && !danger ? <Icon name="chevron-right" size={22} /> : null)}
    </>
  );
  return onPress ? <Press scale={0.985} onPress={onPress} style={s.listRow}>{inner}</Press> : <View style={s.listRow}>{inner}</View>;
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const c = useColors();
  const v = useSharedValue(value ? 1 : 0);
  useEffect(() => { v.value = withTiming(value ? 1 : 0, { duration: ms(180) }); }, [value, v]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(v.value, [0, 1], [c.raised, c.accent]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * 22 }], backgroundColor: interpolateColor(v.value, [0, 1], [c.sub, c.onAccent]) }));
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} hitSlop={10} onPress={() => { tick(); onChange(!value); }}>
      <Animated.View style={[s.track, track]}><Animated.View style={[s.knob, knob]} /></Animated.View>
    </Pressable>
  );
}

export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      <T v="label">{label}</T>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.sub} {...p} style={[s.input, { backgroundColor: c.raised, color: c.text }, style]} />
    </View>
  );
}

export function Tile({ cat, size = 48, on }: { cat?: Pick<Category, 'icon' | 'color'>; size?: number; on?: boolean }) {
  const c = useColors();
  const color = cat?.color ?? '#7F9AA6';
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, alignItems: 'center', justifyContent: 'center', backgroundColor: tint(color, on ? 0.34 : c.tint), borderWidth: on ? 2 : 0, borderColor: color }}>
      <Icon name={cat?.icon ?? 'tag-outline'} size={size * 0.5} color={color} />
    </View>
  );
}

/** Equal columns that fill the full width, whatever the phone's size. */
export const GridCell = ({ cols, children }: { cols: number; children: ReactNode }) => <View style={{ width: `${100 / cols}%`, padding: 3 }}>{children}</View>;

/* ---- Money ---- */
export function useMoney() {
  const st = useSettings();
  return (n: number, sign?: 'auto' | 'always' | 'none') => formatMoney(n, st, sign);
}
/** Counts smoothly from the last value to the new one. */
export function AnimatedMoney({ value, hidden, ...p }: { value: number; hidden?: boolean } & ComponentProps<typeof T>) {
  const money = useMoney();
  const still = useReducedMotion() || !moves();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (still || from.current === value) { from.current = value; setShown(value); return; }
    const a = from.current;
    const t0 = Date.now();
    const long = ms(380);
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / long);
      const now = k === 1 ? value : Math.round(a + (value - a) * (1 - (1 - k) ** 3));
      from.current = now;
      setShown(now);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, still]);
  return <T numberOfLines={1} adjustsFontSizeToFit {...p} accessibilityLabel={hidden ? 'Hidden' : money(value)}>{hidden ? '••••••' : money(shown)}</T>;
}

export const useCategory = () => {
  const cats = useStore((s) => s.categories);
  return (id: string) => cats.find((c) => c.id === id);
};

/* ---- Screens ---- */
export function Screen({ title, children, right, scroll = true, footer }: { title: string; children: ReactNode; right?: ReactNode; scroll?: boolean; footer?: ReactNode }) {
  const c = useColors();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ paddingTop: top }}>
        <View style={[s.header, s.wide]}>
          <View style={[s.round, { backgroundColor: c.card }]}><IconButton icon="arrow-left" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /></View>
          <T v="title" style={{ flex: 1, fontSize: 21 }} numberOfLines={1} accessibilityRole="header">{title}</T>
          {right ? <View style={[s.round, { backgroundColor: c.card }]}>{right}</View> : null}
        </View>
      </View>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[s.content, s.wide, { paddingBottom: bottom + 32 }]}>{children}</ScrollView> : children}
      {footer && <View style={[s.wide, { paddingHorizontal: 16, paddingTop: 10, paddingBottom: bottom + 14 }]}>{footer}</View>}
    </View>
  );
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 44, paddingHorizontal: 28, gap: 6 }}>
      <View style={{ transform: [{ rotate: '-8deg' }], marginBottom: 8 }}><Badge icon={icon} size={72} /></View>
      <T v="title" style={{ marginTop: 6, textAlign: 'center' }}>{title}</T>
      <T v="sub" style={{ textAlign: 'center', lineHeight: 20 }}>{text}</T>
      {children}
    </View>
  );
}

/** Month state that remembers which way it last moved, so content can slide the right way. */
export function useMonth(startDay = 1) {
  const now = () => ymOf(todayKey(), startDay);
  const [{ ym, dir }, set] = useState<{ ym: YM; dir: number }>(() => ({ ym: now(), dir: 0 }));
  return {
    ym, dir, isNow: ym.y === now().y && ym.m === now().m,
    step: (n: number) => set((x) => ({ ym: shiftYM(x.ym, n), dir: n })),
    go: (to: YM) => set((x) => ({ ym: to, dir: to.y * 12 + to.m - x.ym.y * 12 - x.ym.m })),
  };
}

export function MonthSwitch({ ym, onStep, onPress, long }: { ym: YM; onStep: (n: number) => void; onPress?: () => void; long?: boolean }) {
  const name = long ? MONTHS[ym.m] : MONTHS[ym.m].slice(0, 3);
  return (
    <View style={s.row}>
      <IconButton icon="chevron-left" label="Previous month" onPress={() => onStep(-1)} />
      <Press onPress={onPress} disabled={false} accessibilityLabel={`${MONTHS[ym.m]} ${ym.y}, choose month`} style={{ minWidth: long ? 132 : 92, alignItems: 'center', paddingVertical: 8 }}>
        <T v="title">{name} {ym.y}</T>
      </Press>
      <IconButton icon="chevron-right" label="Next month" onPress={() => onStep(1)} />
    </View>
  );
}

export const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wide: { width: '100%', maxWidth: WIDTH, alignSelf: 'center' },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  btn: { flexDirection: 'row', gap: 8, minHeight: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  chip: { flexDirection: 'row', gap: 4, minHeight: 42, paddingHorizontal: 17, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 28, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 12, minHeight: 66 },
  track: { width: 52, height: 30, borderRadius: 15, padding: 4 },
  knob: { width: 22, height: 22, borderRadius: 11 },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  input: { borderRadius: 20, paddingHorizontal: 18, minHeight: 54, fontSize: 16, fontFamily: font.r },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 64, paddingHorizontal: 16 },
  content: { padding: 16, gap: 24 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', margin: -3 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
