import { useState } from 'react';
import { formatMoney, formatNumber } from '../lib/money';
import type { Settings } from '../lib/types';
import { useStore } from '../store';
import { PickSheet, type Option } from '../components/Sheet';
import { Ticket } from '../components/ticket';
import { Card, Divider, Row, Screen, Section, Toggle } from '../components/ui';

type Key = 'motion' | 'weekStart' | 'monthStart' | 'numberFormat' | 'decimals' | 'symbolAfter';
export default function General() {
  const { settings: st, setSettings: set } = useStore();
  const [open, setOpen] = useState<Key | null>(null);
  const num = (numberFormat: Settings['numberFormat']) => formatNumber(1234567.5, { ...st, numberFormat, decimals: 'always' });
  const defs: { [K in Key]: { title: string; icon: string; options: Option<Settings[K]>[]; note?: string } } = {
    motion: { title: 'Animation speed', icon: 'animation-play-outline', options: [{ value: 'smooth', label: 'Smooth', sub: 'Slower and softer' }, { value: 'normal', label: 'Standard' }, { value: 'fast', label: 'Fast', sub: 'About twice as quick' }, { value: 'off', label: 'Off', sub: 'Screens change at once' }] },
    weekStart: { title: 'Week starts on', icon: 'calendar-week', options: [{ value: 0, label: 'Sunday' }, { value: 1, label: 'Monday' }, { value: 6, label: 'Saturday' }] },
    monthStart: { title: 'Month starts on', icon: 'calendar-start', note: 'Choose your payday to see spending from one salary to the next. The calendar still shows calendar months.', options: Array.from({ length: 28 }, (_, i) => ({ value: i + 1, label: `Day ${i + 1}` })) },
    numberFormat: { title: 'Number format', icon: 'numeric', options: (['indian', 'intl', 'european', 'space'] as const).map((value) => ({ value, label: num(value) })) },
    decimals: { title: 'Decimals', icon: 'decimal', options: [{ value: 'auto', label: 'Only when needed', sub: '₹250 and ₹250.50' }, { value: 'always', label: 'Always', sub: '₹250.00' }, { value: 'never', label: 'Never', sub: 'Rounds what is shown, not what is saved' }] },
    symbolAfter: { title: 'How amounts look', icon: 'cash', options: [false, true].map((value) => ({ value, label: formatMoney(13587.74, { ...st, symbolAfter: value }) })) },
  };
  const row = (k: Key) => <Row icon={defs[k].icon} title={defs[k].title} value={(defs[k].options as Option<unknown>[]).find((o) => o.value === st[k])?.label} onPress={() => setOpen(k)} />;
  const sheet = <K extends Key>(k: K) => <PickSheet key={k} open={open === k} onClose={() => setOpen(null)} title={defs[k].title} note={defs[k].note} options={defs[k].options} value={st[k] as Settings[K]} onPick={(v) => set({ [k]: v } as Partial<Settings>)} />;
  const keys: Key[] = ['motion', 'weekStart', 'monthStart', 'numberFormat', 'decimals', 'symbolAfter'];
  return (
    <Screen title="General settings">
      <Ticket art="settings" label="Make it yours" text="What is counted, and how it looks." />
      <Section title="What to track">
        <Card>
          <Row icon="cash-minus" title="Track only expenses" sub="Leaves income and balance out everywhere. Income you already recorded is kept, and returns when you turn this off." right={<Toggle label="Track only expenses" value={st.expensesOnly} onChange={(expensesOnly) => set({ expensesOnly })} />} />
          <Divider inset={70} />
          <Row icon="calendar-arrow-right" title="Carry over to the next month" sub={st.carryOver ? (st.expensesOnly ? 'What is left of a limit or budget, or overspent, moves into the next month.' : 'Money left at the end of a month moves into the next one. So does what is left of a limit or budget, or overspent.') : 'Every month is measured on its own and starts from zero.'} right={<Toggle label="Carry over to the next month" value={st.carryOver} onChange={(carryOver) => set({ carryOver })} />} />
        </Card>
      </Section>
      <Section title="Dates"><Card>{row('weekStart')}<Divider inset={70} />{row('monthStart')}</Card></Section>
      <Section title="Amounts"><Card>{row('numberFormat')}<Divider inset={70} />{row('decimals')}<Divider inset={70} />{row('symbolAfter')}</Card></Section>
      <Section title="Behaviour">
        <Card>
          <Row icon="gesture-swipe-horizontal" title="Swipe to edit or delete" sub="Swipe a transaction right to edit it, or left to delete it. Swipe anywhere else, or use the arrows, to change the month." right={<Toggle label="Swipe to edit or delete" value={st.swipeActions} onChange={(swipeActions) => set({ swipeActions })} />} />
          <Divider inset={70} />
          {row('motion')}
          <Divider inset={70} />
          <Row icon="vibrate" title="Haptic feedback" right={<Toggle label="Haptic feedback" value={st.haptics} onChange={(haptics) => set({ haptics })} />} />
          <Divider inset={70} />
          <Row icon="eye-off-outline" title="Hide amounts" sub="Shown as •••••• on Home and Calendar" right={<Toggle label="Hide amounts" value={st.hideBalance} onChange={(hideBalance) => set({ hideBalance })} />} />
        </Card>
      </Section>
      {keys.map((k) => sheet(k))}
    </Screen>
  );
}
