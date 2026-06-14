---
name: mobile-qa
description: Manual QA checklist for iOS/Android builds — offline, deep links, push, keyboard, safe area, platform divergence, a11y, perf.
---

# Mobile QA

## When to use
- Before merging a UI / interaction change.
- Before cutting an EAS Build.
- After upgrading Expo SDK or a native module.

## Process — run each item, mark PASS / FAIL / N/A
1. **Cold start.** App opens in <3s on iPhone 12 / Pixel 6. Splash → first screen, no white flash.
2. **Auth gate.** Logged-out user lands on `/(auth)/welcome`. Logged-in but onboarding-incomplete lands on `/(onboarding)/topics`. Force-quit + reopen preserves state.
3. **Onboarding flow.** All 5 steps reachable, back nav works, no progress lost on background→foreground.
4. **Digest feed.** Pull-to-refresh works. List scrolls smoothly (no dropped frames in dev menu). Stories render with category pills.
5. **Story detail.** Citations open `expo-web-browser`. Reactions persist after navigation away+back.
6. **AI chat.** Streaming response renders incrementally. Send-while-streaming is handled. Network drop mid-stream shows a recoverable error.
7. **Offline behavior.** Airplane mode: cached stories visible. New fetch shows offline state, not infinite spinner.
8. **Deep links.** `lumi://story/<id>` opens the story screen (cold and warm start).
9. **Push notifications.** Permission prompt fires once. Tapping a delivered notification deep-links correctly. Quiet hours suppress correctly (see `features/notifications/utils/quietHours.ts`).
10. **Keyboard avoidance.** Sign-in, sign-up, chat composer all keep input visible above keyboard on iOS + Android.
11. **Safe area.** Tab bar and headers respect notch / home indicator on iPhone 14 Pro and Pixel 7.
12. **iOS ↔ Android divergence.** Haptics, native pickers, status bar style — verify both.
13. **A11y.** VoiceOver and TalkBack reach every interactive element in tab order. Dynamic type at iOS Larger Accessibility Sizes doesn't truncate.
14. **Reduced motion.** Animations honor `AccessibilityInfo.isReduceMotionEnabled()` if used.
15. **Touch targets.** ≥44pt iOS / ≥48dp Android on every Pressable.
16. **Background → foreground.** Session refresh works after >1h backgrounded (Supabase refresh token rotation).
17. **Stripe PaymentSheet.** Test card succeeds. Cancel + retry doesn't double-charge. Verify `entitlements` updates after purchase.
18. **App size.** Note bundle size delta vs. previous build.

## Output format
```
MOBILE QA — <build identifier>
Device matrix: iPhone <model>/<iOS>, Pixel <model>/<Android>

| # | Check | iOS | Android | Notes |
|---|-------|-----|---------|-------|
| 1 | Cold start | PASS | PASS | |
...

Blockers: <list>
```

## Rules and constraints
- A check is only PASS if you actually observed the behavior on a real device or simulator. No "should work."
- Capture screenshots / screen recordings for any FAIL.
