import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { backUp, currentAccount, driveReady, grantDrive, listBackups, removeBackup, restoreBackup, signIn, signOut, type Account, type Backup } from '../lib/drive';
import { fmtFull, toKey } from '../lib/dates';
import { attempt } from '../lib/share';
import { useStore } from '../store';
import { toast } from '../components/feedback';
import { ConfirmSheet, Sheet } from '../components/Sheet';
import { tint, useColors } from '../components/theme';
import { Button, Card, Divider, Empty, Icon, IconButton, Press, Row, Screen, Section, T, Toggle } from '../components/ui';

const at = (d: Date) => `${fmtFull(toKey(d))}, ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'AM' : 'PM'}`;
const size = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`);

const GoogleG = () => (
  <Svg width={20} height={20} viewBox="0 0 48 48">
    <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </Svg>
);

const MOVE = [
  'On your old phone, sign in here and tap Back up now.',
  'Install Money Manager on the new phone and open this screen.',
  'Sign in with the same Google account and allow Drive access.',
  'Tap the newest backup in the list to restore it.',
];

/** The invitation shown before Drive can be used, with whatever the next step is below it. */
function Invite({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  const c = useColors();
  return (
    <Card style={{ alignItems: 'center', paddingHorizontal: 24, paddingVertical: 30, gap: 10 }}>
      <View style={{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: tint(c.accent, 0.16), marginBottom: 6 }}><Icon name="google-drive" size={38} color={c.accentText} /></View>
      <T v="title" style={{ fontSize: 20, textAlign: 'center' }}>{title}</T>
      <T v="sub" style={{ textAlign: 'center', lineHeight: 21, fontSize: 15, marginBottom: 12 }}>{text}</T>
      {children}
    </Card>
  );
}
const WHAT = 'Money Manager saves your backups in a folder on your Google Drive.';

export default function BackupScreen() {
  const c = useColors();
  const { settings, setSettings, lastBackup } = useStore();
  const [me, setMe] = useState<Account | null>(null);
  const [list, setList] = useState<Backup[] | null>(null);
  const [checked, setChecked] = useState(!driveReady);
  const [busy, setBusy] = useState(driveReady);
  const [help, setHelp] = useState(false);
  const [ask, setAsk] = useState<{ b: Backup; what: 'restore' | 'delete' } | null>(null);

  const run = useCallback(async (job: () => Promise<unknown>) => {
    setBusy(true);
    await attempt(job);
    setBusy(false);
  }, []);
  const enter = useCallback(async (a: Account | null) => {
    setMe(a);
    setList(null);
    if (a?.drive) setList(await listBackups());
  }, []);
  useEffect(() => {
    if (driveReady) void run(async () => { try { await enter(await currentAccount()); } finally { setChecked(true); } });
  }, [run, enter]);
  // The daily backup can finish while this screen is open.
  const drive = !!me?.drive;
  useEffect(() => {
    if (drive && lastBackup) listBackups().then(setList).catch(() => {});
  }, [drive, lastBackup]);

  const newPhone = <Press onPress={() => setHelp(true)} style={{ padding: 10 }}><T w="m" color={c.accentText} style={{ fontSize: 15 }}>Moving to a new phone? See how</T></Press>;
  return (
    <Screen title="Google Drive backup" right={busy ? <ActivityIndicator color={c.accentText} style={{ marginRight: 14 }} /> : undefined}>
      {!driveReady ? (
        <Invite title="Back up to the cloud" text="Google sign-in is not switched on in this version yet. Until it is, save a copy of your data with Export, and bring it back with Import.">
          <Button title="Export a copy" icon="export-variant" onPress={() => router.push('/export')} style={{ alignSelf: 'stretch' }} />
        </Invite>
      ) : !checked ? null : !me ? (
        <Invite title="Back up to the cloud" text={WHAT}>
          <Press disabled={busy} onPress={() => run(async () => enter(await signIn()))} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, alignSelf: 'stretch', minHeight: 52, borderRadius: 26, borderWidth: 1, borderColor: c.faint }}>
            <GoogleG /><T w="s">Sign in with Google</T>
          </Press>
          {newPhone}
        </Invite>
      ) : (
        <>
          <Section title="Google account">
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 }}>
              {me.photo ? <Image source={{ uri: me.photo }} style={{ width: 46, height: 46, borderRadius: 23 }} accessibilityIgnoresInvertColors /> : <Icon name="account-circle" size={46} />}
              <View style={{ flex: 1, gap: 2 }}><T w="s" numberOfLines={1}>{me.name}</T><T v="sub" numberOfLines={1}>{me.email}</T></View>
              <Press disabled={busy} onPress={() => run(async () => { await signOut(); await enter(null); })} style={{ padding: 10 }}><T w="m" color={c.danger}>Sign out</T></Press>
            </Card>
          </Section>
          {!me.drive ? (
            <Invite title="Grant Drive access" text={`${WHAT} It cannot see your other files.`}>
              <Button title="Grant Drive access" disabled={busy} style={{ alignSelf: 'stretch' }} onPress={() => run(async () => { const a = await grantDrive(); await enter(a); if (!a?.drive) toast('Drive access was not granted'); })} />
              {newPhone}
            </Invite>
          ) : (
            <>
              <Section title="Auto-backup">
                <Card style={{ paddingBottom: 16 }}>
                  <Row title="Auto-backup to Drive" sub="Backs up every day, when you open the app" right={<Toggle label="Auto-backup to Drive" value={settings.autoBackup} onChange={(autoBackup) => setSettings({ autoBackup })} />} />
                  <Divider />
                  <Row title="Last backup" value={lastBackup ? at(new Date(lastBackup)) : 'Never'} />
                  <Button title="Back up now" icon="cloud-upload-outline" disabled={busy} style={{ marginHorizontal: 16, marginTop: 4 }} onPress={() => run(async () => { setList(await backUp()); toast('Backed up'); })} />
                </Card>
              </Section>
              <Section title="Your backups">
                <Card>
                  {list?.map((b, i) => (
                    <View key={b.id}>{i > 0 && <Divider />}
                      <Row title={b.name.replace(/\.json$/, '')} sub={`${at(new Date(b.createdTime))} • ${size(b.size)}`} onPress={() => setAsk({ b, what: 'restore' })} right={<IconButton icon="trash-can-outline" label="Delete backup" color={c.sub} onPress={() => setAsk({ b, what: 'delete' })} />} />
                    </View>
                  ))}
                  {list?.length === 0 && <Empty icon="cloud-outline" title="No backups yet" text="Tap Back up now to make the first one." />}
                  {!list && <T v="sub" style={{ padding: 18 }}>{busy ? 'Loading…' : 'Could not load your backups.'}</T>}
                </Card>
                {!!list?.length && <T v="sub" style={{ paddingHorizontal: 4, lineHeight: 20 }}>Tap a backup to restore it. The 30 newest are kept in the Money Manager folder on your Drive.</T>}
              </Section>
            </>
          )}
        </>
      )}
      <Sheet open={help} onClose={() => setHelp(false)} title="Moving to a new phone">
        {MOVE.map((x, i) => (
          <View key={x} style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: c.raised }}><T w="s" style={{ fontSize: 14 }}>{i + 1}</T></View>
            <T style={{ flex: 1, lineHeight: 22, fontSize: 15 }}>{x}</T>
          </View>
        ))}
      </Sheet>
      <ConfirmSheet open={ask?.what === 'restore'} onClose={() => setAsk(null)} title="Restore this backup?" text="Everything on this phone is replaced with the backup." action="Restore" onConfirm={() => run(async () => { await restoreBackup(ask!.b.id); toast('Backup restored'); })} />
      <ConfirmSheet open={ask?.what === 'delete'} onClose={() => setAsk(null)} title="Delete this backup?" text="It is removed from your Google Drive for good." action="Delete" onConfirm={() => run(async () => { await removeBackup(ask!.b.id); setList(await listBackups()); })} />
    </Screen>
  );
}
