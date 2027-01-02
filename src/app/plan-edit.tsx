import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { addDays, fmtFull, todayKey } from '../lib/dates';
import { describeFreq, nextOccurrence } from '../lib/recurrence';
import type { TxType } from '../lib/types';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { tick } from '../components/haptics';
import { RepeatFields, type Rep } from '../components/Repeat';
import { AmountSheet, ConfirmSheet, DateSheet, PickSheet } from '../components/Sheet';
import { PlanIcon } from '../components/PlanIcon';
import { Button, Card, Divider, Field, IconButton, Row, Screen, Section, Segments, T, useCategory } from '../components/ui';
import { useColors } from '../components/theme';
import { Ticket } from '../components/ticket';
import { PlanMark } from '../components/tx';

export default function PlanEdit() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const store = useStore();
  const [old] = useState(() => store.plans.find((p) => p.id === id));
  const [type, setType] = useState<TxType>(old?.type ?? 'expense');
  const [amount, setAmount] = useState(old?.amount ?? 0);
  const [note, setNote] = useState(old?.note ?? '');
  const [categoryId, setCategory] = useState(old?.categoryId ?? 'subs');
  const [image, setImage] = useState(old?.image);
  const [next0] = useState(() => (old && nextOccurrence(old)) || todayKey());
  const [start, setStart] = useState(next0);
  const [rep, setRep] = useState<Rep>(old ? { freq: old.freq, interval: old.interval, auto: old.auto, endDate: old.endDate } : { freq: 'month', interval: 1, auto: true });
  const [sheet, setSheet] = useState<'amount' | 'cat' | 'date' | 'delete' | null>(null);
  const cat = useCategory()(categoryId);
  const close = () => setSheet(null);

  const save = () => {
    const base = { type, amount, note: note.trim(), categoryId, image, ...rep, endDate: rep.freq === 'once' ? undefined : rep.endDate };
    if (old) {
      // Moving the start only when the schedule changed keeps a 31st-of-the-month plan anchored to the 31st.
      const moved = start !== next0 || rep.freq !== old.freq || rep.interval !== old.interval;
      store.updatePlan(old.id, { ...base, startDate: moved ? start : old.startDate });
    } else store.addPlan({ ...base, startDate: start });
    tick('done');
    toast(old ? 'Plan updated' : 'Plan added');
    router.back();
  };

  return (
    <Screen title={old ? 'Edit planned payment' : 'Add a planned payment'} right={old && <IconButton icon="trash-can-outline" label="Delete plan" color={c.danger} onPress={() => setSheet('delete')} />}
      footer={<Button title={old ? 'Save changes' : 'Add payment'} disabled={amount <= 0} onPress={save} />}>
      <Ticket onPress={() => setSheet('amount')} color={cat?.color} label={note.trim() || (type === 'income' ? 'Regular income' : 'Regular payment')} value={amount} sub={amount ? 'Tap to change the amount' : 'Tap to enter the amount'}
        art={<View style={{ paddingBottom: 30, paddingRight: 6 }}><PlanMark note={note} categoryId={categoryId} image={image} size={88} /></View>} facts={[['repeat', 'Repeats', describeFreq(rep)], ['calendar', 'Next', fmtFull(start)]]} />
      {!store.settings.expensesOnly && <Segments options={[['expense', 'Expense'], ['income', 'Income']] as const} value={type} onChange={(k) => { if (k !== type) { setType(k); setCategory(k === 'expense' ? 'subs' : 'salary'); } }} />}
      <Field label="Name" value={note} onChangeText={setNote} placeholder="Netflix, rent, car loan" maxLength={60} />
      <Card>
        <PlanIcon row note={note} categoryId={categoryId} image={image} onChange={setImage} />
        <Divider inset={70} />
        <Row icon={cat?.icon} iconColor={cat?.color} title="Category" value={cat?.name ?? 'Other'} onPress={() => setSheet('cat')} />
        <Divider inset={70} />
        <Row icon="calendar" title={old ? 'Next payment' : 'First payment'} value={fmtFull(start)} onPress={() => setSheet('date')} />
      </Card>
      {start < todayKey() && <T v="sub" style={{ lineHeight: 20, marginTop: -12, paddingHorizontal: 4 }}>{rep.auto ? 'Payments since this date will be recorded for you.' : 'Payments since this date will show as overdue until you mark them.'}</T>}
      <Section title="Repeat"><Card style={{ padding: 18 }}><RepeatFields value={rep} onChange={setRep} start={start} onceLabel="One time" alwaysAuto /></Card></Section>

      <AmountSheet open={sheet === 'amount'} onClose={close} title="Amount" initial={amount} onSave={setAmount} />
      <PickSheet open={sheet === 'cat'} onClose={close} title="Category" value={categoryId} onPick={setCategory} options={store.categories.filter((x) => x.type === type).map((x) => ({ value: x.id, label: x.name, icon: x.icon }))} />
      <DateSheet open={sheet === 'date'} onClose={close} title={old ? 'Next payment' : 'First payment'} value={start} min={old?.handled.length ? addDays([...old.handled].sort().at(-1)!, 1) : undefined} onPick={setStart} />
      <ConfirmSheet open={sheet === 'delete'} onClose={close} title="Delete this plan?" text="Future payments stop. Payments already recorded stay in your history." action="Delete plan" onConfirm={() => { store.deletePlan(old!.id); router.dismissTo('/payments'); toast('Plan deleted'); }} />
    </Screen>
  );
}
