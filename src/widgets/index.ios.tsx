import { HStack, RoundedRectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, frame, lineLimit, minimumScaleFactor, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { MonthProps, UpcomingProps, WeekProps, WidgetData } from '../lib/widgets';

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
      <Text modifiers={[font({ size: 12 }), foregroundStyle(c.sub), lineLimit(1), minimumScaleFactor(0.7)]}>{p.limit || `Balance ${p.balance}`}</Text>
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

const month = createWidget<Partial<MonthProps>>('MonthWidget', MonthWidget, {});
const week = createWidget<Partial<WeekProps>>('WeekWidget', WeekWidget, {});
const upcoming = createWidget<Partial<UpcomingProps>>('UpcomingWidget', UpcomingWidget, {});

export const update = (d: WidgetData) => {
  month.updateSnapshot(d.month);
  week.updateSnapshot(d.week);
  upcoming.updateSnapshot(d.upcoming);
};
/** Apple gives apps no way to add a widget for you. */
export const pin: ((id: string) => boolean) | null = null;
