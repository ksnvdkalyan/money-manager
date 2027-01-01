import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { requireOptionalNativeModule } from 'expo';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { MonthProps, UpcomingProps, WeekProps, WidgetData } from '../lib/widgets';

// Each function runs alone in the widget process: it cannot use anything declared outside it except Expo UI.
// Android widgets have no weights or "space between", so rows are fixed or stacked.
// expo-widgets draws an app-supplied default before the first update, hence the guards on missing props.

const MonthWidget = (p: Partial<MonthProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  const track = 130;
  return (
    <Column modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(16), openURL('moneymanager:///')]} verticalAlignment="center">
      <Text color={c.sub} maxLines={1} style={{ fontSize: 13 }}>{p.title}</Text>
      <Text color={c.text} maxLines={1} style={{ fontSize: 26, fontWeight: 'bold' }}>{p.spent}</Text>
      {p.limit ? <Spacer modifiers={[height(8)]} /> : null}
      {p.limit ? (
        <Box modifiers={[width(track), height(6), background(c.track), cornerRadius(3)]}>
          <Box modifiers={[width(Math.max(6, Math.round(track * (p.used ?? 0)))), height(6), background(c.accent), cornerRadius(3)]} />
        </Box>
      ) : null}
      <Spacer modifiers={[height(6)]} />
      <Text color={c.sub} maxLines={1} style={{ fontSize: 12 }}>{p.limit || `Balance ${p.balance}`}</Text>
    </Column>
  );
};

const WeekWidget = (p: Partial<WeekProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  return (
    <Column modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(14), openURL('moneymanager:///reports')]} verticalAlignment="center">
      <Text color={c.sub} maxLines={1} style={{ fontSize: 12 }}>{p.title}</Text>
      <Text color={c.text} maxLines={1} style={{ fontSize: 20, fontWeight: 'bold' }}>{p.total}</Text>
      <Spacer modifiers={[height(6)]} />
      <Row verticalAlignment="bottom">
        {(p.bars ?? []).map((b) => (
          <Column key={b.key} modifiers={[width(30)]} horizontalAlignment="center">
            <Box modifiers={[width(16), height(Math.max(3, Math.round(b.size * 38))), background(b.size ? c.accent : c.track), cornerRadius(4)]} />
            <Text color={c.sub} maxLines={1} style={{ fontSize: 11 }}>{b.day}</Text>
          </Column>
        ))}
      </Row>
    </Column>
  );
};

const UpcomingWidget = (p: Partial<UpcomingProps>, env: WidgetEnvironment) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  const items = p.items ?? [];
  return (
    <Column modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(16), openURL('moneymanager:///calendar')]}>
      <Text color={c.accentText} maxLines={1} style={{ fontSize: 13, fontWeight: 'bold' }}>{p.title}</Text>
      {p.total ? <Text color={c.sub} maxLines={1} style={{ fontSize: 12 }}>{p.total}</Text> : null}
      {items.length ? null : <Text color={c.text} style={{ fontSize: 14 }}>Nothing to pay soon</Text>}
      {items.map((x) => (
        <Row key={x.key} modifiers={[fillMaxWidth(), padding(0, 8, 0, 0)]} verticalAlignment="center">
          <Box modifiers={[size(4, 32), background(c.accent), cornerRadius(2)]} />
          <Column modifiers={[padding(10, 0, 0, 0)]}>
            <Text color={c.text} maxLines={1} style={{ fontSize: 14, fontWeight: 'bold' }}>{x.name}</Text>
            <Text color={c.sub} maxLines={1} style={{ fontSize: 12 }}>{x.detail}</Text>
          </Column>
        </Row>
      ))}
    </Column>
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

const native = requireOptionalNativeModule<{ pin: (id: string) => boolean }>('PinWidget');
/** Opens Android's own "add to home screen" prompt. False when the launcher has none. */
export const pin: ((id: string) => boolean) | null = native && ((id) => native.pin(id));
