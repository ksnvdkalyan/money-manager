import { Platform, View } from 'react-native';
import { todayKey } from '../lib/dates';
import { WIDGETS, type CalendarProps, type ExpenseProps, type MonthProps, type Palette, type UpcomingProps, type WeekProps } from '../lib/widgets';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { useColors } from '../components/theme';
import { Ticket } from '../components/ticket';
import { Button, Card, Icon, Screen, Section, T } from '../components/ui';
import { pin } from '../widgets';
import { currentWidgets, syncWidgets } from '../widgets/sync';

// Drawn to match src/widgets, which Android and iOS render themselves.
const Month = ({ p, c }: { p: MonthProps; c: Palette }) => (
  <>
    <T color={c.sub} style={{ fontSize: 13 }}>{p.title}</T>
    <T color={c.text} w="b" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 36 }}>{p.spent}</T>
    {!!p.limit && <View style={{ height: 8, borderRadius: 4, marginTop: 22, marginBottom: 6, overflow: 'hidden', backgroundColor: c.track }}><View style={{ width: `${Math.max(3, 100 * p.used)}%`, height: 8, borderRadius: 4, backgroundColor: c.accent }} /></View>}
    <T color={c.sub} style={{ fontSize: 12 }} numberOfLines={1}>{p.limit || (p.balance && `Balance ${p.balance}`)}</T>
  </>
);
const Week = ({ p, c }: { p: WeekProps; c: Palette }) => (
  <>
    <T color={c.sub} style={{ fontSize: 12 }}>{p.title}</T>
    <T color={c.text} w="b" numberOfLines={1} style={{ fontSize: 24, marginBottom: 12 }}>{p.total}</T>
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {p.bars.map((b) => (
        <View key={b.key} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
          <View style={{ width: '58%', height: Math.max(4, b.size * 54), borderRadius: 7, backgroundColor: b.size ? c.accent : c.track }} />
          <T color={c.sub} style={{ fontSize: 11 }}>{b.day}</T>
        </View>
      ))}
    </View>
  </>
);
const Upcoming = ({ p, c }: { p: UpcomingProps; c: Palette }) => (
  <>
    <T color={c.accentText} w="b" style={{ fontSize: 13 }}>{p.title}</T>
    {!!p.total && <T color={c.sub} style={{ fontSize: 12 }}>{p.total}</T>}
    {!p.items.length && <T color={c.text} style={{ fontSize: 14 }}>Nothing to pay soon</T>}
    {p.items.slice(0, 3).map((x) => (
      <View key={x.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8 }}>
        <View style={{ width: 4, height: 32, borderRadius: 2, backgroundColor: c.accent }} />
        <View><T color={c.text} w="b" numberOfLines={1} style={{ fontSize: 14 }}>{x.name}</T><T color={c.sub} numberOfLines={1} style={{ fontSize: 12 }}>{x.detail}</T></View>
      </View>
    ))}
  </>
);

const Expense = ({ p, c }: { p: ExpenseProps; c: Palette }) => (
  <>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}><T color={c.sub} style={{ fontSize: 13 }}>{p.title}</T><T color={c.text} w="b" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 30 }}>{p.total}</T></View>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={25} color={c.onAccent} /></View>
    </View>
    {!p.items.length && <T color={c.sub} style={{ fontSize: 14 }}>Nothing spent yet</T>}
    {p.items.slice(0, 4).map((x) => (
      <View key={x.key} style={{ gap: 5, paddingTop: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T color={c.text} style={{ fontSize: 14 }}>{x.name}</T><T color={c.text} w="b" style={{ fontSize: 14 }}>{x.amount}</T></View>
        <View style={{ height: 5, borderRadius: 3, backgroundColor: c.track }}><View style={{ height: 5, borderRadius: 3, width: `${Math.max(2, x.share * 100)}%`, backgroundColor: x.color }} /></View>
      </View>
    ))}
  </>
);
const Calendar = ({ p, c }: { p: CalendarProps; c: Palette }) => {
  const today = todayKey();
  return (
    <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 4, marginBottom: 8 }}><T color={c.text} w="b" style={{ fontSize: 17 }}>{p.title}</T><T color={c.sub} style={{ fontSize: 14 }}>{p.total}</T></View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {p.names.map((n, i) => <T key={i} color={c.sub} style={{ width: `${100 / 7}%`, textAlign: 'center', fontSize: 11, marginBottom: 4 }}>{n}</T>)}
        {p.days.map((d) => (
          <View key={d.key} style={{ width: `${100 / 7}%`, height: 42, alignItems: 'center', gap: 1 }}>
            <View style={{ minWidth: 28, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: d.key === today ? c.accent : 'transparent' }}><T color={d.key === today ? c.onAccent : d.out ? c.track : c.text} w={d.key === today ? 'b' : 'r'} maxFontSizeMultiplier={1} style={{ fontSize: 14 }}>{d.day}</T></View>
            {d.due && !d.out ? <View style={{ width: 12, height: 5, borderRadius: 3, marginTop: 4, backgroundColor: c.accentText }} /> : !!d.spent && !d.out && <T color={c.sub} maxFontSizeMultiplier={1} numberOfLines={1} style={{ fontSize: 10 }}>{d.spent}</T>}
          </View>
        ))}
      </View>
    </>
  );
};

const STEPS = Platform.OS === 'ios'
  ? 'Touch and hold an empty part of your Home Screen, tap Edit, then Add Widget, and search for Money Manager.'
  : 'You can also touch and hold an empty part of your home screen, tap Widgets, and find Money Manager.';

export default function Widgets() {
  const c = useColors();
  useStore();
  const d = currentWidgets();
  const mode = c.dark ? 'dark' : 'light';
  const add = (id: string) => {
    syncWidgets();
    if (!pin?.(id)) toast('Your home screen app cannot do this. Add it from the Widgets list instead.');
  };
  return (
    <Screen title="Widgets">
      <Ticket art="widgets" label="On your home screen" text="See your spending without opening the app." />
      {WIDGETS.map((w) => (
        <Section key={w.id} title={w.title}>
          <Card style={{ padding: 16, gap: 14 }}>
            <View style={{ alignSelf: 'center', width: '100%', maxWidth: 330, backgroundColor: d[w.key][mode].bg, borderRadius: 28, padding: 18, borderWidth: c.dark ? 1 : 0, borderColor: c.line }}>
              {w.key === 'month' ? <Month p={d.month} c={d.month[mode]} /> : w.key === 'week' ? <Week p={d.week} c={d.week[mode]} /> : w.key === 'expense' ? <Expense p={d.expense} c={d.expense[mode]} /> : w.key === 'calendar' ? <Calendar p={d.calendar} c={d.calendar[mode]} /> : <Upcoming p={d.upcoming} c={d.upcoming[mode]} />}
            </View>
            <T v="sub" style={{ textAlign: 'center' }}>{w.text}</T>
            {pin && <Button title="Add to home screen" icon="plus" onPress={() => add(w.id)} />}
          </Card>
        </Section>
      ))}
      <T v="sub" style={{ lineHeight: 20, paddingHorizontal: 4 }}>{Platform.OS === 'web' ? 'Widgets work in the phone app.' : STEPS} Widgets use your button color, and hide amounts when you do. They fill whatever size you drag them to, and update when you use the app.</T>
    </Screen>
  );
}
