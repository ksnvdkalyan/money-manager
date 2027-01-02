import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { router } from 'expo-router';
import { Fragment, type ComponentProps } from 'react';
import { Image, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { fmtSmart, relDay } from '../lib/dates';
import { percent } from '../lib/money';
import type { groupByDate } from '../lib/reports';
import type { Transaction } from '../lib/types';
import { useSettings, useStore } from '../store';
import { toast } from './feedback';
import { fadeOut, layout } from './motion';
import { justSwiped, SwipeRow } from './SwipeRow';
import { useColors } from './theme';
import { Glyph } from './ticket';
import { Card, Divider, Icon, Press, T, Tile, useCategory, useMoney } from './ui';

/* ---- Brand marks for subscriptions ---- */
type Brand = { re: RegExp; bg: string; fg?: string; fa?: string; mc?: string; text?: string };
const BRANDS: Brand[] = [
  { re: /spotify/i, bg: '#1ED760', fg: '#000', fa: 'spotify' }, { re: /netflix/i, bg: '#111', fg: '#E50914', mc: 'netflix' },
  { re: /youtube/i, bg: '#FF0033', fa: 'youtube' }, { re: /google/i, bg: '#FFF', fg: '#4285F4', fa: 'google' },
  { re: /apple|icloud/i, bg: '#111', fa: 'apple' }, { re: /amazon|prime/i, bg: '#10171E', fg: '#FF9900', fa: 'amazon' },
  { re: /hotstar|disney/i, bg: '#0C2A8A', text: 'H' }, { re: /jio/i, bg: '#0A2885', text: 'Jio' }, { re: /airtel/i, bg: '#E40000', text: 'a' },
  { re: /dropbox/i, bg: '#0061FF', fa: 'dropbox' }, { re: /figma/i, bg: '#1E1E1E', fg: '#FF7262', fa: 'figma' }, { re: /notion/i, bg: '#FFF', fg: '#111', text: 'N' },
  { re: /github/i, bg: '#1F2328', fa: 'github' }, { re: /microsoft|office/i, bg: '#FFF', fg: '#0078D4', fa: 'microsoft' }, { re: /playstation|psn/i, bg: '#0070D1', fa: 'playstation' },
  { re: /xbox/i, bg: '#107C10', fa: 'xbox' }, { re: /discord/i, bg: '#5865F2', fa: 'discord' }, { re: /linkedin/i, bg: '#0A66C2', fa: 'linkedin-in' },
  { re: /claude|anthropic/i, bg: '#D97757', text: 'C' }, { re: /chatgpt|openai/i, bg: '#111', text: 'AI' }, { re: /zee5/i, bg: '#8230C6', text: 'Z5' }, { re: /swiggy/i, bg: '#FC8019', text: 'S' }, { re: /zomato/i, bg: '#E23744', text: 'z' },
];

/** The picture chosen for the plan, the brand's mark when the note names one, its initial for other subscriptions, or the category icon. */
export function PlanMark({ note, categoryId, image, size = 48 }: { note: string; categoryId: string; image?: string; size?: number }) {
  const c = useColors();
  const cat = useCategory()(categoryId);
  if (image) return <Image source={{ uri: image }} accessibilityIgnoresInvertColors style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: c.raised }} />;
  const b = BRANDS.find((x) => x.re.test(note));
  if (!b && !(categoryId === 'subs' && note.trim())) return <Tile cat={cat} size={size} />;
  const fg = b?.fg ?? '#FFF';
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, alignItems: 'center', justifyContent: 'center', backgroundColor: b?.bg ?? cat?.color ?? '#AB77CC', borderWidth: b?.bg === '#FFF' && !c.dark ? 1 : 0, borderColor: c.line }}>
      {b?.fa ? <FontAwesome6 name={b.fa as ComponentProps<typeof FontAwesome6>['name']} brand size={size * 0.5} color={fg} /> : b?.mc ? <Icon name={b.mc} size={size * 0.62} color={fg} /> : <T w="b" color={fg} maxFontSizeMultiplier={1} style={{ fontSize: size * ((b?.text?.length ?? 1) > 1 ? 0.34 : 0.44) }}>{b?.text ?? note.trim()[0].toUpperCase()}</T>}
    </View>
  );
}

/** Deletes at once and offers to take it back. */
export const removeTx = (t: Transaction) => {
  useStore.getState().deleteTx(t.id);
  toast('Transaction deleted', { label: 'Undo', run: () => useStore.getState().restoreTx(t) });
};

type RowLook = {
  /** Shown where the day is not already in a heading. */
  showDate?: boolean;
  /** For lists that hold only one category: the note stands in for its name. */
  plain?: boolean;
  /** Shows this transaction's share of the amount given, and no money. */
  of?: number;
  onOpen?: () => void;
};
export function TxRow({ t, showDate, plain, of, onOpen }: { t: Transaction } & RowLook) {
  const c = useColors();
  const money = useMoney();
  const cat = useCategory()(t.categoryId);
  const name = cat?.name ?? 'Other';
  const sub = [showDate && fmtSmart(t.date), !plain && t.note].filter(Boolean).join(' · ');
  const inc = t.type === 'income';
  const image = useStore((s) => (t.planId ? s.plans.find((p) => p.id === t.planId)?.image : undefined));
  const { swipeActions } = useSettings();
  const open = () => { onOpen?.(); router.push({ pathname: '/add', params: { id: t.id } }); };
  const row = (
    <Press scale={0.985} onPress={() => { if (!justSwiped()) open(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 12, minHeight: 74 }}>
      {image ? <PlanMark note={t.note} categoryId={t.categoryId} image={image} size={44} />
        : <View style={{ width: 44, height: 44, transform: [{ rotate: '-8deg' }] }}><Glyph icon={cat?.icon ?? 'tag-outline'} color={cat?.color ?? '#7F9AA6'} size={39} deep={5} /></View>}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <T w="b" numberOfLines={1} style={{ flexShrink: 1, fontSize: 16.5, letterSpacing: -0.2 }}>{(plain && t.note) || name}</T>
          {t.planId && <Icon name="repeat" size={15} />}
        </View>
        {sub ? <T v="sub" numberOfLines={1}>{sub}</T> : null}
      </View>
      <T w="b" color={inc && of === undefined ? c.income : undefined} style={{ fontSize: 18, letterSpacing: -0.4 }}>{of !== undefined ? percent(of ? t.amount / of : 0) : money(inc ? t.amount : -t.amount, 'always')}</T>
    </Press>
  );
  return swipeActions ? <SwipeRow onEdit={open} onDelete={() => { onOpen?.(); removeTx(t); }}>{row}</SwipeRow> : row;
}

/** One day, or any other group of transactions, in its own card. */
export function DayGroup({ g, title, sub, ...look }: { g: ReturnType<typeof groupByDate>[number]; title?: string; sub?: string } & RowLook) {
  const money = useMoney();
  return (
    <Animated.View layout={layout()} exiting={fadeOut()} style={{ gap: 9 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
          <T w="s" style={{ fontSize: 15 }}>{title ?? relDay(g.date)}</T>
          <T v="sub">{sub ?? fmtSmart(g.date)}</T>
        </View>
        <T v="sub" w="m">{look.of !== undefined ? percent(look.of ? (g.expense + g.income) / look.of : 0) : money(g.balance, 'always')}</T>
      </View>
      <Card>
        {g.items.map((t, i) => <Fragment key={t.id}>{i > 0 && <Divider inset={78} />}<TxRow t={t} {...look} /></Fragment>)}
      </Card>
    </Animated.View>
  );
}
