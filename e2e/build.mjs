/** Exports the web app with the local stand-in as its backend. */
import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const port = process.env.E2E_PORT || "54399";
const backend = `http://127.0.0.1:${port}`;
const { status } = spawnSync(
  "npx expo export --platform web --max-workers 2 --output-dir dist-e2e",
  {
    shell: true,
    stdio: "inherit",
    env: {
      ...process.env,
      CI: "1",
      EXPO_PUBLIC_SUPABASE_URL: backend,
      EXPO_PUBLIC_SUPABASE_ANON_KEY: "stand-in-key",
    },
  },
);
if (status !== 0) process.exit(status ?? 1);

// lib/config.ts falls back to the production backend, so make sure the override
// really is in the bundle before any test signs up users with it.
const scripts = readdirSync("dist-e2e", { recursive: true }).filter((f) => String(f).endsWith(".js"));
if (!scripts.some((f) => readFileSync(join("dist-e2e", String(f)), "utf8").includes(backend))) {
  console.error(`The build doesn't point at ${backend}; not safe to test with.`);
  process.exit(1);
}
