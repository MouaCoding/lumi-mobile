# RFC-002: OAuth Social Authentication

**ID:** RFC-002  
**Title:** OAuth Social Authentication (Google + Apple)  
**Priority:** Should Have  
**Complexity:** Medium  
**Features:** F007, F008  
**Predecessors:** RFC-001 (requires `scheme` in app.config.ts for deep-link callback)  
**Successors:** RFC-003

---

## Summary

The welcome screen currently offers only email/password authentication. This RFC adds Google OAuth for all platforms and Apple Sign-In for iOS, using `expo-auth-session` and `expo-apple-authentication` respectively. Both flows delegate token exchange to Supabase Auth's OAuth provider, ensuring the same session model and RLS policies apply regardless of login method.

Apple Sign-In is required by App Store guidelines whenever any third-party social login is offered on iOS.

---

## Architecture

```
User taps "Continue with Google"
  → expo-auth-session opens in-app browser
    → Google OAuth consent screen
      → redirects to app via scheme://auth callback
        → Supabase signInWithOAuth token exchange
          → session stored in SecureStoreAdapter
            → AuthGate redirects (onboarding or feed)

User taps "Sign in with Apple" (iOS only)
  → expo-apple-authentication native ASAuthorizationController
    → Apple identity token returned
      → Supabase signInWithIdToken({ provider: 'apple', token })
        → session stored
          → AuthGate redirects
```

---

## Technical Approach

### Dependencies to Add

```json
"expo-auth-session": "~6.0.0",
"expo-web-browser": "~14.0.0",
"expo-apple-authentication": "~7.0.0"
```

Note: `expo-web-browser` is also needed by RFC-003 (External Source Link). Installing here makes it available to both.

### Google OAuth Flow

```typescript
// lib/auth/googleAuth.ts
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri, useAuthRequest } from 'expo-auth-session';
import { supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export async function signInWithGoogle() {
  const redirectUri = makeRedirectUri({ scheme: 'lumi', path: 'auth/callback' });
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: redirectUri,
      skipBrowserRedirect: true,
    },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUri);
  if (result.type === 'success') {
    const url = new URL(result.url);
    const code = url.searchParams.get('code');
    if (code) {
      await supabase.auth.exchangeCodeForSession(code);
    }
  }
}
```

### Apple Sign-In Flow (iOS only)

```typescript
// lib/auth/appleAuth.ts
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '@/lib/supabase';

export async function signInWithApple() {
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });
  const { identityToken, fullName } = credential;
  if (!identityToken) throw new Error('No identity token returned from Apple');
  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: identityToken,
  });
  if (error) throw error;
  // Apple only returns fullName on first sign-in; persist if present
  if (fullName?.givenName) {
    const displayName = `${fullName.givenName} ${fullName.familyName ?? ''}`.trim();
    await supabase.from('profiles').upsert({ id: data.user?.id, display_name: displayName });
  }
}
```

### Welcome Screen Changes

Add social login buttons below the existing "Get started" and "Sign in" CTAs. Layout (top to bottom):
1. Apple Sign-In button (iOS only, `AppleAuthentication.AppleAuthenticationButton`)
2. Google button (Pressable with Google branded style)
3. Divider: `── or ──`
4. Existing email CTAs

Apple button must use the system-provided `AppleAuthenticationButton` component to comply with Apple HIG (cannot be a custom styled button).

### Required Supabase Configuration

1. Enable Google provider in Supabase dashboard → Auth → Providers → Google
   - Add `CLIENT_ID` and `CLIENT_SECRET` from Google Cloud Console
   - Authorized redirect URI: `https://<supabase-project>.supabase.co/auth/v1/callback`
   - Add `lumi://auth/callback` as authorized redirect for mobile deep link

2. Enable Apple provider in Supabase dashboard → Auth → Providers → Apple
   - Requires Apple Developer account: Team ID, Service ID, Key ID, private key

3. Android requires SHA-1 certificate fingerprint registered in Google Console for deep-link OAuth

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Create | `lib/auth/googleAuth.ts` | Google OAuth helper |
| Create | `lib/auth/appleAuth.ts` | Apple Sign-In helper |
| Modify | `app/(auth)/welcome.tsx` | Add social login buttons |
| Modify | `app.config.ts` | Add `expo-apple-authentication` plugin |
| Modify | `package.json` | Add 3 dependencies |

---

## UI Specifications

### Google Button
```
┌─────────────────────────────────────────┐
│  [G logo]  Continue with Google         │
└─────────────────────────────────────────┘
```
- Background: white `#ffffff`
- Border: `#e5e7eb` 1px
- Border radius: 12px
- Text: `#374151` 16px medium weight
- Google "G" logo: 20×20 (use SVG inline or bundled asset)
- Haptic on press: `ImpactFeedbackStyle.Light`

### Apple Button
- Use `AppleAuthentication.AppleAuthenticationButton`
- Style: `AppleAuthenticationButtonStyle.BLACK`
- Type: `AppleAuthenticationButtonType.CONTINUE`
- Corner radius: 12
- Height: 52px (match Google button)

---

## Error Handling

| Error | User-facing message | Action |
|-------|---------------------|--------|
| User cancelled browser/Apple dialog | Silent (no toast) | Reset loading state |
| Network error | "Connection failed. Please try again." | Alert |
| Supabase auth error | "Sign in failed. Please try a different method." | Alert |
| Apple not available (simulator) | Hide Apple button (`AppleAuthentication.isAvailableAsync()`) | — |

---

## Acceptance Criteria

- [ ] "Continue with Google" button visible on welcome screen on all platforms
- [ ] "Sign in with Apple" button visible on iOS only (hidden on Android/web)
- [ ] Google flow: tapping opens in-app browser, completing sign-in creates/logs in user
- [ ] Apple flow: tapping shows native Apple credential sheet, completing creates/logs in user
- [ ] New OAuth users enter onboarding flow (AuthGate handles this correctly already)
- [ ] Returning OAuth users go directly to feed
- [ ] Cancelling either flow returns to welcome screen with no error shown
- [ ] Full name captured from Apple on first sign-in and saved to `profiles.display_name`

---

## Security Considerations

- Never store `identityToken` or Google authorization codes in Supabase DB or Zustand
- The code-for-session exchange must happen on-device (not via a server proxy)
- `makeRedirectUri` must use the `scheme` from `app.config.ts` — hardcoding here breaks in EAS builds
- On Android, verify `google-services.json` includes the correct SHA-1 for the signing certificate of each EAS build profile

---

## Dependencies Added

```
expo-auth-session ~6.0.0
expo-web-browser ~14.0.0  (also used in RFC-003)
expo-apple-authentication ~7.0.0
```
