# RFC-010: Performance & Reliability Hardening

**ID:** RFC-010  
**Title:** Performance & Reliability Hardening  
**Priority:** Should Have  
**Complexity:** Medium  
**Features:** F069, F070, F071, F072  
**Predecessors:** RFC-009  
**Successors:** None (final RFC)

---

## Summary

This RFC addresses four reliability issues identified in the codebase: a race condition in `useAuth` that causes duplicate Stripe API calls, subscription check results that are re-fetched on every auth state change, push token registration failures that are silent, and realtime notification subscriptions that don't reconnect after network changes.

---

## F069 — useAuth Race Condition Fix

### Problem

`hooks/useAuth.ts` calls both `supabase.auth.getSession()` and sets up `supabase.auth.onAuthStateChange()`. On cold start, both can fire nearly simultaneously, causing `syncUserData()` to be called twice — resulting in two calls to the Stripe `check-subscription` edge function and two DB fetches.

### Solution: Promise-Based Mutex

```typescript
// hooks/useAuth.ts
const syncLockRef = useRef<Promise<void>>(Promise.resolve());

function enqueuedSyncUserData(session: Session) {
  syncLockRef.current = syncLockRef.current
    .catch(() => {})           // Swallow errors so the chain doesn't break
    .then(() => syncUserData(session));
}
```

Replace all direct calls to `syncUserData(session)` with `enqueuedSyncUserData(session)`. This ensures syncs are serialized — if two fire simultaneously, the second waits for the first to complete.

### Additional Guard: Skip if userId Already Set

```typescript
async function syncUserData(session: Session) {
  const currentUserId = useAppStore.getState().userId;
  if (currentUserId === session.user.id && useAppStore.getState().isAuthInitialized) {
    return;  // Already synced for this user in this session
  }
  // ... existing sync logic
}
```

This short-circuits the second call when the user hasn't changed.

---

## F070 — Subscription Check Caching

### Problem

`check-subscription` hits the Stripe API on every `SIGNED_IN` and `INITIAL_SESSION` auth state change event. With the race condition above, this is called twice on every cold start. Even after fixing the race, it's called once per cold start — which is an unnecessary Stripe API call when the subscription hasn't changed.

### Solution: TTL Cache in Zustand

```typescript
// lib/store.ts additions
interface AppState {
  // ... existing state
  subscriptionLastCheckedAt: number | null;  // Unix ms
}

// Initial state
subscriptionLastCheckedAt: null,

// Action
setSubscriptionLastCheckedAt: (ts: number) => set({ subscriptionLastCheckedAt: ts }),
```

In `useAuth.ts`'s `syncUserData`:

```typescript
const SUBSCRIPTION_CACHE_TTL_MS = 5 * 60 * 1000;  // 5 minutes

const { subscriptionLastCheckedAt } = useAppStore.getState();
const now = Date.now();

const shouldRefreshSubscription = 
  !subscriptionLastCheckedAt || 
  (now - subscriptionLastCheckedAt) > SUBSCRIPTION_CACHE_TTL_MS;

if (shouldRefreshSubscription) {
  await checkAndSyncSubscription(session);
  useAppStore.getState().setSubscriptionLastCheckedAt(now);
}
```

Cache is invalidated automatically on successful payment (call `setSubscriptionLastCheckedAt(0)` after PaymentSheet success in `useSubscription.ts`).

---

## F071 — Push Token Registration Hardening

### Problem

`pushService.ts` calls `Notifications.getExpoPushTokenAsync()`, which can hang indefinitely on some Android devices when SecureStore times out. The current 3-second timeout returns `null`, silently preventing push registration.

### Solution: Retry with Exponential Backoff + Failure Telemetry

```typescript
// features/notifications/pushService.ts
const MAX_RETRIES = 3;
const INITIAL_DELAY_MS = 1000;

async function registerForPushNotificationsWithRetry(): Promise<string | null> {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const { status } = await Notifications.getPermissionsAsync();
      if (status !== 'granted') {
        const { status: newStatus } = await Notifications.requestPermissionsAsync();
        if (newStatus !== 'granted') return null;
      }

      // Android: ensure notification channel exists before requesting token
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Default',
          importance: Notifications.AndroidImportance.MAX,
        });
      }

      const token = await Promise.race([
        Notifications.getExpoPushTokenAsync({ projectId: Constants.expoConfig?.extra?.eas?.projectId }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Token registration timeout')), 8000)),
      ]);
      
      return token.data;
    } catch (err) {
      const isLastAttempt = attempt === MAX_RETRIES - 1;
      if (isLastAttempt) {
        // Track failure without blocking
        trackInteraction({ type: 'push_token_registration_failed', metadata: { error: err.message, attempt } });
        return null;
      }
      // Exponential backoff: 1s, 2s, 4s
      await new Promise(resolve => setTimeout(resolve, INITIAL_DELAY_MS * Math.pow(2, attempt)));
    }
  }
  return null;
}
```

---

## F072 — Realtime Subscription Reconnect

### Problem

`useRealtimeNotifications.ts` subscribes to a Supabase realtime channel. If the device switches networks (WiFi → cellular), the WebSocket connection drops silently and no new notifications are received.

### Solution: NetInfo Listener + Reconnect

```typescript
// features/notifications/hooks/useRealtimeNotifications.ts
import NetInfo from '@react-native-community/netinfo';
import { supabase } from '@/lib/supabase';

export function useRealtimeNotifications(userId: string) {
  const channelRef = useRef<RealtimeChannel | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { refetchUnreadCount } = useNotificationStore();

  function subscribe() {
    channelRef.current?.unsubscribe();
    channelRef.current = supabase
      .channel(`notifications:${userId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, (payload) => {
        refetchUnreadCount();
        // Queue in-app banner
      })
      .subscribe();
  }

  useEffect(() => {
    if (!userId) return;
    subscribe();

    const unsubscribeNetInfo = NetInfo.addEventListener((state) => {
      if (state.isConnected && state.isInternetReachable) {
        // Debounce reconnect to avoid thrashing on network handoff
        clearTimeout(reconnectTimerRef.current!);
        reconnectTimerRef.current = setTimeout(() => {
          subscribe();
          refetchUnreadCount();  // Catch up on missed notifications
        }, 2000);
      }
    });

    return () => {
      channelRef.current?.unsubscribe();
      unsubscribeNetInfo();
      clearTimeout(reconnectTimerRef.current!);
    };
  }, [userId]);
}
```

### Required Dependency

`@react-native-community/netinfo` — check if already installed (it's a common Expo transitive dep).

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Modify | `hooks/useAuth.ts` | Promise mutex + early return guard |
| Modify | `lib/store.ts` | Add `subscriptionLastCheckedAt` state |
| Modify | `hooks/useAuth.ts` | Subscription TTL cache check |
| Modify | `hooks/useSubscription.ts` | Invalidate cache on payment success |
| Modify | `features/notifications/pushService.ts` | Retry with backoff + failure tracking |
| Modify | `features/notifications/hooks/useRealtimeNotifications.ts` | NetInfo reconnect |
| Possibly modify | `package.json` | Add `@react-native-community/netinfo` if missing |

---

## Acceptance Criteria

- [ ] Cold start calls `check-subscription` exactly once (not twice)
- [ ] Second cold start within 5 minutes skips `check-subscription` entirely
- [ ] `check-subscription` is called after successful PaymentSheet payment (cache invalidated)
- [ ] Push token registration retries up to 3 times on failure
- [ ] Push token registration failure is tracked via `trackInteraction`
- [ ] Switching from WiFi to cellular and back reconnects the realtime channel within 5 seconds
- [ ] Unread notification count is re-fetched on realtime reconnect
- [ ] No duplicate `syncUserData` calls visible in `console.log` on cold start

---

## Testing the Race Condition Fix

Add temporary logging to verify:

```typescript
console.log('[useAuth] syncUserData called for user:', session.user.id, 'at', Date.now());
```

On cold start, this should appear exactly once. Remove logs before committing.

---

## Dependencies Added

`@react-native-community/netinfo` (if not already in dependencies)
