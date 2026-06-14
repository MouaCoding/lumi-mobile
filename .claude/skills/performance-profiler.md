---
name: performance-profiler
description: Measured performance review — startup, bundle, list virtualization, re-renders, JS-thread blocking.
---

# Performance profiler

## When to use
- Before merging a change that touches lists, providers, animations, or imports a new heavy dep.
- After upgrading Expo / RN / Reanimated.
- When the user reports lag / jank.

## Process
1. **Bundle baseline.** `npx expo export --platform web --output-dir dist_test` then sum `dist_test/static/js/*`. Compare to previous baseline. Flag any new chunk > 30KB gzipped.
2. **Startup.** Measure cold start by recording the simulator screen — splash → first interactive frame. iOS target <2.5s, Android target <3.5s.
3. **List virtualization.** Every list of unbounded length uses `FlatList` (or `FlashList` once added). Stable `keyExtractor`. `getItemLayout` if items are uniform.
4. **Re-renders.** Use React DevTools profiler in dev. Flag any component re-rendering on unrelated state updates. Inspect Zustand selectors — they should select narrowly, not the whole store.
5. **Reanimated worklets.** Confirm `react-native-worklets` is loaded once (see `babel.config.js:7` — `worklets: false` to avoid double registration). No JS-thread work inside worklets.
6. **Image strategy.** Remote images use `expo-image` with cache policy. Avatars / icons sized via Tailwind `w-*/h-*`, not via inline style props that defeat caching.
7. **Provider tree.** New providers in `app/_layout.tsx` must not cause the tab tree to re-render on unrelated updates.
8. **N+1 queries.** TanStack Query hooks fetch in parallel, not in `useEffect` chains.

## Output format
```
PERF PROFILE — <scope>

Measurements:
- Bundle: <baseline>KB → <new>KB (delta <±n>KB)
- Cold start iOS: <n.n>s (target 2.5s)
- Cold start Android: <n.n>s (target 3.5s)
- Re-render hotspots: <component, count>

Findings (impact-ranked):
- [HIGH] <one line> — path:line
  Measured: <number>
  Remediation: <one line>
- [MEDIUM] ...
- [LOW] ...

Unmeasured / [UNVERIFIED]:
- <thing> — reason
```

## Rules
- Every claim is either a measured number or `[UNVERIFIED]`. No "should be faster."
- Don't propose memoization without measuring the re-render cost first.
- Don't add `useMemo` / `useCallback` to components that don't feed memoized children — it's noise.
