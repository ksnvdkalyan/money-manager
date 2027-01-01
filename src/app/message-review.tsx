import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { fmtSmart } from '../lib/dates';
import type { Pending } from '../lib/sms';
import { useSms } from '../sms/store';
import { approve } from '../sms/sync';
import { toast } from '../components/feedback';
import { fadeOut, layout } from '../components/motion';
import { useColors } from '../components/theme';
import { Button, Card, Empty, Icon, Press, s, Screen, T, Tile, useCategory, useMoney } from '../components/ui';

const ignore = (p: Pending) => {
  useSms.getState().drop([p.id]);
  toast('Ignored', { label: 'Undo', run: () => useSms.setState((x) => ({ pending: [...x.pending, p] })) });
};

function Item({ p }: { p: Pending }) {
  const c = useColors();
  const money = useMoney();
  const cat = useCategory()(p.categoryId);
  const [full, setFull] = useState(false);
  const inc = p.type === 'income';
  const edit = () => router.push({ pathname: '/add', params: { message: p.id } });
  return (
    <Animated.View layout={layout} exiting={fadeOut}>
      <Card style={{ padding: 14, gap: 12 }}>
        <Press scale={0.985} onPress={edit} accessibilityLabel={`Edit ${p.note || cat?.name}, ${money(p.amount)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Tile cat={cat} size={46} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w="s" numberOfLines={1}>{p.note || cat?.name || 'Other'}</T>
            <T v="sub" numberOfLines={1}>{[cat?.name, fmtSmart(p.date), p.sender].filter(Boolean).join(' · ')}</T>
          </View>
          <T w="s" color={inc ? c.income : c.expense}>{p.currency && p.warn === 'currency' ? `${p.currency} ${p.amount}` : money(inc ? p.amount : -p.amount, 'always')}</T>
        </Press>
        {p.warn && (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <Icon name="alert-circle-outline" size={18} color={c.danger} />
            <T v="sub" style={{ flex: 1, fontSize: 13 }}>{p.warn === 'duplicate' ? 'You may already have this one. Check before adding it.' : `This amount is in ${p.currency}. Edit it to enter what you paid in your currency.`}</T>
          </View>
        )}
        <Press scale={0.99} onPress={() => setFull(!full)} accessibilityLabel="Message text" style={{ backgroundColor: c.raised, borderRadius: 12, padding: 11 }}><T v="sub" numberOfLines={full ? undefined : 2} style={{ fontSize: 13, lineHeight: 18 }}>{p.body}</T></Press>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Ignore" kind="plain" onPress={() => ignore(p)} style={{ flex: 1, minHeight: 44, paddingHorizontal: 8 }} />
          <Button title="Edit" kind="plain" onPress={edit} style={{ flex: 1, minHeight: 44, paddingHorizontal: 8 }} />
          {p.warn !== 'currency' && <Button title="Add" onPress={() => { approve([p]); toast('Added'); }} style={{ flex: 1, minHeight: 44, paddingHorizontal: 8 }} />}
        </View>
      </Card>
    </Animated.View>
  );
}

export default function Review() {
  const pending = useSms((x) => x.pending);
  const list = useMemo(() => [...pending].sort((a, b) => b.at - a.at), [pending]);
  const clear = pending.filter((p) => !p.warn);
  return (
    <Screen title="Review transactions" scroll={false} footer={clear.length > 1 && <Button title={`Add ${clear.length === pending.length ? 'all' : 'the other'} ${clear.length}`} icon="check-all" onPress={() => toast(`${approve(clear)} added`)} />}>
      <FlatList
        data={list} keyExtractor={(p) => p.id} renderItem={({ item }) => <Item p={item} />} style={{ flex: 1 }} contentContainerStyle={[s.wide, { padding: 16, gap: 14 }]}
        ListHeaderComponent={list.length ? <T v="sub" style={{ paddingHorizontal: 4, lineHeight: 20 }}>Tap one to edit it. Nothing is counted until you add it.</T> : undefined}
        ListEmptyComponent={<Empty icon="check-circle-outline" title="All done" text="Payments found in your messages will wait here for your approval." />}
      />
    </Screen>
  );
}
