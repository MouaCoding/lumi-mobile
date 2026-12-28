/**
 * Regenerates types/supabase.ts from the live Supabase schema.
 *
 *   npm run gen:types            # overwrite types/supabase.ts
 *   npm run gen:types -- --check # print what differs from the live schema; exit 1 on drift
 *
 * Requires the Supabase CLI to be authenticated (`npx supabase login`, or
 * SUPABASE_ACCESS_TOKEN set) and a project ref — either SUPABASE_PROJECT_ID env
 * var, or the project this repo is already `supabase link`-ed to.
 *
 * types/supabase.ts is a verified generation as of 2026-08-11 — the hand-patched
 * section described by earlier revisions of this comment is gone. The --check mode
 * still strips a leading [UNVERIFIED] banner before diffing, so an older
 * hand-patched file compares cleanly rather than reporting phantom drift.
 *
 * The hand-patch it replaced was not a cosmetic problem: it asserted five columns
 * that production did not have (digests.hook_text/fun_fact/fun_fact_source_url,
 * user_preferences.digest_style, stories.content_type), plus a
 * `digests.digest_style` column no code ever read and a `digest_style` enum that
 * is really TEXT + CHECK. Because tsc verified queries against those assertions,
 * every gate passed while digest generation failed in production on every run.
 * That is what `npm run gen:types:check` in CI exists to prevent — do not
 * reintroduce hand edits to the generated file.
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const OUT_PATH = join(process.cwd(), "types", "supabase.ts");
const projectId = process.env.SUPABASE_PROJECT_ID;
const checkOnly = process.argv.includes("--check");

function run(args) {
  // `npx` is npx.cmd on Windows, which execFileSync cannot resolve without a
  // shell — it throws "spawnSync npx ENOENT" and the catch below misreports it
  // as an auth failure. shell:true resolves the .cmd shim on win32; POSIX is
  // unaffected. Args are static + a project id from env, so no injection risk.
  return execFileSync("npx", ["supabase", "gen", "types", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    shell: process.platform === "win32",
  });
}

// Without --remote the CLI (3.x) reads a local database. On its own, --remote is
// the project this repo is linked to.
const args = ["--schema", "public", projectId ? `--remote=${projectId}` : "--remote"];

let generated;
try {
  generated = run(args);
} catch (err) {
  console.error(
    "[gen:types] Failed to generate types. Make sure you're authenticated " +
      "(`npx supabase login`) and either set SUPABASE_PROJECT_ID or run " +
      "`npx supabase link` in this repo first.",
  );
  console.error(err.message);
  process.exit(1);
}

if (!generated || !generated.includes("export type Database")) {
  console.error("[gen:types] Unexpected output from `supabase gen types` — aborting without writing.");
  process.exit(1);
}

if (checkOnly) {
  const current = existsSync(OUT_PATH) ? readFileSync(OUT_PATH, "utf8") : "";
  // Only real schema drift matters, so ignore the hand-patch banner comment and the
  // line endings (Git checks the file out with CRLF on Windows).
  const normalize = (s) =>
    s
      .replace(/\r\n/g, "\n")
      .replace(/^\/\/ \[UNVERIFIED\][\s\S]*?\n(?=export type Json)/, "")
      .trim() + "\n";
  const committed = normalize(current);
  const live = normalize(generated);

  if (committed !== live) {
    const dir = mkdtempSync(join(tmpdir(), "lumi-gen-types-"));
    writeFileSync(join(dir, "committed.ts"), committed, "utf8");
    writeFileSync(join(dir, "live.ts"), live, "utf8");
    spawnSync("git", ["diff", "--no-index", "--no-color", "committed.ts", "live.ts"], {
      cwd: dir,
      stdio: "inherit",
    });
    rmSync(dir, { recursive: true, force: true });

    console.error(
      "[gen:types] types/supabase.ts is out of date with the live schema. " +
        "Run `npm run gen:types` locally and commit the result.",
    );
    process.exit(1);
  }
  console.log("[gen:types] types/supabase.ts matches the live schema. ✅");
  process.exit(0);
}

writeFileSync(OUT_PATH, generated, "utf8");
console.log(`[gen:types] Wrote ${OUT_PATH} from the live schema.`);
