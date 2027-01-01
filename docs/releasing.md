# Make a release

Change `version` in `package.json`, commit, then push a matching tag:

```bash
git tag v1.0.1 && git push origin main v1.0.1
```

GitHub builds the Android and iOS apps, tests them on an emulator and a simulator, and attaches them to a new release. The download links in the README always point at the newest one.

## Android signing key

An APK can only update an installed app if both were signed with the same key. The build reads the key from two repository secrets:

- `ANDROID_KEYSTORE_BASE64`: a PKCS12 keystore, base64 encoded, with the key alias `moneymanager`
- `ANDROID_KEYSTORE_PASSWORD`: its password

Keep a copy of the keystore somewhere safe. If it is lost, people have to uninstall the app, and lose the data in it, before they can install a new version.

Without these secrets the build falls back to the public Android debug key. That works for trying the app, but anyone can sign with that key.
