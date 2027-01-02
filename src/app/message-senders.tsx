import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { fmtSmart, toKey } from '../lib/dates';
import { listSenders, type Sender } from '../lib/sms';
import { scheduleChecks } from '../sms/background';
import { allowed, read } from '../sms/native';
import { useSms } from '../sms/store';
import { summary, syncMessages } from '../sms/sync';
import { toast } from '../components/feedback';
import { useColors } from '../components/theme';
import { Button, Empty, Field, Icon, Press, s, Screen, T } from '../components/ui';

const MONTHS_3 = 92 * 864e5;
export default function Senders() {
  const c = useColors();
  const chosen = useSms((x) => x.senders);
  const [list, setList] = useState<Sender[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState(() => new Set(chosen));
  const [find, setFind] = useState('');

  useEffect(() => {
    void (async () => {
      if (!(await allowed())) throw new Error();
      setList(listSenders(await read(Date.now() - MONTHS_3, null, 4000)));
    })().catch(() => setFailed(true));
  }, []);

  const shown = useMemo(() => {
    const q = find.trim().toLowerCase();
    const known = new Set(list?.map((x) => x.key));
    // Keep earlier choices on the list even when they have been quiet for a while.
    const quiet = chosen.filter((k) => !known.has(k)).map((key): Sender => ({ key, count: 0, payments: 0, last: { address: key, body: 'No messages in the last three months', at: 0 } }));
    return [...(list ?? []), ...quiet].filter((x) => !q || x.key.toLowerCase().includes(q) || x.last.body.toLowerCase().includes(q));
  }, [list, find, chosen]);

  const flip = (k: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(k)) n.add(k); return n; });
  const done = () => {
    useSms.getState().set({ senders: [...picked] });
    void scheduleChecks().catch(() => {});
    router.back();
    if (picked.size) syncMessages(true).then((r) => { const t = r && summary(r); if (t) toast(t, r.waiting ? { label: 'Review', run: () => router.push('/message-review') } : undefined); }).catch(() => toast('Your messages could not be read. Try again.'));
  };

  return (
    <Screen title="Read messages from" scroll={false} footer={list && <Button title={picked.size ? `Save ${picked.size} chosen` : 'Save'} onPress={done} />}>
      {failed ? <Empty icon="message-alert-outline" title="Messages could not be read" text="Go back, turn Read from messages off and on again, and allow access." />
        : !list ? <ActivityIndicator style={{ flex: 1 }} color={c.accentText} />
          : (
            <FlatList
              data={shown} keyExtractor={(x) => x.key} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.wide, { padding: 16, gap: 10 }]}
              ListHeaderComponent={<View style={{ gap: 14, paddingBottom: 6 }}><T v="sub" style={{ lineHeight: 20 }}>Choose your banks and payment apps. Senders with payments are listed first. After this, only messages from the ones you choose are read.</T><Field label="Search" value={find} onChangeText={setFind} placeholder="Name or number" autoCorrect={false} /></View>}
              ListEmptyComponent={<Empty icon="message-outline" title={find ? 'No sender matches' : 'No messages found'} text={find ? 'Try another name or number.' : 'There are no text messages from the last three months on this phone.'} />}
              renderItem={({ item: x }) => {
                const on = picked.has(x.key);
                return (
                  <Press scale={0.985} accessibilityRole="checkbox" accessibilityLabel={`${x.key}, ${x.payments} payments`} accessibilityState={{ checked: on }} onPress={() => flip(x.key)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 26, backgroundColor: c.card }}>
                    <Icon name={on ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'} size={26} color={on ? c.accentText : c.sub} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
                        <T w="s" numberOfLines={1} style={{ flex: 1 }}>{x.key}</T>
                        {x.last.at > 0 && <T v="small">{fmtSmart(toKey(new Date(x.last.at)))}</T>}
                      </View>
                      <T v="sub" numberOfLines={2} style={{ fontSize: 13 }}>{x.last.body}</T>
                      {x.payments > 0 && <T v="small" w="m" color={c.income}>{x.payments} {x.payments === 1 ? 'payment' : 'payments'} found</T>}
                    </View>
                  </Press>
                );
              }}
            />
          )}
    </Screen>
  );
}
