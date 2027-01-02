import type { Settings } from './types';

export const CURRENCIES: { code: string; symbol: string; name: string }[] = [
  ['INR', '₹', 'Indian rupee'], ['USD', '$', 'US dollar'], ['EUR', '€', 'Euro'], ['GBP', '£', 'British pound'],
  ['AED', 'AED', 'UAE dirham'], ['AUD', 'A$', 'Australian dollar'], ['BDT', '৳', 'Bangladeshi taka'], ['BRL', 'R$', 'Brazilian real'],
  ['CAD', 'C$', 'Canadian dollar'], ['CHF', 'CHF', 'Swiss franc'], ['CNY', 'CN¥', 'Chinese yuan'], ['CZK', 'Kč', 'Czech koruna'],
  ['DKK', 'kr', 'Danish krone'], ['EGP', 'E£', 'Egyptian pound'], ['GHS', 'GH₵', 'Ghanaian cedi'], ['HKD', 'HK$', 'Hong Kong dollar'],
  ['HUF', 'Ft', 'Hungarian forint'], ['IDR', 'Rp', 'Indonesian rupiah'], ['ILS', '₪', 'Israeli shekel'], ['JPY', '¥', 'Japanese yen'],
  ['KES', 'KSh', 'Kenyan shilling'], ['KRW', '₩', 'South Korean won'], ['KWD', 'KD', 'Kuwaiti dinar'], ['LKR', 'Rs', 'Sri Lankan rupee'],
  ['MXN', 'MX$', 'Mexican peso'], ['MYR', 'RM', 'Malaysian ringgit'], ['NGN', '₦', 'Nigerian naira'], ['NOK', 'kr', 'Norwegian krone'],
  ['NPR', 'रू', 'Nepalese rupee'], ['NZD', 'NZ$', 'New Zealand dollar'], ['PHP', '₱', 'Philippine peso'], ['PKR', 'Rs', 'Pakistani rupee'],
  ['PLN', 'zł', 'Polish zloty'], ['QAR', 'QR', 'Qatari riyal'], ['RON', 'lei', 'Romanian leu'], ['SAR', 'SR', 'Saudi riyal'],
  ['SEK', 'kr', 'Swedish krona'], ['SGD', 'S$', 'Singapore dollar'], ['THB', '฿', 'Thai baht'], ['TRY', '₺', 'Turkish lira'],
  ['UAH', '₴', 'Ukrainian hryvnia'], ['VND', '₫', 'Vietnamese dong'], ['ZAR', 'R', 'South African rand'],
].map(([code, symbol, name]) => ({ code, symbol, name }));

export const symbolOf = (code: string) => CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
export const round2 = (n: number) => Math.round((n + Number.EPSILON * Math.sign(n)) * 100) / 100;
export const sum = (ns: number[]) => round2(ns.reduce((a, b) => a + b, 0));

type Fmt = Pick<Settings, 'currency' | 'numberFormat' | 'decimals' | 'symbolAfter'>;
const SEP = { intl: [',', '.'], indian: [',', '.'], european: ['.', ','], space: ['\u202f', '.'] } as const;

export const formatNumber = (n: number, f: Fmt) => {
  const abs = Math.abs(f.decimals === 'never' ? Math.round(n) : round2(n));
  const showDec = f.decimals === 'always' || (f.decimals === 'auto' && abs % 1 !== 0);
  const [int, dec] = abs.toFixed(showDec ? 2 : 0).split('.');
  const [g, d] = SEP[f.numberFormat];
  const grouped =
    f.numberFormat === 'indian' && int.length > 3
      ? int.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, g) + g + int.slice(-3)
      : int.replace(/\B(?=(\d{3})+$)/g, g);
  return dec ? grouped + d + dec : grouped;
};

export const withSymbol = (text: string, f: Fmt) => {
  const s = symbolOf(f.currency);
  if (f.symbolAfter) return `${text}\u00a0${s}`;
  return s.length > 1 && /[A-Za-z]$/.test(s) ? `${s}\u00a0${text}` : s + text;
};

/** sign: 'auto' shows a minus for negatives, 'always' also shows a plus. */
export const formatMoney = (n: number, f: Fmt, sign: 'auto' | 'always' | 'none' = 'auto') => {
  const r = f.decimals === 'never' ? Math.round(n) : round2(n);
  const pre = sign === 'none' || r === 0 ? '' : r < 0 ? '−' : sign === 'always' ? '+' : '';
  return pre + withSymbol(formatNumber(n, f), f);
};

/** 0.1234 -> 12.3% */
export const percent = (share: number, sign?: 'always') => {
  const a = Math.abs(share);
  const pre = a < 0.0005 ? '' : share < 0 ? '−' : sign ? '+' : '';
  return `${pre}${a > 0 && a < 0.001 ? '<0.1' : (a * 100).toFixed(1)}%`;
};

/** 2199 -> 2.2K. Indian grouping uses lakh and crore. */
export const compact = (n: number, f: Fmt) => {
  const a = Math.abs(n);
  const units: [number, string][] = f.numberFormat === 'indian' ? [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'K']] : [[1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
  for (let i = 0; i < units.length; i++) {
    const [u, s] = units[i];
    if (a >= u) {
      const v = a / u;
      const t = v >= 100 ? v.toFixed(0) : v.toFixed(1).replace(/\.0$/, '');
      // 999,950 would otherwise read "1000K"
      if (i > 0 && +t * u >= units[i - 1][0]) return `1${units[i - 1][1]}`;
      return t + s;
    }
  }
  return String(Math.round(a));
};

/* ---- Keypad ---- */
/** Applies one key to the amount expression, ignoring presses that would make it invalid. */
export const pressKey = (expr: string, key: string): string => {
  if (key === 'del') return expr.slice(0, -1);
  if (key === '+' || key === '-') {
    if (!expr) return expr;
    return /[+-]$/.test(expr) ? expr.slice(0, -1) + key : expr + key;
  }
  const cur = expr.split(/[+-]/).pop() ?? '';
  if (key === '.') return cur.includes('.') ? expr : expr + (cur ? '.' : '0.');
  if (key === '00' && (cur === '' || cur === '0')) return cur === '0' ? expr : expr + '0';
  const [int, dec] = cur.split('.');
  if (dec !== undefined) return expr + key.slice(0, Math.max(0, 2 - dec.length));
  if (int.length + key.length > 10) return expr;
  return cur === '0' ? expr.slice(0, -1) + key : expr + key;
};
export const evaluate = (expr: string) =>
  round2((expr.match(/[+-]?[\d.]+/g) ?? []).reduce((a, t) => a + (Number(t) || 0), 0));
