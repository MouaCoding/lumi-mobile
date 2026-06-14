---
name: accessibility-auditor
description: WCAG 2.2 AA for mobile + VoiceOver/TalkBack + dynamic type + touch targets + reduced motion.
---

# Accessibility auditor

## When to use
- Before merging any UI change.
- During the `mobile-qa` pass (this skill provides the a11y subset).
- When introducing a new interactive component or icon-only button.

## Checks
1. **Accessible labels.** Every `Pressable`, `TouchableOpacity`, icon-only button has `accessibilityLabel` and `accessibilityRole`.
2. **Hint text.** Non-obvious actions add `accessibilityHint` (e.g., "Opens the source article in your browser").
3. **Traits.** State-bearing controls (toggles, tabs, selected pills) set `accessibilityState={{ selected, disabled }}` correctly.
4. **Dynamic type.** Text scales with iOS Larger Accessibility Sizes. No fixed line heights that clip wrapped text. Verify the digest feed and settings at the largest size.
5. **Touch targets.** ≥44pt iOS / ≥48dp Android. Check icon-only Pressables (back button, reaction emojis, notification bell).
6. **Color contrast.** WCAG AA: 4.5:1 for body text, 3:1 for ≥18pt text and UI components. The cream/copper/teal palette in `tailwind.config.js` is verified for main combos — flag custom inline colors.
7. **No color-only state.** Selected pill / active tab / error state must combine color with shape, icon, or weight.
8. **VoiceOver / TalkBack order.** Tab order follows visual order. No floating elements that hijack focus.
9. **Reduced motion.** Big animations (LumiAnimation, splash) honor `AccessibilityInfo.isReduceMotionEnabled()`.
10. **Form labels.** Sign-in / sign-up / settings forms have labels associated with inputs. Error messages are announced (`accessibilityLiveRegion="polite"` or equivalent).
11. **Modals & sheets.** Notification permission modal, paywall sheet, Stripe PaymentSheet — focus trapped, escape dismisses, return focus to trigger.
12. **Web build.** Same rules via ARIA on the web target (`output: "static"` Metro bundle).

## Output format
```
A11Y AUDIT — <scope>

Findings (severity-ranked):
- [BLOCKER] <one line> — path:line
- [MAJOR] ...
- [MINOR] ...

Checks executed: <n>
Checks N/A (no relevant code in scope): <n>
```

## Rules
- A "no issues found" verdict still lists which checks were executed.
- Cite `path:line` for every finding.
- Don't suggest alt text for purely decorative images — they should be `accessibilityElementsHidden`.
