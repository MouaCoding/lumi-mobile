/**
 * Generates placeholder Lumi brand assets for development builds.
 * Run with: node scripts/generate-assets.js
 *
 * For production: replace assets/ with designer-produced files at the same paths.
 *
 * Requirements: npm install --save-dev jimp
 * (jimp is a pure-JS image library — no native deps needed)
 */

/* global __dirname */

const path = require("path");
const fs = require("fs");

const ASSETS_DIR = path.join(__dirname, "..", "assets");

// Lumi brand colors
const TEAL = 0x0f3438ff; // primary
const COPPER = 0xc47c3aff; // accent
const CREAM = 0xf9f5f0ff; // background
const WHITE = 0xffffffff;

async function main() {
  let Jimp;
  try {
    Jimp = require("jimp");
  } catch {
    console.error(
      "jimp not found. Run: npm install --save-dev jimp\nThen re-run this script."
    );
    process.exit(1);
  }

  if (!fs.existsSync(ASSETS_DIR)) {
    fs.mkdirSync(ASSETS_DIR, { recursive: true });
  }

  console.log("Generating Lumi placeholder assets...\n");

  // 1. App icon — 1024×1024, teal background with copper circle
  {
    const img = new Jimp(1024, 1024, TEAL);
    // Draw copper circle in center (radius 300)
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        const dx = x - 512;
        const dy = y - 512;
        if (dx * dx + dy * dy < 300 * 300) {
          img.setPixelColor(COPPER, x, y);
        }
      }
    }
    await img.writeAsync(path.join(ASSETS_DIR, "icon.png"));
    console.log("✓ icon.png (1024×1024)");
  }

  // 2. Adaptive icon — same design, 1024×1024
  {
    const img = new Jimp(1024, 1024, TEAL);
    for (let y = 0; y < 1024; y++) {
      for (let x = 0; x < 1024; x++) {
        const dx = x - 512;
        const dy = y - 512;
        if (dx * dx + dy * dy < 300 * 300) {
          img.setPixelColor(COPPER, x, y);
        }
      }
    }
    await img.writeAsync(path.join(ASSETS_DIR, "adaptive-icon.png"));
    console.log("✓ adaptive-icon.png (1024×1024)");
  }

  // 3. Splash icon — 200×200, copper circle on transparent
  {
    const img = new Jimp(200, 200, 0x00000000); // transparent
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 200; x++) {
        const dx = x - 100;
        const dy = y - 100;
        if (dx * dx + dy * dy < 80 * 80) {
          img.setPixelColor(COPPER, x, y);
        }
      }
    }
    await img.writeAsync(path.join(ASSETS_DIR, "splash-icon.png"));
    console.log("✓ splash-icon.png (200×200)");
  }

  // 4. Notification icon — 96×96, white circle on transparent
  {
    const img = new Jimp(96, 96, 0x00000000);
    for (let y = 0; y < 96; y++) {
      for (let x = 0; x < 96; x++) {
        const dx = x - 48;
        const dy = y - 48;
        if (dx * dx + dy * dy < 38 * 38) {
          img.setPixelColor(WHITE, x, y);
        }
      }
    }
    await img.writeAsync(path.join(ASSETS_DIR, "notification-icon.png"));
    console.log("✓ notification-icon.png (96×96)");
  }

  // 5. Favicon — 32×32, teal square
  {
    const img = new Jimp(32, 32, TEAL);
    await img.writeAsync(path.join(ASSETS_DIR, "favicon.png"));
    console.log("✓ favicon.png (32×32)");
  }

  console.log(
    "\nPlaceholder assets created in assets/.\n" +
    "Replace with production-quality designs before App Store submission.\n" +
    "Asset specs:\n" +
    "  icon.png          1024×1024  no alpha (iOS)\n" +
    "  adaptive-icon.png 1024×1024  Android foreground\n" +
    "  splash-icon.png   200×200    centered on splash\n" +
    "  notification-icon 96×96      white on transparent\n" +
    "  favicon.png       32×32      web"
  );
}

main().catch((err) => {
  console.error("Asset generation failed:", err.message);
  process.exit(1);
});
