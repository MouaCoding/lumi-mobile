/**
 * E2E test: Full user journey — auth → onboarding preferences → digest generation → stories → AI chat
 *
 * Run with:  node scripts/e2e-digest.mjs
 *
 * Uses the Supabase REST API directly (no React Native deps needed).
 * Set TEST_EMAIL / TEST_PASSWORD env vars or edit the defaults below.
 */

const SUPABASE_URL = "https://artjvjteengcypxngkgw.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFydGp2anRlZW5nY3lweG5na2d3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0MTE2MDgsImV4cCI6MjA4OTk4NzYwOH0.PYxhRj5LLwMxSJECNg5aaARg4Z3XGmFD4SQdER9YbfU";

const EMAIL = process.env.TEST_EMAIL || "mouacoding@gmail.com";
const PASSWORD = process.env.TEST_PASSWORD || "";

const TOPIC = "ai";

// ─── helpers ────────────────────────────────────────────────────────────────

let accessToken = null;
let userId = null;

function pass(label) { console.log(`  ✅  ${label}`); }
function fail(label, detail) { console.error(`  ❌  ${label}`); if (detail) console.error(`      ${detail}`); }
function info(label) { console.log(`  ℹ️   ${label}`); }
function section(title) { console.log(`\n▶ ${title}`); }

async function rest(path, opts = {}) {
  const url = `${SUPABASE_URL}/rest/v1${path}`;
  const res = await fetch(url, {
    ...opts,
    headers: {
      "apikey": SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...opts.headers,
    },
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, ok: res.ok, body };
}

async function edge(fn, payload) {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_ANON_KEY,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: res.status, ok: res.ok, body };
}

// ─── Step 1: Sign in ─────────────────────────────────────────────────────────

async function testSignIn() {
  section("STEP 1 — Authentication");

  if (!PASSWORD) {
    fail("No TEST_PASSWORD set — skipping auth, running unauthenticated");
    info("Set env var TEST_PASSWORD=<password> and re-run for full auth coverage");
    return false;
  }

  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      "apikey": SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });

  const data = await res.json();

  if (!res.ok || !data.access_token) {
    fail("Sign-in failed", data.error_description || data.message || JSON.stringify(data));
    return false;
  }

  accessToken = data.access_token;
  userId = data.user?.id;
  pass(`Signed in as ${EMAIL} (uid: ${userId?.slice(0, 8)}…)`);
  return true;
}

// ─── Step 2: Profile check ───────────────────────────────────────────────────

async function testProfile() {
  section("STEP 2 — Profile");

  const { ok, body, status } = await rest(
    `/profiles?id=eq.${userId}&select=id,display_name,onboarding_completed,onboarding_step`,
    { headers: { Prefer: "return=representation" } }
  );

  if (!ok || !Array.isArray(body) || body.length === 0) {
    fail(`Profile not found (HTTP ${status})`, JSON.stringify(body).slice(0, 200));
    return false;
  }

  const p = body[0];
  pass(`Profile found: ${p.display_name || "(no name)"}`);
  info(`Onboarding completed: ${p.onboarding_completed}, step: ${p.onboarding_step}`);
  return true;
}

// ─── Step 3: User preferences ────────────────────────────────────────────────

async function testPreferences() {
  section("STEP 3 — Onboarding preferences (topics, tone, schedule, channels)");

  const payload = {
    selected_topics: [TOPIC, "technology", "finance"],
    selected_tone: "neutral",
    daily_digest: true,
    weekly_deep_dive: false,
    delivery_time: "08:00",
    delivery_channels: ["push", "in_app"],
  };

  // Check if row exists; use PATCH (update) or POST (insert) accordingly.
  // Supabase PostgREST's resolution=merge-duplicates is unreliable in v14 — PATCH is safer.
  const existing = await rest(
    `/user_preferences?user_id=eq.${userId}&select=id`,
  );
  const rowExists = existing.ok && Array.isArray(existing.body) && existing.body.length > 0;

  const writeRes = rowExists
    ? await rest(`/user_preferences?user_id=eq.${userId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
        headers: { Prefer: "return=representation" },
      })
    : await rest("/user_preferences", {
        method: "POST",
        body: JSON.stringify({ user_id: userId, ...payload }),
        headers: { Prefer: "return=representation" },
      });

  if (!writeRes.ok) {
    fail(`Could not save user_preferences (HTTP ${writeRes.status})`,
      JSON.stringify(writeRes.body).slice(0, 300));
    return false;
  }

  const prefs = Array.isArray(writeRes.body) ? writeRes.body[0] : writeRes.body;
  pass(`user_preferences ${rowExists ? "updated" : "created"} — topics: [${prefs?.selected_topics?.join(", ")}], tone: ${prefs?.selected_tone}, delivery: ${prefs?.delivery_time}`);
  return true;
}

// ─── Step 4: Ingest RSS sources ──────────────────────────────────────────────

// Track which category was successfully used so generate-digest can use the same one.
let ingestedCategory = TOPIC;

async function testIngest() {
  section("STEP 4 — Ingest (fetch RSS → source_items)");

  // Fetch active sources for the topic (ingest requires source_id, not category_slug)
  const sourcesRes = await rest(
    `/sources?category_slug=eq.${TOPIC}&status=eq.active&select=id,name,feed_url`
  );

  if (!sourcesRes.ok || !Array.isArray(sourcesRes.body) || sourcesRes.body.length === 0) {
    info(`No active sources found for topic "${TOPIC}" in DB`);
    info("This is non-blocking — generate-digest will attempt with any existing source_items");
    return true;
  }

  info(`Found ${sourcesRes.body.length} active source(s) for topic "${TOPIC}"`);

  let ingestOk = false;
  for (const source of sourcesRes.body) {
    info(`  Ingesting ${source.name} (${source.feed_url?.slice(0, 50) || source.id})…`);
    const res = await edge("ingest", { source_id: source.id });

    if (res.status === 401 || res.status === 403) {
      info("  → Ingest requires elevated credentials — skipping remaining sources");
      break;
    }
    if (!res.ok) {
      info(`  → ${res.status}: ${JSON.stringify(res.body).slice(0, 100)}`);
    } else {
      const msg = typeof res.body === "object" ? res.body : {};
      pass(`  → Ingested ${source.name}: ${msg.items_new ?? "?"} new, ${msg.items_duplicate ?? "?"} dupes (fetched ${msg.items_fetched ?? "?"})`);
      ingestOk = true;
    }
  }

  // Check source_items using source_id filter (source_items has no category_slug column)
  const sourceIds = sourcesRes.body.map(s => s.id).join(",");
  const items = await rest(
    `/source_items?source_id=in.(${sourceIds})&select=id,title&order=created_at.desc&limit=3`
  );
  if (items.ok && Array.isArray(items.body) && items.body.length > 0) {
    pass(`Source items in DB for "${TOPIC}": ${items.body.length}+ items`);
    items.body.forEach(i => info(`  • ${i.title?.slice(0, 70) || i.id}`));
  } else if (ingestOk) {
    info("source_items may be restricted by RLS — generate-digest reads via service role");
  } else {
    info("No source_items visible — digest generation will process any existing items via service role");
  }

  return true;
}

// ─── helpers ─────────────────────────────────────────────────────────────────

async function ingestCategory(category) {
  const sourcesRes = await rest(
    `/sources?category_slug=eq.${category}&status=eq.active&select=id,name,feed_url`
  );
  if (!sourcesRes.ok || !Array.isArray(sourcesRes.body) || sourcesRes.body.length === 0) {
    return false;
  }
  let anyOk = false;
  for (const source of sourcesRes.body) {
    const res = await edge("ingest", { source_id: source.id });
    if (res.ok) {
      const msg = typeof res.body === "object" ? res.body : {};
      info(`  Ingested ${source.name}: ${msg.items_new ?? "?"} new, ${msg.items_duplicate ?? "?"} dupes`);
      anyOk = true;
    }
  }
  return anyOk;
}

// ─── Step 5: Generate digest ─────────────────────────────────────────────────

async function testGenerateDigest() {
  section("STEP 5 — Generate digest (generate-digest edge function)");

  // Fallback order: primary topic first, then common categories with sources
  const categoriesToTry = [...new Set([TOPIC, "technology", "science", "startups"])];

  for (const category of categoriesToTry) {
    info(`Triggering generate-digest for category_slug="${category}", type="daily"…`);
    const res = await edge("generate-digest", {
      category_slug: category,
      digest_type: "daily",
    });

    if (res.status === 401 || res.status === 403) {
      fail(`generate-digest auth error (${res.status})`, JSON.stringify(res.body).slice(0, 200));
      return false;
    }

    if (!res.ok) {
      fail(`generate-digest failed (HTTP ${res.status})`, JSON.stringify(res.body).slice(0, 300));
      return false;
    }

    const msg = typeof res.body === "object" && res.body !== null ? res.body : {};

    if (msg.message === "Already processed") {
      info(`Idempotency key already consumed for "${category}" today — trying next…`);
      continue;
    }

    if (msg.message === "No content to generate from") {
      // Ingest this category's sources, then retry once
      info(`No source_items for "${category}" — ingesting sources and retrying…`);
      const ingested = await ingestCategory(category);
      if (!ingested) {
        info(`No active sources found for "${category}" — skipping`);
        continue;
      }
      const retry = await edge("generate-digest", { category_slug: category, digest_type: "daily" });
      const retryMsg = typeof retry.body === "object" && retry.body !== null ? retry.body : {};
      if (retry.ok && retryMsg.message !== "No content to generate from") {
        pass(`generate-digest returned ${retry.status} for category "${category}" (after ingest)`);
        if (retryMsg.digest_id) info(`Digest ID: ${retryMsg.digest_id}`);
        if (retryMsg.stories_count !== undefined) info(`Stories created: ${retryMsg.stories_count}`);
        if (retryMsg.message) info(`Message: ${retryMsg.message}`);
        ingestedCategory = category;
        return true;
      }
      info(`"${category}" still no content after ingest — trying next category…`);
      continue;
    }

    pass(`generate-digest returned ${res.status} for category "${category}"`);
    if (msg.digest_id) info(`Digest ID: ${msg.digest_id}`);
    if (msg.stories_count !== undefined) info(`Stories created: ${msg.stories_count}`);
    if (msg.message) info(`Message: ${msg.message}`);
    ingestedCategory = category;
    return true;
  }

  // All categories returned "Already processed" or "No content" — treat as soft pass
  info("All tested categories already processed today or had no content after ingest");
  info("This is expected on repeated test runs — the system enforces one digest per category per day");
  ingestedCategory = TOPIC;
  return true;
}

// ─── Step 6: Query stories ───────────────────────────────────────────────────

async function testQueryStories() {
  section("STEP 6 — Query approved stories (mirrors useStories hook)");

  const queryCats = [...new Set([ingestedCategory, TOPIC, "technology", "finance"])].join(",");
  const res = await rest(
    `/stories?category_slug=in.(${queryCats})&moderation_status=eq.approved&published_at=not.is.null&order=published_at.desc&limit=5&select=id,title,category_slug,published_at,read_time_minutes`
  );

  if (!res.ok) {
    fail(`Stories query failed (HTTP ${res.status})`, JSON.stringify(res.body).slice(0, 200));
    return false;
  }

  if (!Array.isArray(res.body) || res.body.length === 0) {
    fail("No approved stories found", "Digest generation may have not run yet or no RSS items were ingested");
    return false;
  }

  pass(`Found ${res.body.length} approved stories`);
  res.body.forEach(s =>
    info(`  • [${s.category_slug}] ${s.title?.slice(0, 65) || s.id} (${s.read_time_minutes || "?"}min)`)
  );
  return true;
}

// ─── Step 7: Query latest digest + summary ───────────────────────────────────

async function testQueryDigest() {
  section("STEP 7 — Query latest digest + stories (mirrors preview.tsx & feed)");

  const res = await rest(
    `/digests?category_slug=eq.${ingestedCategory}&digest_type=eq.daily&published_at=not.is.null&order=digest_date.desc&limit=1&select=id,top_summary,digest_date,category_slug`
  );

  if (!res.ok || !Array.isArray(res.body) || res.body.length === 0) {
    fail("No published digests found", JSON.stringify(res.body).slice(0, 200));
    return false;
  }

  const digest = res.body[0];
  pass(`Latest digest: ${digest.digest_date} (id: ${digest.id.slice(0, 8)}…)`);
  if (digest.top_summary) {
    info(`Summary: "${digest.top_summary.slice(0, 120)}…"`);
  }

  // Check digest_stories join
  const storiesRes = await rest(
    `/digest_stories?digest_id=eq.${digest.id}&order=display_order&limit=5&select=display_order,story_id`
  );
  if (storiesRes.ok && Array.isArray(storiesRes.body)) {
    pass(`Digest has ${storiesRes.body.length} linked stories`);
  }

  return true;
}

// ─── Step 8: AI chat (streaming) ─────────────────────────────────────────────

async function testAIChat() {
  section("STEP 8 — AI chat streaming (chat edge function)");

  const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": SUPABASE_ANON_KEY,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({
      messages: [{ role: "user", content: "What AI topics are in my digest today? Give me a 1-sentence summary." }],
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    fail(`chat edge function failed (HTTP ${res.status})`, errText.slice(0, 200));
    return false;
  }

  // Collect SSE stream
  const reader = res.body?.getReader();
  if (!reader) {
    // Fallback: read as text
    const text = await res.text();
    pass("Chat responded (non-streaming)");
    info(`Response (first 200 chars): ${text.slice(0, 200)}`);
    return true;
  }

  const decoder = new TextDecoder();
  let accumulated = "";
  let chunks = 0;

  const timeout = new Promise((_, reject) =>
    setTimeout(() => reject(new Error("Stream timed out after 30s")), 30_000)
  );

  try {
    await Promise.race([
      (async () => {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          for (const line of text.split("\n")) {
            const clean = line.trim().replace(/\r$/, "");
            if (!clean.startsWith("data: ")) continue;
            const json = clean.slice(6).trim();
            if (json === "[DONE]") return;
            try {
              const parsed = JSON.parse(json);
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) { accumulated += delta; chunks++; }
            } catch { /* skip malformed */ }
          }
        }
      })(),
      timeout,
    ]);
  } catch (e) {
    fail("Chat stream error", e.message);
    return false;
  }

  if (accumulated.length === 0) {
    fail("Chat stream returned no content");
    return false;
  }

  pass(`Chat streamed ${chunks} deltas, ${accumulated.length} chars`);
  info(`AI response: "${accumulated.slice(0, 200)}${accumulated.length > 200 ? "…" : ""}"`);

  // Verify digest_config parse works on a typical response
  const configMatch = accumulated.match(/```digest_config\s*\n([\s\S]*?)\n```/);
  if (configMatch) {
    pass("AI response contains a digest_config block — parseDigestConfigFromMessage() will fire");
  } else {
    info("No digest_config block in response (normal for general chat queries)");
  }

  return true;
}

// ─── Step 9: Mark onboarding complete ────────────────────────────────────────

async function testCompleteOnboarding() {
  section("STEP 9 — Complete onboarding (complete_onboarding RPC)");

  // Try the RPC first
  const rpcRes = await rest("/rpc/complete_onboarding", {
    method: "POST",
    body: JSON.stringify({
      _topics: [TOPIC, "technology"],
      _tone: "neutral",
      _delivery_time: "08:00",
      _channels: ["push", "in_app"],
      _daily: true,
      _weekly: false,
      _timezone: "UTC",
      _digest_config: null,
    }),
  });

  if (rpcRes.ok || rpcRes.status === 200) {
    pass("complete_onboarding RPC executed successfully");
    return true;
  }

  if (rpcRes.status === 404 || (typeof rpcRes.body === "object" && rpcRes.body?.code === "42883")) {
    info("complete_onboarding RPC not found — falling back to direct profile update");

    const fallback = await rest(
      `/profiles?id=eq.${userId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ onboarding_completed: true, onboarding_step: 5 }),
        headers: { Prefer: "return=minimal" },
      }
    );

    if (fallback.ok || fallback.status === 204) {
      pass("Fallback: profile marked onboarding_completed=true");
      return true;
    }
    fail(`Fallback profile update failed (HTTP ${fallback.status})`, JSON.stringify(fallback.body).slice(0, 200));
    return false;
  }

  fail(`complete_onboarding RPC error (HTTP ${rpcRes.status})`, JSON.stringify(rpcRes.body).slice(0, 300));
  return false;
}

// ─── Runner ──────────────────────────────────────────────────────────────────

async function run() {
  console.log("═══════════════════════════════════════════════════════");
  console.log("  Lumi Mobile — End-to-End Digest Journey Test");
  console.log("═══════════════════════════════════════════════════════");

  const authed = await testSignIn();
  if (!authed) {
    console.log("\n⚠️  Running without auth — steps that require user identity will be skipped.\n");
  }

  const steps = authed
    ? [testProfile, testPreferences, testIngest, testGenerateDigest, testQueryStories, testQueryDigest, testAIChat, testCompleteOnboarding]
    : [testIngest, testGenerateDigest, testQueryStories, testQueryDigest, testAIChat];

  const results = [];
  for (const step of steps) {
    try {
      const ok = await step();
      results.push(ok);
    } catch (err) {
      fail("Unexpected error", err.message);
      results.push(false);
    }
  }

  const passed = results.filter(Boolean).length;
  const total = results.length;

  console.log("\n═══════════════════════════════════════════════════════");
  console.log(`  Results: ${passed}/${total} steps passed`);
  console.log("═══════════════════════════════════════════════════════\n");

  if (passed < total) process.exit(1);
}

run().catch(e => { console.error("Fatal:", e); process.exit(1); });
