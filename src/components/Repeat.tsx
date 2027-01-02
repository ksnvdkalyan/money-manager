import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { addMonths, fmtFull } from '../lib/dates';
import type { Freq } from '../lib/types';
import { fadeIn, layout } from './motion';
import { DateSheet } from './Sheet';
import { useColors } from './theme';
import { Chip, IconButton, Press, s, T, Toggle } from './ui';

export type Rep = { freq: Freq; interval: number; auto: boolean; endDate?: string };
export const NO_REPEAT: Rep = { freq: 'once', interval: 1, auto: true };
const FREQS: [Freq, string][] = [['once', "Doesn't repeat"], ['day', 'Every day'], ['week', 'Every week'], ['month', 'Every month'], ['year', 'Every year']];
const UNITS: [Exclude<Freq, 'once'>, string][] = [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months'], ['year', 'Years']];

export function RepeatFields({ value, onChange, start, onceLabel, alwaysAuto }: { value: Rep; onChange: (r: Rep) => void; start: string; onceLabel?: string; alwaysAuto?: boolean }) {
  const c = useColors();
  const [custom, setCustom] = useState(value.interval > 1);
  const [end, setEnd] = useState(false);
  const repeats = value.freq !== 'once';
  return (
    <Animated.View layout={layout()} style={{ gap: 18 }}>
      <View style={s.wrap}>
        {FREQS.map(([f, label]) => (
          <Chip key={f} label={f === 'once' && onceLabel ? onceLabel : label} on={!custom && value.freq === f} onPress={() => { setCustom(false); onChange({ ...value, freq: f, interval: 1, endDate: f === 'once' ? undefined : value.endDate }); }} />
        ))}
        <Chip label="Custom…" on={custom} onPress={() => { setCustom(true); onChange({ ...value, freq: repeats ? value.freq : 'month', interval: Math.max(2, value.interval) }); }} />
      </View>
      {custom && repeats && (
        <Animated.View entering={fadeIn()} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T style={{ flex: 1 }}>Every</T>
            <IconButton icon="minus-circle-outline" label="Less often" onPress={() => onChange({ ...value, interval: Math.max(1, value.interval - 1) })} />
            <T v="title" style={{ minWidth: 32, textAlign: 'center' }}>{value.interval}</T>
            <IconButton icon="plus-circle-outline" label="More" onPress={() => onChange({ ...value, interval: Math.min(99, value.interval + 1) })} />
          </View>
          <View style={s.wrap}>{UNITS.map(([f, label]) => <Chip key={f} label={label} on={value.freq === f} onPress={() => onChange({ ...value, freq: f })} />)}</View>
        </Animated.View>
      )}
      {repeats && (
        <Press scale={0.985} onPress={() => setEnd(true)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
          <T style={{ flex: 1 }}>Ends</T>
          <T color={c.accentText} w="m">{value.endDate ? fmtFull(value.endDate) : 'Never'}</T>
          {value.endDate && <IconButton icon="close" label="Remove end date" size={20} onPress={() => onChange({ ...value, endDate: undefined })} />}
        </Press>
      )}
      {(repeats || alwaysAuto) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T>Record automatically</T>
            <T v="sub" style={{ fontSize: 13 }}>{value.auto ? 'Added to your expenses on the day' : 'Waits for you to mark it paid'}</T>
          </View>
          <Toggle label="Record automatically" value={value.auto} onChange={(auto) => onChange({ ...value, auto })} />
        </View>
      )}
      <DateSheet open={end} onClose={() => setEnd(false)} title="Ends on" value={value.endDate ?? addMonths(start, 12)} min={start} onPick={(endDate) => onChange({ ...value, endDate })} />
    </Animated.View>
  );
}
