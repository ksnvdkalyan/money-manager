import { useColorScheme } from 'react-native';
import { useSettings } from '../store';

const dark = {
  dark: true, bg: '#000000', card: '#1B1B1B', raised: '#2E2E2E', line: '#2C2C2C', text: '#F2F2F2', sub: '#A3A3A3', faint: '#5E5E5E',
  accent: '#FFC422', onAccent: '#2B2000', accentText: '#FFC422', income: '#8FD694', expense: '#E88388', danger: '#FF9F95', dangerBg: '#3A1E1F', scrim: 'rgba(0,0,0,0.62)',
  seriesA: '#C98F00', seriesB: '#5B8DEF', chartIncome: '#2FA58A', chartExpense: '#E5695F', tint: 0.18,
};
const light: typeof dark = {
  dark: false, bg: '#F3F3F0', card: '#FFFFFF', raised: '#ECECE7', line: '#E3E3DD', text: '#1A1A18', sub: '#66665F', faint: '#A9A9A2',
  accent: '#FFC422', onAccent: '#2B2000', accentText: '#855B00', income: '#2A7A3A', expense: '#C0353F', danger: '#B3261E', dangerBg: '#FBE4E2', scrim: 'rgba(20,20,16,0.42)',
  seriesA: '#B87900', seriesB: '#3B6FD4', chartIncome: '#2FA58A', chartExpense: '#E5695F', tint: 0.15,
};
export type Colors = typeof dark;

export const useColors = (): Colors => {
  const system = useColorScheme();
  const { theme } = useSettings();
  return (theme === 'system' ? system : theme) === 'light' ? light : dark;
};

/** A category's colour at low opacity, for the tile behind its icon. */
export const tint = (hex: string, opacity: number) => hex + Math.round(opacity * 255).toString(16).padStart(2, '0');

export const font = { r: 'Inter_400Regular', m: 'Inter_500Medium', s: 'Inter_600SemiBold', b: 'Inter_700Bold' } as const;
