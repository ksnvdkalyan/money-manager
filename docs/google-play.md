# Share the app privately through Google Play

Internal testing lets up to 100 people you choose install the app from the Play Store. Nobody can find it by searching.

## Once: create the developer account

Sign up at [play.google.com/console](https://play.google.com/console). Google charges US$25 once and checks your identity.

## Get the file to upload

Google Play takes an `.aab` file, not the APK. Under **Actions > Google Play bundle > Run workflow**, enter a version tag such as `v1.0.0`. Download `google-play` from the finished run and unzip it.

## Upload it

1. **Create app**: name `Money Manager`, type App, Free.
2. Open **Test and release > Testing > Internal testing**.
3. On the **Testers** tab, create an email list with the Google account address of each friend.
4. Choose **Create new release**, accept Play App Signing, upload the `.aab`, then review and roll out.
5. Copy the link from the **Testers** tab and send it to your friends. They open it, accept, and install. The first time, the link can take a few hours to work.

Names of menus can change slightly in Play Console.

## Versions that read messages (1.1.0 and later)

Google limits the SMS permission. Budget apps can be approved under **SMS-based money management**, but this applies to internal testing too, and the review can take several weeks. Version 1.0.0 does not ask for the permission, so it is not held up.

In the permissions declaration, use:

- **Core functionality:** SMS-based money management.
- **Why it is needed:** Money Manager is a budget app. With the user's consent, it reads transaction messages from the banks they choose and turns them into expenses and income. Messages are processed on the phone and never sent anywhere.
- **How to review it:** Settings > Read from messages > turn it on > Agree and continue > allow SMS > choose a sender > Save. No sign-in is needed.
- **Video:** a screen recording of those steps.
- **Privacy policy:** `https://github.com/ksnvdkalyan/money-manager/blob/main/docs/privacy.md`

## Play and GitHub downloads

By default Google signs the Play version with its own key. A phone then treats the Play app and the GitHub APK as different apps with the same name, and will not update one with the other. Pick one source per phone. To switch, export a full copy in Settings, remove the app, install the other one and import the file.

## Store listing text

Not needed for internal testing. For later:

- **Short description:** Track spending, subscriptions and budgets. Your data stays on your phone.
- **Category:** Finance
