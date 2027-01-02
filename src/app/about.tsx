import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { Fragment, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { driveReady } from '../lib/drive';
import { canRead } from '../sms/native';
import { fmtFull } from '../lib/dates';
import { useStore } from '../store';
import { fadeIn, layout } from '../components/motion';
import { Card, Divider, Icon, Press, Row, Screen, Section, T } from '../components/ui';

const config = Constants.expoConfig;
const repo = config?.extra?.repo as string | undefined;
const build = Platform.OS === 'android' ? config?.android?.versionCode : undefined;

const FEATURES: [icon: string, title: string, text: string][] = [
  ['receipt-text-outline', 'Everyday spending', 'Add expenses and income, then see them by day, search them or switch month.'],
  ['calendar-sync-outline', 'Subscriptions and bills', 'See what is paid, overdue or coming up, with your own icons if you like.'],
  ['message-text-outline', 'Payments from messages', canRead ? 'Turn your bank’s text messages into transactions, with your approval if you like.' : 'Paste a bank message and the app fills in the transaction.'],
  ['chart-donut', 'Reports', 'Break spending down by category, and compare up to six weeks, months, years or date ranges.'],
  ['target', 'Goals and budgets', 'Save towards something, or set limits, and see what is done, left or skipped.'],
  ['widgets-outline', 'Widgets', 'Keep your spending and next payments on your home screen.'],
];
const ANSWERS: [question: string, answer: string][] = [
  ['How do I add a subscription?', 'Open Calendar and tap Add a subscription or bill. You can also add an expense and tap the repeat button next to the date.'],
  ['What does Record automatically do?', 'The payment is added to your expenses on the day it is due. Turn it off if you would rather mark each payment as paid yourself.'],
  canRead
    ? ['How do I add payments from my messages?', 'Go to Settings, Read from messages and turn it on. Choose your banks, how often to check, and whether you want to approve each payment first. Anything added can be edited like any other transaction.']
    : ['Can the app read my bank messages?', 'Apple does not let apps read messages. Copy the message, then go to Settings, Read from messages, Paste a message.'],
  ['How do I use my own icon?', 'Open Settings, Payments, choose a payment and tap the pencil. Tap the icon at the top, then choose a picture. You can return to the standard icon at any time.'],
  ['How do I see only percentages?', 'In Reports, tap % at the top. Pictures and files you share then leave out the amounts too.'],
  ['Can I track only my expenses?', 'Yes. Go to Settings, General settings and turn on Track only expenses. You can also choose there whether money left over moves into the next month.'],
  ['How do I move to a new phone?', 'Go to Settings, Export and save a full copy. On the new phone, open that file from Settings, Import.'],
  ['Does changing the currency convert my amounts?', 'No. Only the symbol changes. The numbers you entered stay the same.'],
  ['Why does my widget show an older date?', 'Widgets update when you use the app. Open it once and they catch up.'],
];

export default function About() {
  const { transactions, plans, categories, goals } = useStore();
  const [open, setOpen] = useState<number | null>(null);
  const first = transactions.reduce<string | null>((a, t) => (!a || t.date < a ? t.date : a), null);
  const counts: [string, string][] = [
    ['Transactions', String(transactions.length)], ['Planned payments', String(plans.length)], ['Goals', String(goals.length)], ['Categories', String(categories.length)],
    ...(first ? [['Earliest entry', fmtFull(first)] as [string, string]] : []),
  ];
  return (
    <Screen title="About">
      <View style={{ alignItems: 'center', gap: 8, paddingTop: 20, paddingBottom: 4 }}>
        <Image source={require('../../assets/icon.png')} style={{ width: 88, height: 88, borderRadius: 22 }} accessibilityIgnoresInvertColors />
        <T v="title" style={{ fontSize: 22, marginTop: 8 }}>Money Manager</T>
        <T v="sub">Version {config?.version}{build ? ` (build ${build})` : ''}</T>
        <T v="sub" style={{ textAlign: 'center', lineHeight: 20, paddingHorizontal: 24, marginTop: 4 }}>See where your money goes, what is due next, and how this month compares with the last.</T>
      </View>

      <Section title="What you can do">
        <Card>{FEATURES.map(([icon, title, text], i) => <Fragment key={title}>{i > 0 && <Divider inset={60} />}<Row icon={icon} title={title} sub={text} /></Fragment>)}</Card>
      </Section>

      <Section title="Questions">
        <Card>
          {ANSWERS.map(([q, a], i) => (
            <Animated.View key={q} layout={layout()}>
              {i > 0 && <Divider inset={18} />}
              <Press scale={0.985} onPress={() => setOpen(open === i ? null : i)} accessibilityState={{ expanded: open === i }} style={{ paddingHorizontal: 18, paddingVertical: 15, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <T style={{ flex: 1 }}>{q}</T>
                  <Icon name={open === i ? 'chevron-up' : 'chevron-down'} />
                </View>
                {open === i && <Animated.View entering={fadeIn()}><T v="sub" style={{ lineHeight: 21 }}>{a}</T></Animated.View>}
              </Press>
            </Animated.View>
          ))}
        </Card>
      </Section>

      <Section title="Privacy">
        <Card>
          <Row icon="lock-outline" title="Your data stays on this phone" sub={`It leaves only when you share or export it${driveReady ? ', turn on Google Drive backup,' : ''} or through your phone's own backup if that is on.`} />
          <Divider inset={60} />
          <Row icon="account-off-outline" title="No account, ads or tracking" sub="The app works without the internet." />
          <Divider inset={60} />
          <Row icon="message-lock-outline" title="Messages" sub={canRead ? 'Off until you turn it on. Messages are read on this phone only. Once you choose senders, only theirs are read.' : 'The app sees only the text you paste.'} />
          <Divider inset={60} />
          <Row icon="image-outline" title="Photos" sub="The app sees only the picture you choose for an icon, and keeps a small copy." />
          <Divider inset={60} />
          <Row icon="delete-outline" title="Before you remove the app" sub="Export a full copy first. Removing the app deletes its data from this phone." />
        </Card>
      </Section>

      <Section title="Saved on this phone">
        <Card>{counts.map(([title, value], i) => <Fragment key={title}>{i > 0 && <Divider inset={18} />}<Row title={title} value={value} /></Fragment>)}</Card>
      </Section>

      {repo && (
        <Section title="More">
          <Card>
            <Row icon="download-outline" title="Latest version" sub="Open the download page" onPress={() => void Linking.openURL(`${repo}/releases/latest`)} />
            <Divider inset={60} />
            <Row icon="shield-lock-outline" title="Privacy policy" onPress={() => void Linking.openURL(`${repo}/blob/main/docs/privacy.md`)} />
            <Divider inset={60} />
            <Row icon="github" title="Source code" onPress={() => void Linking.openURL(repo)} />
          </Card>
        </Section>
      )}
      <T v="small" style={{ textAlign: 'center', lineHeight: 18, paddingHorizontal: 16 }}>Built with React Native and Expo. Icons by Material Design Icons and Font Awesome. Brand names and logos belong to their owners, who have no connection with this app.</T>
    </Screen>
  );
}
