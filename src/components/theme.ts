import { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { accentColors, mix, readable } from '../lib/color';
import { useSettings } from '../store';

const dark = {
  dark: true, bg: '#000000', card: '#1B1B1B', raised: '#2E2E2E', line: '#2C2C2C', text: '#F2F2F2', sub: '#A3A3A3', faint: '#5E5E5E',
  income: '#8FD694', expense: '#E88388', danger: '#FF9F95', dangerBg: '#3A1E1F', scrim: 'rgba(0,0,0,0.62)',
  series: ['#C98F00', '#5B8DEF', '#E0603A', '#12B398', '#8E62E0', '#3FA63A'], chartIncome: '#2FA58A', chartExpense: '#E5695F', tint: 0.18,
};
const light: typeof dark = {
  dark: false, bg: '#F3F3F0', card: '#FFFFFF', raised: '#ECECE7', line: '#E3E3DD', text: '#1A1A18', sub: '#66665F', faint: '#A9A9A2',
  income: '#2A7A3A', expense: '#C0353F', danger: '#B3261E', dangerBg: '#FBE4E2', scrim: 'rgba(20,20,16,0.42)',
  series: ['#B87900', '#3B6FD4', '#E0602C', '#00A583', '#7040CC', '#2E8F2C'], chartIncome: '#2FA58A', chartExpense: '#E5695F', tint: 0.15,
};
/** The black panels look the same in both themes, so their colors are their own. */
export const INK = { panel: '#17171B', text: '#FFFFFF', sub: '#A6A6AE', good: '#C6F24E', bad: '#FF9C8F' };
const ink: typeof dark = { ...dark, bg: INK.panel, card: INK.panel, raised: '#2C2C34', line: '#34343D', text: INK.text, sub: INK.sub, faint: '#62626C', chartIncome: '#C6F24E', chartExpense: '#9D86FF' };
/** Everything inside takes the colors of the black panels. */
export const Ink = createContext(false);

/** Bright colors for icon badges and tiles, all clear enough behind a black icon. */
export const POP = ['#A78BFF', '#C6F24E', '#FF9A5C', '#FF8DBB', '#6EC6FF', '#FFD54A', '#5FE0B7'];
export const pop = (key: string) => POP[[...key].reduce((n, x) => (n * 31 + x.charCodeAt(0)) >>> 0, 7) % POP.length];

export type Colors = typeof dark & ReturnType<typeof accentColors>;

// Every piece of text asks for the colours, so each theme and accent pair is worked out once.
const made = new Map<string, Colors>();
const themed = (base: typeof dark, accent: string) => {
  const key = `${base.bg}${accent}`;
  let c = made.get(key);
  if (!c) made.set(key, (c = { ...base, ...accentColors(accent, base.bg, base.card) }));
  return c;
};

export const useColors = (): Colors => {
  const system = useColorScheme();
  const { theme, accent } = useSettings();
  const inside = useContext(Ink);
  return themed(inside ? ink : (theme === 'system' ? system : theme) === 'light' ? light : dark, accent);
};

/** What the home screen widgets need, which draw outside React. They are black panels too. */
export const palette = (accent: string) => {
  const c = themed(ink, accent);
  return { bg: c.card, text: c.text, sub: c.sub, track: c.raised, accent: c.accent, accentText: c.accentText, onAccent: c.onAccent };
};

/** A large card filled with a soft shade of one colour, and what can be drawn on it. */
export const softCard = (c: Colors, color: string) => {
  const bg = mix(c.card, color, c.dark ? 0.24 : 0.2);
  return { bg, sub: readable(c.sub, [bg], 4.5), strong: readable(color, [bg], 3), text: readable(color, [bg], 4.5), line: tint(c.text, 0.12), raised: tint('#FFFFFF', c.dark ? 0.1 : 0.55) };
};

/** A category's colour at low opacity, for the tile behind its icon. */
export const tint = (hex: string, opacity: number) => hex + Math.round(opacity * 255).toString(16).padStart(2, '0');

export const font = { r: 'Inter_400Regular', m: 'Inter_500Medium', s: 'Inter_600SemiBold', b: 'Inter_700Bold' } as const;
