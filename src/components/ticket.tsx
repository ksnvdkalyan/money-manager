import { useEffect, type ReactNode } from 'react';
import { Image, Pressable, useWindowDimensions, View, type ImageSourcePropType } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { accentColors, mix } from '../lib/color';
import { useSettings, useStore } from '../store';
import { moves } from './speed';
import { Ink, INK, useColors } from './theme';
import { AnimatedMoney, Icon, T, useMoney } from './ui';

/** The glossy shapes, one for each part of the app. */
export const ART = {
  mark: require('../../assets/art/mark.png'), calendar: require('../../assets/art/calendar.png'), chart: require('../../assets/art/chart.png'), goals: require('../../assets/art/goals.png'),
  budgets: require('../../assets/art/budgets.png'), payments: require('../../assets/art/payments.png'), categories: require('../../assets/art/categories.png'), backup: require('../../assets/art/backup.png'),
  import: require('../../assets/art/import.png'), export: require('../../assets/art/export.png'), messages: require('../../assets/art/messages.png'), widgets: require('../../assets/art/widgets.png'), settings: require('../../assets/art/settings.png'),
} satisfies Record<string, ImageSourcePropType>;
export type Art = keyof typeof ART;

const hidden = { pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const;

/** Springs in from below when a screen opens, unless motion is off. */
function Rise({ children, right, bottom, tilt = 0 }: { children: ReactNode; right: number; bottom: number; tilt?: number }) {
  const still = useReducedMotion() || !moves();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => { v.value = still ? 1 : withSpring(1, { damping: 11, stiffness: 90 }); }, [still, v]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - v.value) * 80 }, { rotate: `${tilt + (1 - v.value) * 14}deg` }] }));
  return <Animated.View {...hidden} style={[{ position: 'absolute', right, bottom }, a]}>{children}</Animated.View>;
}

/** An icon drawn with depth, so a category can take the place of a shape. */
export function Glyph({ icon, color, size = 104, deep = 9 }: { icon: string; color: string; size?: number; deep?: number }) {
  return (
    <View style={{ width: size + deep, height: size + deep }}>
      {Array.from({ length: deep }, (_, i) => <View key={i} style={{ position: 'absolute', left: deep - i, top: deep - i }}><Icon name={icon} size={size} color={mix(color, '#000000', 0.62 - (i * 0.225) / deep)} /></View>)}
      <Icon name={icon} size={size} color={mix(color, '#FFFFFF', 0.14)} />
    </View>
  );
}

export type Fact = [icon: string, label: string, value: number | string];
type Props = {
  /** Small line at the top, or a heading when there is no value. */
  label: string;
  /** Numbers are shown as money. */
  value?: number | string;
  sub?: ReactNode;
  /** Longer text under a heading. */
  text?: string;
  art?: Art | ReactNode;
  facts?: (Fact | false | undefined)[];
  /** The strip's color. The button color when left out. */
  color?: string;
  /** Shows the eye, and hides the amounts when they are hidden. */
  eye?: boolean;
  children?: ReactNode;
  onPress?: () => void;
};

/** The black card with side notches over a colored strip, which opens every main screen. */
export function Ticket({ label, value, sub, text, art, facts: all = [], color, eye, children, onPress }: Props) {
  const page = useColors();
  const money = useMoney();
  const { hideBalance } = useSettings();
  const setSettings = useStore((x) => x.setSettings);
  const veil = eye && hideBalance;
  const facts = all.filter((f): f is Fact => !!f);
  const strip = color ? accentColors(color, INK.panel, INK.panel) : page;
  /** The largest size at which the text fits, so amounts are never cut. */
  const wide = Math.min(useWindowDimensions().width, 640) - 32;
  const fit = (v: number | string, room: number, most: number) => {
    const em = [...(typeof v === 'number' ? money(v) : v)].reduce((sum, ch) => sum + (/[.,\s:'’]/.test(ch) ? 0.32 : typeof v === 'number' ? 0.67 : 0.6), 0);
    return Math.max(9, Math.min(most, Math.floor((room / em) * 2) / 2));
  };
  const bigSize = value === undefined ? 0 : fit(value, wide - 20 - (art ? 158 : 20), 46);
  const big = { fontSize: bigSize, lineHeight: 56, letterSpacing: bigSize / -40, marginTop: 8 };
  const notch = (side: 'left' | 'right') => <View style={{ position: 'absolute', [side]: -11, top: 64, width: 22, height: 22, borderRadius: 11, backgroundColor: page.bg }} />;
  // Whole when something follows below it, and rising out of the edge when not.
  const size = children ? 112 : art === 'mark' ? 146 : 124;
  const head = (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 }}>
      <T v="sub" w="m" numberOfLines={2} color={INK.text} style={{ flexShrink: 1 }}>{label}</T>
      {eye && <Icon name={hideBalance ? 'eye-off-outline' : 'eye-outline'} size={18} color={INK.sub} />}
    </View>
  );
  const body = (
    <View>
      <Ink.Provider value>
        <View style={{ borderRadius: 32, backgroundColor: INK.panel, zIndex: 1, overflow: 'hidden' }}>
          <View style={{ overflow: 'hidden' }}>
            {typeof art === 'string' ? <Rise right={art === 'mark' ? 14 : 20} bottom={children ? 4 : art === 'mark' ? -36 : -14}><Image source={ART[art as Art]} style={{ width: size, height: size }} accessibilityIgnoresInvertColors /></Rise>
              : art ? <Rise right={20} bottom={children ? 2 : -12} tilt={-8}>{art}</Rise> : null}
            <View style={{ paddingLeft: 20, paddingRight: art ? 160 : 20, paddingVertical: 20, minHeight: value === undefined && art ? 128 : undefined, justifyContent: 'center' }}>
              {value === undefined ? <T w="b" accessibilityRole="header" style={{ fontSize: 23, lineHeight: 28, letterSpacing: -0.5 }}>{label}</T>
                : eye ? <Pressable onPress={() => setSettings({ hideBalance: !hideBalance })} accessibilityRole="button" accessibilityLabel={hideBalance ? 'Show amounts' : 'Hide amounts'} hitSlop={10} style={{ alignSelf: 'flex-start' }}>{head}</Pressable> : head}
              {typeof value === 'number' ? <AnimatedMoney v="hero" value={value} hidden={veil} style={big} /> : value !== undefined ? <T v="hero" numberOfLines={1} style={big}>{value}</T> : null}
              {typeof sub === 'string' ? <T v="sub" numberOfLines={2} style={{ fontSize: 13, lineHeight: 18, marginTop: 2 }}>{sub}</T> : sub}
              {text && <T v="sub" style={{ lineHeight: 20, marginTop: 8 }}>{text}</T>}
            </View>
          </View>
          {children && <View style={{ paddingHorizontal: 20, paddingBottom: 22, gap: 14 }}>{children}</View>}
          {notch('left')}{notch('right')}
        </View>
      </Ink.Provider>
      {/* The strip tucks in behind the panel's rounded corners. */}
      {facts.length > 0 && (
        <View style={{ flexDirection: 'row', marginTop: -34, paddingTop: 34 + 13, paddingBottom: 13, paddingHorizontal: 6, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, backgroundColor: strip.accent }}>
          {facts.map(([icon, name, full], i) => {
            const room = (wide - 12) / facts.length - 27;
            // Very long amounts leave out the small change.
            const v = typeof full === 'number' && fit(full, room, 17) < 12 ? Math.round(full) : full;
            const look = { fontSize: fit(v, room, 17), lineHeight: 22 };
            return (
              <View key={name} style={{ flex: 1, paddingHorizontal: facts.length > 2 ? 11 : 13, gap: 1, borderLeftWidth: i ? 1 : 0, borderColor: mix(strip.accent, strip.onAccent, 0.3) }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name={icon} size={14} color={strip.onAccent} /><T v="small" w="m" numberOfLines={1} color={strip.onAccent} style={{ flexShrink: 1 }}>{name}</T></View>
                {typeof v === 'number' ? <AnimatedMoney w="b" value={v} hidden={veil} color={strip.onAccent} style={look} /> : <T w="b" numberOfLines={1} color={strip.onAccent} style={look}>{v}</T>}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress}>{body}</Pressable> : body;
}
