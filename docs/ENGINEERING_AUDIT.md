# Lumi Mobile — Full Engineering Audit

**Date:** 2026-07-03 · **Branch:** `chore/launch-prep-and-hardening` · **Scope:** entire repo (~16,200 LOC TS/TSX across 249 tracked files)
**Verification gates at time of audit:** `tsc --noEmit` ✅ clean · `expo lint` ✅ clean · `jest --ci` ✅ 189/189 · `npm audit` ✅ 0 vulnerabilities

Every finding cites `path:line` from the current tree. Severity: **Critical / High / Medium / Low**.

---

## Executive Summary

**Overall health: strong for a two-month-old pre-launch codebase — B+.** The app is a well-commented, strictly-typed Expo SDK 55 / React Native 0.83 client with an unusually mature operational posture for its age: CI runs typecheck, lint, tests, `npm audit`, OSV, gitleaks, and Semgrep ([.github/workflows/ci.yml](../.github/workflows/ci.yml)); sessions live in the OS keychain with a chunking adapter ([lib/secureStorageAdapter.ts](../lib/secureStorageAdapter.ts)); deep-link parameters are sanitized against injection ([features/notifications/utils/deepLinking.ts:14](../features/notifications/utils/deepLinking.ts#L14)); Sentry strips PII ([app/_layout.tsx:34-41](../app/_layout.tsx#L34-L41)); and reads apply the moderation/published invariant client-side as defense-in-depth ([hooks/useStories.ts:41-47](../hooks/useStories.ts#L41-L47)).

The five things that most threaten the codebase as it grows:

1. **Type drift from the hand-copied DB schema.** `types/supabase.ts` is missing tables (`user_interactions`, `user_interest_scores`) and the RFC-013 digest columns. The team routes around it with **65 `as any` casts across 12 product files**, and that blindness has already produced a real bug: the Bites view can never display its hook or fun-fact because the query never selects those columns (§10, F-1).
2. **Preference/entitlement logic is scattered and drifting.** The free-tier topic cap is simultaneously 1, 3, and "however many you already have" in three different screens (F-3). Channel definitions, preset times, and channel-name maps exist in 3+ copies each (§3).
3. **Two god screens.** [app/(tabs)/settings.tsx](../app/(tabs)/settings.tsx) (677 lines, 6 concerns) and [app/(tabs)/index.tsx](../app/(tabs)/index.tsx) (450 lines, data pipeline + 3 render trees) absorb every product change.
4. **Optimistic writes without rollback.** Bookmarks, reactions, and most preference toggles update Zustand first and silently swallow the server failure, so local state and DB can permanently diverge (§12).
5. **Dual billing paths.** RevenueCat IAP replaced Stripe PaymentSheet (RFC-012), but `StripeProvider`, the Stripe dependency, and the Stripe-only customer portal are all still wired (§9).

None of these block a beta launch. Items 1 and 4, plus the broken Bites columns, should be fixed before submission; the rest is scheduling.

---

## Context

### Languages, frameworks, architecture

- **TypeScript (strict)** end-to-end; no JS in product code ([tsconfig.json](../tsconfig.json)).
- **Expo SDK 55 / React Native 0.83 / React 19.2**, new architecture, `expo-router` v55 file-based routing ([package.json:18-61](../package.json#L18-L61)).
- **Styling:** NativeWind 4 (Tailwind classes) with a mirrored token file ([constants/theme.ts](../constants/theme.ts) ↔ [tailwind.config.js](../tailwind.config.js)).
- **State:** Zustand for global/client state ([lib/store.ts](../lib/store.ts)), TanStack Query 5 for server state ([lib/query-client.ts](../lib/query-client.ts)), Supabase Auth sessions in SecureStore.
- **Backend:** shared Supabase project (Postgres + RLS + edge functions living in the parent repo `../supabase/functions/`). The mobile app is a pure client.
- **Architecture pattern:** a *hybrid* — one true vertical feature slice (`features/notifications/` with its own hooks/services/stores/components/tests) sitting beside horizontal layers (`hooks/`, `lib/`, `components/`) for everything else (stories, digests, billing, preferences). This split is the main structural tension (§17).

### High-level structure

| Layer | Location | Notes |
|---|---|---|
| Entry / shell | [app/_layout.tsx](../app/_layout.tsx) | Sentry init, 7-deep provider stack, `AuthGate` redirect logic |
| Routes | [app/](../app/) | `(auth)`, `(onboarding)`, `(tabs)`, `story/[id]`, `digest/[id]`, `notifications/`, `settings/*` |
| Feature slice | [features/notifications/](../features/notifications/) | Complete: providers, hooks, services, store, utils, tests |
| Server-data hooks | [hooks/](../hooks/) | Query construction inline per hook |
| Cross-cutting | [lib/](../lib/) | Supabase client, stores, SSE parser, config parser, RevenueCat wrapper |
| Config | [app.config.ts](../app.config.ts), [metro.config.js](../metro.config.js), [babel.config.js](../babel.config.js) | Heavily commented, deliberate |
| Tests | 13 suites / 189 tests | Pure-logic coverage good; **zero component/screen tests** |
| CI | [.github/workflows/ci.yml](../.github/workflows/ci.yml) | Quality + SCA + secrets + SAST |

### Age / maturity map

Git history is 6 commits over ~6 weeks (2026-05-18 → 2026-06-30); the repo was imported as a snapshot, so per-file churn history is limited. Maturity inferred from content:

- **Actively maintained / current:** Bites mode (`components/bites/`, RFC-013), RevenueCat path ([lib/revenuecat.ts](../lib/revenuecat.ts)), security hardening ([scripts/probe-auth.mjs](../scripts/probe-auth.mjs)), notifications slice.
- **Legacy / superseded but still wired:** Stripe PaymentSheet path (`MaybeStripeProvider` in [app/_layout.tsx:55-78](../app/_layout.tsx#L55-L78), `@stripe/stripe-react-native` dep), the standalone settings sub-screens ([app/settings/topics.tsx](../app/settings/topics.tsx), [tone.tsx](../app/settings/tone.tsx), [schedule.tsx](../app/settings/schedule.tsx)) which nothing navigates to, and the non-paginated query hooks (`useStories`, `useBookmarks`) replaced by infinite variants.
- **Stale docs:** [docs/SITEMAP.md](SITEMAP.md) violates its own "stale rows are worse than no map" rule — it lacks `app/digest/[id].tsx`, `components/bites/`, `lib/config.ts`, `lib/revenuecat.ts`, `lib/secureStorageAdapter.ts`, and still says the SecureStore adapter lives in `lib/supabase.ts`.

---

## 1. Senior-Level Code Review

**Assessment.** Code quality is well above typical seed-stage. Strengths that should be preserved as the team grows: "why"-comments on every non-obvious decision (e.g., [lib/secureStorageAdapter.ts:3-26](../lib/secureStorageAdapter.ts#L3-L26), [metro.config.js:10-57](../metro.config.js#L10-L57)); deliberate projection constants (`STORY_LIST_COLUMNS`, [hooks/useStories.ts:8-9](../hooks/useStories.ts#L8-L9)); keyset pagination instead of offset ([hooks/useStories.ts:160-205](../hooks/useStories.ts#L160-L205)); a serialized auth-sync lock to prevent duplicate Stripe calls ([hooks/useAuth.ts:46-48](../hooks/useAuth.ts#L46-L48)); timeout-guarded native calls ([lib/secureStorageAdapter.ts:36-62](../lib/secureStorageAdapter.ts#L36-L62)).

**Biggest structural risks if growth continues as-is:**

- **[High]** The hand-maintained `types/supabase.ts` copy is already stale, and the escape hatch (`as any`, 65 occurrences) is normalized. Each new schema change adds more blind spots; the Bites bug (F-1) is the first user-visible casualty. Fix: wire `supabase gen types typescript` into a script and forbid new `as any` against DB tables via lint.
- **[High]** Every screen writes preferences with its own copy of the "spread + persist + swallow" pattern (10 call sites). One schema change to `user_preferences` means 10 edits — textbook shotgun surgery (§3, §6-SRP).
- **[Medium]** The hybrid slice/layers architecture has no stated rule for what earns a `features/` slice. Stories/digests logic is smeared across `hooks/`, `lib/`, `components/`, and two god screens; the next feature will smear the same way unless the pattern is decided (§17).
- **[Medium]** ESLint is only `eslint-config-expo` + an ignore ([eslint.config.js:5-10](../eslint.config.js#L5-L10)). It passed cleanly over dead imports ([features/notifications/providers/NotificationProvider.tsx:1-7](../features/notifications/providers/NotificationProvider.tsx#L1-L7)) and 65 `any` casts. The gate exists but is toothless for exactly the failure modes this codebase has.

---

## 2. Code Smells

- **[High] God component — settings hub.** [app/(tabs)/settings.tsx](../app/(tabs)/settings.tsx) is 677 lines covering profile, subscription/IAP, credits meter, topics editor, tone editor, schedule editor (with a 5-state custom time-picker machine at lines 124-173), delivery channels, and account deletion. Every product area touches this file. Fix: extract `<SubscriptionSection/>`, `<TopicsSection/>`, `<ToneSection/>`, `<ScheduleSection/>`, `<ChannelsSection/>` components, and a `useTimePicker()` hook for the picker state machine ([settings.tsx:124-173](../app/(tabs)/settings.tsx#L124-L173)).
- **[Medium] God screen — feed.** [app/(tabs)/index.tsx](../app/(tabs)/index.tsx) (450 lines) mixes 7 data sources, ranking, fatigue side-effects, and three render trees (Bites branch, header, footer). Extract a `useFeedData()` hook that returns `{mainStories, emergingStories, currentDigest, takeaways}` and keep the screen as layout.
- **[Medium] Effect keyed on a joined string.** [app/(tabs)/index.tsx:161-176](../app/(tabs)/index.tsx#L161-L176) runs fatigue accounting in a `useEffect` whose dependency is `mainStories.slice(0, 6).map(s => s.id).join(",")` with an eslint-disable. It works, but hides the real dependency and recomputes the slice/map/join every render. Fix: `const visibleIds = useMemo(...)` and depend on that, or move fatigue scoring out of render entirely.
- **[Medium] Magic numbers scattered across files for one concept.** Fatigue thresholds 0.4 / 0.6 / 0.8 appear independently in [hooks/useInterestScores.ts:110-167](../hooks/useInterestScores.ts#L110-L167), [app/(tabs)/index.tsx:48-50](../app/(tabs)/index.tsx#L48-L50) (`feedSubtitle`), and [index.tsx:214](../app/(tabs)/index.tsx#L214) (badge display). The ranking weights 0.35/0.45/0.10/0.10 ([useInterestScores.ts:201-206](../hooks/useInterestScores.ts#L201-L206)), importance threshold 0.85 ([index.tsx:99](../app/(tabs)/index.tsx#L99)), and credit-warning ratio 0.75 ([settings.tsx:325](../app/(tabs)/settings.tsx#L325)) are similar. Fix: a `constants/ranking.ts` with named exports (`FATIGUE_REBALANCE`, `FATIGUE_HARD_CAP`, …).
- **[Medium] Primitive obsession — channels.** The concept "delivery channel" exists as UI ids (`"app"`), DB ids (`"in_app"`), and three separate `{id, icon, label, description}` arrays ([app/(tabs)/settings.tsx:53-57](../app/(tabs)/settings.tsx#L53-L57), [app/settings/schedule.tsx:16-20](../app/settings/schedule.tsx#L16-L20), [app/(onboarding)/schedule.tsx:19-23](../app/(onboarding)/schedule.tsx#L19-L23)) with divergent labels ("Push notifications" vs "Push"). Fix: one `constants/channels.ts` exporting the canonical union type, display metadata, and the UI↔DB map.
- **[Low] "types" modules with runtime logic.** [features/notifications/types/index.ts](../features/notifications/types/index.ts) contains `groupNotifications`, `getNotificationIcon`, `getDeepLinkUrl`, and an `import` statement in the middle of the file (line 114). [lib/digest-config-types.ts](../lib/digest-config-types.ts) is a parser+validator. Rename/split so the module name matches contents.
- **[Low] Redundant provider.** [app/(tabs)/_layout.tsx:51](../app/(tabs)/_layout.tsx#L51) wraps tabs in a second `QueryClientProvider` with the same singleton client already provided at [app/_layout.tsx:208](../app/_layout.tsx#L208). Harmless today; delete it before someone passes a *different* client and silently forks the cache.
- **[Low] Hardcoded hex colors despite the project rule** ("Never hardcode hex colors in components", CLAUDE.md): [components/StoryCard.tsx:31](../components/StoryCard.tsx#L31) (`#6b7280`), [StoryCard.tsx:66](../components/StoryCard.tsx#L66) (`#d18147`), [StoryCard.tsx:281](../components/StoryCard.tsx#L281) (`#3a7a52`), [welcome.tsx:156-157](../app/(auth)/welcome.tsx#L156-L157) (`#4285F4`, `#374151`), [DigestAIChat.tsx:166](../components/DigestAIChat.tsx#L166) (`#faf7f5`). All have `COLORS` equivalents.

---

## 3. Duplicate Logic

- **[High] Entire preference-editing UIs duplicated.** Topics, tone, and schedule editing exist twice: inline in the settings hub ([app/(tabs)/settings.tsx:341-434](../app/(tabs)/settings.tsx#L341-L434), [436-603](../app/(tabs)/settings.tsx#L436-L603)) and as standalone screens ([app/settings/topics.tsx](../app/settings/topics.tsx), [tone.tsx](../app/settings/tone.tsx), [schedule.tsx](../app/settings/schedule.tsx)) that **nothing navigates to** (the only `router.push` into `/settings/*` is `/settings/notifications`, [settings.tsx:649](../app/(tabs)/settings.tsx#L649)). The two implementations have already diverged on the free-tier topic cap (F-3). Fix: pick one. Either route the hub rows to the sub-screens (restoring their purpose) or delete the sub-screens.
- **[High] The "persist preferences" ritual ×10.** `setPreferences({x}); if (userId) persistUserPreferences(userId, {...preferences, x}).catch(() => {})` appears at [settings.tsx:134](../app/(tabs)/settings.tsx#L134), [354](../app/(tabs)/settings.tsx#L354), [363](../app/(tabs)/settings.tsx#L363), [401](../app/(tabs)/settings.tsx#L401), [452](../app/(tabs)/settings.tsx#L452), [561](../app/(tabs)/settings.tsx#L561), [581](../app/(tabs)/settings.tsx#L581), [index.tsx:135-138](../app/(tabs)/index.tsx#L135-L138), plus the awaited variants in the three sub-screens. Fix: one `useSavePreferences()` mutation hook that patches the store, persists, rolls back on failure, and surfaces errors — then every call site is one line and rollback exists everywhere (see §12).
- **[Medium] Channel-name mapping ×3.** UI→DB (`app`→`in_app`): [lib/userPreferences.ts:38-42](../lib/userPreferences.ts#L38-L42) and [app/(onboarding)/schedule.tsx:115-116](../app/(onboarding)/schedule.tsx#L115-L116) (which bypasses `normalizeChannels` entirely and re-implements it inline); DB→UI: [hooks/useAuth.ts:96-103](../hooks/useAuth.ts#L96-L103). Fix: both directions in `constants/channels.ts`.
- **[Medium] `VALID_TOPICS` ×2 with different types.** [lib/userPreferences.ts:27-30](../lib/userPreferences.ts#L27-L30) (Set) vs [lib/digest-config-types.ts:53](../lib/digest-config-types.ts#L53) (array). Adding a topic category requires finding both (plus [constants/categories.ts](../constants/categories.ts)). Fix: derive both from `CATEGORIES`.
- **[Medium] Two profile-ensure implementations.** [hooks/useAuth.ts:14-27](../hooks/useAuth.ts#L14-L27) (`ensureProfile`: select-then-insert, no timezone) vs [lib/userPreferences.ts:62-72](../lib/userPreferences.ts#L62-L72) (`ensureProfileForUser`: upsert with timezone, **never called**). The unused one is the better implementation. Fix: keep the upsert version, use it from `useAuth`, delete the other.
- **[Medium] Three keyset-pagination fetchers, byte-for-byte pattern.** [hooks/useStories.ts:165-192](../hooks/useStories.ts#L165-L192) (stories), [useStories.ts:210-236](../hooks/useStories.ts#L210-L236) (bookmarks), [hooks/useDigests.ts:79-106](../hooks/useDigests.ts#L79-L106) (digests) each hand-build the `.or("col.lt.X,and(col.eq.X,id.lt.Y)")` cursor and next-cursor logic. Fix: a generic `keysetPage({table, columns, orderCol, cursor, filters})` helper — also the single place to add cursor validation (§11).
- **[Medium] Two streaming-chat UIs.** [app/(tabs)/chat.tsx:40-90](../app/(tabs)/chat.tsx#L40-L90) and [components/DigestAIChat.tsx:46-87](../components/DigestAIChat.tsx#L46-L87) both implement accumulate-delta / update-last-message / scroll-to-end / error handling against `streamChat`, with different persistence (one Zustand-persisted, one local state). Fix: extract `useStreamingChat({persist})` returning `{messages, send, isStreaming, error}`.
- **[Low] Time helpers ×3.** `timeStringToDate`/`dateToTimeString` duplicated at [app/(tabs)/settings.tsx:42-51](../app/(tabs)/settings.tsx#L42-L51) and [app/(onboarding)/schedule.tsx:50-59](../app/(onboarding)/schedule.tsx#L50-L59); `toTimeString` in [features/notifications/utils/quietHours.ts:60-64](../features/notifications/utils/quietHours.ts#L60-L64) is a third copy of the same conversion. `PRESET_TIMES` also ×3 ([settings.tsx:30](../app/(tabs)/settings.tsx#L30), [app/settings/schedule.tsx:14](../app/settings/schedule.tsx#L14), [onboarding/schedule.tsx:17](../app/(onboarding)/schedule.tsx#L17)).
- **[Low] Synthetic push-notification object built twice** in [features/notifications/providers/PushProvider.tsx:76-88](../features/notifications/providers/PushProvider.tsx#L76-L88) and [112-124](../features/notifications/providers/PushProvider.tsx#L112-L124). Extract `pushPayloadToAppNotification(content)`.
- **[Low] SSE line-parsing duplicated within one file** — [lib/stream-chat.ts:6-22](../lib/stream-chat.ts#L6-L22) (`parseSSELines`) vs the inline loop at [78-96](../lib/stream-chat.ts#L78-L96). The inline loop has extra re-buffering behavior the helper lacks, so they can drift.

---

## 4. Dead Code

Confirmed by repo-wide reference search; "risky to delete" flagged where relevant.

- **[Medium] Orphaned routes:** [app/settings/topics.tsx](../app/settings/topics.tsx), [app/settings/tone.tsx](../app/settings/tone.tsx), [app/settings/schedule.tsx](../app/settings/schedule.tsx) — registered in the root stack ([app/_layout.tsx:176-187](../app/_layout.tsx#L176-L187)) but no `router.push`/`Link`/deep-link resolves to them ([deepLinking.ts:102-105](../features/notifications/utils/deepLinking.ts#L102-L105) only routes `settings/notifications`). *Deletion risk: low* — but they're still URL-reachable on web builds (`/settings/topics`), so they're currently shipping divergent entitlement logic (F-3). Delete or re-wire deliberately.
- **[Medium] Analytics scaffold is a silent no-op.** `initAnalytics` ([features/notifications/utils/analytics.ts:30](../features/notifications/utils/analytics.ts#L30)) is never called, so every `trackNotification*` call throughout providers/screens does nothing. This is worse than absent analytics — readers assume events flow. Wire PostHog or add a loud `// NOT WIRED` at each entry point.
- **[Medium] OS deep-link handling isn't wired.** `parseDeepLinkUrl` is imported but unused in [PushProvider.tsx:13](../features/notifications/providers/PushProvider.tsx#L13) and referenced only by tests. There is no `Linking.addEventListener`/`useURL` consumer, so `lumi://story/x` from outside a push tap depends entirely on expo-router's default route matching, and the sanitizer everyone assumes is applied is not in the path. Wire it or delete it.
- **[Low] Unused exports:** `useStories` / `useBookmarks` non-paginated variants ([hooks/useStories.ts:11](../hooks/useStories.ts#L11), [119](../hooks/useStories.ts#L119) — tests only); `ScreenErrorFallback` ([components/ErrorBoundary.tsx:72](../components/ErrorBoundary.tsx#L72)); `usePush` ([PushProvider.tsx:26](../features/notifications/providers/PushProvider.tsx#L26)) — also broken by design, since the context value is a ref snapshot that never triggers re-render; `ensureProfileForUser` ([lib/userPreferences.ts:62](../lib/userPreferences.ts#L62)); `getDeepLinkUrl` ([features/notifications/types/index.ts:130](../features/notifications/types/index.ts#L130)); `isInQuietHours` / `isWeekend` ([quietHours.ts:1](../features/notifications/utils/quietHours.ts#L1), [54](../features/notifications/utils/quietHours.ts#L54)) — quiet-hours/weekend prefs are edited in the UI but nothing client-side consumes them (presumably server-side; if so, `isWeekend` is fully dead); `DEFAULT_DIGEST_CONFIG` / `validateDigestConfig` ([lib/digest-config-types.ts:36](../lib/digest-config-types.ts#L36), [95](../lib/digest-config-types.ts#L95)) — tests only on mobile.
- **[Low] Unused barrel:** [components/ui/index.ts](../components/ui/index.ts) — zero imports resolve through it; all imports are direct paths.
- **[Low] Unused imports/locals that lint doesn't catch:** [NotificationProvider.tsx:1](../features/notifications/providers/NotificationProvider.tsx#L1) (`useCallback`), [:6-7](../features/notifications/providers/NotificationProvider.tsx#L6-L7) (`useNotificationStore`, `AppNotification`); [features/notifications/hooks/useNotifications.ts:15](../features/notifications/hooks/useNotifications.ts#L15) (`decrementUnread`, `setUnreadCount` destructured, unused); [NotificationCenter.tsx:40](../features/notifications/screens/NotificationCenter.tsx#L40) (`iconPrimary`). Root cause is the lint config (§1); add `eslint-plugin-unused-imports`.
- **[Low] Committed build artifact:** `dist_test/` (Hermes bytecode bundle + 25 asset blobs) has been tracked since the initial commit; [.gitignore](../.gitignore) covers `dist/` but not `dist_test/`. Delete and ignore.

---

## 5. Design Patterns

- **Well-applied (keep as exemplars):** Adapter — [lib/secureStorageAdapter.ts](../lib/secureStorageAdapter.ts) implements the Supabase storage interface over chunked SecureStore, with timeout degradation. Module-scoped lazy singleton with graceful stubbing — [lib/revenuecat.ts:46-60](../lib/revenuecat.ts#L46-L60). Observer — Realtime + NetInfo reconnection with debounce ([features/notifications/hooks/useRealtimeNotifications.ts:139-148](../features/notifications/hooks/useRealtimeNotifications.ts#L139-L148)).
- **[Medium] Missing: Repository/service layer for stories & digests.** Notifications got one ([notificationService.ts](../features/notifications/services/notificationService.ts)); stories/digests build queries inline inside hooks, and two screens bypass hooks entirely with raw Supabase calls in component bodies ([app/(onboarding)/preview.tsx:45-79](../app/(onboarding)/preview.tsx#L45-L79), inline `useQuery` in [index.tsx:61-74](../app/(tabs)/index.tsx#L61-L74)). This violates the repo's own rule ("Server reads go through TanStack Query hooks in hooks/"). Fix: `lib/data/stories.ts` etc. exporting plain async fetchers the hooks wrap — it also gives Jest a seam that doesn't require mocking the Supabase client shape.
- **[Medium] Strategy/config table instead of branch ladders.** The five-way `block_type` conditional chain ([app/story/[id].tsx:281-316](../app/story/[id].tsx#L281-L316)) re-renders the same card with different labels/palettes — replace with a `Record<BlockType, {label, containerClass, labelClass}>` lookup (the pattern already used well in `ContentTypeLabel`, [components/StoryCard.tsx:13-17](../components/StoryCard.tsx#L13-L17)). Same for fatigue tiers in [useInterestScores.ts:142-167](../hooks/useInterestScores.ts#L142-L167).
- **[Low] Misapplied: Context providers duplicating Zustand.** `NotificationContext` exposes only `unreadCount`, which already lives in `useNotificationStore` ([NotificationProvider.tsx:9-35](../features/notifications/providers/NotificationProvider.tsx#L9-L35)); `PushContext` exposes a ref that can never update consumers ([PushProvider.tsx:130-133](../features/notifications/providers/PushProvider.tsx#L130-L133)). Keep the providers as *effect mounts* but drop the contexts (or store the token in Zustand if anyone needs it).
- **[Low] Fragile pseudo-pattern: string-sniffing dispatch.** `getNotificationIcon` routes on `type.includes("digest")` etc. ([features/notifications/types/index.ts:119-128](../features/notifications/types/index.ts#L119-L128)); `trackNotificationOpened` does the same ([analytics.ts:57-61](../features/notifications/utils/analytics.ts#L57-L61)). A future `digest_failed`-style type silently matches the wrong bucket. Fix: explicit `Record<NotificationType, Icon>` — the union is closed, so the compiler will force completeness.

---

## 6. SOLID Principles

- **SRP — [High]:** [app/(tabs)/settings.tsx](../app/(tabs)/settings.tsx) (6 concerns, §2) and [app/(tabs)/index.tsx](../app/(tabs)/index.tsx) (data orchestration + ranking side-effects + 3 layouts). Also `syncUserData` in [hooks/useAuth.ts:50-178](../hooks/useAuth.ts#L50-L178): profile ensure + profile read + prefs mapping + bookmarks + subscription + credits + push registration in one 130-line closure. It's a deliberate orchestrator, but each step should be a named function so failures are attributable and testable individually.
- **OCP — [Medium]:** Adding a `block_type`, notification type, or fatigue tier means editing branch ladders in place (§5). Adding a topic category means touching ≥3 lists (§3). The config-table refactors close these.
- **LSP — [Low]:** No inheritance hierarchies to violate. One structural-typing hazard: `StoryCard` accepts a wide story shape ([components/StoryCard.tsx:40-58](../components/StoryCard.tsx#L40-L58)) and callers cast list-projection rows into it (`story as any`, [index.tsx:334](../app/(tabs)/index.tsx#L334), [428](../app/(tabs)/index.tsx#L428)) — fields like `source_name` are simply absent at runtime for feed rows, so branches at [StoryCard.tsx:185](../components/StoryCard.tsx#L185) silently never fire for them. Type the card's props as the projection type and make detail-only fields explicit.
- **ISP — [Medium]:** `persistUserPreferences` requires the full `UserPreferences` object to change one field ([lib/userPreferences.ts:74-96](../lib/userPreferences.ts#L74-L96)), which is why every caller spreads the whole store object (§3). Accept `Partial<UserPreferences>` + merge server-side (upsert already tolerates it) or inside the facade hook.
- **DIP — [Medium]:** Screens depend directly on the concrete Supabase client ([preview.tsx:45](../app/(onboarding)/preview.tsx#L45), [onboarding/schedule.tsx:118](../app/(onboarding)/schedule.tsx#L118), [index.tsx:65](../app/(tabs)/index.tsx#L65), [settings.tsx:204,223](../app/(tabs)/settings.tsx#L204)) rather than the hooks/services abstraction used elsewhere. Consequence today: `onboarding/schedule.tsx` bypasses `normalizeChannels`/`normalizeTopics` and upserts raw UI values, then `preview.tsx` re-normalizes at completion — two writes, one normalized, one not.

---

## 7. Naming Conventions

- **[Medium] Same concept, different names *and* values:** `FREE_TOPIC_CAP = 3` ([settings.tsx:26](../app/(tabs)/settings.tsx#L26)) vs `freeTierLimit={1}` ([app/(onboarding)/topics.tsx:57](../app/(onboarding)/topics.tsx#L57)) vs `effectiveFreeTierLimit = max(topics.length, 1)` ([app/settings/topics.tsx:31](../app/settings/topics.tsx#L31)). This is the naming face of correctness finding F-3.
- **[Medium] Misleading module names:** `hooks/useInterestScores.ts` actually contains the entire ranking engine (`useRankedStories`, `applyFatigueRebalancing`, `scoreStory`) — rename to `hooks/ranking.ts` (its test file is already `ranking.test.ts`); `lib/digest-config-types.ts` is a parser; `features/notifications/types/index.ts` is types + grouping + icon dispatch (§2).
- **[Low] Misleading API names:** `useSubscription().subscribe` performs a *purchase* ([hooks/useSubscription.ts:27](../hooks/useSubscription.ts#L27)) — `purchase()` reads correctly next to `restore()`. `openCustomerPortal` ([useSubscription.ts:91-98](../hooks/useSubscription.ts#L91-L98)) silently returns `undefined` on failure and is Stripe-only in an IAP world — name and behavior both stale.
- **[Low] `useStories` vs `useStoriesInfinite`:** the unqualified name is the dead legacy one; if kept for the web target, rename to `useStoriesPreview` or delete (§4).
- **[Low] Quote-style split:** `lib/` and some hooks use single quotes ([lib/stream-chat.ts](../lib/stream-chat.ts), [hooks/useDigests.ts](../hooks/useDigests.ts)), everything else double. No functional impact; add Prettier so reviews stop seeing noise diffs.
- Otherwise consistent: PascalCase components, `useFoo` hooks, camelCase modules, `SCREAMING_SNAKE` constants, conventional commits.

---

## 8. Readability

- **[Medium] The `as any` fog.** 65 casts across 12 files (worst: [app/story/[id].tsx](../app/story/[id].tsx) ×14, [app/digest/[id].tsx](../app/digest/[id].tsx) ×12, [app/(tabs)/index.tsx](../app/(tabs)/index.tsx) ×8). A reader cannot tell which fields actually exist on `currentDigest` at [index.tsx:148-158](../app/(tabs)/index.tsx#L148-L158) without opening three other files — which is exactly how F-1 shipped. Most casts evaporate once types are regenerated (§9).
- **[Medium] Subtle SSE re-buffering with no comment.** [lib/stream-chat.ts:92-95](../lib/stream-chat.ts#L92-L95): on JSON parse failure the line is pushed *back* onto the buffer and the loop breaks — this is the "partial JSON split across network chunks" case, and is the one clever trick in the file. It deserves the same why-comment quality the rest of the repo has. (Note: `parseSSELines` used in the fallback path lacks this behavior — see §3.)
- **[Medium] Time-picker state machine.** Five interacting `useState`s (`deliveryTime`, `pickerDate`, `pendingTime`, `showCustom`, `showAndroidPicker`) with platform-forked commit semantics ([settings.tsx:124-173](../app/(tabs)/settings.tsx#L124-L173)). Extract `useTimePicker` with named states.
- **[Low] Empty-string reaction sentinel.** `const next = type === "" ? "" : type` ([app/story/[id].tsx:71](../app/story/[id].tsx#L71)) is a no-op expression whose intent (empty = clear reaction) is invisible; note also that clearing never deletes the server row (§15).
- **Positive baseline worth stating:** comment discipline is excellent where it matters — [useAuth.ts:180-232](../hooks/useAuth.ts#L180-L232) explains every branch of the auth event machine; [app/_layout.tsx:99-127](../app/_layout.tsx#L99-L127) documents the AuthGate race; new contributors should imitate these.

---

## 9. Technical Debt

Prioritized by drag on development, not by age:

1. **[High — actively harmful] Stale generated types.** `types/supabase.ts` lacks `user_interactions`, `user_interest_scores` (confirmed absent), and the RFC-013 digest columns (`digest_style`, `hook_text`, `fun_fact`, `fun_fact_source_url` — acknowledged in comments at [hooks/useAuth.ts:111-116](../hooks/useAuth.ts#L111-L116) and [lib/userPreferences.ts:89-92](../lib/userPreferences.ts#L89-L92)). Every feature since RFC-013 pays an `as any` tax and loses column-name checking. Fix: add `npm run gen:types` (supabase CLI is already a devDependency, [package.json:73](../package.json#L73)) and run it in CI to fail on drift.
2. **[High — decision debt] Dual billing stacks.** RevenueCat is the mobile path (RFC-012), yet `@stripe/stripe-react-native` remains a dependency ([package.json:24](../package.json#L24)), `MaybeStripeProvider` still mounts ([app/_layout.tsx:55-78](../app/_layout.tsx#L55-L78)) with LogBox suppressions for its warnings ([:47-50](../app/_layout.tsx#L47-L50)), and `openCustomerPortal` targets the Stripe portal ([useSubscription.ts:91-98](../hooks/useSubscription.ts#L91-L98)) — which will be wrong for every IAP subscriber ("Premium · Active → Manage" in settings sends App Store subscribers to Stripe). Decide: keep Stripe only if web-subscriber parity is required, and gate the Manage row on entitlement *source*.
3. **[Medium] Orphaned/duplicated settings screens** (§3, §4) — every preference change is currently a 2-3 file edit.
4. **[Medium] Lint gate too lax** — no unused-imports, no `no-explicit-any`, so the two debt classes above regrow silently ([eslint.config.js](../eslint.config.js)).
5. **[Medium] Docs drift** — SITEMAP.md stale rows (Context section above); the repo's own rule says stale rows are worse than none.
6. **[Low] Postinstall patch scripts** ([scripts/patch-css-interop.js](../scripts/patch-css-interop.js), [scripts/patch-supabase-otel.js](../scripts/patch-supabase-otel.js)) and the metro stubs ([metro.config.js:22-62](../metro.config.js#L22-L62)) — well-documented, but each is a trap on dependency upgrades; add a comment with the upstream issue link and re-check on every SDK bump.
7. **[Low] `dist_test/` artifact, unused barrel, mixed quote styles** (§4, §7).
8. **Notably absent debt:** zero TODO/FIXME markers in product code; RFC docs carry the roadmap instead. Dependencies are current (Expo 55 / RN 0.83 / React 19.2 / supabase-js 2.106) and `npm audit` is clean.

---

## 10. Security Vulnerabilities

**Posture is strong** (see Executive Summary list). Findings, worst first:

- **[High — cross-repo dependency] Money-spending edge functions rely on server-side hardening this repo can't see.** The client sends `force: true` generation requests ([hooks/useGenerateDigest.ts:48-56](../hooks/useGenerateDigest.ts#L48-L56)) and streams chat ([lib/stream-chat.ts:38-45](../lib/stream-chat.ts#L38-L45)); the parent repo's CLAUDE.md still documents functions accepting unauthenticated requests. This repo added [scripts/probe-auth.mjs](../scripts/probe-auth.mjs) to verify 401s post-deploy — good — but it is **manual-only**. Fix: run `npm run probe:auth` as a scheduled CI job (or post-deploy hook) so a regression in the parent repo pages someone here. Client-side, also consider a UI-side per-session cap on generate taps (each tap = up to 5 AI calls).
- **[Medium] Client-side notification inserts are unconstrained by type.** `sendTestNotification` ([features/notifications/services/notificationService.ts:123-147](../features/notifications/services/notificationService.ts#L123-L147)) proves RLS lets any authenticated client insert arbitrary `notifications` rows (any `type`, any `priority`, any `data` payload) for itself. The UI gates it behind `__DEV__` ([NotificationSettings.tsx:160](../features/notifications/screens/NotificationSettings.tsx#L160)), but the *policy* ships to production, and `data.digestId/storyId` from a self-inserted row flows into navigation. Deep-link sanitization ([deepLinking.ts:14](../features/notifications/utils/deepLinking.ts#L14)) contains it, so impact is self-spoofing only — still, tighten the RLS insert policy (server-only inserts, or a `type` allowlist) before launch.
- **[Low] Hardcoded production URL + anon key fallbacks** ([lib/config.ts:19-21](../lib/config.ts#L19-L21), duplicated in [scripts/probe-auth.mjs:13-17](../scripts/probe-auth.mjs#L13-L17)). The anon key is a public credential by design and the rationale is documented — the real hazard is *silent environment defaulting*: a staging build with a typo'd env var quietly talks to production. Fix: in release builds (`!__DEV__`), throw at startup if `extra.supabaseUrl` is unset instead of falling back.
- **[Low] Chat history persisted in plaintext AsyncStorage** ([lib/chatStore.ts:51-63](../lib/chatStore.ts#L51-L63)). Mitigations already present (50-message cap, 10 KB truncation, streaming rows stripped). If chat ever includes account/personal data, move to SecureStore or encrypt-at-rest; today it's acceptable.
- **[Low] Password policy enforced client-side only** (8 chars, [app/(auth)/sign-up.tsx:32-35](../app/(auth)/sign-up.tsx#L32-L35)). Confirm the same minimum in Supabase Auth settings; note as config-check, not code change.
- **Clean:** no secrets in the tree (gitleaks in CI); `.env` ignored; RevenueCat/Stripe/Sentry keys are public-class; OAuth uses PKCE code exchange ([lib/auth/googleAuth.ts:22-31](../lib/auth/googleAuth.ts#L22-L31)); account deletion is a server-side function behind confirm ([settings.tsx:212-234](../app/(tabs)/settings.tsx#L212-L234)).

---

## 11. SQL Injection / XSS Risks

- **No raw SQL anywhere** — all access is PostgREST builder or RPC; parameters are encoded by supabase-js. No string-concatenated queries.
- **[Low, pattern-level] Interpolated `.or()` cursor filters.** [hooks/useStories.ts:177-179](../hooks/useStories.ts#L177-L179), [221-223](../hooks/useStories.ts#L221-L223), [hooks/useDigests.ts:91-93](../hooks/useDigests.ts#L91-L93) build PostgREST filter strings by template-interpolating cursor values. Today those values only ever come from prior DB rows (timestamps/UUIDs), so this is **not exploitable as written** — but the pattern is one refactor away from feeding user input into filter grammar (a crafted value containing `,` or `)` changes the filter's meaning). Fix: when extracting the shared paginator (§3), validate cursor fields against ISO-timestamp/UUID regexes before interpolation.
- **XSS:** React Native `Text` doesn't interpret HTML; there are no WebViews rendering fetched HTML, no `dangerouslySetInnerHTML` equivalents, no `eval`. External URLs open in `expo-web-browser` ([app/story/[id].tsx:122-141](../app/story/[id].tsx#L122-L141)); the `https://` prefixing there also neutralizes scheme tricks (`javascript:` becomes a hostname).
- **CSRF:** not applicable — bearer-token API, no cookie-authenticated endpoints.
- **Deep-link injection:** handled properly with an allowlist charset ([deepLinking.ts:14-17](../features/notifications/utils/deepLinking.ts#L14-L17)) and tests covering traversal/encoded payloads ([deepLinking.test.ts:61-68](../features/notifications/__tests__/deepLinking.test.ts#L61-L68)) — with the caveat that the parser isn't wired to OS URL events yet (§4).

---

## 12. Error Handling

Centralized reporting is in place: query/mutation cache errors → Sentry ([lib/query-client.ts:7-11](../lib/query-client.ts#L7-L11)); root + per-screen `ErrorBoundary` with Sentry capture ([components/ErrorBoundary.tsx:30-38](../components/ErrorBoundary.tsx#L30-L38)); `console.*` stripped from prod except error/warn ([babel.config.js:20-22](../babel.config.js#L20-L22)).

- **[High] Optimistic writes with no rollback and unhandled rejections.** `handleBookmark` updates Zustand, then `await toggleBookmarkMutation.mutateAsync(...)` with **no try/catch** ([app/story/[id].tsx:110-120](../app/story/[id].tsx#L110-L120); same in [components/StoryCard.tsx:106-114](../components/StoryCard.tsx#L106-L114)); `handleReaction` likewise ([story/[id].tsx:69-82](../app/story/[id].tsx#L69-L82)). On a failed insert: unhandled promise rejection *and* the local bookmark stays toggled while the DB didn't change — state diverges until next cold start. Fix: catch, revert the store, toast. (The mutation-cache Sentry hook records it, but the user sees a lie.)
- **[High] Preference saves silently swallowed.** All 8 `.catch(() => {})` persist sites in the settings hub and feed (§3 list). Only `toggleChannel` does it right — rollback + alert ([settings.tsx:184-194](../app/(tabs)/settings.tsx#L184-L194)). A user whose network dropped believes their topics/tone/schedule changed; the next digest generation uses stale server prefs. Fix once in the `useSavePreferences` facade.
- **[Medium] Onboarding completion can silently strand a mismatch.** [app/(onboarding)/preview.tsx:88-121](../app/(onboarding)/preview.tsx#L88-L121): if `complete_onboarding` RPC fails it falls back to a `profiles` update, but if *that* also fails the outer `catch {}` swallows everything, local state says onboarding is complete, and the DB says it isn't — next cold start drops the user back into onboarding with their selections already saved-ish. At minimum log to Sentry (currently invisible) and retry on next launch.
- **[Medium] Failed chat leaves a phantom message.** On stream error, [app/(tabs)/chat.tsx:84-89](../app/(tabs)/chat.tsx#L84-L89) sets the placeholder assistant message's content to `""` but never removes it — an empty bubble renders and (because `isStreaming` is cleared) may persist to storage. Add `removeLastMessage()` to the chat store for the error path.
- **[Low] `openCustomerPortal` maps all failures to `undefined`** → generic "Could not open billing portal" with no Sentry breadcrumb ([useSubscription.ts:91-98](../hooks/useSubscription.ts#L91-L98)).
- **[Low] Intentional swallows are fine but should say so uniformly** — `useTrackInteraction` documents it ([hooks/useTrackInteraction.ts:39-41](../hooks/useTrackInteraction.ts#L39-L41)); the credits fetch `.catch(() => {})` at [useAuth.ts:173](../hooks/useAuth.ts#L173) doesn't.

---

## 13. Database Query Optimization

- **[Medium] Story detail = 3 round trips that could be 1.** [app/story/[id].tsx:60-62](../app/story/[id].tsx#L60-L62) runs `useStory` + `useCitations` + `useSummaryBlocks` separately. PostgREST supports nested selects: `stories.select("*, citations(*), summary_blocks(*)")` — one request, and the child ordering can be expressed with foreign-table order params. On mobile latencies this is the single biggest perceived-speed win on the most-visited detail screen.
- **[Medium] Feed mount fan-out: ~7 concurrent queries** (stories page, digests, global-important, recently-viewed, interest scores, conditional feed_prefs, unread count). Two are trimmable: `feed_prefs` ([index.tsx:61-74](../app/(tabs)/index.tsx#L61-L74)) refetches `user_preferences` that `useAuth` already loaded — share a `["user_preferences", userId]` query instead; and `useGlobalImportantStories` + the main list could be one query with an `or(importance_score.gte.0.85, category_slug.in....)` — though the current 15-min staleTime split ([useStories.ts:265-268](../hooks/useStories.ts#L265-L268)) is a reasonable trade; keep if the 5-row query is cheap.
- **[Low] Exact counts on every notifications page.** `count: "exact"` runs a count query per page fetch ([notificationService.ts:37](../features/notifications/services/notificationService.ts#L37)); `hasMore` only needs `data.length === PAGE_SIZE`, and the unread badge already has its own head-count query ([:61-65](../features/notifications/services/notificationService.ts#L61-L65)). Drop the count.
- **[Low] `select("*")` on detail/citations/blocks/notifications** — modest over-fetch (list views already use tight projections). Worth tightening only for `stories.*` (has `embedding`-class wide columns? unknown — check row width when regenerating types).
- **Index expectations to verify server-side** (client query shapes imply them): `stories (moderation_status, published_at DESC, id DESC)` + `category_slug`; `bookmarks (user_id, created_at DESC, story_id DESC)`; `notifications (user_id, read, created_at DESC)`; `user_interactions (user_id, interaction_type, created_at)`; `digest_stories (digest_id, display_order)`. Keyset pagination is already the right call — no OFFSET anywhere.
- **Good:** dedup/idempotency invariants respected; `useGenerateDigest` parallelizes with `Promise.allSettled` and caps at 5 topics ([useGenerateDigest.ts:39-42](../hooks/useGenerateDigest.ts#L39-L42)).

---

## 14. Frontend Rendering Optimization

- **[High] The feed recomputes its entire ranking pipeline on every render.** `useRankedStories` filters, copies, and sorts on each call with no memoization ([hooks/useInterestScores.ts:86-115](../hooks/useInterestScores.ts#L86-L115)), then the screen re-sorts by date and double-filters ([app/(tabs)/index.tsx:150-155](../app/(tabs)/index.tsx#L150-L155)). Every state twitch (chat open, category pill, fatigue tick) produces a **new array identity** for `FlatList.data`, re-rendering every visible `StoryCard` (not `React.memo`-wrapped). Fix: `useMemo` the pipeline keyed on `[rawStories, seenIds, globalStories, fatigueLevel, interestScores]`, memoize `StoryCard`, and note the double sort is redundant — `byDate` immediately discards the ranking order `useRankedStories` just computed (either rank *or* date-sort; doing both back-to-back is a logic smell too).
- **[Medium] Whole-store Zustand subscriptions.** `useAppStore()` without a selector subscribes to every field: [index.tsx:54](../app/(tabs)/index.tsx#L54), [settings.tsx:113](../app/(tabs)/settings.tsx#L113), [story/[id].tsx:56](../app/story/[id].tsx#L56), [archive.tsx:71](../app/(tabs)/archive.tsx#L71), [useInterestScores.ts:8](../hooks/useInterestScores.ts#L8), and `useAuth` in the root layout ([useAuth.ts:30-43](../hooks/useAuth.ts#L30-L43)). Any credit sync or fatigue increment re-renders the root tree. The codebase already knows the right pattern (`useAppStore((s) => s.isDarkMode)`, [app/_layout.tsx:85](../app/_layout.tsx#L85)) — apply it consistently (Zustand v5 `useShallow` for multi-field picks).
- **[Medium] `keyExtractor` falls back to `Math.random()`** ([app/(tabs)/library.tsx:49](../app/(tabs)/library.tsx#L49)) — any null-ish row gets a new key every render, defeating reconciliation and recycling. The `filter(Boolean)` upstream ([useStories.ts:228](../hooks/useStories.ts#L228)) makes nulls impossible; delete the fallback.
- **[Low] `ListHeaderComponent`/`ListFooterComponent` as inline elements** ([index.tsx:203-417](../app/(tabs)/index.tsx#L203-L417)) — new element identity per render is mostly fine in RN, but combined with the data-identity churn above it guarantees full-list work; fixes itself once the pipeline is memoized.
- **Good:** virtualization tuned (`windowSize={5}`, `maxToRenderPerBatch={10}`, [index.tsx:432-433](../app/(tabs)/index.tsx#L432-L433)); Reanimated used for banner gestures on the UI thread ([InAppNotificationBanner.tsx:78-98](../features/notifications/components/InAppNotificationBanner.tsx#L78-L98)); console stripped in prod; heavy native SDKs stubbed out of Expo Go/web bundles ([metro.config.js](../metro.config.js)).

---

## 15. Caching

- **Defaults are sane and documented:** 5-min staleTime / 30-min gc / retry 1 / `refetchOnReconnect: "always"` ([lib/query-client.ts:13-26](../lib/query-client.ts#L13-L26)); subscription checks TTL-cached 5 min with an `entitlements` fallback ([hooks/useAuth.ts:128-149](../hooks/useAuth.ts#L128-L149)); archive queries key on premium tier so cutoff changes don't serve stale windows ([hooks/useDigests.ts:33](../hooks/useDigests.ts#L33)).
- **[Medium] Reactions are cached only in unpersisted Zustand.** `setReaction` writes local state and upserts to DB ([app/story/[id].tsx:69-82](../app/story/[id].tsx#L69-L82)), but nothing ever *reads* `reactions` back from the server — after any app restart every story shows no active reaction even though the DB row exists, and re-reacting silently overwrites. Also, clearing a reaction (`type === ""`) skips the server call entirely ([:79-81](../app/story/[id].tsx#L79-L81)), so the DB keeps the old reaction forever. Fix: hydrate reactions in `syncUserData` (like bookmarks, [useAuth.ts:120-126](../hooks/useAuth.ts#L120-L126)) and delete the row on clear.
- **[Medium] Bookmark dual-cache can desync.** Source of truth for the UI is `store.bookmarks` (hydrated once at login), while `["bookmarks"]` query cache backs the Library list. A failed toggle updates neither consistently (§12), and a successful toggle updates the store + invalidates the query — but nothing re-syncs the store from the server after login-time. Acceptable if the rollback fix lands; consider deriving `isBookmarked` from the query cache instead to kill the second copy.
- **[Low] Duplicate cache entries for the same server row:** `["feed_prefs", userId]` vs the prefs loaded in `useAuth` (§13); interest scores exist in both the query cache and Zustand (documented sync effect, [useInterestScores.ts:36-40](../hooks/useInterestScores.ts#L36-L40)) — fine, but pick one for new code.
- **[Low] `useCredits` writes to Zustand inside `queryFn`** ([hooks/useCredits.ts:31](../hooks/useCredits.ts#L31)) — a side effect in the fetcher runs on background refetches too; harmless here but move to an effect/`onSuccess`-style pattern for predictability.

---

## 16. Big-O Complexity

Data sizes are small (feed pages of 15, ≤365 digests, ≤50 chat messages), so nothing here is a fire — but two are in per-render hot paths:

- **[Medium] `applyFatigueRebalancing` is O(n²)** via `result.includes(s)` inside the merge loop ([hooks/useInterestScores.ts:153-155](../hooks/useInterestScores.ts#L153-L155)); it also runs `scored.slice(0,2).includes(c)` per candidate ([:162](../hooks/useInterestScores.ts#L162)). Because it executes on *every feed render* once fatigue ≥ 0.4 (§14), the quadratic cost multiplies with the render-churn problem. Fix: build a `Set` of pushed ids — O(n); memoizing the pipeline reduces how often it runs at all.
- **[Low] `bookmarks.includes(story.id)` per card render** ([components/StoryCard.tsx:88](../components/StoryCard.tsx#L88), [story/[id].tsx:64](../app/story/[id].tsx#L64), [store.ts:110](../lib/store.ts#L110)) — O(bookmarks) per card, O(n·m) per list render for a heavy bookmarker. Store bookmarks as a `Set`/record in Zustand (toggle also becomes O(1)).
- **[Low] `useRankedStories` sort is O(n log n) with `scoreStory` recomputed per comparison** ([useInterestScores.ts:105-107](../hooks/useInterestScores.ts#L105-L107)) — decorate-sort-undecorate (compute scores once into a map) if pages grow; fine at 15-50 items.
- **Fine as-is:** `groupNotifications` O(n) single pass; `SecureStoreAdapter` serial chunk I/O bounded at ~3 chunks; chat history capped at 50 with slice; `parseSSELines` linear.

---

## 17. Folder Structure

**Verdict: conventional and mostly good; one strategic inconsistency.**

- Matches expo-router conventions exactly (`app/` groups, dynamic segments, layout files), and the `features/notifications/` slice is a model of ownership: everything from provider to tests in one subtree.
- **[Medium] The hybrid model is undeclared.** Notifications got a vertical slice; stories/digests/bites — the *core product* — are horizontal: queries in `hooks/`, ranking in `hooks/useInterestScores.ts`, parsing in `lib/`, UI in `components/` + `components/bites/`, and orchestration inside two screens. A change to "digests" touches 4+ top-level directories with no owner. Recommendation (mechanical, import-path-only):

```
features/
  digest/            # feed, ranking, generation
    hooks/           # useStoriesInfinite, useDigests, useGenerateDigest, ranking.ts
    components/      # StoryCard, DigestSection, EmergingSignalCard, bites/…
    services/        # stories.ts, digests.ts (extracted query builders — §5)
  chat/              # streamChat, chatStore, DigestAIChat, useStreamingChat
  billing/           # revenuecat.ts, useSubscription, useCredits, Paywall
  preferences/       # userPreferences, useSavePreferences facade, channels/tones constants
  notifications/     # (unchanged — already the template)
components/ui/       # keep: true cross-feature primitives only
lib/                 # keep: supabase client, config, query-client, store
```

- Alternatively, *decide* to stay layered and fold `features/notifications` back — the harmful state is only the undocumented split, because contributors imitate whichever half they saw last.
- **[Low] `components/` flat-mixes tiers:** app-shell (`AppSplashScreen`, `ErrorBoundary`), digest domain (`StoryCard`, `EmergingSignalCard`), onboarding (`TopicSelector`, `ToneCard`) in one directory, while `bites/` is nested. Group by feature per the above.
- **[Low] Token mirror drift risk:** [constants/theme.ts:4-5](../constants/theme.ts#L4-L5) is a hand-synced copy of both the web app's CSS tokens *and* [tailwind.config.js](../tailwind.config.js). Make `tailwind.config.js` `require()` the values from `constants/theme.ts` so there is one source in this repo.

---

## Key Correctness Findings (cross-referenced above)

| ID | Sev | Finding |
|---|---|---|
| **F-1** | **High** | **Bites hook/fun-fact can never render.** [app/(tabs)/index.tsx:186-188](../app/(tabs)/index.tsx#L186-L188) reads `currentDigest?.hook_text / fun_fact / fun_fact_source_url`, but `currentDigest` comes from `useDigests`, whose projection [hooks/useDigests.ts:8-9](../hooks/useDigests.ts#L8-L9) does not select those columns — they are always `undefined`, so `DigestHook` ([components/bites/DigestHook.tsx:15](../components/bites/DigestHook.tsx#L15)) and `MorselFooter` always render nothing. Hidden by the `as any` cast at [index.tsx:148](../app/(tabs)/index.tsx#L148). Fix: add the three columns to `DIGEST_LIST_COLUMNS` (regenerating types first makes the compiler prove it), plus a regression test per the repo's TDD rule. |
| **F-2** | **High** | **Optimistic bookmark/reaction/preference writes never roll back and can throw unhandled** (§12). |
| **F-3** | **High** | **Free-tier topic cap is 1, 3, or unbounded-grandfathered depending on which screen you use** — onboarding allows 1 ([onboarding/topics.tsx:57](../app/(onboarding)/topics.tsx#L57)), settings hub allows 3 ([settings.tsx:26](../app/(tabs)/settings.tsx#L26)), orphaned-but-reachable-on-web topics screen allows keeping any N ([app/settings/topics.tsx:31](../app/settings/topics.tsx#L31)). Directly monetization-relevant. Fix: one `entitlements.ts` constant consumed everywhere; verify intended value against [docs/PAYMENT_ENTITLEMENT.md](PAYMENT_ENTITLEMENT.md). |
| **F-4** | Medium | **AI digest-config chat promises but doesn't apply.** `DigestAIChat` says "I'll update your settings automatically" ([components/DigestAIChat.tsx:35](../components/DigestAIChat.tsx#L35)) and extracts a validated `DigestConfig`, but the feed only renders a summary chip ([index.tsx:264-271](../app/(tabs)/index.tsx#L264-L271)) — nothing calls `persistUserPreferences`/`validateDigestConfig` with it. Either persist (with confirm UI) or change the copy. |
| **F-5** | Medium | **Stripe customer portal shown to IAP subscribers** (§9 item 2). |
| **F-6** | Low | **Reactions lost on restart & never cleared server-side** (§15). |
| **F-7** | Low | `credits.creditsUsed / credits.creditsLimit` division without a zero guard ([settings.tsx:322-326](../app/(tabs)/settings.tsx#L322-L326)) — a `credits_limit = 0` row renders `NaN%` width. |
| **F-8** | Low | `NotificationCenter` main list root misses `dark:bg-dark-background` ([NotificationCenter.tsx:94](../features/notifications/screens/NotificationCenter.tsx#L94)) — light background flash in dark mode. |

---

## Prioritized Action Plan

### Fix now (before beta submission) — Critical/High
1. **Regenerate `types/supabase.ts`** via `supabase gen types` npm script; add missing tables/columns; burn down the `as any` casts that then fail to compile. *(Unlocks 2.)*
2. **F-1:** add `hook_text, fun_fact, fun_fact_source_url` to `DIGEST_LIST_COLUMNS` + failing-first regression test.
3. **F-3:** single `FREE_TOPIC_CAP` in one module; align onboarding/settings/sub-screen; delete or re-wire the orphaned settings screens at the same time (kills the duplication and the drift vector together).
4. **F-2 + preference swallows:** introduce `useSavePreferences()` facade with rollback + user-visible failure; wrap `mutateAsync` calls in bookmark/reaction handlers with revert-on-error.
5. **Billing decision (F-5):** remove `MaybeStripeProvider` + Stripe dep or gate the Manage row by entitlement source; rename `subscribe`→`purchase` while touching it.
6. **CI probe:** run `npm run probe:auth` on a schedule so edge-function auth regressions in the parent repo are caught from here.

### Schedule (next 2-3 sprints) — Medium
7. Feed performance batch: memoize ranking pipeline, `React.memo(StoryCard)`, Zustand selectors everywhere, `Set`-based bookmarks, fix `keyExtractor` fallback, Set-based `applyFatigueRebalancing`.
8. Extract shared modules: `constants/channels.ts`, `constants/ranking.ts`, keyset-paginator helper (with cursor validation), `useStreamingChat`, `useTimePicker`; collapse story detail to one nested select.
9. Decompose the two god screens (settings sections, `useFeedData`).
10. Lint hardening: `eslint-plugin-unused-imports`, `@typescript-eslint/no-explicit-any` (error on new code), Prettier. Delete confirmed dead exports (§4) in the same PR so the new rules start green.
11. F-4 (apply or reword AI config chat), F-6 (hydrate + clear reactions), wire-or-delete: analytics `initAnalytics`, OS deep-link listener.
12. Tighten `notifications` RLS insert policy (server-only or type allowlist).

### Defer / accept — Low
13. Remove `dist_test/` + gitignore entry; refresh SITEMAP.md rows; unused barrel deletion.
14. F-7 zero-guard, F-8 dark-mode background, empty-bubble cleanup in chat error path, hardcoded hex → tokens.
15. Drop redundant `QueryClientProvider` in tabs layout; drop `NotificationContext`/`PushContext` in favor of the existing Zustand store.
16. Folder-structure migration (§17) — do it opportunistically per-feature as items 7-9 touch those files, not as a big-bang move.

---

*Generated by engineering audit on 2026-07-03. Verification commands: `npm run typecheck && npm run lint && npm run test:ci && npm audit`.*
