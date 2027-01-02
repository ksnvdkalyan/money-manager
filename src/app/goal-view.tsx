import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useState } from 'react';
import { View } from 'react-native';
import { fmtFull, fmtSmart, MONTHS } from '../lib/dates';
import { goalStatus } from '../lib/goals';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { Blocks, done, Facts, Hero, useSoft } from '../components/progress';
import { AmountSheet } from '../components/Sheet';
import { useColors } from '../components/theme';
import { Button, Card, Divider, Empty, Icon, IconButton, Screen, Section, T, Tile, useMoney } from '../components/ui';
import { PacePill } from './goals';

/** One goal: how much is saved, each month so far, and every amount put in. */
export default function GoalView() {
  const c = useColors();
  const money = useMoney();
  const { id } = useLocalSearchParams<{ id: string }>();
  const g = useStore((x) => x.goals.find((y) => y.id === id));
  const addToGoal = useStore((x) => x.addToGoal);
  const soft = useSoft(g?.color ?? c.accent);
  const [move, setMove] = useState<1 | -1 | null>(null);
  const [all, setAll] = useState(false);
  if (!g) return <Screen title="Goal"><Empty icon="target" title="This goal was deleted" text="Go back to see your other goals." /></Screen>;
  const x = goalStatus(g);
  const log = all ? x.log : x.log.slice(0, 6);
  return (
    <Screen title="Goal" right={<IconButton icon="pencil-outline" label="Edit goal" onPress={() => router.push({ pathname: '/goal', params: { id: g.id } })} />}
      footer={(
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button kind="plain" title="Take out" disabled={!g.saved} style={{ flex: 1 }} onPress={() => setMove(-1)} />
          <Button title="Add money" icon="plus" style={{ flex: 2 }} onPress={() => setMove(1)} />
        </View>
      )}>
      <Hero color={g.color}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1, gap: 3 }}>
            <T v="title" numberOfLines={2} style={{ fontSize: 20 }}>{g.name}</T>
            <T v="hero" numberOfLines={1} adjustsFontSizeToFit>{money(g.saved)}</T>
            <T v="sub" color={soft.sub}>of {money(g.target)}</T>
          </View>
          <View style={{ width: 88, height: 88, borderRadius: 30, backgroundColor: soft.raised, alignItems: 'center', justifyContent: 'center' }}><Icon name={g.icon} size={50} color={soft.strong} /></View>
        </View>
        <Blocks value={x.share} color={soft.strong} track={soft.raised} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T w="s">{done(x.share)} saved</T><T v="sub" color={soft.text}>{x.left ? `${money(x.left)} to go` : 'Goal reached'}</T></View>
      </Hero>

      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row' }}><PacePill g={g} /></View>
        <Facts rows={[
          !!g.deadline && ['Target date', fmtFull(g.deadline)],
          x.monthly > 0 && ['Save each month to get there', money(x.monthly)],
          x.months.length > 0 && ['Months skipped', x.skipped ? String(x.skipped) : 'None', x.skipped ? c.danger : c.income],
          !!g.since && ['Started', fmtFull(g.since)],
        ]} />
      </View>

      {x.months.length > 0 && (
        <Section title="Month by month">
          <Card>
            {x.months.slice(0, 12).map((m, i) => {
              const [icon, color, text] = m.status === 'saved' ? ['check-circle', c.income, `${money(m.amount)} saved`] : m.status === 'open' ? ['circle-outline', c.sub, m.amount < 0 ? `${money(-m.amount)} taken out` : 'Nothing added yet'] : ['minus-circle-outline', c.danger, m.amount < 0 ? `${money(-m.amount)} taken out` : 'Skipped'];
              return (
                <Fragment key={`${m.y}-${m.m}`}>
                  {i > 0 && <Divider inset={54} />}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 52 }}><Icon name={icon} color={color} /><T style={{ flex: 1 }}>{MONTHS[m.m]} {m.y}</T><T w="m" color={m.status === 'skipped' ? c.danger : m.status === 'open' ? c.sub : undefined}>{text}</T></View>
                </Fragment>
              );
            })}
          </Card>
        </Section>
      )}

      <Section title="History">
        <Card>
          {log.map((l, i) => (
            <Fragment key={`${x.log.length - i}`}>
              {i > 0 && <Divider inset={54} />}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 52 }}><Icon name={l.amount > 0 ? 'arrow-down' : 'arrow-up'} /><T style={{ flex: 1 }}>{l.amount > 0 ? 'Added' : 'Taken out'} · {fmtSmart(l.date)}</T><T w="s" color={l.amount > 0 ? c.income : undefined}>{money(l.amount, 'always')}</T></View>
            </Fragment>
          ))}
          {!x.log.length && <T v="sub" style={{ padding: 18, lineHeight: 20 }}>{g.saved ? 'Amounts you add from now on are listed here, month by month.' : 'Nothing added yet. Tap Add money when you put something aside.'}</T>}
        </Card>
        {x.log.length > 6 && !all && <Button kind="plain" title={`Show all ${x.log.length}`} onPress={() => setAll(true)} />}
      </Section>

      <AmountSheet open={move !== null} onClose={() => setMove(null)} title={move === -1 ? 'Take money out' : 'Add money'} onSave={(n) => { if (move) { addToGoal(g.id, n * move); toast(move > 0 ? `Added ${money(n)} to ${g.name}` : `Took out ${money(Math.min(n, g.saved))}`); } }} />
    </Screen>
  );
}
