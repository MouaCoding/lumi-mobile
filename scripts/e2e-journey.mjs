/**
 * Lumi Mobile — full first-run E2E journey against a live backend.
 *
 *   npm run e2e                  # full journey, creates a throwaway account
 *   npm run e2e -- --skip-ai     # same, minus digest generation + chat (no AI spend)
 *   npm run e2e -- --keep        # leave the test account's rows in place
 *
 * Every call below mirrors the app's own source (path:line cited inline) and runs
 * through the real @supabase/supabase-js client the app ships, so it exercises the
 * same query-builder / auth / functions.invoke paths — including RLS, which a
 * service-role harness would silently bypass.
 *
 * WHAT THIS COSTS: a full run signs up a real account and triggers `generate-digest`
 * twice plus one `chat` completion, so it spends AI credits and ingests RSS items.
 * Use --skip-ai for a cheap structural run. This is deliberately NOT wired into the
 * per-push CI job for that reason — .github/workflows/e2e-journey.yml runs it weekly
 * with --skip-ai, and on demand with full_run=true.
 *
 * Exits 0 when every assertion passes, 1 otherwise (warnings do not fail the run).
 */

import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

// Resolve the app's own dependency tree rather than assuming a global install,
// so the harness uses the exact supabase-js build the app bundles.
const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(__dirname, "..", "package.json"));
const { createClient } = require("@supabase/supabase-js");

const args = new Set(process.argv.slice(2));
const SKIP_AI = args.has("--skip-ai");
const KEEP = args.has("--keep");

// Mirrors lib/config.ts — env first so this can be pointed at a staging project.
// The anon key is public by design (it ships in the app bundle); RLS is the
// actual boundary, which is precisely what phase 10/11 assert.
const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  "https://artjvjteengcypxngkgw.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFydGp2anRlZW5nY3lweG5na2d3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ0MTE2MDgsImV4cCI6MjA4OTk4NzYwOH0.PYxhRj5LLwMxSJECNg5aaARg4Z3XGmFD4SQdER9YbfU";

const memoryStore = new Map();
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: {
      getItem: (k) => memoryStore.get(k) ?? null,
      setItem: (k, v) => void memoryStore.set(k, v),
      removeItem: (k) => void memoryStore.delete(k),
    },
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// ─── reporting ───────────────────────────────────────────────────────────────
const results = [];
let currentPhase = "";
function phase(n, title) {
  currentPhase = `${n} ${title}`;
  console.log(`\n\x1b[1m▶ PHASE ${n} — ${title}\x1b[0m`);
}
function pass(label, detail) {
  results.push({ phase: currentPhase, label, ok: true });
  console.log(`  \x1b[32m✓\x1b[0m ${label}${detail ? `\n      ${detail}` : ""}`);
}
function fail(label, detail) {
  results.push({ phase: currentPhase, label, ok: false, detail });
  console.log(`  \x1b[31m✗\x1b[0m ${label}${detail ? `\n      \x1b[31m${detail}\x1b[0m` : ""}`);
}
function warn(label, detail) {
  results.push({ phase: currentPhase, label, ok: "warn", detail });
  console.log(`  \x1b[33m!\x1b[0m ${label}${detail ? `\n      ${detail}` : ""}`);
}
function info(label) {
  console.log(`  \x1b[90m·\x1b[0m ${label}`);
}
const short = (v, n = 220) => {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  return s == null ? "null" : s.length > n ? s.slice(0, n) + "…" : s;
};

// ─── test identity ───────────────────────────────────────────────────────────
const STAMP = Date.now();
const EMAIL = process.env.E2E_EMAIL || `mouacoding+lumi-e2e-${STAMP}@gmail.com`;
const PASSWORD = process.env.E2E_PASSWORD || `Lumi-E2E-${STAMP}-Aa1!`;
const DISPLAY_NAME = "Lumi E2E";
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

const ONBOARDING_TOPICS = ["ai", "technology", "science"];
const ONBOARDING_TONE = "neutral";
const DELIVERY_TIME = "08:00";

const ctx = { userId: null, storyId: null, digestId: null, createdBookmark: false, createdReaction: false };

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 1 — Sign up   (app/(auth)/sign-up.tsx:37-56)
// ═════════════════════════════════════════════════════════════════════════════
async function phase1SignUp() {
  phase(1, "Account sign-up  (app/(auth)/sign-up.tsx:37)");
  info(`email: ${EMAIL}`);
  info(`password: ${PASSWORD}`);

  const { data, error } = await supabase.auth.signUp({
    email: EMAIL.trim(),
    password: PASSWORD,
    options: { data: { full_name: DISPLAY_NAME } },
  });

  if (error) {
    fail("supabase.auth.signUp", `${error.status ?? ""} ${error.message}`);
    return false;
  }
  if (!data.session) {
    fail(
      "signUp returned no session",
      "Email confirmation is ON in Supabase Auth, but sign-up.tsx:47 assumes it is disabled. Cannot continue as a new user.",
    );
    return false;
  }

  ctx.userId = data.user.id;
  pass("Account created; live session returned (email confirmation disabled)", `uid ${ctx.userId}`);

  // Password policy asserted by the UI (sign-up.tsx:32) — verify server agrees.
  const weak = await supabase.auth.signUp({ email: `weak-${STAMP}@example.com`, password: "abc" });
  if (weak.error) pass("Server rejects a weak password", weak.error.message);
  else warn("Server accepted a 3-char password", "UI-only 8-char rule (sign-up.tsx:32) is not enforced server-side");

  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 2 — useAuth post-login sync   (hooks/useAuth.ts:38-165)
// ═════════════════════════════════════════════════════════════════════════════
async function phase2AuthSync() {
  phase(2, "Post-login sync + AuthGate routing  (hooks/useAuth.ts:38)");

  // ensureProfileForUser — features/preferences/lib/userPreferences.ts:59
  const up = await supabase
    .from("profiles")
    .upsert({ id: ctx.userId, display_name: DISPLAY_NAME, timezone: TZ }, { onConflict: "id" });
  if (up.error) fail("profiles upsert (ensureProfileForUser)", short(up.error.message));
  else pass("profiles upsert (ensureProfileForUser)");

  // useAuth.ts:66-70
  const prof = await supabase
    .from("profiles")
    .select("display_name, onboarding_completed")
    .eq("id", ctx.userId)
    .maybeSingle();
  if (prof.error || !prof.data) {
    fail("profiles read", short(prof.error?.message ?? "no row"));
    return false;
  }
  pass(`profiles read — display_name="${prof.data.display_name}", onboarding_completed=${prof.data.onboarding_completed}`);

  if (prof.data.onboarding_completed === false) {
    pass("AuthGate routes new user to /(onboarding)/topics", "onboarding_completed=false ✓");
  } else {
    fail("AuthGate routing", `new account has onboarding_completed=${prof.data.onboarding_completed} — user would skip onboarding`);
  }

  // useAuth.ts:77-81
  const prefs = await supabase.from("user_preferences").select("*").eq("user_id", ctx.userId).maybeSingle();
  if (prefs.error) fail("user_preferences read", short(prefs.error.message));
  else pass(`user_preferences read — ${prefs.data ? "row exists" : "no row yet (expected for new user)"}`);

  // useAuth.ts:95-113
  const bm = await supabase.from("bookmarks").select("story_id").eq("user_id", ctx.userId);
  bm.error ? fail("bookmarks hydrate", short(bm.error.message)) : pass(`bookmarks hydrate — ${bm.data.length} rows`);

  const rx = await supabase.from("reactions").select("story_id, reaction_type").eq("user_id", ctx.userId);
  rx.error ? fail("reactions hydrate", short(rx.error.message)) : pass(`reactions hydrate — ${rx.data.length} rows`);

  // useAuth.ts:123 — entitlement check
  const sub = await supabase.functions.invoke("check-subscription");
  if (sub.error) {
    warn("check-subscription invoke failed → entitlements fallback", short(sub.error.message));
    const ent = await supabase.from("entitlements").select("tier").eq("user_id", ctx.userId).maybeSingle();
    ent.error
      ? fail("entitlements fallback (useAuth.ts:129)", short(ent.error.message))
      : pass(`entitlements fallback — tier=${ent.data?.tier ?? "none"}`);
  } else {
    pass(`check-subscription → tier=${sub.data?.tier ?? "free"} (isPremium=${sub.data?.tier === "premium"})`);
  }

  // useAuth.ts:146-149
  const cr = await supabase
    .from("user_credits")
    .select("credits_used, credits_limit, reset_at")
    .eq("user_id", ctx.userId)
    .maybeSingle();
  if (cr.error) fail("user_credits read", short(cr.error.message));
  else if (!cr.data) warn("user_credits — no row for new user", "AI credit balance shows as 0/0 until a row is provisioned");
  else pass(`user_credits — ${cr.data.credits_used}/${cr.data.credits_limit} used`);

  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 3 — Onboarding steps 1-4
// ═════════════════════════════════════════════════════════════════════════════
async function phase3Onboarding() {
  phase(3, "Onboarding topics → tone → schedule → notifications");

  info("Step 1 topics + Step 2 tone are local-only (Zustand) — no DB write by design");
  info(`  topics=[${ONBOARDING_TOPICS.join(", ")}]  tone=${ONBOARDING_TONE}`);

  // Step 3 — schedule.tsx:95 → persistUserPreferences (userPreferences.ts:71)
  const payload = {
    user_id: ctx.userId,
    selected_topics: ONBOARDING_TOPICS,
    selected_tone: ONBOARDING_TONE,
    daily_digest: true,
    weekly_deep_dive: false,
    delivery_time: DELIVERY_TIME,
    weekly_delivery_day: "sunday",
    delivery_channels: ["push", "in_app"],
    timezone: TZ,
    digest_style: "standard",
  };
  const w = await supabase.from("user_preferences").upsert(payload, { onConflict: "user_id" });
  if (w.error) {
    fail("persistUserPreferences upsert", short(w.error.message));
    return false;
  }
  pass("Step 3 schedule — user_preferences upserted");

  const s3 = await supabase.from("profiles").update({ onboarding_step: 3 }).eq("id", ctx.userId);
  s3.error ? fail("profiles.onboarding_step=3", short(s3.error.message)) : pass("profiles.onboarding_step = 3");

  // Step 4 — notifications.tsx:146
  const n = await supabase
    .from("user_preferences")
    .upsert({ user_id: ctx.userId, delivery_channels: ["push", "email"] }, { onConflict: "user_id" });
  n.error ? fail("Step 4 channels upsert", short(n.error.message)) : pass("Step 4 notifications — delivery_channels upserted");

  const s4 = await supabase.from("profiles").update({ onboarding_step: 4 }).eq("id", ctx.userId);
  s4.error ? fail("profiles.onboarding_step=4", short(s4.error.message)) : pass("profiles.onboarding_step = 4");

  // Read back — verifies the notifications.tsx partial upsert didn't wipe step-3 columns
  const rb = await supabase.from("user_preferences").select("*").eq("user_id", ctx.userId).maybeSingle();
  if (rb.error || !rb.data) {
    fail("preferences read-back", short(rb.error?.message ?? "no row"));
    return false;
  }
  const p = rb.data;
  pass(
    "Preferences persisted",
    `topics=[${p.selected_topics}] tone=${p.selected_tone} time=${p.delivery_time} channels=[${p.delivery_channels}] style=${p.digest_style}`,
  );
  if (!p.selected_topics?.length || !p.selected_tone) {
    fail("Partial upsert wiped step-3 data", "notifications.tsx:146 upsert without the other columns clobbered topics/tone");
  }
  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 4 — Preview screen: generate first digest   (app/(onboarding)/preview.tsx:46)
// ═════════════════════════════════════════════════════════════════════════════
async function phase4GenerateDigest() {
  phase(4, "First digest generation  (app/(onboarding)/preview.tsx:46)");

  const firstTopic = ONBOARDING_TOPICS[0];
  info(`invoke generate-digest { category_slug: "${firstTopic}", digest_type: "daily", user_tone: "${ONBOARDING_TONE}" }`);

  const t0 = Date.now();
  const gen = await supabase.functions.invoke("generate-digest", {
    body: { category_slug: firstTopic, digest_type: "daily", user_tone: ONBOARDING_TONE },
  });
  const ms = Date.now() - t0;

  if (gen.error) {
    let body = "";
    try { body = await gen.error.context?.text?.(); } catch {}
    fail(`generate-digest failed after ${ms}ms`, short(`${gen.error.message} ${body ?? ""}`));
  } else {
    pass(`generate-digest returned in ${(ms / 1000).toFixed(1)}s`, short(gen.data));
    if (gen.data?.digest_id) ctx.digestId = gen.data.digest_id;
  }

  // preview.tsx:54-61
  const dg = await supabase
    .from("digests")
    .select("id, top_summary, category_slug")
    .eq("category_slug", firstTopic)
    .eq("digest_type", "daily")
    .not("published_at", "is", null)
    .order("digest_date", { ascending: false })
    .limit(1);

  if (dg.error) {
    fail("digests query", short(dg.error.message));
    return false;
  }
  if (!dg.data.length) {
    fail("No published digest for the user's first topic", "Preview screen would render the 'digest is being prepared' empty state");
    return false;
  }

  ctx.digestId = dg.data[0].id;
  pass(`Latest published "${firstTopic}" digest found`, `id ${ctx.digestId}`);
  if (dg.data[0].top_summary) info(`summary: "${short(dg.data[0].top_summary, 160)}"`);
  else warn("digest.top_summary is null", "Preview's summary card renders nothing");

  // preview.tsx:66-71
  const ds = await supabase
    .from("digest_stories")
    .select("story:stories(id, title, summary, category_slug, read_time_minutes)")
    .eq("digest_id", ctx.digestId)
    .order("display_order")
    .limit(5);

  if (ds.error) {
    fail("digest_stories join", short(ds.error.message));
    return false;
  }
  const stories = ds.data.map((r) => r.story).filter(Boolean).flat();
  if (!stories.length) {
    fail("Digest has no linked stories", "Preview renders the EmptyState (preview.tsx:241)");
    return false;
  }
  ctx.storyId = stories[0].id;
  pass(`Preview shows ${stories.length} stories`);
  stories.forEach((s) => info(`  • [${s.category_slug}] ${short(s.title, 78)} (${s.read_time_minutes ?? "?"} min)`));
  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 5 — Complete onboarding   (app/(onboarding)/preview.tsx:98)
// ═════════════════════════════════════════════════════════════════════════════
async function phase5CompleteOnboarding() {
  phase(5, "complete_onboarding RPC  (app/(onboarding)/preview.tsx:98)");

  const rpc = await supabase.rpc("complete_onboarding", {
    _topics: ONBOARDING_TOPICS,
    _tone: ONBOARDING_TONE,
    _delivery_time: DELIVERY_TIME,
    _channels: ["push", "in_app"],
    _daily: true,
    _weekly: false,
    _timezone: TZ,
    _digest_config: null,
  });

  if (rpc.error) {
    warn("complete_onboarding RPC failed → fallback path (preview.tsx:112)", short(rpc.error.message));
    const fb = await supabase.from("profiles").update({ onboarding_completed: true, onboarding_step: 5 }).eq("id", ctx.userId);
    fb.error ? fail("fallback profile update", short(fb.error.message)) : pass("Fallback profile update succeeded");
  } else {
    pass("complete_onboarding RPC succeeded");
  }

  const v = await supabase.from("profiles").select("onboarding_completed, onboarding_step").eq("id", ctx.userId).maybeSingle();
  if (v.data?.onboarding_completed === true) pass(`Verified onboarding_completed=true (step ${v.data.onboarding_step}) → AuthGate routes to /(tabs)`);
  else fail("onboarding_completed still not true", short(v.data));
  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 6 — Home feed   (features/digest/hooks/useStoriesInfinite.ts:143)
// ═════════════════════════════════════════════════════════════════════════════
const STORY_LIST_COLUMNS =
  "id,title,summary,category_slug,published_at,read_time_minutes,confidence_level,story_type,importance_score,source_count,trend_context";

async function phase6Feed() {
  phase(6, "Home feed — keyset pagination  (useStoriesInfinite.ts:143)");

  const page1 = await supabase
    .from("stories")
    .select(STORY_LIST_COLUMNS)
    .in("category_slug", ONBOARDING_TOPICS)
    .not("published_at", "is", null)
    .eq("moderation_status", "approved")
    .order("published_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(15);

  if (page1.error) {
    fail("feed page 1", short(page1.error.message));
    return false;
  }
  if (!page1.data.length) {
    fail("Feed page 1 is empty", "Home screen shows the empty state for this user's topics");
    return false;
  }
  pass(`Feed page 1 — ${page1.data.length} stories`);
  page1.data.slice(0, 5).forEach((s) => info(`  • [${s.category_slug}] ${short(s.title, 76)}`));
  if (!ctx.storyId) ctx.storyId = page1.data[0].id;

  // RLS invariant
  const bad = page1.data.filter((s) => !s.published_at);
  bad.length ? fail("Unpublished story leaked into feed", `${bad.length} rows`) : pass("Invariant holds — every row approved + published");

  // Page 2 via the shared keyset cursor (lib/keysetPage.ts:26)
  if (page1.data.length === 15) {
    const last = page1.data[14];
    const filter =
      `published_at.lt.${last.published_at},and(published_at.eq.${last.published_at},id.lt.${last.id})`;
    const page2 = await supabase
      .from("stories")
      .select(STORY_LIST_COLUMNS)
      .in("category_slug", ONBOARDING_TOPICS)
      .not("published_at", "is", null)
      .eq("moderation_status", "approved")
      .or(filter)
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(15);

    if (page2.error) fail("feed page 2 (keyset cursor)", short(page2.error.message));
    else {
      const overlap = page2.data.filter((s) => page1.data.some((p) => p.id === s.id));
      overlap.length
        ? fail("Keyset pagination returned duplicates", `${overlap.length} overlapping ids`)
        : pass(`Feed page 2 — ${page2.data.length} stories, no overlap with page 1`);
    }
  } else {
    info("Page 1 came back short — no page 2 to fetch (cursor correctly null)");
  }

  // useStoriesInfinite.ts:217
  const gi = await supabase
    .from("stories")
    .select(STORY_LIST_COLUMNS)
    .not("published_at", "is", null)
    .eq("moderation_status", "approved")
    .gte("importance_score", 85)
    .order("published_at", { ascending: false })
    .limit(5);
  gi.error ? fail("global-importance override query", short(gi.error.message)) : pass(`Global-importance override — ${gi.data.length} stories ≥85`);

  // useStoriesInfinite.ts:240
  const since = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
  const rv = await supabase
    .from("user_interactions")
    .select("story_id")
    .eq("user_id", ctx.userId)
    .eq("interaction_type", "view")
    .gte("created_at", since)
    .not("story_id", "is", null);
  rv.error ? warn("recently-viewed suppression query blocked by RLS (degrades to empty set)", short(rv.error.message)) : pass(`Recently-viewed suppression — ${rv.data.length} ids`);

  // Home "Today's Signal" section + digest detail screen — useDigests.ts:41 / :65
  // (DIGEST_LIST_COLUMNS — the projection that includes the RFC-013 Bites columns)
  const cutoff = new Date();
  cutoff.setUTCDate(cutoff.getUTCDate() - 30);
  const DIGEST_LIST_COLUMNS =
    "id,digest_date,digest_type,category_slug,title,top_summary,published_at,emerging_signals,cross_topic_insights,actionable_takeaways,hook_text,fun_fact,fun_fact_source_url";
  const feedDigests = await supabase
    .from("digests")
    .select(DIGEST_LIST_COLUMNS)
    .in("category_slug", ONBOARDING_TOPICS)
    .eq("digest_type", "daily")
    .not("published_at", "is", null)
    .gte("digest_date", cutoff.toISOString().slice(0, 10))
    .order("digest_date", { ascending: false })
    .limit(10);
  if (feedDigests.error) {
    fail("useDigests — Home 'Today's Signal' + digest detail projection", short(feedDigests.error.message));
  } else {
    pass(`useDigests — ${feedDigests.data.length} digests (Home signal section renders)`);
    // app/digest/[id].tsx:30 uses the same projection for a single row
    if (feedDigests.data.length) {
      const one = await supabase.from("digests").select(DIGEST_LIST_COLUMNS).eq("id", feedDigests.data[0].id).maybeSingle();
      one.error || !one.data
        ? fail("digest detail query (app/digest/[id].tsx:30)", short(one.error?.message ?? "no row"))
        : pass("Digest detail screen loads (no longer 'Digest not found')");
    }
  }

  // Archive tab — useDigestsInfinite → DIGEST_ARCHIVE_COLUMNS (useDigests.ts:84)
  const arch = await supabase
    .from("digests")
    .select("id,digest_date,digest_type,category_slug,title,top_summary,published_at")
    .in("category_slug", ONBOARDING_TOPICS)
    .eq("digest_type", "daily")
    .not("published_at", "is", null)
    .gte("digest_date", cutoff.toISOString().slice(0, 10))
    .order("digest_date", { ascending: false })
    .limit(10);
  arch.error ? fail("Archive tab query", short(arch.error.message)) : pass(`Archive tab — ${arch.data.length} digests in the free 30-day window`);

  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 7 — Story detail + interactions
// ═════════════════════════════════════════════════════════════════════════════
async function phase7StoryDetail() {
  phase(7, "Story detail, bookmark, reaction  (app/story/[id].tsx)");
  if (!ctx.storyId) {
    fail("No story id available", "skipping detail phase");
    return false;
  }

  const st = await supabase
    .from("stories")
    .select("*")
    .eq("id", ctx.storyId)
    .eq("moderation_status", "approved")
    .not("published_at", "is", null)
    .maybeSingle();
  if (st.error || !st.data) {
    fail("useStory detail query", short(st.error?.message ?? "no row"));
    return false;
  }
  pass(`Story detail — "${short(st.data.title, 70)}"`);
  info(`  why_it_matters: ${st.data.why_it_matters ? "present" : "null"} · bullets: ${Array.isArray(st.data.bullet_summary) ? st.data.bullet_summary.length : 0}`);

  const cit = await supabase.from("citations").select("*").eq("story_id", ctx.storyId).order("citation_order");
  if (cit.error) fail("citations query", short(cit.error.message));
  else if (!cit.data.length) warn("Story has 0 citations", "citation strip renders empty — PRD requires grounded sources");
  else pass(`Citations — ${cit.data.length}`);

  const sb = await supabase.from("summary_blocks").select("*").eq("story_id", ctx.storyId).order("block_order");
  sb.error ? fail("summary_blocks query", short(sb.error.message)) : pass(`Summary blocks — ${sb.data.length}`);

  // Bookmark (useToggleBookmark — useStoriesInfinite.ts:88)
  const bi = await supabase.from("bookmarks").insert({ story_id: ctx.storyId, user_id: ctx.userId });
  if (bi.error) fail("bookmark insert", short(bi.error.message));
  else {
    ctx.createdBookmark = true;
    pass("Bookmark added");
    const lib = await supabase
      .from("bookmarks")
      .select(`created_at, story_id, stories(${STORY_LIST_COLUMNS})`)
      .eq("user_id", ctx.userId)
      .order("created_at", { ascending: false })
      .order("story_id", { ascending: false })
      .limit(20);
    if (lib.error) fail("Library bookmarks query", short(lib.error.message));
    else {
      const hydrated = lib.data.map((b) => b.stories).filter(Boolean);
      hydrated.length
        ? pass(`Library shows ${hydrated.length} bookmarked story(ies) with hydrated story rows`)
        : fail("Library rows have no joined story", "bookmark exists but stories() join returned null");
    }
  }

  // Reaction (useAddReaction — useStoriesInfinite.ts:110)
  const rx = await supabase
    .from("reactions")
    .upsert({ story_id: ctx.storyId, user_id: ctx.userId, reaction_type: "insightful" }, { onConflict: "story_id,user_id" });
  if (rx.error) fail("reaction upsert", short(rx.error.message));
  else {
    ctx.createdReaction = true;
    const back = await supabase.from("reactions").select("reaction_type").eq("story_id", ctx.storyId).eq("user_id", ctx.userId).maybeSingle();
    back.data?.reaction_type === "insightful" ? pass("Reaction saved and read back") : fail("Reaction not persisted", short(back.data));
  }

  // track-interaction (useTrackInteraction.ts:30)
  const ti = await supabase.functions.invoke("track-interaction", {
    body: { story_id: ctx.storyId, category_slug: "ai", interaction_type: "view", metadata: {} },
  });
  ti.error ? warn("track-interaction invoke failed (fire-and-forget, non-blocking)", short(ti.error.message)) : pass("track-interaction accepted the view event");

  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 8 — AI chat streaming   (features/chat/lib/stream-chat.ts:38)
// ═════════════════════════════════════════════════════════════════════════════
async function phase8Chat() {
  phase(8, "AI chat SSE stream  (features/chat/lib/stream-chat.ts:38)");

  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token ?? SUPABASE_ANON_KEY;

  const resp = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ messages: [{ role: "user", content: "In one sentence, what is in my digest today?" }] }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({}));
    if (err.type === "credits_exhausted") {
      warn(`chat → credits exhausted (${err.creditsUsed}/${err.creditsLimit})`, "Paywall path — correct behavior, not a failure");
      return true;
    }
    fail(`chat HTTP ${resp.status}`, short(err));
    return false;
  }

  let text = "";
  let deltas = 0;
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  const deadline = Date.now() + 45_000;

  outer: while (Date.now() < deadline) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) !== -1) {
      let line = buf.slice(0, i);
      buf = buf.slice(i + 1);
      if (line.endsWith("\r")) line = line.slice(0, -1);
      if (line.startsWith(":") || !line.trim() || !line.startsWith("data: ")) continue;
      const j = line.slice(6).trim();
      if (j === "[DONE]") break outer;
      try {
        const c = JSON.parse(j).choices?.[0]?.delta?.content;
        if (c) { text += c; deltas++; }
      } catch {}
    }
  }

  if (!text) {
    fail("chat stream produced no content", `${deltas} deltas`);
    return false;
  }
  pass(`chat streamed ${deltas} SSE deltas, ${text.length} chars`);
  info(`  "${short(text, 260)}"`);
  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 9 — Home "generate" button + Bites   (useGenerateDigest.ts:44)
// ═════════════════════════════════════════════════════════════════════════════
async function phase9ManualGenerate() {
  phase(9, "Manual regenerate from Home (force:true) + Bites style  (useGenerateDigest.ts:44)");

  // Ingest first so generate-digest actually reaches its digests INSERT rather
  // than short-circuiting on "No content to generate from" / "Already processed".
  const { data: srcs } = await supabase
    .from("sources")
    .select("id,name")
    .eq("category_slug", "technology")
    .eq("status", "active")
    .limit(3);
  let ingested = 0;
  for (const s of srcs ?? []) {
    const r = await supabase.functions.invoke("ingest", { body: { source_id: s.id } });
    if (!r.error) ingested += r.data?.items_new ?? 0;
  }
  info(`ingested ${ingested} fresh source_items for "technology" to exercise the write path`);

  const t0 = Date.now();
  const r = await supabase.functions.invoke("generate-digest", {
    body: {
      category_slug: "technology",
      digest_type: "daily",
      user_tone: ONBOARDING_TONE,
      user_topics: ONBOARDING_TOPICS,
      primary_topic: "technology",
      force: true,
      style: "bites",
    },
  });
  const ms = Date.now() - t0;

  if (r.error) {
    let body = "";
    try { body = await r.error.context?.text?.(); } catch {}
    fail(`forced generate-digest failed after ${ms}ms`, short(`${r.error.message} ${body ?? ""}`));
    return false;
  }
  pass(`forced generate-digest (style=bites) in ${(ms / 1000).toFixed(1)}s`, short(r.data));

  if (!r.data?.digest_id) {
    warn("Response has no digest_id", "useGenerateDigest counts this as noContent → Home shows 'No new content to digest yet'");
    return true;
  }

  // Bites mode needs these columns populated (useDigests.ts:11 comment)
  const d = await supabase
    .from("digests")
    .select("id,hook_text,fun_fact,fun_fact_source_url,top_summary")
    .eq("id", r.data.digest_id)
    .maybeSingle();
  if (d.error || !d.data) fail("bites digest read-back", short(d.error?.message ?? "no row"));
  else {
    d.data.hook_text ? pass("Bites: hook_text present (DigestHook renders)") : warn("Bites: hook_text null", "DigestHook renders null");
    d.data.fun_fact ? pass("Bites: fun_fact present (MorselFooter renders)") : warn("Bites: fun_fact null", "MorselFooter renders null");
  }

  // Fan-out notification (useGenerateDigest.ts:85)
  const nd = await supabase.functions.invoke("send-digest-notification", {
    body: { digestId: r.data.digest_id, digestType: "daily", categorySlug: "technology" },
  });
  nd.error ? warn("send-digest-notification failed (fire-and-forget)", short(nd.error.message)) : pass("send-digest-notification accepted");

  // Inbox (notificationService.ts:34)
  const inbox = await supabase
    .from("notifications")
    .select("*", { count: "exact" })
    .eq("user_id", ctx.userId)
    .order("created_at", { ascending: false })
    .range(0, 19);
  inbox.error ? fail("notification inbox query", short(inbox.error.message)) : pass(`Notification inbox — ${inbox.count ?? 0} notifications`);

  return true;
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 10 — Auth boundary on money-spending functions
// ═════════════════════════════════════════════════════════════════════════════
async function phase10AuthBoundary() {
  phase(10, "Unauthenticated probes on edge functions");
  // wallet: spends AI credits on an unauthenticated call → a 200 is a real
  // denial-of-wallet hole. hygiene: should reject cleanly, but costs nothing.
  const targets = [
    ["chat", { messages: [{ role: "user", content: "ping" }] }, "wallet"],
    ["generate-digest", { category_slug: "ai", digest_type: "daily" }, "wallet"],
    ["summarize", { title: "ping", summary: "ping", category: "ai" }, "wallet"],
    ["track-interaction", { interaction_type: "view" }, "hygiene"],
    ["check-subscription", {}, "hygiene"],
  ];
  for (const [fn, body, kind] of targets) {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/${fn}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
      body: JSON.stringify(body),
    });
    if (res.status === 401) {
      pass(`${fn} → 401 without a user JWT`);
    } else if (res.status === 404) {
      fail(`${fn} → 404`, "edge function is not deployed (deployment gap, not an auth hole)");
    } else if (kind === "wallet") {
      fail(`${fn} → ${res.status} without a user JWT`, "open denial-of-wallet endpoint — spends AI credits unauthenticated");
    } else {
      warn(`${fn} → ${res.status} without a user JWT`, "should be 401; no AI spend, so hygiene not wallet risk");
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════
// PHASE 11 — Session persistence + sign-out
// ═════════════════════════════════════════════════════════════════════════════
async function phase11SessionLifecycle() {
  phase(11, "Session persistence, re-auth, sign-out");

  const keys = [...memoryStore.keys()];
  keys.length ? pass(`Session persisted to storage adapter (${keys.length} key(s))`, keys.join(", ")) : fail("Nothing written to the storage adapter", "cold start would lose the session");

  // Cleanup rows this run created. The auth user itself can only be removed with
  // the service role key, so repeated runs accumulate throwaway accounts — see
  // the header note and docs/runbooks/ for the periodic purge.
  if (KEEP) info("--keep: skipping bookmark/reaction cleanup");
  if (!KEEP && ctx.createdReaction) {
    const d = await supabase.from("reactions").delete().eq("story_id", ctx.storyId).eq("user_id", ctx.userId);
    d.error ? warn("reaction cleanup failed", short(d.error.message)) : pass("Reaction removed (useRemoveReaction path)");
  }
  if (!KEEP && ctx.createdBookmark) {
    const d = await supabase.from("bookmarks").delete().eq("story_id", ctx.storyId).eq("user_id", ctx.userId);
    d.error ? warn("bookmark cleanup failed", short(d.error.message)) : pass("Bookmark removed (toggle-off path)");
  }

  const out = await supabase.auth.signOut();
  out.error ? fail("signOut", short(out.error.message)) : pass("signOut succeeded");

  const after = await supabase.from("profiles").select("id").eq("id", ctx.userId).maybeSingle();
  after.data ? fail("Signed-out client can still read the profile", "RLS gap") : pass("Signed-out client can no longer read the profile row");

  // Re-sign-in with the same credentials (app/(auth)/sign-in.tsx)
  const back = await supabase.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
  back.error ? fail("re-sign-in with created credentials", short(back.error.message)) : pass("Re-sign-in works — returning user path OK");
  await supabase.auth.signOut();
}

// ═════════════════════════════════════════════════════════════════════════════
async function main() {
  console.log("═".repeat(78));
  console.log("  Lumi Mobile — full first-run E2E journey (live backend)");
  console.log(`  ${new Date().toISOString()}  ·  ${SUPABASE_URL}`);
  if (SKIP_AI) console.log("  --skip-ai: digest generation and chat are skipped (no AI spend)");
  if (KEEP) console.log("  --keep: bookmark/reaction rows will be left in place");
  console.log("═".repeat(78));

  const ok = await phase1SignUp();
  if (!ok) {
    console.log("\nSign-up failed — cannot run the first-run journey.");
    process.exit(1);
  }

  // Phases 4, 8 and 9 are the ones that spend AI credits. The rest are pure
  // read/write structural checks and are always safe to run.
  const aiPhases = new Set([phase4GenerateDigest, phase8Chat, phase9ManualGenerate]);
  const steps = [
    phase2AuthSync, phase3Onboarding, phase4GenerateDigest, phase5CompleteOnboarding,
    phase6Feed, phase7StoryDetail, phase8Chat, phase9ManualGenerate,
    phase10AuthBoundary, phase11SessionLifecycle,
  ].filter((s) => !(SKIP_AI && aiPhases.has(s)));
  for (const s of steps) {
    try { await s(); }
    catch (e) { fail(`${s.name} threw`, e?.message ?? String(e)); }
  }

  const passed = results.filter((r) => r.ok === true).length;
  const failed = results.filter((r) => r.ok === false);
  const warns = results.filter((r) => r.ok === "warn");

  console.log("\n" + "═".repeat(78));
  console.log(`  RESULT: ${passed} passed · ${failed.length} failed · ${warns.length} warnings`);
  console.log("═".repeat(78));
  if (failed.length) {
    console.log("\n  FAILURES");
    failed.forEach((f) => console.log(`   ✗ [P${f.phase}] ${f.label}${f.detail ? `\n       ${f.detail}` : ""}`));
  }
  if (warns.length) {
    console.log("\n  WARNINGS");
    warns.forEach((f) => console.log(`   ! [P${f.phase}] ${f.label}${f.detail ? `\n       ${f.detail}` : ""}`));
  }
  console.log(`\n  Test account: ${EMAIL}  /  ${PASSWORD}`);
  process.exit(failed.length ? 1 : 0);
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
