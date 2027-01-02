import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { fmtFull, relDay, todayKey } from '../lib/dates';
import type { Pending } from '../lib/sms';
import type { Transaction, TxType } from '../lib/types';
import { useSms } from '../sms/store';
import { useSettings, useStore } from '../store';
import { toast } from './feedback';
import { tick } from './haptics';
import { AmountSheet, DateSheet } from './Sheet';
import { useColors } from './theme';
import { Glyph, Ticket } from './ticket';
import { removeTx } from './tx';
import { Button, Card, Divider, Field, Icon, IconButton, Press, Row, Screen, Section, Segments, T, Tile } from './ui';

/** Takes an entry off the list and offers to put it back. */
export const ignore = (p: Pending) => {
  useSms.getState().drop([p.id]);
  toast('Ignored', { label: 'Undo', run: () => useSms.setState((x) => ({ pending: [...x.pending, p] })) });
};

/** Changes a saved transaction, or one found in a message that is still waiting for review. */
export function EditTx({ old, draft }: { old?: Transaction; draft?: Pending }) {
  const c = useColors();
  const start = (old ?? draft)!;
  const foreign = draft?.warn === 'currency' ? `${draft.currency} ${draft.amount}` : '';
  const categories = useStore((x) => x.categories);
  const { expensesOnly } = useSettings();
  const [type, setType] = useState<TxType>(start.type);
  const [categoryId, setCategory] = useState<string | undefined>(start.categoryId);
  const [amount, setAmount] = useState(foreign ? 0 : start.amount);
  const [note, setNote] = useState(foreign ? [start.note, foreign].filter(Boolean).join(', ') : start.note);
  const [date, setDate] = useState(start.date);
  const [sheet, setSheet] = useState<'amount' | 'date' | null>(null);
  const saved = useRef(false);
  const cat = categories.find((x) => x.id === categoryId);
  const day = relDay(date);

  const save = () => {
    if (!categoryId || amount <= 0 || saved.current) return;
    saved.current = true;
    const t = { type, amount, categoryId, note: note.trim(), date };
    const { updateTx, addTx } = useStore.getState();
    if (old) updateTx(old.id, t);
    else if (draft) {
      // Nothing is added if it was already dealt with on another screen.
      if (useSms.getState().pending.some((p) => p.id === draft.id)) addTx({ ...t, msg: draft.id });
      useSms.getState().drop([draft.id]);
      toast('Added');
    }
    tick('done');
    router.back();
  };

  return (
    <Screen
      title={old ? 'Edit transaction' : 'Review transaction'}
      right={old && <IconButton icon="trash-can-outline" label="Delete transaction" color={c.danger} onPress={() => { router.back(); removeTx(old); }} />}
      footer={(
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {draft && <Button title="Ignore" kind="plain" onPress={() => { router.back(); ignore(draft); }} style={{ flex: 1 }} />}
          <Button title={old ? 'Save' : 'Add'} icon="check" disabled={!categoryId || amount <= 0} onPress={save} style={{ flex: 2 }} />
        </View>
      )}
    >
      <Ticket color={cat?.color} label={day === 'Today' || day === 'Yesterday' ? day : fmtFull(date)} value={amount} onPress={() => setSheet('amount')} sub={amount ? 'Tap to change the amount' : 'Tap to enter the amount'} art={cat ? <Glyph icon={cat.icon} color={cat.color} size={92} /> : 'mark'}
        facts={[['shape-outline', 'Category', cat?.name ?? 'Choose one'], ['swap-vertical', 'Type', type === 'income' ? 'Income' : 'Expense']]} />
      {!!foreign && <T v="sub" style={{ textAlign: 'center', lineHeight: 20 }}>The message says {foreign}. Enter what you paid in your currency.</T>}
      {!(expensesOnly && type === 'expense') && <Segments options={[['expense', 'Expense'], ['income', 'Income']] as const} value={type} onChange={(k) => { if (k !== type) { setType(k); setCategory(undefined); } }} />}

      <Section title="Details">
        <Card style={{ paddingTop: 16 }}>
          <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}><Field label="Name or note" value={note} onChangeText={setNote} placeholder="Add a note (optional)" maxLength={200} returnKeyType="done" /></View>
          <Divider />
          <Row icon="calendar" title="Date" value={day === fmtFull(date) ? day : date === todayKey() || day === 'Yesterday' ? day : fmtFull(date)} onPress={() => setSheet('date')} />
        </Card>
      </Section>

      <Section title="Category">
        <Card style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 6, paddingVertical: 16, rowGap: 16 }}>
          {categories.filter((x) => x.type === type).map((x) => {
            const on = x.id === categoryId;
            return (
              <Press key={x.id} scale={0.92} accessibilityLabel={x.name} accessibilityState={{ selected: on }} onPress={() => setCategory(x.id)} style={{ width: '25%', alignItems: 'center', gap: 7, paddingHorizontal: 2 }}>
                <View>
                  <Tile cat={x} size={54} on={on} />
                  {on && <View style={{ position: 'absolute', right: -5, top: -5, width: 21, height: 21, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent, borderWidth: 2, borderColor: c.card }}><Icon name="check" size={13} color={c.onAccent} /></View>}
                </View>
                <T v="small" w={on ? 's' : 'r'} numberOfLines={1} color={on ? c.text : c.sub}>{x.name}</T>
              </Press>
            );
          })}
        </Card>
      </Section>

      {draft && (
        <Section title={`Message from ${draft.sender}`}>
          <Card style={{ padding: 16 }}><T v="sub" selectable style={{ lineHeight: 20 }}>{draft.body}</T></Card>
        </Section>
      )}

      <AmountSheet open={sheet === 'amount'} onClose={() => setSheet(null)} title="Amount" initial={amount} onSave={setAmount} />
      <DateSheet open={sheet === 'date'} onClose={() => setSheet(null)} value={date} onPick={setDate} />
    </Screen>
  );
}
