---
name: dependency-auditor
description: Required before any new npm dependency lands — license, maintenance, bundle, CVEs, redundancy with existing deps.
---

# Dependency auditor

## When to use
- The user wants to add a new dependency.
- A PR introduces a `package.json` `dependencies` or `devDependencies` change.
- After `npm install` introduces unexpected transitive changes in the lockfile.

## Process
1. **Identify the package** — name, version requested, intended use.
2. **License.** Must be MIT, Apache-2.0, ISC, BSD-2/3, or BlueOak. Flag GPL/AGPL/copyleft.
3. **Maintenance signal.** Check: last publish date (<12 months), open issue count, weekly downloads (>1k/wk is reasonable), GitHub stars relative to category. Source: `npm view <pkg> time.modified` and the package's npm page.
4. **Bundle impact.** Look up `bundlephobia.com/package/<pkg>@<version>`. Note minified + gzipped size. Flag any single package > 30KB gzipped without strong justification.
5. **CVE check.** Run `npm audit --audit-level=high` after install. Flag any direct or transitive high/critical.
6. **Transitive blast.** Compare lockfile lines before/after — any new package that brings >20 transitive deps is a smell.
7. **Redundancy check.** Could the existing deps do this? Specifically check `lodash` use cases (often replaceable), date libs (we have none — don't add Moment), HTTP clients (we use `fetch` directly).
8. **Native code.** Does it require a `prebuild`? Does it ship a native module? Confirm Expo SDK 58 compatibility — only `expo-*` and well-known RN libs are safe in Expo Go.
9. **Replaceability.** Is there a thin alternative in `expo-*` or `react-native-*` ecosystem? Prefer Expo-maintained packages.

## Output format
```
DEPENDENCY AUDIT — <pkg>@<version>

License: <SPDX> ✓ | ✗
Last publish: <date>
Weekly downloads: <n>
Bundle: <minified>KB / <gzipped>KB gzip
CVEs: <high/critical count>
Transitive deps added: <n>
Native code: yes/no
Expo-Go safe: yes/no

Verdict: APPROVE | REJECT | APPROVE-WITH-CONDITIONS

Reason: <one paragraph>

Alternatives considered:
- <alt> — rejected because <reason>
```

## Rules
- Don't approve a dep that adds >30KB gzipped without a measured benefit.
- Don't approve unmaintained packages (last publish > 18 months).
- Don't approve native modules in Expo Go projects unless we're already on a dev client.
- Document the decision in `docs/adr/` if the dep crosses a category boundary (state, networking, storage, payments).
