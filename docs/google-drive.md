# Turn on Google Drive backup

The APK on the releases page already has this. You need these steps only if you build the app yourself with another package name or signing key.

Google requires every app that signs people in to have its own client ID. It is free, and takes about ten minutes. Until you do this, the backup screen says sign-in is not switched on and everything else works normally.

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create a project.
2. Under **APIs & Services > Library**, enable **Google Drive API**.
3. Under **Google Auth Platform**, fill in the app name and your email. Choose **External**, and add your own Google account under **Audience > Test users**. Under **Data access**, add the scope `https://www.googleapis.com/auth/drive.file`. Google does not ask for a review of this one, because it only reaches files the app made.
4. Under **Clients**, create three OAuth clients:

   | Type | What to enter |
   | --- | --- |
   | Web application | Any name. Leave the rest empty. |
   | Android | Package `com.kalyan.moneymanager`, and the SHA-1 of the APK's signing certificate |
   | iOS | Bundle ID `com.kalyan.moneymanager` |

   The SHA-1 for the APKs on the releases page is `70:6B:F5:54:21:7A:EA:1A:C2:93:93:94:53:E0:2A:E1:45:01:F7:1D`. If you sign with your own key, it is printed by the **Show signing certificate** step of each Android build on GitHub.
5. Put the web and iOS client IDs in [`google.json`](../google.json). These two IDs are not secrets. The Android one is matched by package name and certificate, so it is not entered anywhere.
6. While the app is in **Testing**, only the accounts you listed as test users can sign in. Press **Publish app** under **Audience** to let anyone sign in.
7. Commit, then [make a release](releasing.md).

Backups go to a folder named Money Manager on your Drive, and the 30 newest are kept. The app cannot see any other file there.
