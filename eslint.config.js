// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require("eslint-config-expo/flat");
const unusedImports = require("eslint-plugin-unused-imports");

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ["dist/*", "dist_test/*", "dist-e2e/*"],
  },
  {
    // Catches exactly the class of dead code the 2026-07-03 engineering audit
    // found lint wasn't flagging (docs/ENGINEERING_AUDIT.md §1/§4/§9) — unused
    // imports/locals that `tsc --noEmit` doesn't error on by default. Errors
    // (not warns) so it can't silently regrow.
    plugins: { "unused-imports": unusedImports },
    rules: {
      "no-unused-vars": "off",
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "warn",
        { vars: "all", varsIgnorePattern: "^_", args: "after-used", argsIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Scoped to TypeScript: the Expo config only registers this plugin for
    // those files, and naming its rule elsewhere stops ESLint from starting.
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      // Not upgraded to "error": several call sites legitimately need `any`
      // (Supabase's .select() can't statically type a column string built
      // from a variable, RN synthetic events, JSON blobs). Warn only, so new
      // occurrences are visible in `npm run lint` output without failing CI.
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    // SDK 58's config adds React Compiler readiness rules as errors. This app
    // doesn't use the compiler, and they flag patterns that are correct without
    // it: `useRef(new Animated.Value(0)).current` and Reanimated's `.value`.
    // Warnings keep them visible for whoever turns the compiler on.
    files: ["**/*.ts", "**/*.tsx"],
    rules: {
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/static-components": "warn",
    },
  },
  {
    // Test harness components hand a hook's result to the test through a
    // module variable on purpose.
    files: ["**/__tests__/**"],
    rules: { "react-hooks/globals": "off" },
  },
]);
