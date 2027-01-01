# Turn on Google Drive backup

Google requires every app that signs people in to have its own client ID. It is free, and takes about ten minutes. Until you do this, the backup screen says it is not connected and everything else works normally.

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create a project.
2. Under **APIs & Services > Library**, enable **Google Drive API**.
3. Under **Google Auth Platform**, fill in the app name and your email. Choose **External**, and add your own Google account under **Audience > Test users**. Under **Data access**, add the scope `https://www.googleapis.com/auth/drive.appdata`.
4. Under **Clients**, create three OAuth clients:

   | Type | What to enter |
   | --- | --- |
   | Web application | Any name. Leave the rest empty. |
   | Android | Package `com.kalyan.moneymanager`, and the SHA-1 of the APK's signing certificate |
   | iOS | Bundle ID `com.kalyan.moneymanager` |

   The SHA-1 is printed by the **Show signing certificate** step of each Android build on GitHub.
5. Put the web and iOS client IDs in [`google.json`](../google.json). These two IDs are not secrets. The Android one is matched by package name and certificate, so it is not entered anywhere.
6. Commit, then [make a release](releasing.md).

Backups are stored in a private app folder in your Drive. The app cannot see any other file there.
