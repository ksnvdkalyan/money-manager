<img src="assets/logo.png" width="96" alt="Money Manager icon: two rising arches that form the letter m">

# Money Manager

Track what you spend, turn bank messages into transactions, see every subscription on a calendar, and compare one month with another. Built with React Native for Android and iOS. Your data stays on your phone.

<p>
  <img src="docs/screenshots/home.jpg" width="24%" alt="Home: this month's spending grouped by day">
  <img src="docs/screenshots/calendar.jpg" width="24%" alt="Calendar: daily spending with subscriptions marked as paid or upcoming">
  <img src="docs/screenshots/reports.jpg" width="24%" alt="Reports: spending by category">
  <img src="docs/screenshots/compare.jpg" width="24%" alt="Compare: four months side by side">
</p>
<p>
  <img src="docs/screenshots/add.jpg" width="24%" alt="Add expense: categories and a calculator keypad">
  <img src="docs/screenshots/category.jpg" width="24%" alt="One category from Reports, with its transactions grouped by day">
  <img src="docs/screenshots/settings.jpg" width="24%" alt="Settings">
  <img src="docs/screenshots/home-light.jpg" width="24%" alt="Home in the light theme">
</p>
<p>
  <img src="docs/screenshots/goal.jpg" width="24%" alt="Goal: how much is saved, whether it is on track and months skipped">
  <img src="docs/screenshots/budget.jpg" width="24%" alt="Budget: what is left this month and how earlier months went">
  <img src="docs/screenshots/payment.jpg" width="24%" alt="Planned payment: how many are paid, skipped and still to come">
  <img src="docs/screenshots/edit.jpg" width="24%" alt="Edit transaction: type, amount, name, date and every category">
</p>
<p>
  <img src="docs/screenshots/messages.jpg" width="24%" alt="Read from messages: senders, when to check and approval">
  <img src="docs/screenshots/message-senders.jpg" width="24%" alt="Choosing which senders to read">
  <img src="docs/screenshots/message-review.jpg" width="24%" alt="Review: add, edit or ignore each payment found">
  <img src="docs/screenshots/widget.jpg" width="24%" alt="Widgets: previews of each home screen widget">
</p>
<p>
  <img src="docs/screenshots/backup.jpg" width="24%" alt="Google Drive backup: account, daily backup and saved copies">
</p>

*Screenshots use made-up data.*

## What's new

- **2.0.0** Every screen has a new design in the style of the Home card, and transactions have 3D icons. Settings shows your categories, goals, budgets and payments at a glance, and the bottom menu follows the light or dark theme.
- **1.3.0** A new app icon and Home card. Goals, budgets and planned payments each have their own section. Reports can show percentages only, Compare takes up to six periods, and there are two new widgets. You can also track only expenses, carry money over to the next month and change the animation speed.
- **1.2.2** Backing up by hand while the daily backup runs now saves one copy instead of several.
- **1.2.1** Google Drive backup is switched on.
- **1.2.0** Widgets fill any size, there is a new edit screen, swipes can edit or delete, and more bank transfer messages are understood.

Full notes for every version are on the [releases page](../../releases).

## Download

| | File | How to install |
| --- | --- | --- |
| **Android** | [money-manager.apk](../../releases/latest/download/money-manager.apk) | Open it on your phone. Android asks you to allow installs from your browser the first time. If Play Protect blocks it, see [below](#if-android-blocks-the-install). |
| **iPhone** | [money-manager-ios-unsigned.ipa](../../releases/latest/download/money-manager-ios-unsigned.ipa) | Apple does not let an iPhone open this file directly. Sign it with your own Apple ID using [AltStore](https://altstore.io) or [Sideloadly](https://sideloadly.io). With a free Apple ID it needs refreshing every 7 days. |
| **iOS Simulator** | [money-manager-ios-simulator.zip](../../releases/latest/download/money-manager-ios-simulator.zip) | On a Mac with Xcode, unzip it and drag the app onto a running simulator. |

Installing on iPhones without these steps needs a paid Apple Developer account, through TestFlight or the App Store.

### If Android blocks the install

Play Protect blocks apps from outside the Play Store that can read text messages, in some countries without an "install anyway" choice. Installing from a computer still works. Turn on **USB debugging** in the phone's developer options, connect the cable, and run this with Google's [platform tools](https://developer.android.com/tools/releases/platform-tools):

```bash
adb install -r money-manager.apk
```

## What it does

- **Home** puts what you spent, your income and your balance in one card, and compares spending with the same days last month. Below it is every transaction, grouped by day. Swipe to change month, or search across everything. In **Settings > General settings** you can make a swipe on a transaction edit or delete it, with a few seconds to undo.
- **Add** has a keypad that can add and subtract, and can repeat an expense daily, weekly, monthly, yearly or on your own schedule.
- **Edit** any transaction on one screen, with its type, amount, name, date and every category in view.
- **Calendar** shows daily spending and planned payments together: what is paid, what is overdue and what is next. Give any subscription your own icon.
- **Reports** break down spending and income by category, for any period. Tap a category to see its transactions by day, or switch to **%** to view and share percentages without any amounts.
- **Compare** sets up to six weeks, months, years or custom ranges side by side. A part-finished month is compared over the same number of days.
- **Read from messages** turns your bank's text messages into transactions, on Android. [How it works](#read-from-messages).
- **Widgets** put this month's spending, your top categories, the last 7 days, a calendar or upcoming payments on your home screen, at any size.
- **Google Drive backup** saves a copy every day to your own Drive. [How it works](#google-drive-backup).
- **Share** a report as an image, a PDF or a CSV.
- **Goals** show how much you have saved, whether you are on track and which months you skipped.
- **Budgets** set a monthly limit for everything or for one category, and show how earlier months went.
- **Planned payments** cover subscriptions and EMIs: what is paid, skipped and still to come, with a month-end forecast.
- **What to track** is up to you. In **Settings > General settings** you can track only expenses, and choose whether money left over carries into the next month.
- **Settings** include categories, widgets, dark and light themes, any button color you like, 43 currencies, number formats, import, export and reset.

## Read from messages

Available from version 1.1.0. It is off until you turn it on in **Settings > Read from messages**.

| Option | What it does |
| --- | --- |
| **Read messages from** | Pick the senders to read. Banks and payment apps are listed first. |
| **When to check** | When the app is opened, daily or weekly. Android picks the exact time for daily and weekly checks. |
| **Read messages since** | How far back to look. |
| **Need approval to add** | On: each payment waits for you to add, edit or ignore it. Off: payments are added straight away, except possible duplicates and amounts in another currency. |

Anything added can be edited later like any other transaction. One-time passwords, failed payments, bills and offers are skipped. The reader was written around common Indian bank messages and also knows several Saudi ones, so check the first few it finds. Each update looks again at chosen senders' messages that an older version did not understand.

**If Android blocks the permission:** this can happen because the app did not come from a store. Open the app's page in your phone's settings, tap the three dots, choose **Allow restricted settings**, then allow SMS under Permissions.

**On iPhone,** Apple does not let apps read messages. Copy a bank message and use **Paste a message** instead.

## Google Drive backup

Available from version 1.2.1. To turn it on, open **Settings > Google Drive backup**, sign in with Google, then tap **Grant Drive access**.

- **Every day:** a copy is saved the first time you open the app each day. You can switch this off, or tap **Back up now** at any time.
- **Where it goes:** a folder named Money Manager on your own Drive. The 30 newest copies are kept.
- **What the app can see:** only the files it made there, and your Google name, email and photo.
- **Restore:** tap a backup in the list. It replaces everything in the app on that phone.
- **New phone:** tap **Back up now** on the old phone. On the new one, install the app, sign in with the same Google account, allow Drive access, and tap the newest backup.

If you build the app under your own name, it needs [its own Google client ID](docs/google-drive.md).

## Your data

Everything is stored on your phone. There is no account, and nothing is sent anywhere unless you share it, export it or turn on Google Drive backup. Messages are read on the phone, and once you choose senders, only theirs are read. Their text is kept only while a payment waits for review, and is left out of backups and exports. Read the [privacy policy](docs/privacy.md).

## Run it from source

You need Node 22, and Android Studio or Xcode.

```bash
npm install
npm run android   # or: npm run ios
```

`npm run web` opens a browser preview. `npm test` runs the logic tests. `node scripts/sample-data.mjs > sample.json` writes a file of made-up data you can load from Settings > Import.

| Folder | What is in it |
| --- | --- |
| `src/app` | Screens, one file per route |
| `src/components` | Shared interface, charts and sheets |
| `src/lib` | Dates, money, recurrence, reports, import, export and Drive backup |
| `src/widgets` | Home screen widgets for Android and iOS |
| `src/sms` | Reading messages: senders, schedule and review list |
| `modules/read-sms` | The Android code that reads text messages |
| `src/store` | App data, saved on the phone in SQLite |

New versions are built by GitHub. See [how to make a release](docs/releasing.md).
