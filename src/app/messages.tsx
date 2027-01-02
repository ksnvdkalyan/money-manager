import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { fmtFull, parts, todayKey, toKey } from '../lib/dates';
import { attempt } from '../lib/share';
import type { When } from '../lib/sms';
import { scheduleChecks } from '../sms/background';
import { allowed, askToRead, canRead } from '../sms/native';
import { useSms } from '../sms/store';
import { fromPaste, summary, syncMessages } from '../sms/sync';
import { toast } from '../components/feedback';
import { DateSheet, PickSheet, Sheet, SHEET_GAP } from '../components/Sheet';
import { useColors } from '../components/theme';
import { Ticket } from '../components/ticket';
import { Button, Card, Divider, Field, Row, Screen, Section, T, Toggle } from '../components/ui';

const WHEN: { value: When; label: string; sub: string }[] = [
  { value: 'open', label: 'When opened', sub: 'Each time you open the app' },
  { value: 'daily', label: 'Daily', sub: 'Once a day, even if the app is closed' },
  { value: 'weekly', label: 'Weekly', sub: 'Once every seven days, even if the app is closed' },
];
const clock = (t: number) => { const d = new Date(t); return `${fmtFull(toKey(d))}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

export default function Messages() {
  const c = useColors();
  const st = useSms();
  const [sheet, setSheet] = useState<'when' | 'since' | 'consent' | 'blocked' | 'paste' | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => setSheet(null);
  const since = toKey(new Date(st.since));

  const save = (p: Parameters<typeof st.set>[0]) => { st.set(p); void scheduleChecks().catch(() => {}); };
  const turn = async (on: boolean) => {
    if (!on) return save({ on });
    if (!(await allowed())) return setSheet('consent');
    start();
  };
  // Says what is read before Android asks.
  const agree = async () => {
    close();
    await new Promise((r) => setTimeout(r, SHEET_GAP));
    const answer = await askToRead();
    if (answer === 'blocked') return setSheet('blocked');
    if (answer === 'no') return toast('Permission is needed to read messages.');
    start();
  };
  const start = () => {
    save({ on: true });
    if (!useSms.getState().senders.length) router.push('/message-senders');
  };
  const check = async () => {
    if (!(await allowed())) return setSheet('blocked');
    setBusy(true);
    await attempt(async () => { const r = await syncMessages(true); toast((r && summary(r)) || 'Nothing new'); });
    setBusy(false);
  };
  const paste = () => {
    const p = fromPaste(text);
    if (!p) return toast('No payment found in that message, or it was already added.');
    close();
    setText('');
    setTimeout(() => router.push({ pathname: '/add', params: { message: p.id } }), SHEET_GAP);
  };

  const review = st.pending.length > 0 && <Card><Row icon="clipboard-check-outline" title="Waiting for review" value={String(st.pending.length)} onPress={() => router.push('/message-review')} /></Card>;
  const pasteRow = <Card><Row icon="content-paste" title="Paste a message" sub="Turn one bank message into a transaction" onPress={() => setSheet('paste')} /></Card>;
  return (
    <Screen title="Read from messages">
      <Ticket art="messages" label="Let your texts do the typing" text="Bank messages become transactions." facts={canRead && st.on ? [['account-multiple-check-outline', 'Senders', String(st.senders.length)], ['clipboard-check-outline', 'To review', String(st.pending.length)]] : undefined} />
      {canRead ? (
        <>
          <Card><Row icon="message-text-outline" title="Read from messages" sub="Finds payments in your bank’s text messages and adds them" right={<Toggle label="Read from messages" value={st.on} onChange={(v) => void turn(v)} />} /></Card>
          {review}
          {st.on && (
            <>
              <Section title="Options">
                <Card>
                  <Row icon="account-multiple-check-outline" title="Read messages from" value={st.senders.length ? `${st.senders.length} chosen` : 'Choose'} onPress={() => router.push('/message-senders')} />
                  <Divider inset={70} />
                  <Row icon="clock-outline" title="When to check" value={WHEN.find((w) => w.value === st.when)?.label} onPress={() => setSheet('when')} />
                  <Divider inset={70} />
                  <Row icon="calendar-start" title="Read messages since" value={fmtFull(since)} onPress={() => setSheet('since')} />
                  <Divider inset={70} />
                  <Row icon="check-decagram-outline" title="Need approval to add" sub={st.approve ? 'You confirm or edit each one first' : 'Added straight away. Possible duplicates still wait for you.'} right={<Toggle label="Need approval to add" value={st.approve} onChange={(approve) => save({ approve })} />} />
                </Card>
              </Section>
              <View style={{ gap: 10 }}>
                <Button title={busy ? 'Checking…' : 'Check now'} icon="refresh" disabled={busy || !st.senders.length} onPress={() => void check()} />
                {busy ? <ActivityIndicator color={c.accentText} /> : <T v="sub" style={{ textAlign: 'center' }}>{!st.senders.length ? 'Choose a sender to start.' : st.last ? `Last checked ${clock(st.last)}` : 'Not checked yet'}</T>}
              </View>
            </>
          )}
        </>
      ) : (
        <>
          <Card style={{ padding: 20, gap: 8 }}>
            <T w="s">{Platform.OS === 'ios' ? 'iPhone does not let apps read messages' : 'Messages can be read in the Android app'}</T>
            <T v="sub" style={{ lineHeight: 20 }}>You can still copy a bank message and paste it here. The app fills in the amount, name, category and date for you.</T>
          </Card>
          {review}
        </>
      )}
      {pasteRow}
      <T v="sub" style={{ lineHeight: 20, paddingHorizontal: 4 }}>Messages are read on this phone and never sent anywhere. The text is kept only while an entry waits for review, and is left out of backups and exports.</T>

      <PickSheet open={sheet === 'when'} onClose={close} title="When to check" value={st.when} onPick={(when) => save({ when })} options={WHEN} note="For daily and weekly, Android chooses the exact time to save battery. Opening the app also catches up." />
      <DateSheet open={sheet === 'since'} onClose={close} title="Read messages since" value={since} onPick={(k) => { const d = parts(k > todayKey() ? todayKey() : k); save({ since: new Date(d.y, d.m, d.d).getTime() }); }} />
      <Sheet open={sheet === 'consent'} onClose={close} title="Before you turn this on">
        <T v="sub" style={{ lineHeight: 21 }}>Money Manager reads your text messages to list who sent them and to find payments from the senders you choose.{'\n\n'}If you choose daily or weekly checks, it also does this while the app is closed.{'\n\n'}Messages are read on this phone and never sent anywhere. You can turn this off at any time.</T>
        <Button title="Agree and continue" onPress={() => void agree()} />
      </Sheet>
      <Sheet open={sheet === 'blocked'} onClose={close} title="Allow reading messages">
        <T v="sub" style={{ lineHeight: 21 }}>In the next screen, open Permissions, then SMS, and choose Allow.{'\n\n'}If SMS is greyed out, go back to the app’s page, tap the three dots at the top, choose Allow restricted settings, then try again. Android asks for this when an app was not installed from a store.</T>
        <Button title="Open phone settings" onPress={() => { close(); void Linking.openSettings(); }} />
      </Sheet>
      <Sheet open={sheet === 'paste'} onClose={close} title="Paste a message">
        <Field label="Message" value={text} onChangeText={setText} multiline placeholder="Rs 150 debited from a/c …" maxLength={1000} style={{ minHeight: 120, paddingTop: 14, textAlignVertical: 'top' }} />
        <Button title="Read message" disabled={!text.trim()} onPress={paste} />
      </Sheet>
    </Screen>
  );
}
