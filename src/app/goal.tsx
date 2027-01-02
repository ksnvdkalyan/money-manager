import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { addMonths, fmtFull, todayKey } from '../lib/dates';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { AmountSheet, ConfirmSheet, DateSheet } from '../components/Sheet';
import { INK, useColors } from '../components/theme';
import { Glyph, Ticket } from '../components/ticket';
import { Button, Card, Divider, Field, GridCell, Icon, IconButton, Press, Row, s, Screen, useMoney } from '../components/ui';

const LOOKS: [string, string][] = [['piggy-bank-outline', '#EA7799'], ['umbrella', '#4E9FE0'], ['airplane', '#26B5C4'], ['cellphone', '#7F8AF0'], ['laptop', '#AB77CC'], ['car', '#E5695F'], ['home', '#F2914A'], ['school', '#5E92E6'], ['heart', '#E0708C'], ['gift-outline', '#67B868']];

export default function GoalEdit() {
  const c = useColors();
  const money = useMoney();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const store = useStore();
  const [old] = useState(() => store.goals.find((g) => g.id === id));
  const [name, setName] = useState(old?.name ?? '');
  const [target, setTarget] = useState(old?.target ?? 0);
  const [deadline, setDeadline] = useState(old?.deadline);
  const [[icon, color], setLook] = useState<[string, string]>(old ? [old.icon, old.color] : LOOKS[0]);
  const [sheet, setSheet] = useState<'amount' | 'date' | 'delete' | null>(null);
  const close = () => setSheet(null);
  return (
    <Screen title={old ? 'Edit goal' : 'Add a goal'} right={old && <IconButton icon="trash-can-outline" label="Delete goal" color={c.danger} onPress={() => setSheet('delete')} />}
      footer={<Button title={old ? 'Save changes' : 'Add goal'} disabled={!name.trim() || target <= 0} onPress={() => { store.saveGoal({ id: old?.id, name: name.trim(), target, saved: old ? (store.goals.find((g) => g.id === old.id)?.saved ?? 0) : 0, icon, color, deadline }); router.back(); }} />}>
      <Ticket color={color} label={name.trim() || 'Your goal'} value={target} sub={deadline ? `by ${fmtFull(deadline)}` : 'Tap Target to set the amount'} art={<Glyph icon={icon} color={color} />} facts={old && [['piggy-bank-outline', 'Saved', old.saved], ['flag-outline', 'To go', Math.max(0, target - old.saved)]]} />
      <Field label="What are you saving for?" value={name} onChangeText={setName} placeholder="Emergency fund" maxLength={40} />
      <Card>
        <Row icon="flag-outline" title="Target" value={target ? money(target) : 'Enter amount'} onPress={() => setSheet('amount')} />
        <Divider inset={70} />
        <Row icon="calendar" title="Target date" value={deadline ? fmtFull(deadline) : 'Optional'} onPress={() => setSheet('date')} right={deadline ? <IconButton icon="close" size={20} label="Remove target date" onPress={() => setDeadline(undefined)} /> : undefined} />
      </Card>
      <View style={s.grid}>
        {LOOKS.map(([i, col]) => (
          <GridCell key={i} cols={5}>
            <Press scale={0.88} accessibilityLabel={i.replace(/-/g, ' ')} accessibilityState={{ selected: icon === i }} onPress={() => setLook([i, col])} style={{ height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: icon === i ? col : c.card }}><Icon name={i} size={27} color={icon === i ? INK.panel : col} /></Press>
          </GridCell>
        ))}
      </View>
      <AmountSheet open={sheet === 'amount'} onClose={close} title="Target" initial={target} onSave={setTarget} />
      <DateSheet open={sheet === 'date'} onClose={close} title="Target date" value={deadline ?? addMonths(todayKey(), 6)} min={todayKey()} onPick={setDeadline} />
      <ConfirmSheet open={sheet === 'delete'} onClose={close} title="Delete this goal?" text="Its saved total is removed. Your transactions are not affected." action="Delete goal" onConfirm={() => { store.deleteGoal(old!.id); router.dismissTo('/goals'); toast('Goal deleted'); }} />
    </Screen>
  );
}
