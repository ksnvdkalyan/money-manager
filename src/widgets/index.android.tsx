import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { requireOptionalNativeModule } from 'expo';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { MonthProps, UpcomingProps, WeekProps, WidgetData } from '../lib/widgets';

// Each function runs alone in the widget process: it cannot use anything declared outside it except Expo UI.
// env.size is the widget's real size in dp, added by patches/expo-widgets. Everything is measured from it, so a
// widget fills its space at any size. Two full-size columns, one from the top and one from the bottom, stand in for
// "space between", which Android widgets do not have. Text heights are about 1.34 times the font size.
// expo-widgets draws an app-supplied default before the first update, hence the guards on missing props.
type Env = WidgetEnvironment & { size?: { width: number; height: number; fontScale: number } };

const MonthWidget = (p: Partial<MonthProps>, env: Env) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  const box = env.size ?? { width: 200, height: 120, fontScale: 1 };
  const pad = Math.min(box.width, box.height) < 130 ? 13 : 18;
  const w = box.width - pad * 2;
  const h = box.height - pad * 2;
  const sp = (dp: number) => dp / (box.fontScale || 1);
  const small = Math.min(18, Math.max(11, h * 0.125), Math.max(11, w * 0.075));
  const spent = p.spent ?? '';
  const big = Math.max(18, Math.min(60, h * 0.32, w / (Math.max(4, spent.length) * 0.6)));
  const bar = Math.max(6, Math.min(12, h * 0.06));
  const roomy = h >= small * 1.34 * 4 + big * 1.34 + bar + 34;
  const half = Math.floor(w / 2);
  // With little height, the month name makes way for the numbers.
  const named = h >= (small * 2 + big) * 1.34 + (p.limit ? bar + 5 : 0);
  return (
    <Box modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(pad), openURL('moneymanager:///')]}>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="top">
        {named ? <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{p.title}</Text> : null}
        <Text color={c.text} maxLines={1} style={{ fontSize: sp(big), fontWeight: 'bold' }}>{spent}</Text>
      </Column>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="bottom">
        {p.limit ? (
          <Box modifiers={[width(w), height(bar), background(c.track), cornerRadius(bar / 2)]}>
            <Box modifiers={[width(Math.max(bar, Math.round(w * (p.used ?? 0)))), height(bar), background(c.accent), cornerRadius(bar / 2)]} />
          </Box>
        ) : null}
        {p.limit ? <Spacer modifiers={[height(5)]} /> : null}
        {p.limit || !roomy ? <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{p.limit || `Balance ${p.balance}`}</Text> : null}
        {roomy ? (
          <Row modifiers={[padding(0, 10, 0, 0)]}>
            <Column modifiers={[width(half)]}>
              <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small * 0.9) }}>Income</Text>
              <Text color={c.text} maxLines={1} style={{ fontSize: sp(small * 1.1), fontWeight: 'bold' }}>{p.income}</Text>
            </Column>
            <Column modifiers={[width(half)]}>
              <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small * 0.9) }}>Balance</Text>
              <Text color={c.text} maxLines={1} style={{ fontSize: sp(small * 1.1), fontWeight: 'bold' }}>{p.balance}</Text>
            </Column>
          </Row>
        ) : null}
      </Column>
    </Box>
  );
};

const WeekWidget = (p: Partial<WeekProps>, env: Env) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  const box = env.size ?? { width: 260, height: 140, fontScale: 1 };
  const pad = Math.min(box.width, box.height) < 130 ? 13 : 18;
  const w = box.width - pad * 2;
  const h = box.height - pad * 2;
  const sp = (dp: number) => dp / (box.fontScale || 1);
  const small = Math.min(16, Math.max(11, h * 0.1));
  const total = p.total ?? '';
  // A low widget puts the dates and the total on one line, which leaves the height to the bars.
  const low = h < 112;
  const big = low ? Math.min(17, small * 1.35) : Math.max(18, Math.min(40, h * 0.2, w / (Math.max(4, total.length) * 0.6)));
  const dated = !low || ((p.title ?? '').length * small + total.length * big) * 0.56 < w;
  const head = low ? big * 1.34 : (small + big) * 1.34;
  const bars = p.bars ?? [];
  const col = Math.floor(w / Math.max(1, bars.length));
  const wide = Math.round(Math.min(44, col * 0.58));
  const most = Math.max(10, h - head - small * 1.34 - 14);
  return (
    <Box modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(pad), openURL('moneymanager:///reports')]}>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="top">
        {dated ? <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{p.title}</Text> : null}
        {low ? null : <Text color={c.text} maxLines={1} style={{ fontSize: sp(big), fontWeight: 'bold' }}>{total}</Text>}
      </Column>
      {low ? (
        <Column modifiers={[fillMaxSize()]} horizontalAlignment={dated ? 'end' : 'start'} verticalAlignment="top">
          <Text color={c.text} maxLines={1} style={{ fontSize: sp(big), fontWeight: 'bold' }}>{total}</Text>
        </Column>
      ) : null}
      <Column modifiers={[fillMaxSize()]} horizontalAlignment="center" verticalAlignment="bottom">
        <Row verticalAlignment="bottom">
          {bars.map((b) => (
            <Column key={b.key} modifiers={[width(col)]} horizontalAlignment="center">
              <Box modifiers={[width(wide), height(Math.max(4, Math.round(b.size * most))), background(b.size ? c.accent : c.track), cornerRadius(Math.min(8, wide / 3))]} />
              <Spacer modifiers={[height(3)]} />
              <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{b.day}</Text>
            </Column>
          ))}
        </Row>
      </Column>
    </Box>
  );
};

const UpcomingWidget = (p: Partial<UpcomingProps>, env: Env) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  const box = env.size ?? { width: 220, height: 180, fontScale: 1 };
  const pad = Math.min(box.width, box.height) < 130 ? 13 : 18;
  const w = box.width - pad * 2;
  const h = box.height - pad * 2;
  const sp = (dp: number) => dp / (box.fontScale || 1);
  const small = Math.min(16, Math.max(11, h * 0.08));
  const title = small * 1.1;
  const all = p.items ?? [];
  // The total gives way when there is only room for the payments.
  const showTotal = !!p.total && h >= 120;
  const head = title * 1.34 + (showTotal ? small * 1.34 : 0) + 4;
  const items = all.slice(0, Math.max(1, Math.floor((h - head) / 40)));
  const line = Math.min(60, (h - head) / Math.max(1, items.length));
  const name = Math.min(18, line * 0.35);
  return (
    <Box modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(pad), openURL('moneymanager:///calendar')]}>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="top">
        <Text color={c.accentText} maxLines={1} style={{ fontSize: sp(title), fontWeight: 'bold' }}>{p.title}</Text>
        {showTotal ? <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{p.total}</Text> : null}
        {items.length ? null : <Text color={c.text} style={{ fontSize: sp(small * 1.1) }}>Nothing to pay soon</Text>}
      </Column>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="bottom">
        {items.map((x) => (
          <Row key={x.key} modifiers={[fillMaxWidth(), height(line)]} verticalAlignment="center">
            <Box modifiers={[size(4, Math.round(line * 0.72)), background(c.accent), cornerRadius(2)]} />
            <Column modifiers={[width(w - 4), padding(10, 0, 0, 0)]}>
              <Text color={c.text} maxLines={1} style={{ fontSize: sp(name), fontWeight: 'bold' }}>{x.name}</Text>
              <Text color={c.sub} maxLines={1} style={{ fontSize: sp(name * 0.85) }}>{x.detail}</Text>
            </Column>
          </Row>
        ))}
      </Column>
    </Box>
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
