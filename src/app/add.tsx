import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmtSmart, isValidKey, relDay, todayKey } from '../lib/dates';
import { evaluate } from '../lib/money';
import { describeFreq } from '../lib/recurrence';
import type { TxType } from '../lib/types';
import { useSms } from '../sms/store';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { tick } from '../components/haptics';
import { EditTx } from '../components/EditTx';
import { NO_REPEAT, RepeatFields, type Rep } from '../components/Repeat';
import { PlanIcon } from '../components/PlanIcon';
import { layout } from '../components/motion';
import { moves, ms } from '../components/speed';
import { DateSheet, Keypad, Sheet } from '../components/Sheet';
import { font, tint, useColors } from '../components/theme';
import { Button, Icon, IconButton, Press, s, Screen, T, Tile, useMoney } from '../components/ui';

/** Opens the keypad for a new entry, and the edit form for one that exists or was found in a message. */
export default function Add() {
  const q = useLocalSearchParams<{ id?: string; message?: string }>();
  const [old] = useState(() => useStore.getState().transactions.find((t) => t.id === q.id));
  const [draft] = useState(() => useSms.getState().pending.find((p) => p.id === q.message));
  return old || draft ? <EditTx old={old} draft={draft} /> : <NewTx />;
}

function NewTx() {
  const c = useColors();
  const money = useMoney();
  const { bottom } = useSafeAreaInsets();
  const q = useLocalSearchParams<{ date?: string; type?: TxType }>();
  const store = useStore();
  const [type, setType] = useState<TxType>(q.type === 'income' && !store.settings.expensesOnly ? 'income' : 'expense');
  const [categoryId, setCategory] = useState<string>();
  const [expr, setExpr] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(isValidKey(q.date) ? q.date : todayKey());
  const [rep, setRep] = useState<Rep>(NO_REPEAT);
  const [image, setImage] = useState<string>();
  const [sheet, setSheet] = useState<'date' | 'repeat' | null>(null);
  const [typing, setTyping] = useState(false);
  const saved = useRef(false);
  const grid = useRef<ComponentRef<typeof ScrollView>>(null);

  const color = type === 'income' ? c.income : c.expense;
  const amount = evaluate(expr);
  const future = date > todayKey();
  const repeats = rep.freq !== 'once';
  const cats = store.categories.filter((x) => x.type === type);

  const save = () => {
    if (!categoryId || amount <= 0 || saved.current) return;
    saved.current = true;
    const t = { type, amount, categoryId, note: note.trim(), date };
    if (repeats || future) {
      const { date: startDate, ...rest } = t;
      store.addPlan({ ...rest, ...rep, image, startDate }, true);
      toast(future ? `Planned for ${fmtSmart(date)}` : `Saved. Repeats ${describeFreq(rep).toLowerCase()}`);
    } else store.addTx(t);
    tick('done');
    router.back();
  };

  const tool = { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 42, paddingHorizontal: 13, borderRadius: 12, backgroundColor: c.raised } as const;
  return (
    <Screen scroll={false} title={`Add ${type}`}>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
        {!store.settings.expensesOnly && <View style={[s.wide, { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 14 }]}>
          {(['income', 'expense'] as const).map((k) => {
            const on = k === type;
            const col = k === 'income' ? c.income : c.expense;
            return (
              <Press key={k} accessibilityState={{ selected: on }} onPress={() => { if (!on) { setType(k); setCategory(undefined); } }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 42, paddingHorizontal: 18, borderRadius: 13, backgroundColor: on ? tint(col, 0.17) : c.raised }}>
                {on && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: col }} />}
                <T w="s" color={on ? col : c.text}>{k === 'income' ? 'Income' : 'Expense'}</T>
              </Press>
            );
          })}
        </View>}
        <View style={[s.wide, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 8, paddingTop: 8 }]}>
          <T w="m">Category</T>
          <IconButton icon="cog" label="Category settings" color={c.sub} onPress={() => router.push({ pathname: '/categories', params: { type } })} />
        </View>
        <ScrollView ref={grid} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.wide, { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8, paddingBottom: 20, rowGap: 14 }]}>
          {cats.map((x, i) => {
            const on = x.id === categoryId;
            return (
              <Press key={x.id} scale={0.92} accessibilityLabel={x.name} accessibilityState={{ selected: on }} onPress={() => {
                // The amount panel covers the lower rows, so bring the chosen one up above it.
                setCategory(x.id);
                setTimeout(() => grid.current?.scrollTo({ y: Math.max(0, Math.floor(i / 4) - 1) * 97, animated: true }), 280);
              }} style={{ width: '25%', alignItems: 'center', gap: 7, paddingHorizontal: 2 }}>
                <Tile cat={x} size={60} on={on} />
                <T v="small" w={on ? 's' : 'r'} numberOfLines={1} color={on ? c.text : c.sub}>{x.name}</T>
              </Press>
            );
          })}
          <Press scale={0.92} accessibilityLabel="Add category" onPress={() => router.push({ pathname: '/categories', params: { type, add: '1' } })} style={{ width: '25%', alignItems: 'center', gap: 7 }}>
            <View style={{ width: 60, height: 60, borderRadius: 18, borderWidth: 1.5, borderColor: c.raised, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={26} /></View>
            <T v="small">Add</T>
          </Press>
        </ScrollView>
        {!categoryId ? (
          <View style={{ backgroundColor: c.card, paddingVertical: 26, paddingBottom: bottom + 26 }}><T v="sub" style={{ textAlign: 'center' }}>Choose a category to enter the amount</T></View>
        ) : (
          <Animated.View entering={moves() ? FadeInDown.duration(ms(260)).easing(Easing.out(Easing.cubic)) : undefined} layout={layout()} style={{ backgroundColor: c.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: typing ? 12 : bottom + 10 }}>
            <View style={[s.wide, { paddingHorizontal: 14, paddingTop: 14, gap: 8 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Press onPress={() => setSheet('date')} accessibilityLabel={`Date, ${fmtSmart(date)}`} style={tool}><Icon name="calendar" size={18} color={c.text} /><T w="m" style={{ fontSize: 14 }}>{date === todayKey() ? 'Today' : relDay(date) === 'Yesterday' ? 'Yesterday' : fmtSmart(date)}</T></Press>
                <Press onPress={() => setSheet('repeat')} accessibilityLabel={`Repeat, ${repeats ? describeFreq(rep) : 'off'}`} style={[tool, repeats && { backgroundColor: c.accent }]}>
                  <Icon name="repeat" size={18} color={repeats ? c.onAccent : c.text} />
                  {repeats && <T w="m" color={c.onAccent} style={{ fontSize: 14 }}>{rep.interval > 1 ? describeFreq(rep) : { once: '', day: 'Daily', week: 'Weekly', month: 'Monthly', year: 'Yearly' }[rep.freq]}</T>}
                </Press>
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1} adjustsFontSizeToFit w="m" color={expr ? color : c.faint} style={{ fontSize: 32, textAlign: 'right' }} accessibilityLabel={`Amount ${money(amount)}`}>{money(amount)}</T>
                  {/\d[+-]/.test(expr) && <T v="small" style={{ textAlign: 'right' }}>{expr.replace(/[+-]/g, ' $& ')}</T>}
                </View>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput value={note} onChangeText={setNote} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} placeholder="Add a note (optional)" accessibilityLabel="Note" placeholderTextColor={c.sub} returnKeyType="done" maxLength={200} style={{ flex: 1, minHeight: 46, fontSize: 16, fontFamily: font.r, color: c.text, paddingHorizontal: 4, borderTopWidth: 1, borderColor: c.line }} />
              </View>
              {(Platform.OS === 'web' || !typing) && <Keypad expr={expr} onChange={setExpr} onOk={save} disabled={amount <= 0} />}
            </View>
          </Animated.View>
        )}
      </KeyboardAvoidingView>
      <DateSheet open={sheet === 'date'} onClose={() => setSheet(null)} value={date} onPick={setDate} />
      <Sheet open={sheet === 'repeat'} onClose={() => setSheet(null)} title="Repeat">
        <RepeatFields value={rep} onChange={setRep} start={date} />
        {repeats && categoryId && <PlanIcon note={note} categoryId={categoryId} image={image} onChange={setImage} size={56} />}
        <Button title="Done" onPress={() => setSheet(null)} />
      </Sheet>
    </Screen>
  );
}
