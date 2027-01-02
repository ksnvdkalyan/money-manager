export const DEFAULT_ACCENT = '#2F6FED';
export const ACCENTS: [string, string][] = [
  ['Blue', DEFAULT_ACCENT], ['Indigo', '#5B5BD6'], ['Purple', '#8E4EC6'], ['Pink', '#C9348F'], ['Red', '#D13438'], ['Orange', '#F76B15'],
  ['Yellow', '#FFC422'], ['Lime', '#A8D13A'], ['Green', '#2E9E5B'], ['Teal', '#12A594'], ['Sky', '#4CB8E8'], ['Gray', '#7D8590'],
];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * k).toString(16).padStart(2, '0')).join('').toUpperCase();
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** WCAG contrast ratio, 1 to 21. */
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** "3af", "#33AAFF" or " 33aaff " as "#33AAFF"; null if it is not a colour. */
export const parseHex = (text: unknown): string | null => {
  const m = typeof text === 'string' && /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!m) return null;
  return '#' + (m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1]).toUpperCase();
};

/** Moves a colour towards black or white, only as far as it takes to stand out from every surface given. */
export const readable = (hex: string, surfaces: string[], ratio: number) => {
  const to = luminance(surfaces[0]) > 0.18 ? '#000000' : '#FFFFFF';
  for (let k = 0; k < 1; k += 0.04) {
    const x = mix(hex, to, k);
    if (surfaces.every((s) => contrast(x, s) >= ratio)) return x;
  }
  return to;
};

/** Everything a theme needs from one accent: the button, the text on it, and the accent as text. */
export const accentColors = (hex: string, page: string, card: string) => {
  const accent = readable(parseHex(hex) ?? DEFAULT_ACCENT, [card], 1.5);
  // White or a dark shade of the accent; black covers the few mid-tones where neither is clear enough.
  const onAccent = ['#FFFFFF', mix(accent, '#000000', 0.84)].find((x) => contrast(x, accent) >= 4.5) ?? '#000000';
  return { accent, onAccent, accentText: readable(accent, [card, page], 4.5) };
};
