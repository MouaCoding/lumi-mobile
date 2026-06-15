/**
 * Post-deploy auth verification.
 *
 *   npm run probe:auth
 *
 * Sends ONE unauthenticated request (anon key only, no user JWT) to each
 * money-spending / sensitive edge function. After the hardened functions are
 * deployed, every one must return 401. If any returns 200, that function is
 * still running pre-hardening code and is an open denial-of-wallet endpoint.
 *
 * Override the target with SUPABASE_URL / SUPABASE_ANON_KEY env vars.
 */
const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://artjvjteengcypxngkgw.supabase.co";
const ANON =
  process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFydGp2anRlZW5nY3lweG5na2d3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0MTE2MDgsImV4cCI6MjA4OTk4NzYwOH0.PYxhRj5LLwMxSJECNg5aaARg4Z3XGmFD4SQdER9YbfU";

// fn name -> minimal body. Each gets exactly one unauthenticated call.
const TARGETS = {
  chat: { messages: [{ role: "user", content: "ping" }] },
  summarize: { title: "ping", summary: "ping", category: "ai" },
  "generate-digest": { category_slug: "ai", digest_type: "daily" },
};

async function probe(fn, body) {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: ANON }, // no Authorization
      body: JSON.stringify(body),
    });
    return res.status;
  } catch (e) {
    return `ERR ${e.message}`;
  }
}

let failures = 0;
console.log(`Probing ${SUPABASE_URL} (unauthenticated — expect 401 for each)\n`);
for (const [fn, body] of Object.entries(TARGETS)) {
  const status = await probe(fn, body);
  const ok = status === 401;
  if (!ok) failures++;
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${fn.padEnd(16)} HTTP ${status}${ok ? "" : "  <-- still reachable without auth"}`);
}
console.log(
  failures === 0
    ? "\nAll endpoints enforce auth. ✅"
    : `\n${failures} endpoint(s) NOT enforcing auth — deploy the hardened functions (MANUAL-LAUNCH-STEPS §CRITICAL). ❌`,
);
process.exit(failures === 0 ? 0 : 1);
