import { useState } from 'react';
import { addDays, customPeriod, monthPeriod, todayKey, yearPeriod, ymOf } from '../lib/dates';
import { stamp, toBackup } from '../lib/files';
import { shareFile } from '../lib/platform';
import { within } from '../lib/reports';
import { attempt, shareTransactions, type Format } from '../lib/share';
import type { Period } from '../lib/types';
import { useSettings, useStore, useTx } from '../store';
import { RangeSheet } from '../components/RangeSheet';
import { Ticket } from '../components/ticket';
import { View } from 'react-native';
import { Button, Card, Chip, Divider, Row, s, Screen, Section, T } from '../components/ui';

const FORMATS: [Format, string, string, string][] = [['csv', 'CSV', 'Opens in any spreadsheet, and imports back here', 'file-delimited-outline'], ['xlsx', 'Excel', 'A .xlsx workbook', 'file-excel-outline'], ['pdf', 'PDF', 'For printing or sending', 'file-pdf-box']];

export default function Export() {
  const { monthStart, expensesOnly } = useSettings();
  const txs = useTx();
  const today = todayKey();
  const ym = ymOf(today, monthStart);
  const [range, setRange] = useState<Period>(() => customPeriod(addDays(today, -89), today));
  const [which, setWhich] = useState<'all' | 'month' | 'year' | 'custom'>('all');
  const [pick, setPick] = useState(false);
  const period = { all: null, month: monthPeriod(ym, monthStart), year: yearPeriod(ym.y, monthStart), custom: range }[which];
  const n = (period ? within(txs, period) : txs).length;
  return (
    <Screen title="Export">
      <Ticket art="export" label="Take your data with you" text="Pick what to include, then a format." facts={[['format-list-bulleted', 'Entries', String(n)], ['calendar', 'Period', { all: 'Everything', month: 'This month', year: 'This year', custom: range.label }[which]]]} />
      <Section title="Transactions to include">
        <View style={s.wrap}>
          <Chip label="Everything" on={which === 'all'} onPress={() => setWhich('all')} />
          <Chip label="This month" on={which === 'month'} onPress={() => setWhich('month')} />
          <Chip label="This year" on={which === 'year'} onPress={() => setWhich('year')} />
          <Chip label={which === 'custom' ? range.label : 'Custom'} on={which === 'custom'} onPress={() => setPick(true)} />
        </View>
        {expensesOnly && <T v="sub" style={{ paddingHorizontal: 4 }}>Income is left out, because you track only expenses.</T>}
      </Section>
      <Section title="Format">
        <Card>{FORMATS.map(([f, title, sub, icon], i) => <View key={f}>{i > 0 && <Divider inset={70} />}<Row icon={icon} title={title} sub={sub} onPress={() => void shareTransactions(f, period)} /></View>)}</Card>
      </Section>
      <Section title="Full copy">
        <T v="sub" style={{ lineHeight: 20, paddingHorizontal: 4 }}>Includes categories, plans, goals, budgets and settings. Use Import to restore it.</T>
        <Button kind="plain" icon="content-save-outline" title="Save a full copy" onPress={() => void attempt(() => shareFile(`MoneyManager_${stamp()}.json`, 'application/json', toBackup(useStore.getState())))} />
      </Section>
      <RangeSheet open={pick} onClose={() => setPick(false)} value={range} onPick={(p) => { setRange(p); setWhich('custom'); }} />
    </Screen>
  );
}
