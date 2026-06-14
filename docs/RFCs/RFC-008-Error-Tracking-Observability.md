# RFC-008: Error Tracking & Observability

**ID:** RFC-008  
**Title:** Error Tracking & Observability (Sentry + Error Boundaries)  
**Priority:** Could Have  
**Complexity:** Medium  
**Features:** F067, F068  
**Predecessors:** RFC-007  
**Successors:** RFC-009

---

## Summary

The app currently logs errors only via `console.error`. Production crashes are invisible, making it impossible to identify and fix bugs affecting real users. This RFC integrates Sentry for React Native, adds error boundaries at the root and screen levels, and ensures all unhandled errors are captured with user context (without PII).

---

## Architecture

```
Unhandled JS error
  → Sentry.captureException()
    → Sentry cloud (https://sentry.io)
      → Alert / notification to team

Component render error
  → ErrorBoundary catches
    → Renders fallback UI
      → Reports to Sentry

Handled error (catch block)
  → Sentry.captureException(err, { level: 'warning' })
```

---

## Technical Approach

### Dependencies

```bash
npx expo install @sentry/react-native sentry-expo
```

Or with npx:
```bash
npx expo install @sentry/react-native
```

`sentry-expo` provides the Expo-specific config plugin that handles native setup, source map upload, and build ID injection.

### Initialization in Root Layout

```typescript
// app/_layout.tsx additions
import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: __DEV__ ? 'development' : 'production',
  enableAutoSessionTracking: true,
  tracesSampleRate: __DEV__ ? 1.0 : 0.1,
  beforeSend(event) {
    // Strip any PII fields that might leak into Sentry
    if (event.user) {
      delete event.user.email;
      delete event.user.username;
      delete event.user.ip_address;
    }
    return event;
  },
});

// Wrap the root export for automatic error capture
export default Sentry.wrap(RootLayout);
```

### Attach User Context on Login

In `useAuth.ts`, after `syncUserData`:

```typescript
Sentry.setUser({ id: userId });  // Only non-PII identifier
```

On sign-out:
```typescript
Sentry.setUser(null);
```

### Root Error Boundary

```tsx
// components/ErrorBoundary.tsx
import React from 'react';
import * as Sentry from '@sentry/react-native';
import { View, Text, Pressable } from 'react-native';

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorId?: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const errorId = Sentry.captureException(error, {
      extra: { componentStack: info.componentStack },
    });
    this.setState({ errorId });
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <View className="flex-1 items-center justify-center p-8 bg-background">
          <Text className="text-xl font-semibold text-foreground mb-2">
            Something went wrong
          </Text>
          <Text className="text-muted-foreground text-center mb-6">
            Lumi encountered an unexpected error. Please restart the app.
          </Text>
          <Pressable
            className="bg-primary px-6 py-3 rounded-xl active:opacity-80"
            onPress={() => this.setState({ hasError: false })}
          >
            <Text className="text-white font-medium">Try again</Text>
          </Pressable>
          {this.state.errorId && (
            <Text className="text-xs text-muted-foreground mt-4">
              Error ID: {this.state.errorId}
            </Text>
          )}
        </View>
      );
    }
    return this.props.children;
  }
}
```

### Screen-Level Error Boundaries

Wrap the three highest-risk screens with `<ErrorBoundary>` with a lighter fallback:

```tsx
// In app/(tabs)/index.tsx, chat.tsx, and story/[id].tsx:
<ErrorBoundary fallback={<ScreenErrorFallback onRetry={() => router.replace('/')} />}>
  {/* existing screen content */}
</ErrorBoundary>
```

`ScreenErrorFallback` shows a simpler inline error with a "Return to feed" button.

### Expo Plugin Configuration

```typescript
// app.config.ts additions
plugins: [
  // ... existing plugins
  [
    '@sentry/react-native/expo',
    {
      organization: 'lumi',
      project: 'lumi-mobile',
      // authToken: set via SENTRY_AUTH_TOKEN env var in CI
    },
  ],
],
```

---

## Environment Variables

```bash
# .env.example additions
EXPO_PUBLIC_SENTRY_DSN=https://xxx@yyy.ingest.sentry.io/zzz
SENTRY_AUTH_TOKEN=      # CI only — for source map uploads during EAS Build
SENTRY_ORG=lumi
SENTRY_PROJECT=lumi-mobile
```

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Modify | `app/_layout.tsx` | Initialize Sentry, wrap export |
| Modify | `app.config.ts` | Add Sentry plugin |
| Create | `components/ErrorBoundary.tsx` | Reusable class component |
| Modify | `app/(tabs)/index.tsx` | Wrap with ErrorBoundary |
| Modify | `app/(tabs)/chat.tsx` | Wrap with ErrorBoundary |
| Modify | `app/story/[id].tsx` | Wrap with ErrorBoundary |
| Modify | `hooks/useAuth.ts` | Set/clear Sentry user context |
| Modify | `.env.example` | Document Sentry env vars |
| Modify | `package.json` | Add @sentry/react-native |

---

## Acceptance Criteria

- [ ] Unhandled JS exceptions captured in Sentry (visible in Sentry dashboard)
- [ ] Root `ErrorBoundary` shows fallback UI instead of white screen on crash
- [ ] Feed, chat, and story detail screens have individual `ErrorBoundary` wrappers
- [ ] User ID (not email) attached to Sentry events when logged in
- [ ] Sentry events in `development` environment do not appear in `production` alerts
- [ ] `beforeSend` hook strips email and IP from all events
- [ ] `tracesSampleRate` is 0.1 (10%) in production to control costs
- [ ] Error boundary "Try again" button dismisses error and re-renders children

---

## Edge Cases

- **Sentry DSN not set:** `Sentry.init` with no DSN is a no-op — errors are not tracked but app doesn't crash
- **Error inside ErrorBoundary fallback:** Falls back to native crash (acceptable; can't catch infinitely)
- **React Query errors:** These surface as query errors, not thrown exceptions — already handled by `isError` states; optionally add `onError` callback to QueryClient that calls `Sentry.captureException`

---

## Privacy Considerations

- `EXPO_PUBLIC_SENTRY_DSN` is client-visible (same as Sentry's documented approach)
- The `beforeSend` hook ensures email, IP, and username are never sent
- User ID (UUID) is sent to Sentry — this is non-PII and required for error correlation
- In-app content (story text, chat messages) must NOT appear in Sentry breadcrumbs — review default breadcrumb configuration

---

## Dependencies Added

```
@sentry/react-native  (version compatible with Expo 54)
```
