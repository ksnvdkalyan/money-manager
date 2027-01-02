import { HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import { toKey } from '../lib/dates';
import type { CalendarProps, ExpenseProps, MonthProps, UpcomingProps, WeekProps, WidgetData } from '../lib/widgets';

// Each function runs alone in the widget process: it cannot use anything declared outside it except Expo UI.

const MonthWidget = (p: Partial<MonthProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Text modifiers={[containerBackground('#1B1B1B', 'widget'), foregroundStyle('#F2F2F2')]}>Open Money Manager once to fill this in</Text>;
  const medium = env.widgetFamily === 'systemMedium';
  const track = medium ? 264 : 116;
  return (
    <VStack alignment="leading" spacing={4} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }), containerBackground(c.bg, 'widget'), widgetURL('moneymanager:///')]}>
      <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub), lineLimit(1)]}>{p.title ?? ''}</Text>
      <Text modifiers={[font({ size: medium ? 38 : 28, weight: 'bold' }), foregroundStyle(c.text), lineLimit(1), minimumScaleFactor(0.5)]}>{p.spent ?? ''}</Text>
      {p.limit ? (
        <ZStack alignment="leading">
          <RoundedRectangle cornerRadius={3} modifiers={[foregroundStyle(c.track), frame({ width: track, height: 6 })]} />
          <RoundedRectangle cornerRadius={3} modifiers={[foregroundStyle(c.accent), frame({ width: Math.max(6, track * (p.used ?? 0)), height: 6 })]} />
        </ZStack>
      ) : null}
      <Text modifiers={[font({ size: 12 }), foregroundStyle(c.sub), lineLimit(1), minimumScaleFactor(0.7)]}>{p.limit || (p.balance ? `Balance ${p.balance}` : '')}</Text>
    </VStack>
  );
};

const WeekWidget = (p: Partial<WeekProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Text modifiers={[containerBackground('#1B1B1B', 'widget'), foregroundStyle('#F2F2F2')]}>Open Money Manager once to fill this in</Text>;
  return (
    <VStack alignment="leading" spacing={2} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'leading' }), containerBackground(c.bg, 'widget'), widgetURL('moneymanager:///reports')]}>
      <Text modifiers={[font({ size: 12 }), foregroundStyle(c.sub), lineLimit(1)]}>{p.title ?? ''}</Text>
      <Text modifiers={[font({ size: 22, weight: 'bold' }), foregroundStyle(c.text), lineLimit(1), minimumScaleFactor(0.5)]}>{p.total ?? ''}</Text>
      <Spacer />
      <HStack alignment="bottom" spacing={0}>
        {(p.bars ?? []).map((b) => (
          <VStack key={b.key} spacing={3} modifiers={[frame({ maxWidth: Infinity })]}>
            <RoundedRectangle cornerRadius={4} modifiers={[foregroundStyle(b.size ? c.accent : c.track), frame({ width: 22, height: Math.max(3, b.size * 50) })]} />
            <Text modifiers={[font({ size: 11 }), foregroundStyle(c.sub)]}>{b.day}</Text>
          </VStack>
        ))}
      </HStack>
    </VStack>
  );
};

const UpcomingWidget = (p: Partial<UpcomingProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Text modifiers={[containerBackground('#1B1B1B', 'widget'), foregroundStyle('#F2F2F2')]}>Open Money Manager once to fill this in</Text>;
  const items = (p.items ?? []).slice(0, env.widgetFamily === 'systemLarge' ? 6 : 3);
  return (
    <VStack alignment="leading" spacing={7} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), containerBackground(c.bg, 'widget'), widgetURL('moneymanager:///calendar')]}>
      <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(c.accentText), lineLimit(1)]}>{p.title ?? ''}</Text>
      {items.length ? null : <Text modifiers={[font({ size: 14 }), foregroundStyle(c.text)]}>Nothing to pay soon</Text>}
      {items.map((x) => (
        <HStack key={x.key} spacing={9}>
          <RoundedRectangle cornerRadius={2} modifiers={[foregroundStyle(c.accent), frame({ width: 4, height: 28 })]} />
          <VStack alignment="leading" spacing={0}>
            <Text modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle(c.text), lineLimit(1)]}>{x.name}</Text>
            <Text modifiers={[font({ size: 12 }), foregroundStyle(c.sub), lineLimit(1), minimumScaleFactor(0.8)]}>{x.detail}</Text>
          </VStack>
        </HStack>
      ))}
    </VStack>
  );
};

const ExpenseWidget = (p: Partial<ExpenseProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Text modifiers={[containerBackground('#1B1B1B', 'widget'), foregroundStyle('#F2F2F2')]}>Open Money Manager once to fill this in</Text>;
  const large = env.widgetFamily === 'systemLarge';
  const items = (p.items ?? []).slice(0, large ? 6 : 3);
  const track = 292;
  return (
    <VStack alignment="leading" spacing={large ? 12 : 5} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'topLeading' }), containerBackground(c.bg, 'widget'), widgetURL('moneymanager:///reports')]}>
      <HStack spacing={8}>
        <Text modifiers={[font({ size: 13 }), foregroundStyle(c.sub), lineLimit(1)]}>{p.title ?? ''}</Text>
        <Spacer />
        <Text modifiers={[font({ size: large ? 24 : 18, weight: 'bold' }), foregroundStyle(c.text), lineLimit(1), minimumScaleFactor(0.6)]}>{p.total ?? ''}</Text>
      </HStack>
      {items.length ? null : <Text modifiers={[font({ size: 14 }), foregroundStyle(c.sub)]}>Nothing spent yet</Text>}
      {items.map((x) => (
        <VStack key={x.key} alignment="leading" spacing={3}>
          <HStack spacing={8}>
            <Text modifiers={[font({ size: large ? 15 : 13 }), foregroundStyle(c.text), lineLimit(1)]}>{x.name}</Text>
            <Spacer />
            <Text modifiers={[font({ size: large ? 15 : 13, weight: 'semibold' }), foregroundStyle(c.text), lineLimit(1)]}>{x.amount}</Text>
          </HStack>
          <ZStack alignment="leading">
            <RoundedRectangle cornerRadius={2} modifiers={[foregroundStyle(c.track), frame({ width: track, height: 4 })]} />
            <RoundedRectangle cornerRadius={2} modifiers={[foregroundStyle(x.color), frame({ width: Math.max(4, track * x.share), height: 4 })]} />
          </ZStack>
        </VStack>
      ))}
    </VStack>
  );
};

const CalendarWidget = (p: Partial<CalendarProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Text modifiers={[containerBackground('#1B1B1B', 'widget'), foregroundStyle('#F2F2F2')]}>Open Money Manager once to fill this in</Text>;
  const days = p.days ?? [];
  const weeks = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return (
    <VStack spacing={4} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'top' }), containerBackground(c.bg, 'widget'), widgetURL('moneymanager:///calendar')]}>
      <HStack spacing={8}>
        <Text modifiers={[font({ size: 17, weight: 'bold' }), foregroundStyle(c.text), lineLimit(1)]}>{p.title ?? ''}</Text>
        <Spacer />
        <Text modifiers={[font({ size: 14 }), foregroundStyle(c.sub), lineLimit(1)]}>{p.total ?? ''}</Text>
      </HStack>
      <HStack spacing={0}>{(p.names ?? []).map((n, i) => <Text key={String(i)} modifiers={[font({ size: 11 }), foregroundStyle(c.sub), frame({ maxWidth: Infinity })]}>{n}</Text>)}</HStack>
      {weeks.map((week) => (
        <HStack key={week[0].key} spacing={0}>
          {week.map((d) => (
            <VStack key={d.key} spacing={1} modifiers={[frame({ maxWidth: Infinity, maxHeight: Infinity, alignment: 'top' })]}>
              <ZStack>
                <RoundedRectangle cornerRadius={10} modifiers={[foregroundStyle(d.key === p.today ? c.accent : c.bg), frame({ width: 28, height: 20 })]} />
                <Text modifiers={[font({ size: 14, weight: d.key === p.today ? 'bold' : 'regular' }), foregroundStyle(d.key === p.today ? c.onAccent : d.out ? c.track : c.text)]}>{d.day}</Text>
              </ZStack>
              {d.due && !d.out ? <RoundedRectangle cornerRadius={2} modifiers={[foregroundStyle(c.accentText), frame({ width: 12, height: 4 })]} /> : d.spent && !d.out ? <Text modifiers={[font({ size: 10 }), foregroundStyle(c.sub), lineLimit(1), minimumScaleFactor(0.7)]}>{d.spent}</Text> : null}
            </VStack>
          ))}
        </HStack>
      ))}
    </VStack>
  );
};

const month = createWidget<Partial<MonthProps>>('MonthWidget', MonthWidget, {});
const week = createWidget<Partial<WeekProps>>('WeekWidget', WeekWidget, {});
const upcoming = createWidget<Partial<UpcomingProps>>('UpcomingWidget', UpcomingWidget, {});

const expense = createWidget<Partial<ExpenseProps>>('ExpenseWidget', ExpenseWidget, {});
const calendar = createWidget<Partial<CalendarProps>>('CalendarWidget', CalendarWidget, {});

/** Now, and each of the next midnights, so the marked day moves on even if the app stays closed. */
const mornings = () => {
  const now = new Date();
  return [now, ...Array.from({ length: 14 }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1))];
};

export const update = (d: WidgetData) => {
  month.updateSnapshot(d.month);
  week.updateSnapshot(d.week);
  upcoming.updateSnapshot(d.upcoming);
  expense.updateSnapshot(d.expense);
  calendar.updateTimeline(mornings().map((date) => ({ date, props: { ...d.calendar, today: toKey(date) } })));
};
/** Apple gives apps no way to add a widget for you. */
export const pin: ((id: string) => boolean) | null = null;
