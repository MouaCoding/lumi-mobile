/**
 * Edge-function deployment + boot health check.
 *
 *   npm run probe:functions
 *
 * probe-auth.mjs answers "do the money-spending endpoints reject anonymous calls?"
 * for three functions. This answers the broader question that actually bit us:
 * **is every function deployed, does it boot, and is it guarded?**
 *
 * Three distinct failure modes, none of which any other gate catches, because the
 * functions live in the sibling web repo (../supabase/functions) that this repo
 * never builds:
 *
 *   1. NOT DEPLOYED (404) — source committed, never pushed. `track-interaction` and
 *      `send-digest-notification` sat 404 while the app called them, so interaction
 *      telemetry and every digest notification silently vanished. `compute-interests`
 *      was 404 too, which is why user_interest_scores stayed empty and personalized
 *      ranking fell back to a flat neutral baseline for everyone.
 *   2. BOOT FAILURE (500 + module error) — deployed but crashes on import, e.g. a
 *      missing export in a _shared module. Looks identical to a runtime error in logs.
 *   3. UNGUARDED (200 to an anonymous caller) — `dispatch-deliveries` ran wide open,
 *      fanning out to 200 delivery_schedules and invoking generate-digest with the
 *      service-role key, which bypasses that function's own auth gate.
 *
 * EXPECTED is the manifest of what should be live. It is deliberately hardcoded
 * rather than read from the sibling repo: CI checks out this repo alone, and an
 * explicit list makes "we added a function" a reviewable diff instead of silent drift.
 * Add new functions here in the same change that deploys them.
 *
 * Exits 1 on any hard failure. Known hygiene gaps warn without failing.
 */

const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://artjvjteengcypxngkgw.supabase.co";
const ANON =
  process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFydGp2anRlZW5nY3lweG5na2d3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0MTE2MDgsImV4cCI6MjA4OTk4NzYwOH0.PYxhRj5LLwMxSJECNg5aaARg4Z3XGmFD4SQdER9YbfU";

/**
 * expect: the status an unauthenticated POST should return.
 *   401 — guarded, the desired state for anything touching data or spend.
 *   400 — reached input validation before auth (acceptable: no work done, no spend).
 * body: request body to send. DEFAULTS TO {} — but see the warning below.
 * knownGap: currently returns something else; warn instead of fail. Each needs the
 *   same treatment check-subscription got (throw AuthError → unauthorizedResponse)
 *   rather than letting a generic throw fall into a 500 catch-all.
 *
 * ⚠ A MALFORMED BODY CAN HIDE AN OPEN ENDPOINT. The first version of this file
 * probed everything with {} and reported `chat-digest-config` as a benign "returns
 * 500" hygiene warning. It was in fact wide open: the stale deployment had no auth
 * check, so {} reached the AI call with `messages: undefined` and threw a 500 — which
 * looked exactly like a guarded function failing early. A well-formed request got a
 * streamed Gemini completion with no credentials at all.
 *
 * So: any function whose handler would reject {} on shape BEFORE reaching its auth
 * check must carry a `body` valid enough to get past validation. A 500 is only
 * trustworthy evidence of "not open" when the request would otherwise have succeeded.
 */
const EXPECTED = {
  chat: { expect: 401, body: { messages: [{ role: "user", content: "ping" }] } },
  // Was found OPEN on 2026-08-14 behind a {} probe — see the warning above.
  "chat-digest-config": { expect: 401, body: { messages: [{ role: "user", content: "ping" }] } },
  "check-subscription": { expect: 401 },
  "compute-interests": { expect: 401 },
  "create-checkout": { expect: 401, body: { priceId: "price_probe" } },
  "customer-portal": { expect: 401 },
  "delete-account": { expect: 401 },
  "dispatch-deliveries": { expect: 401 },
  "generate-digest": { expect: 401, body: { category_slug: "ai", digest_type: "daily" } },
  ingest: { expect: 400 },
  "mark-notification-read": { expect: 401 },
  "notification-ai": { expect: 401 },
  "register-device-token": { expect: 401 },
  "revenuecat-webhook": { expect: 401 },
  "send-digest-notification": { expect: 401 },
  "send-engagement-notification": { expect: 401 },
  "send-notification": { expect: 401 },
  "send-subscription-notification": { expect: 401 },
  summarize: { expect: 401, body: { title: "ping", summary: "ping", category: "ai" } },
  "sync-badge-count": { expect: 401 },
  "track-interaction": { expect: 401 },
  "stripe-webhook": {
    expect: 401,
    knownGap:
      "NOT DEPLOYED. Web billing webhook — Stripe subscription changes never reach entitlements. Needs `supabase functions deploy stripe-webhook` plus a matching endpoint + STRIPE_WEBHOOK_SECRET in the Stripe dashboard.",
  },
};

const BOOT_PATTERN =
  /BOOT_ERROR|boot error|Module not found|Relative import|does not provide an export|SyntaxError/i;

async function probe(fn, body) {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON }, // no Authorization
      body: JSON.stringify(body ?? {}),
    });
    return { status: res.status, body: (await res.text()).slice(0, 200) };
  } catch (e) {
    return { status: "ERR", body: e.message };
  }
}

const names = Object.keys(EXPECTED).sort();
const width = Math.max(...names.map((n) => n.length));
console.log(`Probing ${SUPABASE_URL} — ${names.length} functions\n`);

let failures = 0;
let warnings = 0;

for (const fn of names) {
  const { expect, knownGap, body: reqBody } = EXPECTED[fn];
  const { status, body } = await probe(fn, reqBody);
  const label = fn.padEnd(width);

  if (status === 404) {
    if (knownGap) {
      console.log(`  WARN  ${label}  404  not deployed — ${knownGap}`);
      warnings++;
    } else {
      console.log(`  FAIL  ${label}  404  NOT DEPLOYED — source exists but was never pushed`);
      failures++;
    }
    continue;
  }

  if (BOOT_PATTERN.test(body)) {
    console.log(`  FAIL  ${label}  ${status}  BOOT FAILURE — crashes on import\n        ${body}`);
    failures++;
    continue;
  }

  if (status === 200) {
    console.log(`  FAIL  ${label}  200  UNGUARDED — anonymous callers can invoke this`);
    failures++;
    continue;
  }

  if (status === expect) {
    console.log(`  PASS  ${label}  ${status}`);
    continue;
  }

  if (knownGap) {
    console.log(`  WARN  ${label}  ${status}  expected ${expect} — ${knownGap}`);
    warnings++;
  } else {
    console.log(`  FAIL  ${label}  ${status}  expected ${expect}`);
    failures++;
  }
}

console.log(
  `\n${names.length} probed · ${names.length - failures - warnings} pass · ${warnings} warn · ${failures} fail`,
);

if (failures) {
  console.log("\nA FAIL means production does not match the manifest above.");
  process.exit(1);
}
console.log("No deployment, boot, or auth-guard regressions. ✅");
