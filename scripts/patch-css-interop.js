/**
 * Patches react-native-css-interop's Metro plugin for compatibility with Metro 0.83+.
 *
 * Metro 0.83 changed the FileMap "change" event payload from:
 *   { eventsQueue: [{ filePath, metadata, type }] }
 * to:
 *   { changes: { addedFiles, modifiedFiles, removedFiles }, rootDir }
 *
 * react-native-css-interop 0.2.x still emits the old format, causing:
 *   TypeError: Cannot read properties of undefined (reading 'addedFiles')
 *
 * This script rewrites the offending emit() call after every `npm install`.
 * Remove this file once react-native-css-interop ships a fix.
 */

/* global __dirname, process */

const fs = require("fs");
const path = require("path");

const target = path.join(
  __dirname,
  "..",
  "node_modules",
  "react-native-css-interop",
  "dist",
  "metro",
  "index.js"
);

if (!fs.existsSync(target)) {
  console.warn("[patch-css-interop] File not found — skipping:", target);
  process.exit(0);
}

const src = fs.readFileSync(target, "utf8");

const OLD = `haste.emit("change", {
                eventsQueue: [
                    {
                        filePath,
                        metadata: {
                            modifiedTime: Date.now(),
                            size: 1,
                            type: "virtual",
                        },
                        type: "change",
                    },
                ],
            });`;

const NEW = `// Patched for Metro 0.83+ compatibility (see scripts/patch-css-interop.js).
            haste.emit("change", {
                changes: { addedFiles: [], modifiedFiles: [], removedFiles: [] },
                rootDir: "",
            });`;

if (src.includes("changes: { addedFiles")) {
  console.log("[patch-css-interop] Already patched — nothing to do.");
  process.exit(0);
}

if (!src.includes(OLD)) {
  console.warn(
    "[patch-css-interop] Target string not found — react-native-css-interop may have been updated. Check if this patch is still needed."
  );
  process.exit(0);
}

fs.writeFileSync(target, src.replace(OLD, NEW), "utf8");
console.log("[patch-css-interop] ✓ Patched react-native-css-interop for Metro 0.83+ compatibility.");
