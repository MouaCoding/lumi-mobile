/* eslint-disable */
// Postinstall patch: neutralize @supabase/supabase-js's optional OpenTelemetry
// loader.
//
// supabase-js (>=2.106) lazily runs `import(/* webpackIgnore: true */ OTEL_PKG)`
// to pick up @opentelemetry/api when present. We don't depend on otel, and the
// `webpackIgnore` magic comment makes Metro EXTERNALIZE the import (it is never
// resolved/transformed), leaving a raw dynamic `import()` in the bundle that the
// Hermes compiler rejects ("Invalid expression encountered") — which breaks
// `expo export` and EAS production builds.
//
// The loader is fully optional (callers treat a null module as "otel not
// installed"), so we replace the dynamic import with `Promise.resolve(null)`.
// This runs from `postinstall` so it survives `npm install`.

const fs = require("fs");
const path = require("path");

const DIST = path.join(
  __dirname,
  "..",
  "node_modules",
  "@supabase",
  "supabase-js",
  "dist",
);

// Matches the whole `import( /* webpackIgnore: true */ /* @vite-ignore */ X )`
// call — anchored on the webpackIgnore comment, consuming any further comments
// and the variable target up to the closing paren of the import call.
const PATTERN = /import\(\s*\/\*\s*webpackIgnore:[\s\S]*?\)/g;
const REPLACEMENT = "Promise.resolve(null)";

const FILES = ["index.cjs", "index.mjs"];

let patchedAny = false;
for (const file of FILES) {
  const fp = path.join(DIST, file);
  if (!fs.existsSync(fp)) continue;

  const src = fs.readFileSync(fp, "utf8");
  if (!PATTERN.test(src)) continue;
  PATTERN.lastIndex = 0;

  const out = src.replace(PATTERN, REPLACEMENT);
  fs.writeFileSync(fp, out, "utf8");
  patchedAny = true;
  console.log(`[patch-supabase-otel] neutralized otel dynamic import in ${file}`);
}

if (!patchedAny) {
  // Not fatal — the dependency version may have changed or already be patched.
  console.log("[patch-supabase-otel] no otel dynamic import found (already patched or version changed)");
}
