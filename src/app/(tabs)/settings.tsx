import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { driveReady } from '../../lib/drive';
import { ACCENTS } from '../../lib/color';
import type { Settings as S } from '../../lib/types';
import { scheduleChecks } from '../../sms/background';
import { useSms } from '../../sms/store';
import { useStore } from '../../store';
import { AccentSheet } from '../../components/AccentSheet';
import { toast } from '../../components/feedback';
import { ConfirmSheet, PickSheet, SHEET_GAP } from '../../components/Sheet';
import { Card, Divider, Icon, Press, Row, s, T } from '../../components/ui';
import { useColors } from '../../components/theme';

const THEMES: Record<S['theme'], [string, string]> = { system: ['System default', 'theme-light-dark'], light: ['Light', 'white-balance-sunny'], dark: ['Dark', 'weather-night'] };

export default function Settings() {
  const { top } = useSafeAreaInsets();
  const { settings, setSettings, reset } = useStore();
  const [sheet, setSheet] = useState<'theme' | 'accent' | 'reset' | 'transactions' | 'all' | null>(null);
  const messages = useSms((x) => (x.pending.length ? `${x.pending.length} to review` : x.on ? 'On' : 'Off'));
  const c = useColors();
  const close = () => setSheet(null);
  const go = (to: '/currency' | '/general' | '/widgets' | '/messages' | '/backup' | '/import' | '/export' | '/about') => () => router.push(to);
  const big = [['Categories', 'shape-outline', '#2FA58A', '/categories'], ['Goals', 'target', '#EA7799', '/goals'], ['Budgets', 'chart-donut', '#F2914A', '/budgets'], ['Payments', 'calendar-sync-outline', '#AB77CC', '/payments']] as const;
  return (
    <>
      <ScrollView contentContainerStyle={[s.wide, { padding: 16, paddingTop: top + 20, paddingBottom: 36, gap: 14 }]}>
        <T style={{ fontSize: 28, marginBottom: 6, marginLeft: 4 }} w="b" accessibilityRole="header">Settings</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {big.map(([label, icon, color, to]) => (
            <Press key={label} onPress={() => router.push(to)} accessibilityLabel={label === 'Payments' ? 'Planned payments' : label} style={{ flexBasis: '45%', flexGrow: 1 }}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, minHeight: 66 }}><Icon name={icon} size={26} color={color} /><T w="m">{label}</T></Card>
            </Press>
          ))}
        </View>
        <Card>
          <Row icon="palette-outline" title="Theme" value={THEMES[settings.theme][0]} onPress={() => setSheet('theme')} />
          <Divider inset={60} />
          <Row icon="format-color-fill" title="Button color" value={ACCENTS.find(([, hex]) => hex === settings.accent)?.[0] ?? settings.accent} onPress={() => setSheet('accent')}
            right={<View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: c.accent }} />} />
          <Divider inset={60} />
          <Row icon="currency-usd" title="Main currency" value={settings.currency} onPress={go('/currency')} />
          <Divider inset={60} />
          <Row icon="message-text-outline" title="Read from messages" value={messages} onPress={go('/messages')} />
          <Divider inset={60} />
          <Row icon="widgets-outline" title="Widgets" onPress={go('/widgets')} />
          <Divider inset={60} />
          <Row icon="cog-outline" title="General settings" onPress={go('/general')} />
        </Card>
        <Card>
          <Row icon="google-drive" title="Google Drive backup" value={!driveReady ? 'Not set up' : settings.autoBackup ? 'On' : 'Off'} onPress={go('/backup')} />
          <Divider inset={60} />
          <Row icon="tray-arrow-down" title="Import" onPress={go('/import')} />
          <Divider inset={60} />
          <Row icon="tray-arrow-up" title="Export" onPress={go('/export')} />
          <Divider inset={60} />
          <Row icon="trash-can-outline" title="Reset data" danger onPress={() => setSheet('reset')} />
        </Card>
        <Card><Row icon="information-outline" title="About" onPress={go('/about')} /></Card>
      </ScrollView>
      <PickSheet open={sheet === 'theme'} onClose={close} title="Theme" value={settings.theme} onPick={(theme) => setSettings({ theme })} options={(Object.keys(THEMES) as S['theme'][]).map((value) => ({ value, label: THEMES[value][0], icon: THEMES[value][1] }))} />
      <AccentSheet open={sheet === 'accent'} onClose={close} />
      <PickSheet<'transactions' | 'all'> open={sheet === 'reset'} onClose={() => setSheet((x) => (x === 'reset' ? null : x))} title="Reset data" onPick={(v) => setTimeout(() => setSheet(v), SHEET_GAP)} note="Export your data first if you might want it back."
        options={[{ value: 'transactions', label: 'Delete all transactions', sub: 'Keeps categories, planned payments, goals, budgets and settings', icon: 'receipt-text-remove-outline' }, { value: 'all', label: 'Delete everything', sub: 'Returns the app to how it was when installed', icon: 'delete-alert-outline' }]} />
      <ConfirmSheet open={sheet === 'transactions'} onClose={close} title="Delete all transactions?" text="This cannot be undone." action="Delete all" onConfirm={() => { reset('transactions'); toast('Transactions deleted'); }} />
      <ConfirmSheet open={sheet === 'all'} onClose={close} title="Delete everything?" text="Transactions, categories, plans, goals, budgets and settings on this phone will be deleted. This cannot be undone. Backups in Google Drive stay." action="Delete everything" onConfirm={() => { reset('all'); useSms.getState().clear(); void scheduleChecks().catch(() => {}); toast('Everything was reset'); }} />
    </>
  );
}
