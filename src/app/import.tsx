import { strFromU8 } from 'fflate';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { fmtFull } from '../lib/dates';
import { fromBackup, interpret, parseCSV, parseXLSX, readTable, withoutDuplicates, type DateOrder, type Table } from '../lib/files';
import { pickFile } from '../lib/platform';
import { attempt } from '../lib/share';
import type { Data } from '../lib/types';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { INK, POP, useColors } from '../components/theme';
import { Ticket } from '../components/ticket';
import { Button, Card, Chip, Divider, s, Screen, Section, T, useMoney } from '../components/ui';

export default function Import() {
  const c = useColors();
  const money = useMoney();
  const { transactions, categories, importRows, replaceAll } = useStore();
  const [table, setTable] = useState<Table | null>(null);
  const [order, setOrder] = useState<DateOrder>('dmy');
  const [copy, setCopy] = useState<Data | null>(null);

  const choose = () => attempt(async () => {
    const f = await pickFile();
    if (!f) return;
    setTable(null);
    setCopy(null);
    if (/\.json$/i.test(f.name) || f.bytes[0] === 0x7b) return setCopy(fromBackup(strFromU8(f.bytes)));
    if (f.bytes[0] === 0xd0 && f.bytes[1] === 0xcf) throw new Error('This is an older .xls file. Save it as .xlsx or CSV first.');
    const t = readTable(f.bytes[0] === 0x50 && f.bytes[1] === 0x4b ? parseXLSX(f.bytes) : parseCSV(strFromU8(f.bytes)));
    setTable(t);
    setOrder(t.order);
  });
  const read = useMemo(() => {
    if (!table) return null;
    const { rows, skipped } = interpret(table, order);
    return { rows, skipped, fresh: withoutDuplicates(rows, transactions, categories) };
  }, [table, order, transactions, categories]);
  const dup = read ? read.rows.length - read.fresh.length : 0;

  return (
    <Screen title="Import">
      <Ticket art="import" label="Bring your history" text="From another app, or from a full copy." />
      <Card style={{ padding: 20, gap: 18 }}>
        {[['Export from your old app', 'CSV or Excel. A full copy from this app works too.'], ['Save the file to your phone', ''], ['Choose it here', 'You can check it before anything is added.']].map(([a, b], i) => (
          <View key={a} style={{ flexDirection: 'row', gap: 14 }}>
            <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: POP[i], alignItems: 'center', justifyContent: 'center' }}><T w="b" color={INK.panel} style={{ fontSize: 14 }}>{i + 1}</T></View>
            <View style={{ flex: 1, gap: 2, paddingTop: 4 }}><T>{a}</T>{!!b && <T v="sub">{b}</T>}</View>
          </View>
        ))}
        <Button kind={table || copy ? 'plain' : 'primary'} title={table || copy ? 'Choose another file' : 'Choose file'} onPress={() => void choose()} />
      </Card>

      {copy && (
        <Section title="Full copy found">
          <Card style={{ padding: 20, gap: 16 }}>
            <T style={{ lineHeight: 23 }}>{copy.transactions.length} transactions, {copy.plans.length} planned payments and {copy.goals.length} goals.</T>
            <T v="sub" color={c.danger} style={{ lineHeight: 20 }}>Restoring replaces everything now in the app.</T>
            <Button title="Replace and restore" onPress={() => { replaceAll(copy); toast('Restored'); router.back(); }} />
          </Card>
        </Section>
      )}

      {read && (
        <Section title="Check before adding">
          <Card style={{ padding: 20, gap: 16 }}>
            <T style={{ lineHeight: 23 }}>{read.fresh.length} new {read.fresh.length === 1 ? 'transaction' : 'transactions'}{dup ? `, ${dup} already in the app` : ''}{read.skipped ? `, ${read.skipped} rows skipped (transfers, or no date or amount)` : ''}.</T>
            {table!.ambiguous && (
              <View style={{ gap: 10 }}>
                <T v="sub">The dates could be read two ways. Which is right?</T>
                <View style={s.wrap}><Chip label="Day first" on={order === 'dmy'} onPress={() => setOrder('dmy')} /><Chip label="Month first" on={order === 'mdy'} onPress={() => setOrder('mdy')} /></View>
              </View>
            )}
            <View>
              {read.fresh.slice(0, 5).map((r, i) => (
                <View key={i}>{i > 0 && <Divider />}
                  <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 10 }}>
                    <View style={{ flex: 1 }}><T w="m" numberOfLines={1}>{r.category}</T><T v="sub" numberOfLines={1}>{[fmtFull(r.date), r.note].filter(Boolean).join(' · ')}</T></View>
                    <T w="s" color={r.type === 'income' ? c.income : c.expense}>{money(r.type === 'income' ? r.amount : -r.amount, 'always')}</T>
                  </View>
                </View>
              ))}
            </View>
            <Button title={read.fresh.length ? `Add ${read.fresh.length}` : 'Nothing new to add'} disabled={!read.fresh.length} onPress={() => { const n = importRows(read.fresh); toast(`${n} added`); router.back(); }} />
          </Card>
        </Section>
      )}
    </Screen>
  );
}
