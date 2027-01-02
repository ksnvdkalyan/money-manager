import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { requireOptionalNativeModule } from 'expo';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { CalendarProps, ExpenseProps, MonthProps, UpcomingProps, WeekProps, WidgetData } from '../lib/widgets';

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
  const roomy = !!p.income && h >= small * 1.34 * 4 + big * 1.34 + bar + 34;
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
        {p.limit || (!roomy && p.balance) ? <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{p.limit || `Balance ${p.balance}`}</Text> : null}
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
  const line = Math.min(76, (h - head) / Math.max(1, items.length));
  const name = Math.min(20, line * 0.35);
  return (
    <Box modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(pad), openURL('moneymanager:///calendar')]}>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="top">
        <Text color={c.accentText} maxLines={1} style={{ fontSize: sp(title), fontWeight: 'bold' }}>{p.title}</Text>
        {showTotal ? <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{p.total}</Text> : null}
        {items.length ? null : <Text color={c.text} style={{ fontSize: sp(small * 1.1) }}>Nothing to pay soon</Text>}
        <Spacer modifiers={[height(4)]} />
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

const ExpenseWidget = (p: Partial<ExpenseProps>, env: Env) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  const box = env.size ?? { width: 220, height: 180, fontScale: 1 };
  const pad = Math.min(box.width, box.height) < 130 ? 13 : 18;
  const w = box.width - pad * 2;
  const h = box.height - pad * 2;
  const sp = (dp: number) => dp / (box.fontScale || 1);
  const small = Math.min(16, Math.max(11, h * 0.08));
  const total = p.total ?? '';
  const button = Math.max(34, Math.min(48, h * 0.24));
  const big = Math.max(14, Math.min(38, h * 0.2, (w - button - 8) / (Math.max(4, total.length) * 0.6)));
  const head = Math.max(button, (small + big) * 1.34) + 6;
  const all = p.items ?? [];
  const items = all.slice(0, Math.max(0, Math.floor((h - head) / 27)));
  const line = Math.min(46, (h - head) / Math.max(1, items.length));
  const name = Math.min(17, line * 0.42);
  const bar = line >= 30 ? 5 : 3;
  const money = Math.ceil(Math.max(0, ...items.map((x) => x.amount.length)) * name * 0.62) + 4;
  return (
    <Box modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(pad), openURL('moneymanager:///reports')]}>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="top">
        <Column modifiers={[width(w - button - 8), height(head)]}>
          <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>{p.title}</Text>
          <Text color={c.text} maxLines={1} style={{ fontSize: sp(big), fontWeight: 'bold' }}>{total}</Text>
        </Column>
        {all.length || h < head + 20 ? null : <Text color={c.sub} maxLines={1} style={{ fontSize: sp(small) }}>Nothing spent yet</Text>}
        {items.map((x) => (
          <Column key={x.key} modifiers={[width(w), height(line)]} verticalAlignment="center">
            <Row modifiers={[width(w)]} verticalAlignment="center">
              <Column modifiers={[width(w - money)]}><Text color={c.text} maxLines={1} style={{ fontSize: sp(name) }}>{x.name}</Text></Column>
              <Column modifiers={[width(money)]} horizontalAlignment="end"><Text color={c.text} maxLines={1} style={{ fontSize: sp(name), fontWeight: 'bold' }}>{x.amount}</Text></Column>
            </Row>
            <Box modifiers={[width(w), height(bar), background(c.track), cornerRadius(bar / 2)]}>
              <Box modifiers={[width(Math.max(bar, Math.round(w * x.share))), height(bar), background(x.color), cornerRadius(bar / 2)]} />
            </Box>
          </Column>
        ))}
      </Column>
      <Column modifiers={[fillMaxSize()]} horizontalAlignment="end" verticalAlignment="top">
        <Column modifiers={[size(button, button), background(c.accent), cornerRadius(button / 2), openURL('moneymanager:///add')]} horizontalAlignment="center" verticalAlignment="center">
          <Text color={c.onAccent} maxLines={1} style={{ fontSize: sp(button * 0.56) }}>+</Text>
        </Column>
      </Column>
    </Box>
  );
};

const CalendarWidget = (p: Partial<CalendarProps>, env: Env) => {
  'widget';
  const c = env.colorScheme === 'dark' ? p.dark : p.light;
  if (!c) return <Box modifiers={[fillMaxSize(), paddingAll(16), openURL('moneymanager:///')]}><Text>Open Money Manager once to fill this in</Text></Box>;
  const box = env.size ?? { width: 280, height: 260, fontScale: 1 };
  const pad = Math.min(box.width, box.height) < 200 ? 11 : 16;
  const w = box.width - pad * 2;
  const h = box.height - pad * 2;
  const sp = (dp: number) => dp / (box.fontScale || 1);
  const days = p.days ?? [];
  const all = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7));
  // Worked out when Android draws the widget, which it does a few times a day without opening the app.
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const title = Math.max(12, Math.min(20, h * 0.065));
  const names = h >= 150;
  const label = Math.max(10, Math.min(14, h * 0.045));
  const head = title * 1.34 + 4 + (names ? label * 1.34 + 2 : 0);
  const col = Math.floor(w / 7);
  // A low widget shows the weeks that fit, from the current one on.
  const fit = Math.max(1, Math.floor((h - head) / 22));
  const at = Math.max(0, all.findIndex((x) => x.some((d) => d.key === today && !d.out)));
  const weeks = fit >= all.length ? all : all.slice(Math.min(at, all.length - fit), Math.min(at, all.length - fit) + fit);
  const row = Math.floor((h - head) / Math.max(1, weeks.length));
  const num = Math.max(9, Math.min(17, row * 0.42, col * 0.4));
  // Amounts need a second line. Smaller widgets mark the day with a dot instead.
  const amounts = row >= 34 && col >= 34;
  const tiny = Math.max(9, Math.min(12, row * 0.24, col * 0.25));
  const dot = Math.max(3, Math.min(6, row * 0.13));
  const spot = Math.min(col, num * 1.34 + 4);
  return (
    <Box modifiers={[fillMaxSize(), background(c.bg), cornerRadius(22), paddingAll(pad), openURL('moneymanager:///calendar')]}>
      <Column modifiers={[fillMaxSize()]} verticalAlignment="top" horizontalAlignment="center">
        <Row modifiers={[width(col * 7)]} verticalAlignment="center">
          <Column modifiers={[width(w < 175 ? col * 7 : Math.round(col * 4))]}><Text color={c.text} maxLines={1} style={{ fontSize: sp(title), fontWeight: 'bold' }}>{p.title}</Text></Column>
          {w < 175 ? null : <Column modifiers={[width(col * 7 - Math.round(col * 4))]} horizontalAlignment="end"><Text color={c.sub} maxLines={1} style={{ fontSize: sp(title * 0.85) }}>{p.total}</Text></Column>}
        </Row>
        <Spacer modifiers={[height(4)]} />
        {names ? (
          <Row>{(p.names ?? []).map((n, i) => <Column key={String(i)} modifiers={[width(col), height(label * 1.34 + 2)]} horizontalAlignment="center"><Text color={c.sub} maxLines={1} style={{ fontSize: sp(label) }}>{n}</Text></Column>)}</Row>
        ) : null}
        {weeks.map((week) => (
          <Row key={week[0].key}>
            {week.map((d) => (
              <Column key={d.key} modifiers={[width(col), height(row)]} horizontalAlignment="center" verticalAlignment="top">
                {d.key === today ? (
                  <Column modifiers={[size(Math.max(spot, num * 1.9), spot), background(c.accent), cornerRadius(spot / 2)]} horizontalAlignment="center" verticalAlignment="center"><Text color={c.onAccent} maxLines={1} style={{ fontSize: sp(num), fontWeight: 'bold' }}>{d.day}</Text></Column>
                ) : (
                  <Column modifiers={[size(col, spot)]} horizontalAlignment="center" verticalAlignment="center"><Text color={d.out ? c.track : c.text} maxLines={1} style={{ fontSize: sp(num) }}>{d.day}</Text></Column>
                )}
                {d.due && !d.out ? <Box modifiers={[size(dot * 2.4, dot), background(c.accentText), cornerRadius(dot / 2)]} />
                  : amounts && d.spent && !d.out ? <Text color={c.sub} maxLines={1} style={{ fontSize: sp(tiny) }}>{d.spent}</Text>
                    : d.spent && !d.out ? <Box modifiers={[size(dot, dot), background(c.sub), cornerRadius(dot / 2)]} /> : null}
              </Column>
            ))}
          </Row>
        ))}
      </Column>
    </Box>
  );
};

const month = createWidget<Partial<MonthProps>>('MonthWidget', MonthWidget, {});
const week = createWidget<Partial<WeekProps>>('WeekWidget', WeekWidget, {});
const upcoming = createWidget<Partial<UpcomingProps>>('UpcomingWidget', UpcomingWidget, {});

const expense = createWidget<Partial<ExpenseProps>>('ExpenseWidget', ExpenseWidget, {});
const calendar = createWidget<Partial<CalendarProps>>('CalendarWidget', CalendarWidget, {});

export const update = (d: WidgetData) => {
  month.updateSnapshot(d.month);
  week.updateSnapshot(d.week);
  upcoming.updateSnapshot(d.upcoming);
  expense.updateSnapshot(d.expense);
  calendar.updateSnapshot(d.calendar);
};

const native = requireOptionalNativeModule<{ pin: (id: string) => boolean }>('PinWidget');
/** Opens Android's own "add to home screen" prompt. False when the launcher has none. */
export const pin: ((id: string) => boolean) | null = native && ((id) => native.pin(id));
