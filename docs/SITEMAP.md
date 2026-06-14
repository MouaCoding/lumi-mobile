# Lumi Mobile — Site Map

Index of every meaningful file in the Expo / React Native client. Path → one-line purpose. Use this as a first-pass router before grepping. Keep entries terse; deeper detail belongs in [architecture.md](architecture.md) and [FEATURES.md](FEATURES.md).

**Maintenance:** when a file/route is added, renamed, or removed, update this map in the same change. Stale rows are worse than no map.

---

## Routes — [app/](../app/)

File-based via `expo-router`. Groups in `(parens)` are layout-only (no URL segment).

### Root
| Path | Purpose |
|------|---------|
| [app/_layout.tsx](../app/_layout.tsx) | Root stack; mounts `AuthGate`, providers (Query, Notification, Push), splash, theme |
| [app/+not-found.tsx](../app/+not-found.tsx) | 404 screen for unmatched routes |

### (auth) — unauthenticated flow
| Path | Purpose |
|------|---------|
| [app/(auth)/_layout.tsx](../app/(auth)/_layout.tsx) | Auth stack layout |
| [app/(auth)/welcome.tsx](../app/(auth)/welcome.tsx) | Landing screen with sign-in / sign-up CTAs |
| [app/(auth)/sign-in.tsx](../app/(auth)/sign-in.tsx) | Email + OAuth sign-in |
| [app/(auth)/sign-up.tsx](../app/(auth)/sign-up.tsx) | Email + OAuth sign-up |

### (onboarding) — first-run preferences capture
| Path | Purpose |
|------|---------|
| [app/(onboarding)/_layout.tsx](../app/(onboarding)/_layout.tsx) | Onboarding stack layout |
| [app/(onboarding)/topics.tsx](../app/(onboarding)/topics.tsx) | Pick interest categories |
| [app/(onboarding)/tone.tsx](../app/(onboarding)/tone.tsx) | Pick digest writing tone |
| [app/(onboarding)/schedule.tsx](../app/(onboarding)/schedule.tsx) | Pick digest delivery cadence |
| [app/(onboarding)/notifications.tsx](../app/(onboarding)/notifications.tsx) | Request push permission |
| [app/(onboarding)/preview.tsx](../app/(onboarding)/preview.tsx) | Show first generated digest preview |

### (tabs) — main authenticated app
| Path | Purpose |
|------|---------|
| [app/(tabs)/_layout.tsx](../app/(tabs)/_layout.tsx) | Bottom tab bar config |
| [app/(tabs)/index.tsx](../app/(tabs)/index.tsx) | Today's digest feed (Home) |
| [app/(tabs)/chat.tsx](../app/(tabs)/chat.tsx) | AI chat about current digest |
| [app/(tabs)/library.tsx](../app/(tabs)/library.tsx) | Bookmarked / saved stories |
| [app/(tabs)/archive.tsx](../app/(tabs)/archive.tsx) | Past digests browser |
| [app/(tabs)/settings.tsx](../app/(tabs)/settings.tsx) | Settings hub |

### Detail & secondary routes
| Path | Purpose |
|------|---------|
| [app/story/[id].tsx](../app/story/[id].tsx) | Single story detail (citations, reactions, AI chat) |
| [app/notifications/index.tsx](../app/notifications/index.tsx) | Notification center inbox |
| [app/settings/topics.tsx](../app/settings/topics.tsx) | Edit topics (post-onboarding) |
| [app/settings/tone.tsx](../app/settings/tone.tsx) | Edit tone |
| [app/settings/schedule.tsx](../app/settings/schedule.tsx) | Edit schedule |
| [app/settings/notifications.tsx](../app/settings/notifications.tsx) | Notification preferences + quiet hours |

---

## Features — [features/](../features/)

Self-contained vertical slices. Each feature owns its hooks, components, stores, services, types, and tests.

### notifications — [features/notifications/](../features/notifications/)
End-to-end notification system: in-app banners, push (Expo Push), realtime, badges, quiet hours, deep-linking.

**Providers** (wired into root layout)
- [providers/NotificationProvider.tsx](../features/notifications/providers/NotificationProvider.tsx) — in-app banner host
- [providers/PushProvider.tsx](../features/notifications/providers/PushProvider.tsx) — Expo push token registration + handler

**Screens**
- [screens/NotificationCenter.tsx](../features/notifications/screens/NotificationCenter.tsx) — inbox list
- [screens/NotificationSettings.tsx](../features/notifications/screens/NotificationSettings.tsx) — per-channel toggles + quiet hours

**Hooks**
- [hooks/useNotifications.ts](../features/notifications/hooks/useNotifications.ts) — inbox query/mutations
- [hooks/useUnreadNotifications.ts](../features/notifications/hooks/useUnreadNotifications.ts) — unread count
- [hooks/usePushPermissions.ts](../features/notifications/hooks/usePushPermissions.ts) — OS permission state
- [hooks/useNotificationPreferences.ts](../features/notifications/hooks/useNotificationPreferences.ts) — per-channel prefs CRUD
- [hooks/useNotificationNavigation.ts](../features/notifications/hooks/useNotificationNavigation.ts) — deep-link router
- [hooks/useNotificationBadges.ts](../features/notifications/hooks/useNotificationBadges.ts) — app-icon badge sync
- [hooks/useRealtimeNotifications.ts](../features/notifications/hooks/useRealtimeNotifications.ts) — Supabase realtime subscription

**Components**
- [components/InAppNotificationBanner.tsx](../features/notifications/components/InAppNotificationBanner.tsx) — toast banner
- [components/NotificationBell.tsx](../features/notifications/components/NotificationBell.tsx) — header bell + badge
- [components/NotificationBadge.tsx](../features/notifications/components/NotificationBadge.tsx) — numeric badge primitive
- [components/NotificationCard.tsx](../features/notifications/components/NotificationCard.tsx) — inbox row
- [components/DigestNotificationCard.tsx](../features/notifications/components/DigestNotificationCard.tsx) — digest-typed row variant
- [components/NotificationPermissionModal.tsx](../features/notifications/components/NotificationPermissionModal.tsx) — soft-ask permission prompt
- [components/QuietHoursPicker.tsx](../features/notifications/components/QuietHoursPicker.tsx) — time range picker

**Services / utils / store / types**
- [services/notificationService.ts](../features/notifications/services/notificationService.ts) — Supabase CRUD wrapper
- [services/pushService.ts](../features/notifications/services/pushService.ts) — Expo push token lifecycle
- [stores/notificationStore.ts](../features/notifications/stores/notificationStore.ts) — Zustand: unread cache, banner queue
- [utils/quietHours.ts](../features/notifications/utils/quietHours.ts) — quiet-hours suppression logic
- [utils/deepLinking.ts](../features/notifications/utils/deepLinking.ts) — payload → in-app route
- [utils/analytics.ts](../features/notifications/utils/analytics.ts) — notification events
- [types/index.ts](../features/notifications/types/index.ts) — feature types
- [__tests__/](../features/notifications/__tests__/) — jest suites for store, types, quietHours, deepLinking

---

## Shared components — [components/](../components/)

Cross-feature UI. shadcn-style primitives in `components/ui/`.

### Primitives — [components/ui/](../components/ui/)
- [Button.tsx](../components/ui/Button.tsx), [Input.tsx](../components/ui/Input.tsx), [Card.tsx](../components/ui/Card.tsx)
- [Skeleton.tsx](../components/ui/Skeleton.tsx), [ProgressBar.tsx](../components/ui/ProgressBar.tsx)
- [EmptyState.tsx](../components/ui/EmptyState.tsx), [ErrorState.tsx](../components/ui/ErrorState.tsx)
- [SourceBadge.tsx](../components/ui/SourceBadge.tsx) — RSS-source pill
- [TopNavBar.tsx](../components/ui/TopNavBar.tsx) — screen header
- [Paywall.tsx](../components/ui/Paywall.tsx) — premium gate sheet
- [index.ts](../components/ui/index.ts) — barrel exports

### Digest / story
- [StoryCard.tsx](../components/StoryCard.tsx) — feed story tile (tap → `/story/[id]`)
- [DigestSection.tsx](../components/DigestSection.tsx) — feed section header + rail
- [DigestAIChat.tsx](../components/DigestAIChat.tsx) — chat composer over a digest
- [SkeletonCard.tsx](../components/SkeletonCard.tsx) — story-card loading state
- [ActionableTakeaway.tsx](../components/ActionableTakeaway.tsx) — "what to do" block
- [CrossTopicInsight.tsx](../components/CrossTopicInsight.tsx) — cross-section synthesis block
- [EmergingSignalCard.tsx](../components/EmergingSignalCard.tsx) — under-the-radar story block
- [ReactionPicker.tsx](../components/ReactionPicker.tsx) — emoji reaction row
- [CategoryPill.tsx](../components/CategoryPill.tsx) — topic chip

### Onboarding / settings
- [TopicSelector.tsx](../components/TopicSelector.tsx) — multi-select topic grid
- [ToneCard.tsx](../components/ToneCard.tsx) — tone option tile

### App shell
- [AppSplashScreen.tsx](../components/AppSplashScreen.tsx) — first-paint splash
- [LumiAnimation.tsx](../components/LumiAnimation.tsx) — brand loading animation
- [PageLoadingSpinner.tsx](../components/PageLoadingSpinner.tsx) — inline spinner
- [ErrorBoundary.tsx](../components/ErrorBoundary.tsx) — top-level React error catch

---

## Hooks — [hooks/](../hooks/)

Server-data hooks (TanStack Query). Query keys: `['entity', ...params]`.

| Hook | Purpose |
|------|---------|
| [useAuth.ts](../hooks/useAuth.ts) | Supabase session + Stripe entitlement sync |
| [useStories.ts](../hooks/useStories.ts) | Paginated stories list (RLS-filtered) |
| [useDigestStories.ts](../hooks/useDigestStories.ts) | Stories grouped by current digest |
| [useDigests.ts](../hooks/useDigests.ts) | Past digests for archive |
| [useGenerateDigest.ts](../hooks/useGenerateDigest.ts) | Trigger `generate-digest` edge function |
| [useInterestScores.ts](../hooks/useInterestScores.ts) | Read `user_interest_scores` |
| [useTrackInteraction.ts](../hooks/useTrackInteraction.ts) | Write `user_interactions` (taps, dwell, reactions) |
| [useCredits.ts](../hooks/useCredits.ts) | Free-tier credit balance |
| [useSubscription.ts](../hooks/useSubscription.ts) | Stripe subscription state |
| [useThemeColors.ts](../hooks/useThemeColors.ts) | Resolved palette from tokens |
| [__tests__/ranking.test.ts](../hooks/__tests__/ranking.test.ts) | Story ranking unit tests |

---

## Libraries — [lib/](../lib/)

Cross-cutting modules: clients, stores, parsers.

| File | Purpose |
|------|---------|
| [supabase.ts](../lib/supabase.ts) | Supabase client + `SecureStoreAdapter` (chunks values >1900B) |
| [store.ts](../lib/store.ts) | Zustand global state (auth, prefs, premium, bookmarks) |
| [chatStore.ts](../lib/chatStore.ts) | Zustand store for AI chat sessions |
| [query-client.ts](../lib/query-client.ts) | TanStack Query client config (5min staleTime) |
| [stream-chat.ts](../lib/stream-chat.ts) | SSE stream parser for chat-digest-config |
| [digest-config-types.ts](../lib/digest-config-types.ts) | Parser for AI-generated digest config JSON |
| [userPreferences.ts](../lib/userPreferences.ts) | Pref get/set against `profiles` |
| [auth/googleAuth.ts](../lib/auth/googleAuth.ts) | Google OAuth (expo-auth-session) |
| [auth/appleAuth.ts](../lib/auth/appleAuth.ts) | Apple Sign-In |
| [__tests__/](../lib/__tests__/) | Tests for store, credits, userPreferences, digest-config, stream-chat |

---

## Constants — [constants/](../constants/)
- [categories.ts](../constants/categories.ts) — topic list + display metadata
- [tones.ts](../constants/tones.ts) — tone options
- [theme.ts](../constants/theme.ts) — color tokens (mirrors `tailwind.config.js`)

## Types — [types/](../types/)
- [supabase.ts](../types/supabase.ts) — **manual copy** of web app's DB types. Re-copy after schema migration.

## Scripts — [scripts/](../scripts/)
- [e2e-digest.mjs](../scripts/e2e-digest.mjs) — end-to-end digest pipeline check
- [generate-assets.js](../scripts/generate-assets.js) — produces app icons/splashes
- [patch-css-interop.js](../scripts/patch-css-interop.js) — postinstall NativeWind patch

## Mocks — [__mocks__/](../__mocks__/)
- [expo-secure-store.ts](../__mocks__/expo-secure-store.ts)
- [@react-native-async-storage/async-storage.ts](../__mocks__/@react-native-async-storage/async-storage.ts)

## Config (root)
- [app.config.ts](../app.config.ts) — Expo dynamic config; reads `EXPO_PUBLIC_*` env
- [app.json](../app.json) — Expo static config
- [babel.config.js](../babel.config.js), [metro.config.js](../metro.config.js), [tailwind.config.js](../tailwind.config.js)
- [eslint.config.js](../eslint.config.js) (flat), [tsconfig.json](../tsconfig.json) (strict)
- [global.css](../global.css) — Tailwind base layer

## .claude — agent assets
- [.claude/skills/](../.claude/skills/) — invokable skills (see [.claude/skills/README.md](../.claude/skills/README.md))
- [.claude/agents/](../.claude/agents/) — subagent profiles (see [.claude/agents/README.md](../.claude/agents/README.md))
- [.claude/commands/](../.claude/commands/) — slash commands: `/plan`, `/review`, `/ship`
- [.claude/settings.json](../.claude/settings.json) — project Claude Code config

## Docs — [docs/](.)
- [architecture.md](architecture.md), [FEATURES.md](FEATURES.md), [DIGEST_CONTENT_PHILOSOPHY.md](DIGEST_CONTENT_PHILOSOPHY.md)
- [PRD.md](PRD.md) — product requirements (mirror of `../lumi-news-digest/docs/PRD.md`)
- [PAYMENT_ENTITLEMENT.md](PAYMENT_ENTITLEMENT.md) — tier matrix, enforcement contract, gap list
- [RFCs/](RFCs/) — all 10 RFCs (auth, pagination, chat persistence, security, Stripe, errors, tests, performance)
- [adr/](adr/) — architecture decision records
- [security/PRODUCTION_READINESS_REDTEAM_ASSESSMENT.md](security/PRODUCTION_READINESS_REDTEAM_ASSESSMENT.md) — red-team audit + production readiness scorecard & go/no-go
- [runbooks/pre-launch-playbook.md](runbooks/pre-launch-playbook.md) — execution steps for the 4 remaining launch conditions (RLS, Sentry, Stripe webhook, IAP, beta)
- [runbooks/MANUAL-LAUNCH-STEPS.md](runbooks/MANUAL-LAUNCH-STEPS.md) — ordered npm/npx manual checklist for the operator (commit, Supabase/Sentry/Stripe/IAP/EAS config, device QA, beta, submit)
- [session-log.md](session-log.md), [implementation-prompt-template.md](implementation-prompt-template.md)
