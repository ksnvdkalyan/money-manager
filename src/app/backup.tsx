import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';
import { backUp, currentAccount, driveReady, listBackups, removeBackup, restoreBackup, signIn, signOut, type Account, type Backup } from '../lib/drive';
import { fmtFull, toKey } from '../lib/dates';
import { attempt } from '../lib/share';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { ConfirmSheet } from '../components/Sheet';
import { useColors } from '../components/theme';
import { Button, Card, Divider, Empty, IconButton, Press, Row, Screen, Section, T, Toggle } from '../components/ui';

const at = (d: Date) => `${fmtFull(toKey(d))}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
const size = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export default function BackupScreen() {
  const c = useColors();
  const { settings, setSettings, lastBackup } = useStore();
  const [me, setMe] = useState<Account | null>(null);
  const [list, setList] = useState<Backup[] | null>(null);
  const [busy, setBusy] = useState(driveReady);
  const [ask, setAsk] = useState<{ b: Backup; what: 'restore' | 'delete' } | null>(null);

  const run = useCallback(async (job: () => Promise<unknown>) => {
    setBusy(true);
    await attempt(job);
    setBusy(false);
  }, []);
  useEffect(() => {
    if (driveReady) void run(async () => { const a = await currentAccount(); setMe(a); if (a) setList(await listBackups()); });
  }, [run]);

  if (!driveReady) return (
    <Screen title="Google Drive backup">
      <Card><Empty icon="google-drive" title="Google Drive is not connected to this build" text="The app needs a free Google client ID before it can sign in. The steps are in docs/google-drive.md in the project. Until then, use Export to keep a copy of your data." /></Card>
    </Screen>
  );
  return (
    <Screen title="Google Drive backup" right={busy ? <ActivityIndicator color={c.accentText} style={{ marginRight: 14 }} /> : undefined}>
      {!me ? (
        <Card style={{ padding: 20, gap: 16 }}>
          <T style={{ lineHeight: 23 }}>Keep a copy of your data in your own Google Drive, and restore it on a new phone.</T>
          <T v="sub" style={{ lineHeight: 20 }}>Backups go to a private app folder. The app cannot see your other files.</T>
          <Button icon="google" title="Sign in with Google" disabled={busy} onPress={() => run(async () => { const a = await signIn(); setMe(a); if (a) setList(await listBackups()); })} />
        </Card>
      ) : (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
            {me.photo && <Image source={{ uri: me.photo }} style={{ width: 44, height: 44, borderRadius: 22 }} accessibilityIgnoresInvertColors />}
            <View style={{ flex: 1 }}><T w="s" numberOfLines={1}>{me.name}</T><T v="sub" numberOfLines={1}>{me.email}</T></View>
            <Press onPress={() => run(async () => { await signOut(); setMe(null); setList(null); })} style={{ padding: 10 }}><T w="m" color={c.danger}>Sign out</T></Press>
          </Card>
          <Card style={{ paddingBottom: 18 }}>
            <Row title="Back up every day" sub="When you open the app. The 30 newest are kept." right={<Toggle label="Back up every day" value={settings.autoBackup} onChange={(autoBackup) => setSettings({ autoBackup })} />} />
            <Row title="Last backup" value={lastBackup ? at(new Date(lastBackup)) : 'Never'} />
            <Button title="Back up now" disabled={busy} style={{ marginHorizontal: 18 }} onPress={() => run(async () => { setList(await backUp()); toast('Backed up'); })} />
          </Card>
          <Section title="Your backups">
            <Card>
              {list?.map((b, i) => (
                <View key={b.id}>{i > 0 && <Divider />}
                  <Row title={at(new Date(b.createdTime))} sub={size(b.size)} onPress={() => setAsk({ b, what: 'restore' })} right={<IconButton icon="trash-can-outline" label="Delete backup" color={c.sub} onPress={() => setAsk({ b, what: 'delete' })} />} />
                </View>
              ))}
              {list?.length === 0 && <Empty icon="cloud-outline" title="No backups yet" text="Tap Back up now to make the first one." />}
              {!list && <T v="sub" style={{ padding: 18 }}>{busy ? 'Loading…' : 'Could not load your backups.'}</T>}
            </Card>
            {!!list?.length && <T v="sub" style={{ paddingHorizontal: 4 }}>Tap a backup to restore it.</T>}
          </Section>
        </>
      )}
      <ConfirmSheet open={ask?.what === 'restore'} onClose={() => setAsk(null)} title="Restore this backup?" text="Everything on this phone is replaced with the backup." action="Restore" onConfirm={() => run(async () => { await restoreBackup(ask!.b.id); toast('Backup restored'); })} />
      <ConfirmSheet open={ask?.what === 'delete'} onClose={() => setAsk(null)} title="Delete this backup?" text="It is removed from your Google Drive for good." action="Delete" onConfirm={() => run(async () => { await removeBackup(ask!.b.id); setList(await listBackups()); })} />
    </Screen>
  );
}
