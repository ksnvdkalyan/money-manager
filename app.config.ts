import type { ExpoConfig } from 'expo/config';
import google from './google.json';
import { version } from './package.json';

const ios = google.iosClientId;
const config: ExpoConfig = {
  name: 'Money Manager',
  slug: 'money-manager',
  version,
  scheme: 'moneymanager',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: { supportsTablet: true, bundleIdentifier: 'com.kalyan.moneymanager', config: { usesNonExemptEncryption: false } },
  android: {
    package: 'com.kalyan.moneymanager',
    versionCode: Number(process.env.BUILD_NUMBER ?? 1),
    adaptiveIcon: { backgroundColor: '#7448F5', backgroundImage: './assets/android-icon-background.png', foregroundImage: './assets/android-icon-foreground.png', monochromeImage: './assets/android-icon-monochrome.png' },
    // Used only when someone turns on "Read from messages".
    permissions: ['android.permission.READ_SMS'],
    // Expo adds these by default. The app uses neither.
    blockedPermissions: ['android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.SYSTEM_ALERT_WINDOW'],
  },
  web: { favicon: './assets/favicon.png', output: 'single' },
  plugins: [
    'expo-router', 'expo-font', 'expo-sharing', 'expo-sqlite',
    ['expo-image-picker', { photosPermission: 'Choose a picture to use as the icon of a subscription.', cameraPermission: false, microphonePermission: false }],
    ['expo-widgets', {
      enableAndroid: true,
      widgets: [
        { name: 'MonthWidget', displayName: 'This month', description: 'What you spent, and how much of your limit is left.', ios: { supportedFamilies: ['systemSmall', 'systemMedium'] }, android: { minWidth: 160, minHeight: 100, targetCellWidth: 3, targetCellHeight: 2 } },
        { name: 'WeekWidget', displayName: 'Last 7 days', description: 'Spending for each day, side by side.', ios: { supportedFamilies: ['systemMedium'] }, android: { minWidth: 240, minHeight: 130, targetCellWidth: 4, targetCellHeight: 2 } },
        { name: 'ExpenseWidget', displayName: 'Expenses', description: 'Where your money went this month, with a button to add more.', ios: { supportedFamilies: ['systemMedium', 'systemLarge'] }, android: { minWidth: 180, minHeight: 130, targetCellWidth: 3, targetCellHeight: 3 } },
        { name: 'CalendarWidget', displayName: 'Calendar', description: 'The month at a glance, with what you spent each day and what is due.', ios: { supportedFamilies: ['systemLarge'] }, android: { minWidth: 220, minHeight: 180, targetCellWidth: 4, targetCellHeight: 4 } },
        { name: 'UpcomingWidget', displayName: 'Upcoming payments', description: 'Your next subscriptions and bills.', ios: { supportedFamilies: ['systemMedium', 'systemLarge'] }, android: { minWidth: 180, minHeight: 150, targetCellWidth: 3, targetCellHeight: 2 } },
      ],
    }],
    ['expo-splash-screen', { image: './assets/splash.png', imageWidth: 120, backgroundColor: '#F3F3F0', dark: { image: './assets/splash.png', backgroundColor: '#000000' } }],
    ...(ios ? [['@react-native-google-signin/google-signin', { iosUrlScheme: ios.split('.').reverse().join('.') }] as [string, unknown]] : []),
  ],
  extra: { google, repo: process.env.REPO_URL },
};
export default config;
