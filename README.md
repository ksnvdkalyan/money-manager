# Money Manager

Track what you spend, see every subscription on a calendar, and compare one month with another. Built with React Native for Android and iOS. Your data stays on your phone.

<p>
  <img src="docs/screenshots/home.jpg" width="24%" alt="Home: this month's spending grouped by day">
  <img src="docs/screenshots/calendar.jpg" width="24%" alt="Calendar: daily spending with subscriptions marked as paid or upcoming">
  <img src="docs/screenshots/reports.jpg" width="24%" alt="Reports: spending by category">
  <img src="docs/screenshots/compare.jpg" width="24%" alt="Compare: this month against last month">
</p>
<p>
  <img src="docs/screenshots/add.jpg" width="24%" alt="Add expense: categories and a calculator keypad">
  <img src="docs/screenshots/plan.jpg" width="24%" alt="Plan: month-end forecast, goals and planned payments">
  <img src="docs/screenshots/settings.jpg" width="24%" alt="Settings">
  <img src="docs/screenshots/home-light.jpg" width="24%" alt="Home in the light theme">
</p>

*Screenshots use made-up data.*

## Download

| | File | How to install |
| --- | --- | --- |
| **Android** | [money-manager.apk](../../releases/latest/download/money-manager.apk) | Open it on your phone. Android asks you to allow installs from your browser the first time. |
| **iPhone** | [money-manager-ios-unsigned.ipa](../../releases/latest/download/money-manager-ios-unsigned.ipa) | Apple does not let an iPhone open this file directly. Sign it with your own Apple ID using [AltStore](https://altstore.io) or [Sideloadly](https://sideloadly.io). With a free Apple ID it needs refreshing every 7 days. |
| **iOS Simulator** | [money-manager-ios-simulator.zip](../../releases/latest/download/money-manager-ios-simulator.zip) | On a Mac with Xcode, unzip it and drag the app onto a running simulator. |

Installing on iPhones without these steps needs a paid Apple Developer account, through TestFlight or the App Store.

## What it does

- **Home** shows the month's total and every transaction grouped by day. Swipe to change month, or search across everything.
- **Add** has a keypad that can add and subtract, and can repeat an expense daily, weekly, monthly, yearly or on your own schedule.
- **Calendar** shows daily spending and planned payments together: what is paid, what is overdue and what is next. Give any subscription your own icon.
- **Reports** break down spending and income by category, for any period.
- **Compare** sets two weeks, months, years or custom ranges side by side. A part-finished month is compared over the same number of days.
- **Read from messages** (Android) finds payments in your bank's text messages. You choose the senders, when to check (on opening, daily or weekly) and whether to approve each one first. Everything is read on the phone. Apple does not allow this on iPhone, where you can paste a message instead.
- **Widgets** put this month's spending, the last 7 days or upcoming payments on your home screen.
- **Share** a report as an image, a PDF or a CSV.
- **Plan** covers savings goals, subscriptions, EMIs, monthly budgets and a month-end forecast.
- **Settings** include categories, widgets, dark and light themes, any button color you like, 43 currencies, number formats, import, export and reset.

Google Drive backup is built in, but needs a free Google client ID first. [Set it up](docs/google-drive.md).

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
| `src/store` | App data, saved on the phone in SQLite |

New versions are built by GitHub. See [how to make a release](docs/releasing.md).
