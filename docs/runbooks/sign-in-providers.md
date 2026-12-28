# Google, Facebook and Apple sign-in, two-step verification and forgotten passwords

**When to run:** switching a sign-in provider on, or its key expires.
**Pre-reqs:** owner access to the Supabase project (`artjvjteengcypxngkgw`) and an account with each provider.
**Estimated time:** 15 minutes each for Google and Facebook, 30 for Apple

The app asks Supabase which providers are on and shows a button for each. Switching one on or off needs no new build, as long as the phone has one made after 2026-12-28.

## First, once

In the Supabase dashboard:

1. Authentication → URL Configuration → Redirect URLs: add `lumi://auth/callback` and `lumi://new-password`. For the web version, add its address twice, with `/auth/callback` and `/new-password` at the end.
2. On the same page, change the **Site URL** if it still says `http://localhost:3000`. The link in a "Confirm email" message ends there, so it needs a page that exists.
3. Authentication → Emails → SMTP Settings: set up your own mail service. The built-in one only sends to members of your Supabase team, so nobody else gets a confirmation or a password reset.
4. Authentication → Sign In / Providers → Email: switch on **Confirm email**. Supabase joins accounts that share an email address, so an address has to be proven before a provider can be added to it. New users then have to open a link in an email before their first sign-in.

Each provider asks where to send people back to. It's the same address for all three:

```
https://artjvjteengcypxngkgw.supabase.co/auth/v1/callback
```

## Google

1. In [console.cloud.google.com](https://console.cloud.google.com), open Google Auth Platform and fill in the app's name and email. Choose **External**, then publish it: until then only test users can sign in.
2. Clients → Create client → **Web application**. Web is right for the phone apps too, because the sign-in runs in a browser. Add the address above under Authorized redirect URIs.
3. Copy the client ID and secret into Supabase → Sign In / Providers → Google, and switch it on.

## Facebook

1. In [developers.facebook.com](https://developers.facebook.com), create an app and add the use case for logging in with Facebook.
2. In its permissions, add `email`. Lumi can't make an account without an address.
3. In the login settings, add the address above under Valid OAuth Redirect URIs.
4. Copy the App ID and secret (App settings → Basic) into Supabase → Sign In / Providers → Facebook, and switch it on.
5. Add the privacy policy and the data deletion address, then set the app to **Live**. Until then only people with a role in the Facebook app can sign in.

## Apple

Needs the paid Apple Developer account. Apple requires this button in an iPhone app that offers Google or Facebook.

1. In Certificates, Identifiers & Profiles, open the App ID `com.lumi.app` and switch on **Sign In with Apple**.
2. For Android and the web, create a Services ID (for example `com.lumi.app.signin`). Switch on Sign In with Apple for it, with the domain `artjvjteengcypxngkgw.supabase.co` and the address above.
3. Create a key with Sign In with Apple and download the `.p8` file. Supabase's [Apple page](https://supabase.com/docs/guides/auth/social-login/auth-apple) has a form that turns it into the secret.
4. In Supabase → Sign In / Providers → Apple, enter both IDs as client IDs with the Services ID first, separated by a comma, then the secret. Switch it on.

The secret stops working after six months. Put the date in a calendar: Android and web sign-ins fail without a new one, iPhones keep working.

## Two-step verification

People who sign up with an email address can switch it on in Settings → Two-step verification. They sign in with their password and a code from an authenticator app. It works without any set-up: Supabase has it on by default (Authentication → Multi-Factor).

Switching it on signs the user out on their other devices.

**Someone lost their phone and their key.** Check that they own the account. Then open them under Authentication → Users and choose **Remove MFA factors**. Their password works on its own again.

**The database rule.** [Supabase's guide](https://supabase.com/docs/guides/auth/auth-mfa/totp) has a rule that checks for the code in the database too. Add it once people have an app version that asks for the code.

## Forgotten passwords

"Forgot password?" on the sign-in screen sends an email. Its link opens the app, which asks for a new password. It needs steps 1 and 3 under "First, once", and an app build made after 2026-12-28.

The link works once, for an hour by default, on a phone that has the app. Someone with two-step verification enters their code before they can choose a password.

## Check

1. Open the welcome screen. The button is there.
2. Sign in with a new account: onboarding opens. Sign out and in again: the feed opens.
3. Ask for a password reset with an address outside your Supabase team. Open the link on the phone: the app asks for a new password.

| What you see | What it means |
|---|---|
| No button | The provider is off in Supabase, or the phone is offline |
| The browser stays open on a web page | `lumi://auth/callback` isn't in the redirect list |
| No reset email | Supabase still uses its built-in mail service. Authentication → Logs has the reason |
| The reset link opens a web page | `lumi://new-password` isn't in the redirect list |
| "didn't work" right away | Wrong secret, or a wrong callback address. Authentication → Logs has the reason |
| "didn't share your email address" | The user unticked it, or the Facebook app lacks the `email` permission |
