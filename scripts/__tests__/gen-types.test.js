/* global __dirname, afterEach, beforeEach, describe, expect, it */
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";

const SCRIPT = resolve(__dirname, "../gen-types.mjs");
const LIVE = "export type Database = {\n  stories: { id: string }\n  sources: { id: string }\n}\n";

let dir;

/** Runs the check in a project whose types file is `committed`, with `LIVE` as the live schema. */
function check(committed) {
  writeFileSync(join(dir, "types", "supabase.ts"), committed);
  const pathKey = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
  return spawnSync(process.execPath, [SCRIPT, "--check"], {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, [pathKey]: `${join(dir, "bin")}${delimiter}${process.env[pathKey]}` },
  });
}

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "gen-types-test-"));
  mkdirSync(join(dir, "types"));
  mkdirSync(join(dir, "bin"));
  // Stands in for `npx supabase gen types`, on Windows and elsewhere.
  writeFileSync(join(dir, "live.ts"), LIVE);
  writeFileSync(join(dir, "bin", "npx.cmd"), `@type "${join(dir, "live.ts")}"\r\n`);
  writeFileSync(join(dir, "bin", "npx"), `#!/bin/sh\ncat "${join(dir, "live.ts")}"\n`);
  chmodSync(join(dir, "bin", "npx"), 0o755);
});

afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("gen:types:check", () => {
  it("passes when only the line endings differ, as in a Windows checkout", () => {
    const result = check(LIVE.replace(/\n/g, "\r\n"));
    expect(result.stderr).toBe("");
    expect(result.status).toBe(0);
  });

  it("fails and shows what changed when the live schema differs", () => {
    const result = check(LIVE.replace("  sources: { id: string }\n", "  feeds: { id: string }\n"));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("out of date");
    expect(result.stdout).toContain("-  feeds: { id: string }");
    expect(result.stdout).toContain("+  sources: { id: string }");
    expect(result.stdout).not.toContain("-  stories");
  });
});
