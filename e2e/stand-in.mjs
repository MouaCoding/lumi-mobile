/**
 * Local stand-in for Supabase, used only by the browser end-to-end tests.
 *
 * Serves the exported web app plus the auth, REST and edge-function endpoints it
 * calls, all in memory. Table and column names are checked against
 * types/supabase.ts, so a query the real schema would reject fails here too.
 */
import { Buffer } from "node:buffer";
import { createServer } from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const WEB_DIR = process.env.E2E_WEB_DIR || join(ROOT, "dist-e2e");
const PORT = Number(process.env.E2E_PORT || 54399);

// ─── schema ──────────────────────────────────────────────────────────────────
const schema = {};
const types = readFileSync(join(ROOT, "types/supabase.ts"), "utf8").replace(/\r\n/g, "\n");
for (const [, table, body] of types.matchAll(/^ {6}(\w+): \{\n {8}Row: \{\n([\s\S]*?)\n {8}\}/gm)) {
  schema[table] = new Set([...body.matchAll(/^ {10}(\w+):/gm)].map((m) => m[1]));
}
if (!schema.profiles) throw new Error("Couldn't read table definitions from types/supabase.ts");

/** Tables where a row belongs to one user, and the column that says whose. */
const OWNER = {
  profiles: "id", user_preferences: "user_id", bookmarks: "user_id", reactions: "user_id",
  user_credits: "user_id", entitlements: "user_id", notifications: "user_id",
  notification_preferences: "user_id", user_interest_scores: "user_id", user_interactions: "user_id",
};
const UNIQUE = {
  profiles: ["id"], user_preferences: ["user_id"], bookmarks: ["user_id", "story_id"],
  reactions: ["user_id", "story_id"], notification_preferences: ["user_id"],
};
const DEFAULTS = {
  profiles: { onboarding_completed: false, onboarding_step: 0 },
  user_preferences: {
    selected_topics: [], selected_tone: "neutral", daily_digest: true, weekly_deep_dive: false,
    delivery_time: "08:00:00", weekly_delivery_day: "sunday", delivery_channels: ["in_app"], digest_style: "standard",
  },
};

// ─── data ────────────────────────────────────────────────────────────────────
const db = Object.fromEntries(Object.keys(schema).map((t) => [t, []]));
const users = [];
const calls = []; // edge-function calls: { email, name, body }
const hoursAgo = (h) => new Date(Date.now() - h * 3_600_000).toISOString();
const today = () => new Date().toISOString().slice(0, 10);

function addStory(topic, title, hours, extra = {}) {
  const story = {
    id: randomUUID(), title, summary: `Summary of “${title}”.`, category_slug: topic,
    published_at: hoursAgo(hours), read_time_minutes: 3, confidence_level: "high", story_type: "main",
    content_type: "article", importance_score: 0.6, source_count: 2, trend_context: null,
    moderation_status: "approved", bullet_summary: ["First point", "Second point"],
    why_it_matters: "It changes what comes next.", ...extra,
  };
  db.stories.push(story);
  return story;
}
for (const topic of ["ai", "technology", "finance", "startups", "politics", "sports", "gaming", "science", "business"]) {
  for (let i = 1; i <= 3; i++) addStory(topic, `${topic} headline ${i}`, i * 3);
  // Stories outlive the accounts that asked for them. Nobody should see these,
  // however important they once were.
  addStory(topic, `Old ${topic} news`, 24 * 30, { importance_score: 0.99 });
}
{
  const story = addStory("gaming", "Old gaming cover story", 24 * 30, { importance_score: 0.99 });
  const digest = {
    id: randomUUID(), digest_date: hoursAgo(24 * 30).slice(0, 10), digest_type: "daily", category_slug: "gaming",
    title: "Last month's gaming digest", top_summary: "Last month's gaming briefing.",
    published_at: hoursAgo(24 * 30), created_at: hoursAgo(24 * 30),
  };
  db.digests.push(digest);
  db.digest_stories.push({ id: randomUUID(), digest_id: digest.id, story_id: story.id, display_order: 0 });
}

// Like the live backend: not every topic has a source (business has none), and
// nothing has fetched the others for months. generate-digest only reads the last day's news.
for (const [topic, count] of Object.entries({ ai: 2, technology: 3, finance: 1, startups: 1, politics: 1, sports: 1, gaming: 1, science: 1 })) {
  for (let i = 1; i <= count; i++) {
    db.sources.push({ id: randomUUID(), name: `${topic} source ${i}`, category_slug: topic, status: "active", last_fetched_at: hoursAgo(24 * 140) });
  }
}

function createUser({ email, password, name, provider = "email", onboarded = false, preferences = {} }) {
  const user = {
    id: randomUUID(), aud: "authenticated", role: "authenticated", email, password,
    user_metadata: name ? { full_name: name } : {}, app_metadata: { provider, providers: [provider] },
    created_at: new Date().toISOString(), factors: [],
  };
  users.push(user);
  // The real database creates these rows with the account, in-app delivery only.
  db.profiles.push({ id: user.id, display_name: name ?? "", onboarding_completed: onboarded, onboarding_step: onboarded ? 3 : 0 });
  db.user_preferences.push({ id: randomUUID(), user_id: user.id, ...DEFAULTS.user_preferences, selected_topics: onboarded ? ["ai"] : [], ...preferences });
  db.notification_preferences.push({
    user_id: user.id, push_enabled: true, email_enabled: true, in_app_enabled: true,
    breaking_news_enabled: false, digest_reminders_enabled: true, marketing_enabled: false,
    quiet_hours_start: null, quiet_hours_end: null, timezone: "UTC", weekend_mute: false,
  });
  return user;
}

const b64 = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
/** `aal` is how the user proved who they are: aal1 for one step, aal2 with a code. */
function session({ password: _password, ...user }, aal = "aal1") {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  return {
    access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, role: "authenticated", aal, exp })}.stand-in`,
    token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: `${aal}-${user.id}`, user,
  };
}
function claimsFrom(req) {
  try {
    const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
  } catch {
    return {};
  }
}
const userFrom = (req) => users.find((u) => u.id === claimsFrom(req).sub) ?? null;

// ─── signing in with Google, Facebook or Apple ───────────────────────────────
const codes = new Map(); // code → { user, challenge }

/** Stands in for the provider's page: agrees at once and sends the user back. */
function authorize(url) {
  const provider = url.searchParams.get("provider");
  if (url.searchParams.get("code_challenge_method") !== "s256") throw new HttpError(400, "Expected PKCE with S256");
  const user = createUser({ email: `${provider}-${randomUUID()}@example.com`, name: "Ada Lovelace", provider });
  const code = randomUUID();
  codes.set(code, { user, challenge: url.searchParams.get("code_challenge") });
  const back = new URL(url.searchParams.get("redirect_to"));
  back.searchParams.set("code", code);
  return back.href;
}
function exchangeCode({ auth_code, code_verifier }) {
  const entry = codes.get(auth_code);
  codes.delete(auth_code);
  const challenge = createHash("sha256").update(code_verifier ?? "").digest("base64url");
  return entry?.challenge === challenge ? entry.user : undefined;
}

// ─── forgotten passwords ─────────────────────────────────────────────────────
const resets = new Map(); // token → user, until the link is used
const emails = new Map(); // address → the link in the last email

function sendResetLink(email, redirectTo) {
  const user = users.find((u) => u.email === email);
  if (!user) return; // the real one doesn't say so either
  const token = randomUUID();
  resets.set(token, user);
  emails.set(email, `/auth/v1/verify?${new URLSearchParams({ token, type: "recovery", redirect_to: redirectTo })}`);
}
/** Where the link in the email leads. A link works once. */
function followResetLink(params) {
  const user = resets.get(params.get("token"));
  resets.delete(params.get("token"));
  const { access_token, refresh_token } = user ? session(user) : {};
  const result = user
    ? { access_token, expires_in: "3600", refresh_token, token_type: "bearer", type: "recovery" }
    : { error: "access_denied", error_code: "otp_expired", error_description: "Email link is invalid or has expired" };
  return `${params.get("redirect_to")}#${new URLSearchParams(result)}`;
}
function updateUser({ password }, user, aal) {
  if (!user) throw new HttpError(401, "Not signed in");
  if (user.factors.some((f) => f.status === "verified") && aal !== "aal2") {
    throw new HttpError(401, "AAL2 session is required to update email or password when MFA is enabled.", "insufficient_aal");
  }
  if (password === user.password) {
    throw new HttpError(422, "New password should be different from the old password.", "same_password");
  }
  user.password = password;
  return session(user).user;
}

// ─── authenticator apps ──────────────────────────────────────────────────────
const RIGHT_CODE = "123456";
// Drawn the way Supabase does: a square of 3 pixels for every dot, black or white.
const QR = `<?xml version="1.0"?>\n<!-- Generated by SVGo -->\n<svg width="87" height="87"\n     xmlns="http://www.w3.org/2000/svg">\n${
  Array.from({ length: 21 * 21 }, (_, i) => {
    const [x, y] = [i % 21, Math.floor(i / 21)];
    const inCorner = (cx, cy) => {
      const ring = Math.max(Math.abs(x - cx), Math.abs(y - cy));
      return ring === 3 || ring <= 1;
    };
    const black = inCorner(3, 3) || inCorner(17, 3) || inCorner(3, 17) || (x > 7 && y > 7 && (x * y) % 3 === 1);
    return `<rect x="${12 + x * 3}" y="${12 + y * 3}" width="3" height="3" style="fill:${black ? "black" : "white"};stroke:none" />`;
  }).join("\n")}\n</svg>`;

function factors(method, [id, action], body, user) {
  if (!user) throw new HttpError(401, "Not signed in");
  if (!id) {
    if (user.factors.some((f) => f.friendly_name === body.friendly_name)) {
      throw new HttpError(422, "A factor with the friendly name already exists", "mfa_factor_name_conflict");
    }
    const factor = { id: randomUUID(), factor_type: "totp", friendly_name: body.friendly_name, status: "unverified" };
    user.factors.push(factor);
    const secret = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
    return { ...factor, type: "totp", totp: { qr_code: QR, secret, uri: `otpauth://totp/Lumi:${user.email}?secret=${secret}&issuer=Lumi` } };
  }
  const factor = user.factors.find((f) => f.id === id);
  if (!factor) throw new HttpError(404, "Factor not found");
  if (method === "DELETE") { user.factors = user.factors.filter((f) => f !== factor); return { id }; }
  if (action === "challenge") return { id: randomUUID(), type: "totp", expires_at: Math.floor(Date.now() / 1000) + 300 };
  if (body.code !== RIGHT_CODE) throw new HttpError(422, "Invalid TOTP code entered", "mfa_verification_failed");
  factor.status = "verified";
  return session(user, "aal2");
}

// ─── REST (the PostgREST features the app uses) ──────────────────────────────
class HttpError extends Error {
  constructor(status, message, code = "standin") { super(message); this.status = status; this.code = code; }
}
const splitTop = (s) => {
  const out = []; let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur); cur = ""; } else cur += ch;
  }
  return cur ? [...out, cur] : out;
};
const checkColumn = (table, column) => {
  if (!schema[table].has(column)) throw new HttpError(400, `column ${table}.${column} does not exist`, "42703");
};
function matches(value, expr) {
  if (expr.startsWith("not.")) return !matches(value, expr.slice(4));
  const dot = expr.indexOf("."), op = expr.slice(0, dot), arg = expr.slice(dot + 1);
  if (op === "is") return arg === "null" ? value == null : String(value) === arg;
  if (value == null) return false;
  if (op === "in") return arg.slice(1, -1).split(",").map((v) => v.replace(/^"|"$/g, "")).includes(String(value));
  const [a, b] = typeof value === "number" ? [value, Number(arg)] : [String(value), arg];
  switch (op) {
    case "eq": return a === b;
    case "neq": return a !== b;
    case "gt": return a > b;
    case "gte": return a >= b;
    case "lt": return a < b;
    case "lte": return a <= b;
    default: throw new HttpError(400, `stand-in doesn't support the filter "${expr}"`);
  }
}
const EMBEDS = { stories: "story_id" };
function project(table, row, select) {
  if (!select || select === "*") return Object.fromEntries(Object.entries(row).filter(([k]) => !k.startsWith("_")));
  const out = {};
  for (const part of splitTop(select)) {
    const embed = part.match(/^(?:(\w+):)?(\w+)\((.*)\)$/s);
    if (embed) {
      const [, alias, target, columns] = embed;
      const related = db[target]?.find((r) => r.id === row[EMBEDS[target]]);
      out[alias ?? target] = related ? project(target, related, columns) : null;
    } else if (part === "*") Object.assign(out, project(table, row, "*"));
    else { checkColumn(table, part); out[part] = row[part] ?? null; }
  }
  return out;
}

function rest(req, url, body, user) {
  const table = url.pathname.split("/")[3];
  if (table === "rpc") return rpc(url.pathname.split("/")[4], body, user);
  if (!schema[table]) throw new HttpError(404, `relation "${table}" does not exist`, "42P01");
  const owner = OWNER[table];
  if (owner && !user) throw new HttpError(401, "Not signed in", "42501");

  const params = [...url.searchParams].filter(([k]) => !["select", "order", "limit", "offset", "on_conflict", "columns"].includes(k));
  params.forEach(([column]) => checkColumn(table, column));
  const found = db[table].filter((row) =>
    (!owner || row[owner] === user.id) && (!row._for || row._for === user?.id) &&
    params.every(([column, expr]) => matches(row[column], expr)));

  if (req.method === "GET" || req.method === "HEAD") {
    let rows = [...found];
    for (const part of (url.searchParams.get("order") ?? "").split(",").filter(Boolean).reverse()) {
      const [column, direction] = part.split(".");
      checkColumn(table, column);
      rows.sort((a, b) => (a[column] < b[column] ? -1 : a[column] > b[column] ? 1 : 0) * (direction === "desc" ? -1 : 1));
    }
    const total = rows.length, offset = Number(url.searchParams.get("offset") ?? 0);
    const limit = url.searchParams.get("limit");
    rows = rows.slice(offset, limit ? offset + Number(limit) : undefined).map((r) => project(table, r, url.searchParams.get("select")));
    const headers = { "content-range": `${rows.length ? `0-${rows.length - 1}` : "*"}/${total}` };
    if ((req.headers.accept ?? "").includes("vnd.pgrst.object")) {
      if (rows.length !== 1) throw new HttpError(406, "Expected one row", "PGRST116");
      return { status: 200, body: rows[0], headers };
    }
    return { status: 200, body: rows, headers };
  }

  const incoming = [body ?? {}].flat();
  if (req.method !== "DELETE") incoming.forEach((row) => Object.keys(row).forEach((c) => checkColumn(table, c)));

  if (req.method === "POST") {
    const upsert = (req.headers.prefer ?? "").includes("resolution=merge-duplicates");
    for (const row of incoming) {
      if (owner && row[owner] !== user.id) throw new HttpError(403, "violates row-level security policy", "42501");
      const existing = UNIQUE[table] && db[table].find((r) => UNIQUE[table].every((c) => r[c] === row[c]));
      if (existing && !upsert) throw new HttpError(409, "duplicate key value violates unique constraint", "23505");
      if (existing) Object.assign(existing, row);
      else db[table].push({ id: randomUUID(), created_at: new Date().toISOString(), ...DEFAULTS[table], ...row });
    }
    return { status: 201 };
  }
  if (req.method === "PATCH") { found.forEach((row) => Object.assign(row, body)); return { status: 204 }; }
  if (req.method === "DELETE") { db[table] = db[table].filter((r) => !found.includes(r)); return { status: 204 }; }
  throw new HttpError(405, "Method not allowed");
}

function rpc(name, args, user) {
  if (name !== "complete_onboarding") throw new HttpError(404, `function ${name} does not exist`, "42883");
  if (!user) throw new HttpError(401, "Not signed in");
  const upsertRow = (table, key, values) => {
    const row = db[table].find((r) => r[key] === user.id);
    if (row) Object.assign(row, values);
    else db[table].push({ id: randomUUID(), [key]: user.id, ...DEFAULTS[table], ...values });
  };
  upsertRow("user_preferences", "user_id", {
    selected_topics: args._topics, selected_tone: args._tone, delivery_time: args._delivery_time,
    delivery_channels: args._channels, daily_digest: args._daily, weekly_deep_dive: args._weekly,
  });
  upsertRow("profiles", "id", { onboarding_completed: true });
  return { status: 204 };
}

// ─── edge functions ──────────────────────────────────────────────────────────
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function chat(res, body) {
  const question = body.messages.at(-1).content;
  let reply = `You asked: ${question} Here is what matters today, in a few plain sentences. That's the short version.`;
  if (/switch my digest/i.test(question)) {
    const config = {
      topics: ["science", "sports"], tone: "casual", frequency: "daily",
      schedule: { time: "07:00", days: [] }, notifications: { push: true, email: true },
    };
    reply = `Done, here is your new setup.\n\n\`\`\`digest_config\n${JSON.stringify(config)}\n\`\`\``;
  }
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  await wait(300);
  for (const piece of reply.match(/\S+\s*/g)) {
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: piece } }] })}\n\n`);
    await wait(60);
  }
  res.end("data: [DONE]\n\n");
}

async function edgeFunction(name, body, user) {
  if (!user) throw new HttpError(401, "Not signed in");
  if (name === "check-subscription") return { tier: "free" };
  if (name === "delete-account") {
    users.splice(users.indexOf(user), 1);
    for (const [table, owner] of Object.entries(OWNER)) db[table] = db[table].filter((r) => r[owner] !== user.id);
    return { success: true };
  }
  if (name === "ingest") {
    const source = db.sources.find((s) => s.id === body.source_id);
    if (!source) throw new HttpError(404, "Source not found");
    await wait(200);
    source.last_fetched_at = new Date().toISOString();
    return { items_fetched: 10, items_new: 10, items_duplicate: 0 };
  }
  if (name === "generate-digest") {
    const topic = body.category_slug;
    const hasNews = db.sources.some((s) => s.category_slug === topic && s.last_fetched_at > hoursAgo(24));
    if (!hasNews) return { message: "No content to generate from" };
    await wait(2500);
    // One digest per topic and day: making it again updates the same row and
    // adds the new stories next to the old ones.
    const key = { digest_date: today(), digest_type: body.digest_type, category_slug: topic, _for: user.id };
    let digest = db.digests.find((d) => Object.entries(key).every(([k, v]) => d[k] === v));
    if (!digest) db.digests.push((digest = { id: randomUUID(), created_at: new Date().toISOString(), ...key }));
    const run = db.digest_stories.filter((r) => r.digest_id === digest.id).length + 1;
    const nth = run === 1 ? "" : ` ${run}`;
    const story = addStory(topic, `Fresh ${topic} story${nth}`, 0, { _for: user.id });
    Object.assign(digest, {
      title: `Your ${topic} digest`, top_summary: `Your ${topic} briefing${nth} is ready.`,
      published_at: new Date().toISOString(),
    });
    db.digest_stories.push({ id: randomUUID(), digest_id: digest.id, story_id: story.id, display_order: 0 });
    return { digest_id: digest.id, stories_count: 1 };
  }
  return {};
}

// ─── server ──────────────────────────────────────────────────────────────────
const MIME = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".ico": "image/x-icon", ".ttf": "font/ttf", ".svg": "image/svg+xml",
};
function serveApp(res, path) {
  const file = normalize(join(WEB_DIR, decodeURIComponent(path)));
  const inside = file.startsWith(normalize(WEB_DIR)) && existsSync(file) && statSync(file).isFile();
  const target = inside ? file : join(WEB_DIR, "index.html"); // app routes
  res.writeHead(200, { "content-type": MIME[extname(target)] ?? "application/octet-stream" });
  res.end(readFileSync(target));
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const send = (status, body, headers = {}) => {
    res.writeHead(status, { "content-type": "application/json", ...headers });
    res.end(body === undefined || req.method === "HEAD" ? undefined : JSON.stringify(body));
  };
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString();
    const body = raw ? JSON.parse(raw) : undefined;
    const user = userFrom(req);
    const path = url.pathname;

    if (path === "/__test/health") return send(200, { ok: true });
    if (path === "/__test/users") { createUser(body); return send(200, {}); }
    if (path === "/__test/email") return send(200, { link: emails.get(url.searchParams.get("to")) ?? null });
    if (path === "/__test/state") {
      const email = url.searchParams.get("email"), target = users.find((u) => u.email === email);
      return send(200, {
        profile: db.profiles.find((r) => r.id === target?.id) ?? null,
        preferences: db.user_preferences.find((r) => r.user_id === target?.id) ?? null,
        bookmarks: db.bookmarks.filter((r) => r.user_id === target?.id).length,
        calls: calls.filter((c) => c.email === email),
      });
    }

    if (path === "/auth/v1/signup") {
      if (users.some((u) => u.email === body.email)) {
        return send(422, { code: 422, error_code: "user_already_exists", msg: "User already registered" });
      }
      return send(200, session(createUser({ email: body.email, password: body.password, name: body.data?.full_name })));
    }
    if (path === "/auth/v1/settings") {
      return send(200, { external: { email: true, google: true, facebook: true, apple: true, github: false } });
    }
    if (path === "/auth/v1/authorize") return send(302, undefined, { location: authorize(url) });
    if (path === "/auth/v1/token") {
      const grant = url.searchParams.get("grant_type");
      const [aal, ...id] = grant === "refresh_token" ? body.refresh_token.split("-") : ["aal1"];
      const target =
        grant === "refresh_token" ? users.find((u) => u.id === id.join("-"))
        : grant === "pkce" ? exchangeCode(body)
        : users.find((u) => u.email === body.email && u.password === body.password);
      if (!target) return send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      return send(200, session(target, aal));
    }
    if (path.startsWith("/auth/v1/factors")) return send(200, factors(req.method, path.split("/").slice(4), body, user));
    if (path === "/auth/v1/recover") { sendResetLink(body.email, url.searchParams.get("redirect_to")); return send(200, {}); }
    if (path === "/auth/v1/verify") return send(303, undefined, { location: followResetLink(url.searchParams) });
    if (path === "/auth/v1/user" && req.method === "PUT") return send(200, updateUser(body, user, claimsFrom(req).aal));
    if (path === "/auth/v1/user") return user ? send(200, session(user).user) : send(401, { msg: "Not signed in" });
    if (path === "/auth/v1/logout") return send(204);
    if (path.startsWith("/auth/v1/")) return send(200, {});

    if (path.startsWith("/rest/v1/")) {
      const result = rest(req, url, body, user);
      return send(result.status, result.body, result.headers);
    }
    if (path.startsWith("/functions/v1/")) {
      const name = path.split("/")[3];
      calls.push({ email: user?.email, name, body });
      if (name === "chat" && user) return await chat(res, body);
      return send(200, await edgeFunction(name, body, user));
    }
    return serveApp(res, path);
  } catch (err) {
    if (!(err instanceof HttpError)) console.error(req.method, req.url, err);
    else console.error(`${err.status} ${req.method} ${req.url} — ${err.message}`);
    if (res.headersSent) return res.end();
    return send(err.status ?? 500, { code: err.code, message: err.message, error: err.message });
  }
})
  .on("upgrade", (_req, socket) => socket.destroy()) // no realtime here
  .listen(PORT, "127.0.0.1", () => console.log(`stand-in on http://127.0.0.1:${PORT}, serving ${WEB_DIR}`));
