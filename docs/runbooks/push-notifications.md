# Push notifications

**When to run:** setting up push for the first time, or phones stop getting notifications.
**Pre-reqs:** the Expo account that owns `@mouacoding/lumi-mobile`, a Google account, and a paid Apple Developer account for iPhones.
**Estimated time:** 20 minutes for Android, 10 for iPhone, plus one build each

## How it works

The app asks for permission, gets a token from Expo and saves it with the `register-device-token` function. The `send-notification` function sends through Expo, which passes it on to Google (Android) or Apple (iPhone). Expo needs a key for each of them, and an Android build needs Firebase's file inside it.

A push goes out when a digest is made for a topic the user follows. Nothing sends one at the delivery time from Settings yet: see [news-refresh.md](news-refresh.md) about the deliveries job.

Expo Go can't receive pushes. Use a build from EAS.

## Android

1. Open [console.firebase.google.com](https://console.firebase.google.com) and create a project. Google Analytics isn't needed.
2. In the project, add an Android app with the package name `com.lumi.app`. Download `google-services.json` and skip the other steps the page shows.
3. Give the file to EAS. It stays out of the repo.

   ```bash
   npx eas-cli@latest env:set preview --name GOOGLE_SERVICES_JSON --type file --value ./google-services.json --visibility secret
   ```

   Do the same with `production` in place of `preview` before a store build. [app.config.ts](../../app.config.ts) reads the variable. For a build on your own computer, put `GOOGLE_SERVICES_JSON=./google-services.json` in `.env`.
4. In Firebase, open Project settings → Service accounts and choose **Generate new private key**. This file is a secret. `.gitignore` covers the name Firebase gives it.
5. Give that key to Expo: run `npx eas-cli@latest credentials -p android`, pick the `preview` profile, then **Google Service Account** → **Manage your Google Service Account Key for Push Notifications (FCM V1)** → **Set up**. Delete the file from your computer afterwards.
6. Build and install.

   ```bash
   npx eas-cli@latest build -p android --profile preview
   ```

## iPhone

1. Run `npx eas-cli@latest build -p ios --profile preview` and sign in with the Apple Developer account when asked.
2. Answer yes when EAS offers to set up push notifications. It creates the key and stores it.

## Check

In the app: Settings → Notification settings → **Send a test notification**. The row is there when push is on, in EAS builds only.

| What the app says | What it means |
|---|---|
| Test sent, and it arrives | Everything works |
| Test sent, but nothing comes | Expo has no key for this platform, or the wrong one. [expo.dev/notifications](https://expo.dev/notifications) shows the exact error for a token |
| This phone can't get notifications yet | Permission is off, or the build has no `google-services.json` |
| It's quiet time | Quiet hours or weekend mute are on |
