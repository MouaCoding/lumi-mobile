---
name: web-qa
description: QA checklist for the Metro web bundle (npm run web) — responsive, a11y, perf, Safari quirks.
---

# Web QA

## When to use
- Before merging a UI change that affects `app/(tabs)/` or any screen rendered on web.
- Note: Lumi Mobile uses Expo's Metro web output (`app.config.ts:28-32`, `output: "static"`). This is not the production web app (that lives in the parent repo). Web here is primarily a developer convenience and a fallback.

## Process
1. **Bundle & load.** `npm run web` succeeds. First paint < 2s on throttled Fast 3G in DevTools.
2. **Responsive.** 320px (small phone) → 1440px (laptop) — no horizontal scroll, no clipped content, touch targets remain ≥44px.
3. **Keyboard nav.** Tab order is logical across the auth → onboarding → tabs flow. Visible focus ring on all interactive elements.
4. **Screen reader.** VoiceOver (Safari) or NVDA (Firefox) reaches every action. Headings have correct levels.
5. **Color contrast.** WCAG AA (4.5:1 body, 3:1 large) for all text on `background`/`card`/`muted` surfaces. Verify with axe DevTools.
6. **Loading / empty / error states.** Every data-fetching screen has all three. No raw "Error: …" strings shown to users.
7. **Error boundaries.** `<ErrorBoundary>` at `components/ErrorBoundary.tsx` catches render errors and shows recovery UI.
8. **Safari quirks.** Date pickers, sticky positioning, smooth scroll — verify Safari iOS + Safari macOS.
9. **Bundle size delta.** Compare `dist/` size to `main` baseline. Note any new dep > 30KB gzipped.
10. **Hydration.** No console errors on first load. No "Text content did not match" warnings.

## Output format
```
WEB QA — <branch>

| # | Check | Result | Notes |
|---|-------|--------|-------|
| 1 | Bundle & load | PASS | TTI 1.4s |
...

Bundle size delta: +<n>KB gzipped
Blockers: <list>
```

## Rules and constraints
- Don't claim a check passed without running it.
- Capture screenshots for any FAIL.
- If a web-only bug only reproduces on Safari, note browser + version.
