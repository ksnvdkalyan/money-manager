import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { tint, useColors, softCard } from './theme';
import { Divider, Icon, T } from './ui';

export const useSoft = (color: string) => softCard(useColors(), color);

/** A card in a soft shade of one color, for lists where each item has its own. */
export function SoftCard({ color, children, style }: { color: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: useSoft(color).bg, borderRadius: 28, padding: 18, gap: 14 }, style]}>{children}</View>;
}

export function Meter({ value, color, track, height = 6 }: { value: number; color: string; track?: string; height?: number }) {
  const c = useColors();
  const at = Math.max(0, Math.min(1, value));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(at * 100) }} style={{ height, borderRadius: height / 2, backgroundColor: track ?? c.raised, overflow: 'hidden' }}>
      <View style={{ height, borderRadius: height / 2, width: `${at * 100}%`, backgroundColor: color }} />
    </View>
  );
}

/** Progress as a row of glossy tubes. The last one fills part way, so the picture matches the number. */
export function Blocks({ value, color, track, count = 10 }: { value: number; color: string; track?: string; count?: number }) {
  const c = useColors();
  const at = Math.max(0, Math.min(1, value));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(at * 100) }} style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ flex: 1, maxWidth: 56, height: 42, borderRadius: 14, backgroundColor: track ?? c.raised, overflow: 'hidden' }}>
          <View style={{ height: 42, width: `${Math.max(0, Math.min(1, at * count - i)) * 100}%`, backgroundColor: color, overflow: 'hidden' }}><Shine /></View>
        </View>
      ))}
    </View>
  );
}

/** The light along the left of a tube. */
export const Shine = () => <View style={{ position: 'absolute', left: 6, top: 7, bottom: 7, width: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.42)' }} />;

/** A short state with an icon, so it never depends on colour alone. */
export function Pill({ icon, label, tone = 'plain' }: { icon: string; label: string; tone?: 'good' | 'bad' | 'plain' }) {
  const c = useColors();
  const color = tone === 'good' ? c.income : tone === 'bad' ? c.danger : c.text;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 16, paddingLeft: 9, paddingRight: 12, minHeight: 32, backgroundColor: tint(color, 0.13) }}>
      <Icon name={icon} size={16} color={color} /><T w="s" color={color} style={{ fontSize: 13 }}>{label}</T>
    </View>
  );
}

export type Fact = [label: string, value: string, color?: string] | false | undefined;
export function Facts({ rows }: { rows: Fact[] }) {
  const c = useColors();
  return (
    <View>
      {rows.filter((r) => !!r).map(([label, value, color], i) => (
        <View key={label}>
          {i > 0 && <Divider />}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 14, paddingHorizontal: 4 }}><T color={c.sub}>{label}</T><T w="s" color={color} style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T></View>
        </View>
      ))}
    </View>
  );
}

/** Rounds down, so 100% always means finished. */
export const done = (share: number) => (share >= 1 ? '100%' : share > 0 && share < 0.01 ? '<1%' : `${Math.floor(share * 100)}%`);
