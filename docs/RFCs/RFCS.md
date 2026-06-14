# Lumi Mobile — RFC Master Index

**Version:** 1.0  
**Date:** 2026-05-18

---

## Implementation Roadmap Overview

These RFCs cover the **remaining 16 features** required to reach production readiness. All features in this list are either unimplemented or partially implemented. Already-shipped features are documented in `docs/FEATURES.md`.

**Critical path:**  
RFC-001 → RFC-002 → RFC-003 → RFC-004 → RFC-005 → RFC-006 → RFC-007 → RFC-008 → RFC-009 → RFC-010

RFCs must be implemented **strictly in sequential order**. Each RFC assumes all prior RFCs are complete.

---

## RFC Table

| ID | Title | Priority | Complexity | Features Covered | Predecessors | Successors |
|----|-------|----------|------------|-----------------|--------------|------------|
| [RFC-001](RFC-001-App-Foundation-Build-Setup.md) | App Foundation & Build Setup | Critical | Low | F002, F003 | — | RFC-002 |
| [RFC-002](RFC-002-OAuth-Social-Authentication.md) | OAuth Social Authentication | Should Have | Medium | F007, F008 | RFC-001 | RFC-003 |
| [RFC-003](RFC-003-External-Source-Link.md) | External Source Link | Should Have | Low | F036 | RFC-002 | RFC-004 |
| [RFC-004](RFC-004-Infinite-Scroll-Pagination.md) | Infinite Scroll & Pagination | Should Have | Medium | F028, F043, F045 | RFC-003 | RFC-005 |
| [RFC-005](RFC-005-Chat-Message-Persistence.md) | Chat Message Persistence | Could Have | Medium | F039 | RFC-004 | RFC-006 |
| [RFC-006](RFC-006-Edge-Function-Security.md) | Edge Function Security Hardening | Must Have | Medium | F011, F012 | RFC-005 | RFC-007 |
| [RFC-007](RFC-007-Stripe-Webhook.md) | Stripe Webhook Integration | Should Have | Medium | F058 | RFC-006 | RFC-008 |
| [RFC-008](RFC-008-Error-Tracking-Observability.md) | Error Tracking & Observability | Could Have | Medium | F067, F068 | RFC-007 | RFC-009 |
| [RFC-009](RFC-009-Unit-Test-Suite.md) | Unit Test Suite | Should Have | Medium | F065, F066 | RFC-008 | RFC-010 |
| [RFC-010](RFC-010-Performance-Reliability.md) | Performance & Reliability Hardening | Should Have | Medium | F069, F070, F071, F072 | RFC-009 | — |
| [RFC-011](RFC-011-OpenAI-Migration.md) | OpenAI Provider Migration | Must Have | Medium | (provider swap, no F#) | RFC-006 | — |

---

## Dependency Graph

```
RFC-001 (Foundation)
  └── RFC-002 (OAuth)
        └── RFC-003 (External Link)
              └── RFC-004 (Pagination)
                    └── RFC-005 (Chat Persistence)
                          └── RFC-006 (Edge Security)        ← Security gates all remaining work
                                └── RFC-007 (Stripe Webhook)
                                      └── RFC-008 (Error Tracking)
                                            └── RFC-009 (Tests)
                                                  └── RFC-010 (Performance)
```

**Why this order:**
1. **RFC-001 first** — app won't build without assets; Stripe key must be in env before testing billing
2. **RFC-002 after foundation** — OAuth requires correct scheme and app config from RFC-001
3. **RFC-003 small win** — `expo-web-browser` added here is available to subsequent RFCs
4. **RFC-004 before chat** — pagination changes `useStories` hook which `chat` may reference
5. **RFC-005 after pagination** — chat persistence is independent but lower priority than UX pagination
6. **RFC-006 as security gate** — security hardening before webhook/billing work
7. **RFC-007 after security** — webhook edge function inherits the auth middleware from RFC-006
8. **RFC-008 early in quality phase** — Sentry should be in place before tests run
9. **RFC-009 tests** — written against all previously implemented code
10. **RFC-010 last** — reliability improvements are polish, not blockers

---

## Implementation Status

| RFC | Status | Notes |
|-----|--------|-------|
| RFC-001 | Not Started | Assets directory missing; Stripe key is placeholder |
| RFC-002 | Not Started | Welcome screen email-only |
| RFC-003 | Not Started | No external link in story detail |
| RFC-004 | Not Started | All lists hardcoded limit |
| RFC-005 | Not Started | Chat resets on navigation |
| RFC-006 | Not Started | Edge functions accept unauthenticated requests |
| RFC-007 | Not Started | Stripe polling only |
| RFC-008 | Not Started | console.error only |
| RFC-009 | Not Started | Zero test coverage |
| RFC-010 | Not Started | Race conditions and hardcoded polling |

---

## Feature Coverage Traceability

| Feature ID | Feature Name | RFC |
|-----------|--------------|-----|
| F002 | Image & Splash Assets | RFC-001 |
| F003 | Stripe Publishable Key | RFC-001 |
| F007 | Google OAuth | RFC-002 |
| F008 | Apple OAuth | RFC-002 |
| F011 | Edge Function JWT Validation | RFC-006 |
| F012 | Input Validation on Edge Functions | RFC-006 |
| F028 | Feed Infinite Scroll | RFC-004 |
| F036 | External Source Link | RFC-003 |
| F039 | Chat Message Persistence | RFC-005 |
| F043 | Archive Pagination | RFC-004 |
| F045 | Library Pagination | RFC-004 |
| F058 | Stripe Webhook | RFC-007 |
| F065 | Unit Test Suite | RFC-009 |
| F066 | Hook & Component Tests | RFC-009 |
| F067 | Error Tracking (Sentry) | RFC-008 |
| F068 | Error Boundaries | RFC-008 |
| F069 | useAuth Race Condition Fix | RFC-010 |
| F070 | Subscription Check Caching | RFC-010 |
| F071 | Push Token Persistence Hardening | RFC-010 |
| F072 | Realtime Reconnect | RFC-010 |
