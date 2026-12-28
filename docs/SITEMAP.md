# Lumi Mobile — Site Map

Index of every meaningful file in the Expo / React Native client. Path → one-line purpose. Use this as a first-pass router before grepping. Keep entries terse; deeper detail belongs in [architecture.md](architecture.md) and [FEATURES.md](FEATURES.md).

**Maintenance:** when a file/route is added, renamed, or removed, update this map in the same change. Stale rows are worse than no map.

---

## Routes — [app/](../app/)

File-based via `expo-router`. Groups in `(parens)` are layout-only (no URL segment).

### Root
| Path | Purpose |
|------|---------|
| [app/_layout.tsx](../app/_layout.tsx) | Root stack; mounts `AuthGate`, providers (Query, Notification, Push, RevenueCat), splash, theme |
| [app/+not-found.tsx](../app/+not-found.tsx) | 404 screen for unmatched routes |
| [app/+native-intent.ts](../app/+native-intent.ts) | Keeps the router away from links something else opens: the end of a browser sign-in, and a password reset |

### (auth) — unauthenticated flow
| Path | Purpose |
|------|---------|
| [app/(auth)/_layout.tsx](../app/(auth)/_layout.tsx) | Auth stack layout |
| [app/(auth)/welcome.tsx](../app/(auth)/welcome.tsx) | Landing screen with sign-in / sign-up CTAs |
| [app/(auth)/sign-in.tsx](../app/(auth)/sign-in.tsx) | Email + OAuth sign-in |
| [app/(auth)/sign-up.tsx](../app/(auth)/sign-up.tsx) | Email + OAuth sign-up |
| [app/(auth)/verify-code.tsx](../app/(auth)/verify-code.tsx) | Second step of signing in: the code from an authenticator app |
| [app/(auth)/new-password.tsx](../app/(auth)/new-password.tsx) | Choose a new password, after opening the link in a reset email |

### (onboarding) — first-run preferences capture
| Path | Purpose |
|------|---------|
| [app/(onboarding)/_layout.tsx](../app/(onboarding)/_layout.tsx) | Onboarding stack layout |
| [app/(onboarding)/topics.tsx](../app/(onboarding)/topics.tsx) | Pick interest categories |
| [app/(onboarding)/tone.tsx](../app/(onboarding)/tone.tsx) | Pick digest writing tone |
| [app/(onboarding)/schedule.tsx](../app/(onboarding)/schedule.tsx) | Pick digest cadence, time and channels; completes onboarding |

### (tabs) — main authenticated app
| Path | Purpose |
|------|---------|
| [app/(tabs)/_layout.tsx](../app/(tabs)/_layout.tsx) | Bottom tab bar config |
| [app/(tabs)/index.tsx](../app/(tabs)/index.tsx) | Today's digest feed (Home) — standard + Bites modes |
| [app/(tabs)/chat.tsx](../app/(tabs)/chat.tsx) | AI chat about current digest |
| [app/(tabs)/library.tsx](../app/(tabs)/library.tsx) | Bookmarked / saved stories |
| [app/(tabs)/archive.tsx](../app/(tabs)/archive.tsx) | Past digests browser |
| [app/(tabs)/settings.tsx](../app/(tabs)/settings.tsx) | Settings hub (subscription, topics, tone, schedule, channels, account) |

### Detail & secondary routes
| Path | Purpose |
|------|---------|
| [app/story/[id].tsx](../app/story/[id].tsx) | Single story detail (citations, reactions, summary blocks) |
| [app/digest/[id].tsx](../app/digest/[id].tsx) | Past-digest detail (reached from Archive / notifications) |
| [app/notifications/index.tsx](../app/notifications/index.tsx) | Notification center inbox |
| [app/settings/notifications.tsx](../app/settings/notifications.tsx) | Notification preferences + quiet hours |
| [app/settings/two-step.tsx](../app/settings/two-step.tsx) | Two-step verification: set up, turn off |

Note: `app/settings/topics.tsx`, `tone.tsx`, `schedule.tsx` were removed (2026-07) — they duplicated the settings hub's inline editors and had drifted (different free-tier topic caps). All topic/tone/schedule editing now lives inline in `app/(tabs)/settings.tsx`.

---

## Features — [features/](../features/)

Self-contained vertical slices. Each feature owns its hooks, components, stores, services, types, and tests. Cross-feature UI primitives stay in `components/ui/`; cross-cutting infra (Supabase client, Zustand store, query client) stays in `lib/`.

### auth — [features/auth/](../features/auth/)
Signing in with Google, Facebook or Apple, and two-step verification. The calls to Supabase are in `lib/auth/`.

- [components/SocialSignIn.tsx](../features/auth/components/SocialSignIn.tsx) — "or continue with" and a button per provider, on the welcome, sign-in and sign-up screens
- [components/CodeInput.tsx](../features/auth/components/CodeInput.tsx) — field for a 6-digit code
- [screens/TwoStepVerification.tsx](../features/auth/screens/TwoStepVerification.tsx) — setting up an authenticator app, and turning it off
- [hooks/useSocialProviders.ts](../features/auth/hooks/useSocialProviders.ts) — the providers switched on in Supabase
- [hooks/useAuthenticator.ts](../features/auth/hooks/useAuthenticator.ts) — whether the user has an authenticator app
- [hooks/useResetLink.ts](../features/auth/hooks/useResetLink.ts) — listens for the link from a password reset email

### digest — [features/digest/](../features/digest/)
Feed, story/digest data, personalization ranking, and the Bites compact-digest mode.

**Hooks**
- [hooks/useStoriesInfinite.ts](../features/digest/hooks/useStoriesInfinite.ts) — paginated stories, story/citations/summary-blocks detail, bookmark + reaction mutations, global-importance override, recently-viewed suppression
- [hooks/useDigests.ts](../features/digest/hooks/useDigests.ts) — digest list/detail + paginated archive
- [hooks/useDigestStories.ts](../features/digest/hooks/useDigestStories.ts) — stories belonging to one or more digests
- [hooks/useGenerateDigest.ts](../features/digest/hooks/useGenerateDigest.ts) — fetches fresh news, then makes a digest per topic with `generate-digest`; explains what came back empty
- [hooks/useTrackInteraction.ts](../features/digest/hooks/useTrackInteraction.ts) — fire-and-forget interaction tracking
- [hooks/ranking.ts](../features/digest/hooks/ranking.ts) — `useInterestScores`, `useRankedStories`, fatigue rebalancing, `scoreStory`
- [hooks/useLumiBite.ts](../features/digest/hooks/useLumiBite.ts) — today's story from Lumi: picks it, keeps it while the feed is open, hides it for the day
- [lib/lumiBite.ts](../features/digest/lib/lumiBite.ts) — `pickLumiBite`, the line above the story per tone, one-a-day rule
- [lib/refreshNews.ts](../features/digest/lib/refreshNews.ts) — has the backend fetch new articles (`ingest`) for topics whose sources are over an hour old
- [lib/latestDigests.ts](../features/digest/lib/latestDigests.ts) — the newest day's digests and the reading order of their stories
- [lib/feedWindow.ts](../features/digest/lib/feedWindow.ts) — how old news in the feed may be
- [lib/refreshFeed.ts](../features/digest/lib/refreshFeed.ts) — reloads everything a new digest can change
- [stores/lumiBiteStore.ts](../features/digest/stores/lumiBiteStore.ts) — remembers on-device that today's bite was opened or closed
- [hooks/useBookmarkToggle.ts](../features/digest/hooks/useBookmarkToggle.ts) — `useIsBookmarked` (per-id selector) + optimistic toggle-with-rollback

**Constants**
- [constants/ranking.ts](../features/digest/constants/ranking.ts) — fatigue thresholds, scoring weights, global-importance threshold
- [constants/blockTypes.ts](../features/digest/constants/blockTypes.ts) — summary_blocks.block_type → display style lookup

**Types**
- [types/digestConfig.ts](../features/digest/types/digestConfig.ts) — `DigestConfig` parser/validator for AI-chat config extraction

**Components**
- [components/LumiBite.tsx](../features/digest/components/LumiBite.tsx) — the card at the top of the feed that Lumi flies in with
- [components/StoryCard.tsx](../features/digest/components/StoryCard.tsx) — feed story tile (memoized; tap → `/story/[id]`)
- [components/DigestSection.tsx](../features/digest/components/DigestSection.tsx) — feed section header + rail
- [components/GenerateButton.tsx](../features/digest/components/GenerateButton.tsx) — asks for a new digest; Lumi reads while it's being made
- [components/BookmarkButton.tsx](../features/digest/components/BookmarkButton.tsx) — bookmark toggle on cards and the story screen
- [components/SkeletonCard.tsx](../features/digest/components/SkeletonCard.tsx) — story-card loading state
- [components/ActionableTakeaway.tsx](../features/digest/components/ActionableTakeaway.tsx) — "what to do" block
- [components/CrossTopicInsight.tsx](../features/digest/components/CrossTopicInsight.tsx) — cross-section synthesis block
- [components/EmergingSignalCard.tsx](../features/digest/components/EmergingSignalCard.tsx) — under-the-radar story block
- [components/CategoryPill.tsx](../features/digest/components/CategoryPill.tsx) — topic chip
- [components/bites/](../features/digest/components/bites/) — BitesDigest, BiteCard, BitesToggle, DigestHook, MorselFooter, QuickBites (RFC-013 compact digest)

**Tests:** [__tests__/](../features/digest/__tests__/) — ranking, useDigests (F-1 column-projection regression), useStoriesInfinite (RLS invariant), digestConfig, lumiBite, latestDigests, feedWindow, refreshNews

### chat — [features/chat/](../features/chat/)
AI chat: full-screen "Ask Lumi" tab and the inline digest-config chat panel.

- [hooks/useStreamingChat.ts](../features/chat/hooks/useStreamingChat.ts) — shared streaming orchestration (history building, delta accumulation, error/phantom-message handling) used by both chat surfaces
- [lib/stream-chat.ts](../features/chat/lib/stream-chat.ts) — SSE stream parser + fetch to `chat` edge function
- [stores/chatStore.ts](../features/chat/stores/chatStore.ts) — Zustand-persisted chat history (AsyncStorage)
- [components/DigestAIChat.tsx](../features/chat/components/DigestAIChat.tsx) — inline chat panel on the feed that extracts `DigestConfig`
- **Tests:** [__tests__/](../features/chat/__tests__/) — stream-chat-sse, sse-parser

### onboarding — [features/onboarding/](../features/onboarding/)
- [lib/steps.ts](../features/onboarding/lib/steps.ts) — step order, `resumeRoute`
- [lib/onboardingProgress.ts](../features/onboarding/lib/onboardingProgress.ts) — ordered background saves, `completeOnboarding`
- [hooks/useFinishStep.ts](../features/onboarding/hooks/useFinishStep.ts) — records a finished step
- **Tests:** [__tests__/](../features/onboarding/__tests__/) — steps, onboardingProgress

### billing — [features/billing/](../features/billing/)
RevenueCat native IAP — the only mobile purchase path (App Store / Play Store require native IAP for digital subscriptions; Stripe was removed from mobile 2026-07, see RFC-012).

- [lib/revenuecat.ts](../features/billing/lib/revenuecat.ts) — RevenueCat SDK wrapper (purchase, restore, native subscription-management deep link)
- [providers/RevenueCatProvider.tsx](../features/billing/providers/RevenueCatProvider.tsx) — configures RevenueCat for the signed-in user
- [hooks/useSubscription.ts](../features/billing/hooks/useSubscription.ts) — `purchase` / `restore` / `manageSubscription`
- [hooks/useCredits.ts](../features/billing/hooks/useCredits.ts) — AI credit balance
- **Tests:** [__tests__/credits.test.ts](../features/billing/__tests__/credits.test.ts)

### preferences — [features/preferences/](../features/preferences/)
Topic/tone/schedule/channel preference editing.

- [lib/userPreferences.ts](../features/preferences/lib/userPreferences.ts) — normalize + persist preferences to `user_preferences`
- [hooks/useSavePreferences.ts](../features/preferences/hooks/useSavePreferences.ts) — optimistic save with rollback + error alert (the single facade all preference screens use)
- [hooks/useApplyDigestConfig.ts](../features/preferences/hooks/useApplyDigestConfig.ts) — saves a digest setup found in a chat reply
- [lib/applyDigestConfig.ts](../features/preferences/lib/applyDigestConfig.ts) — maps `DigestConfig` → preferences within the user's plan
- [hooks/useTimePicker.ts](../features/preferences/hooks/useTimePicker.ts) — shared preset/custom delivery-time picker state machine
- [components/TopicSelector.tsx](../features/preferences/components/TopicSelector.tsx) — multi-select topic grid (onboarding)
- [components/ToneCard.tsx](../features/preferences/components/ToneCard.tsx) — tone option tile (onboarding)
- **Tests:** [__tests__/](../features/preferences/__tests__/) — userPreferences, applyDigestConfig, useApplyDigestConfig, useSavePreferences

### notifications — [features/notifications/](../features/notifications/)
End-to-end notification system: in-app banners, push (Expo Push), realtime, badges, quiet hours + weekend mute, deep-linking.

**Providers** (wired into root layout)
- [providers/NotificationProvider.tsx](../features/notifications/providers/NotificationProvider.tsx) — unread count / realtime / badge side-effects
- [providers/PushProvider.tsx](../features/notifications/providers/PushProvider.tsx) — Expo push token registration + tap handling + `lumi://` OS deep links

**Screens**
- [screens/NotificationCenter.tsx](../features/notifications/screens/NotificationCenter.tsx) — inbox list
- [screens/NotificationSettings.tsx](../features/notifications/screens/NotificationSettings.tsx) — per-channel toggles + quiet hours

**Hooks**
- [hooks/useNotifications.ts](../features/notifications/hooks/useNotifications.ts) — inbox query/mutations
- [hooks/useUnreadNotifications.ts](../features/notifications/hooks/useUnreadNotifications.ts) — unread count
- [hooks/usePushPermissions.ts](../features/notifications/hooks/usePushPermissions.ts) — OS permission state
- [hooks/useNotificationPreferences.ts](../features/notifications/hooks/useNotificationPreferences.ts) — per-channel prefs CRUD (quiet hours, weekend mute)
- [hooks/useNotificationNavigation.ts](../features/notifications/hooks/useNotificationNavigation.ts) — deep-link router
- [hooks/useNotificationBadges.ts](../features/notifications/hooks/useNotificationBadges.ts) — app-icon badge sync
- [hooks/useRealtimeNotifications.ts](../features/notifications/hooks/useRealtimeNotifications.ts) — Supabase realtime subscription; suppresses banner/local-push during quiet hours or weekend mute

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
- [utils/quietHours.ts](../features/notifications/utils/quietHours.ts) — `isInQuietHours`, `isWeekend`, label/format helpers
- [utils/deepLinking.ts](../features/notifications/utils/deepLinking.ts) — notification/URL → in-app route resolution + navigation (`navigateToTarget`, `navigateFromNotification`, `navigateToDeepLinkUrl`, `parseDeepLinkUrl`)
- [utils/grouping.ts](../features/notifications/utils/grouping.ts) — `groupNotifications` (Today/Yesterday/This Week/Earlier)
- [utils/notificationIcon.ts](../features/notifications/utils/notificationIcon.ts) — `getNotificationIcon` (exhaustive `Record<NotificationType, Icon>`)
- [utils/analytics.ts](../features/notifications/utils/analytics.ts) — notification events (no-op + dev warning until `initAnalytics()` is wired to a real backend)
- [types/index.ts](../features/notifications/types/index.ts) — feature types only (runtime logic lives in the utils above)
- [__tests__/](../features/notifications/__tests__/) — grouping, notificationIcon, deepLinking, notificationStore, notificationService, NotificationSettings, pushService, quietHours

---

## Shared components — [components/](../components/)

Cross-feature UI. shadcn-style primitives in `components/ui/`.

### Primitives — [components/ui/](../components/ui/)
- [Button.tsx](../components/ui/Button.tsx), [Input.tsx](../components/ui/Input.tsx), [PasswordInput.tsx](../components/ui/PasswordInput.tsx), [Card.tsx](../components/ui/Card.tsx)
- [LumiAlert.tsx](../components/ui/LumiAlert.tsx) — message with Lumi, in four tones: success, info, warning, danger
- [FormMessage.tsx](../components/ui/FormMessage.tsx) — inline form error / notice (a `LumiAlert`)
- [Skeleton.tsx](../components/ui/Skeleton.tsx), [ProgressBar.tsx](../components/ui/ProgressBar.tsx)
- [EmptyState.tsx](../components/ui/EmptyState.tsx), [ErrorState.tsx](../components/ui/ErrorState.tsx)
- [PageHeader.tsx](../components/ui/PageHeader.tsx) — title, subtitle and Lumi at the top of a tab
- [EndNote.tsx](../components/ui/EndNote.tsx) — Lumi at the end of a list
- [SelectionMark.tsx](../components/ui/SelectionMark.tsx) — the round tick on a selected row
- [SourceBadge.tsx](../components/ui/SourceBadge.tsx) — RSS-source pill
- [TopNavBar.tsx](../components/ui/TopNavBar.tsx) — screen header
- [Paywall.tsx](../components/ui/Paywall.tsx) — premium gate sheet
- **Tests:** [__tests__/](../components/ui/__tests__/) — Input

### App shell
- [AppSplashScreen.tsx](../components/AppSplashScreen.tsx) — first-paint splash
- [LumiAnimation.tsx](../components/LumiAnimation.tsx) — Lumi in 15 states, a still picture with reduced motion; `LumiPortrait` is the small one without the glow
- [Motion.tsx](../components/Motion.tsx) — `Appear`, `Unfold`, `Pop`, `Flip`, `usePressScale`: the app's transitions
- [icons.ts](../components/icons.ts) — every icon the app uses (Phosphor). Import icons from here
- [TwoToneIcon.tsx](../components/TwoToneIcon.tsx) — teal and copper icon for topics, tones and channels
- [GoogleLogo.tsx](../components/GoogleLogo.tsx), [FacebookLogo.tsx](../components/FacebookLogo.tsx) — their logos in their own colours, for the sign-in buttons
- [LumiDialogHost.tsx](../components/LumiDialogHost.tsx) — draws what `showAlert` asks for: a message at the top or a dialog
- [PageLoadingSpinner.tsx](../components/PageLoadingSpinner.tsx) — Lumi loading
- [ErrorBoundary.tsx](../components/ErrorBoundary.tsx) — top-level React error catch
- [ReactionPicker.tsx](../components/ReactionPicker.tsx) — reaction row on a story, with Lumi reacting

---

## Cross-cutting hooks — [hooks/](../hooks/)

Hooks used across multiple features; feature-scoped hooks live under `features/<name>/hooks/` instead.

| Hook | Purpose |
|------|---------|
| [useAuth.ts](../hooks/useAuth.ts) | Supabase session sync; hydrates preferences/bookmarks/reactions/credits; subscription entitlement check |
| [useReduceMotion.ts](../hooks/useReduceMotion.ts) | Whether the device asks for less motion |
| [useThemeColors.ts](../hooks/useThemeColors.ts) | Resolved palette from tokens |

---

## Libraries — [lib/](../lib/)

Cross-cutting modules: clients, stores, generic data helpers.

| File | Purpose |
|------|---------|
| [supabase.ts](../lib/supabase.ts) | Supabase client + `SecureStoreAdapter` (chunks values >1900B) |
| [secureStorageAdapter.ts](../lib/secureStorageAdapter.ts) | SecureStore-backed storage adapter (chunked, timeout-guarded) |
| [config.ts](../lib/config.ts) | Supabase URL/anon key resolution |
| [store.ts](../lib/store.ts) | Zustand global state (auth, prefs, premium, bookmarks, reactions) |
| [query-client.ts](../lib/query-client.ts) | TanStack Query client config (5min staleTime, Sentry on error) |
| [keysetPage.ts](../lib/keysetPage.ts) | Generic keyset-pagination cursor builder (validated, shared by stories/bookmarks/digests) |
| [dialog.ts](../lib/dialog.ts) | `showAlert(tone, title, message?, buttons?)` — messages and dialogs with Lumi, on phones and web |
| [submitOnEnter.ts](../lib/submitOnEnter.ts) | Props that make a multiline message box send on Enter |
| [onboardingCache.ts](../lib/onboardingCache.ts) | Remembers on-device that a user finished onboarding (offline starts) |
| [auth/messages.ts](../lib/auth/messages.ts) | Email check + readable auth errors |
| [auth/providers.ts](../lib/auth/providers.ts) | Which of Google, Facebook and Apple are switched on in Supabase |
| [auth/oauth.ts](../lib/auth/oauth.ts) | Signing in on the provider's own page (PKCE) |
| [auth/appleAuth.ts](../lib/auth/appleAuth.ts) | The iPhone's own Apple sign-in |
| [auth/mfa.ts](../lib/auth/mfa.ts) | Two-step verification: set up, check a code, turn off |
| [auth/passwordReset.ts](../lib/auth/passwordReset.ts) | Forgotten passwords: send the email, open its link, save the new password |
| [auth/signOut.ts](../lib/auth/signOut.ts) | Stops this user's push notifications, then signs out |
| [auth/deleteAccount.ts](../lib/auth/deleteAccount.ts) | Deletes the account, then signs out; throws if the backend refused |
| [__tests__/](../lib/__tests__/) | Tests for store, secureStorageAdapter, initialRoute (which screen opens first) |

---

## Constants — [constants/](../constants/)
- [categories.ts](../constants/categories.ts) — topic list + display metadata
- [tones.ts](../constants/tones.ts) — tone options
- [theme.ts](../constants/theme.ts) — color tokens (mirrors `tailwind.config.js`)
- [topics.ts](../constants/topics.ts) — canonical `FREE_TOPIC_CAP` / `PREMIUM_TOPIC_CAP`
- [channels.ts](../constants/channels.ts) — canonical delivery-channel metadata + UI↔DB enum maps

## Types — [types/](../types/)
- [supabase.ts](../types/supabase.ts) — **generated** DB types, verified against the live schema 2026-08-11. Never hand-edit; run `npm run gen:types` after any migration (`gen:types:check` diffs without writing, and is the CI drift gate).

## Animations — [animations/lumi/](../animations/lumi/)
Source of [assets/lumi/](../assets/lumi/) and the launch image. See its [README](../animations/lumi/README.md); rebuild with `python animations/lumi/build.py`.

## Scripts — [scripts/](../scripts/)
- [e2e-journey.mjs](../scripts/e2e-journey.mjs) — **full first-run E2E journey** (`npm run e2e`): sign-up → onboarding → digest generation → feed → story detail → chat → auth-boundary probes → session lifecycle. Creates a throwaway account each run and asserts against the live backend through the app's own supabase-js client (RLS included). `--skip-ai` for a no-AI-spend structural run; `--keep` to retain rows.
- [e2e-digest.mjs](../scripts/e2e-digest.mjs) — narrower digest-pipeline check against an existing account (needs `TEST_PASSWORD`); referenced by RFC-011's acceptance criteria. Overlaps `e2e-journey.mjs` — consolidate when RFC-011 closes.
- [generate-assets.js](../scripts/generate-assets.js) — produces placeholder app icons (the splash image is Lumi, from `animations/lumi`)
- [probe-auth.mjs](../scripts/probe-auth.mjs) — post-deploy check that money-spending edge functions reject unauthenticated requests (also runs on a schedule, see `.github/workflows/probe-auth.yml`)
- [probe-functions.mjs](../scripts/probe-functions.mjs) — **full edge-function health sweep** (`npm run probe:functions`): asserts every function in its `EXPECTED` manifest is deployed, boots, and is auth-guarded. Catches the 404 / boot-failure / unguarded-200 classes no other gate sees, since the functions live in the sibling web repo. Add new functions to the manifest in the same change that deploys them.
- [gen-types.mjs](../scripts/gen-types.mjs) — regenerates `types/supabase.ts` from the live schema (`npm run gen:types`); `--check` mode prints what differs without writing, used by the CI drift-check job. Tests in [__tests__/](../scripts/__tests__/)

## Browser E2E — [e2e/](../e2e/)
- [onboarding.spec.ts](../e2e/onboarding.spec.ts), [auth.spec.ts](../e2e/auth.spec.ts), [password-reset.spec.ts](../e2e/password-reset.spec.ts), [session.spec.ts](../e2e/session.spec.ts), [reading-and-chat.spec.ts](../e2e/reading-and-chat.spec.ts), [lumi.spec.ts](../e2e/lumi.spec.ts), [digest.spec.ts](../e2e/digest.spec.ts) — user journeys (`npm run e2e:web`)
- [stand-in.mjs](../e2e/stand-in.mjs) — in-memory Supabase stand-in; checks table and column names against `types/supabase.ts`
- [build.mjs](../e2e/build.mjs), [helpers.ts](../e2e/helpers.ts), [playwright.config.ts](../playwright.config.ts)

## Mocks — [__mocks__/](../__mocks__/)
- [expo-secure-store.ts](../__mocks__/expo-secure-store.ts)
- [react-native-reanimated.ts](../__mocks__/react-native-reanimated.ts) — no animations in unit tests
- [@react-native-async-storage/async-storage.ts](../__mocks__/@react-native-async-storage/async-storage.ts)

## Config (root)
- [app.config.ts](../app.config.ts) — Expo dynamic config; reads `EXPO_PUBLIC_*` env (RevenueCat keys, Supabase, Sentry, EAS project id)
- [app.json](../app.json) — Expo static config
- [eas.json](../eas.json) — phone build profiles; [.easignore](../.easignore) — what a build does not upload (used instead of `.gitignore`)
- [babel.config.js](../babel.config.js), [metro.config.js](../metro.config.js), [tailwind.config.js](../tailwind.config.js)
- [eslint.config.js](../eslint.config.js) (flat: expo config + `eslint-plugin-unused-imports` + `no-explicit-any` warn), [tsconfig.json](../tsconfig.json) (strict)
- [.prettierrc.json](../.prettierrc.json), [.prettierignore](../.prettierignore) — formatting config (`npm run format` / `format:check`); not yet applied repo-wide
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
- [ENGINEERING_AUDIT.md](ENGINEERING_AUDIT.md) — 2026-07-03 full engineering audit (17 categories) + the remediation this sitemap reflects
- [runbooks/pre-launch-playbook.md](runbooks/pre-launch-playbook.md) — execution steps for the 4 remaining launch conditions (RLS, Sentry, Stripe webhook, IAP, beta)
- [runbooks/sign-in-providers.md](runbooks/sign-in-providers.md) — switching on Google, Facebook and Apple; two-step verification; forgotten passwords
- [runbooks/push-notifications.md](runbooks/push-notifications.md) — setting up push for Android and iPhone, and checking it
- [runbooks/news-refresh.md](runbooks/news-refresh.md) — the hourly news fetch digests depend on: check, repair, lock
- [runbooks/MANUAL-LAUNCH-STEPS.md](runbooks/MANUAL-LAUNCH-STEPS.md) — ordered npm/npx manual checklist for the operator (commit, Supabase/Sentry/Stripe/IAP/EAS config, device QA, beta, submit)
- [session-log.md](session-log.md), [implementation-prompt-template.md](implementation-prompt-template.md)
