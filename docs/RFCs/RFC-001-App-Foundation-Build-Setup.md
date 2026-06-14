# RFC-001: App Foundation & Build Setup

**ID:** RFC-001  
**Title:** App Foundation & Build Setup  
**Priority:** Critical (Build Blocker)  
**Complexity:** Low  
**Features:** F002, F003  
**Predecessors:** None  
**Successors:** RFC-002

---

## Summary

The app cannot be built for iOS or Android because the `assets/` directory is missing — `app.json` references icon, splash, and notification icon files that do not exist. Additionally, the Stripe publishable key is hardcoded as a placeholder (`pk_test_51Qxxx…`) in `app/_layout.tsx`, which prevents testing the payment flow and is an insecure pattern.

This RFC resolves both blockers: creating the required image assets and migrating the Stripe key to an environment variable via a dynamic `app.config.ts`.

---

## Features Addressed

### F002 — Image & Splash Assets
The following assets must exist at the specified paths:

| Asset | Path | Dimensions | Notes |
|-------|------|------------|-------|
| App Icon | `assets/icon.png` | 1024×1024 | No alpha channel (iOS) |
| Adaptive Icon | `assets/adaptive-icon.png` | 1024×1024 | Android foreground |
| Splash Icon | `assets/splash-icon.png` | 200×200+ | Centered on splash screen |
| Notification Icon | `assets/notification-icon.png` | 96×96 | White on transparent |

Brand colors: primary teal `#0f3438`, accent copper `#c47c3a`, background cream `#faf7f4`.

### F003 — Stripe Publishable Key via Environment Variable
Move the Stripe key from a hardcoded constant in `app/_layout.tsx` to an environment variable loaded in `app.config.ts`.

---

## Technical Approach

### 1. Dynamic App Config (`app.config.ts`)

Replace `app.json` with `app.config.ts` (Expo supports both; `app.config.ts` takes precedence). The dynamic config reads environment variables at build time.

```typescript
// app.config.ts
import { ExpoConfig, ConfigContext } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Lumi',
  slug: 'lumi',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  scheme: 'lumi',
  userInterfaceStyle: 'automatic',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#faf7f4',
  },
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.lumi.app',
    infoPlist: {
      NSCameraUsageDescription: 'Lumi does not use the camera.',
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#faf7f4',
    },
    package: 'com.lumi.app',
    googleServicesFile: './google-services.json',
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png',
        color: '#0f3438',
      },
    ],
    [
      '@stripe/stripe-react-native',
      {
        merchantIdentifier: 'merchant.com.lumi.app',
        enableGooglePay: false,
      },
    ],
  ],
  extra: {
    stripePublishableKey: process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    eas: { projectId: process.env.EAS_PROJECT_ID },
  },
});
```

### 2. Read Stripe Key in Layout

```typescript
// app/_layout.tsx — replace hardcoded key
import Constants from 'expo-constants';
const stripeKey = Constants.expoConfig?.extra?.stripePublishableKey ?? '';
```

### 3. Asset Generation

Create placeholder PNG assets using a script or design tool:
- `scripts/generate-assets.ts` — programmatic asset generation using `canvas` or `jimp`
- Alternatively: manually design in Figma/Sketch and export at correct dimensions

The Lumi orb design (circular gradient: teal center → copper edge) should be used for icon assets.

### 4. Environment File

Create `.env.example` documenting required variables:

```bash
# .env.example
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
EAS_PROJECT_ID=your-eas-project-id
```

Actual `.env` is gitignored. Developers copy from `.env.example`.

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Create | `app.config.ts` | Replaces app.json dynamic config |
| Keep | `app.json` | Minimal static fallback (name/slug only) |
| Create | `assets/icon.png` | 1024×1024 Lumi icon |
| Create | `assets/adaptive-icon.png` | 1024×1024 Android adaptive |
| Create | `assets/splash-icon.png` | 200×200 splash center |
| Create | `assets/notification-icon.png` | 96×96 white on transparent |
| Modify | `app/_layout.tsx` | Replace hardcoded Stripe key |
| Create | `.env.example` | Documents env vars |
| Modify | `.gitignore` | Ensure `.env` is ignored |

---

## Acceptance Criteria

- [ ] `npx expo start` launches without asset-related warnings
- [ ] iOS simulator build succeeds (no missing asset errors)
- [ ] Android emulator build succeeds
- [ ] Stripe `StripeProvider` initializes with key from `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY`
- [ ] `app.config.ts` passes `expo-doctor` validation
- [ ] `.env` is in `.gitignore`; `.env.example` documents all variables

---

## Edge Cases

- If `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` is not set, Stripe provider receives empty string — PaymentSheet will fail with a descriptive Stripe error (acceptable for development, not for production)
- EAS build profiles should set env vars via `eas.json` secrets or build environment, not committed `.env`
- `app.json` may conflict with `app.config.ts` if both define `extra` — ensure `app.json` does not contain an `extra` key

---

## Dependencies Added

None — `expo-constants` is already a transitive dependency of Expo SDK.

---

## Security Considerations

- `EXPO_PUBLIC_*` prefix means the key is bundled into the client (intentional — Stripe publishable key is designed to be public)
- Service-role keys and Stripe secret keys must NEVER use `EXPO_PUBLIC_*` prefix
- Review `.gitignore` to confirm `*.env`, `.env.local`, `.env.production` are all excluded
