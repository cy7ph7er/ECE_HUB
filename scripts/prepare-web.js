/**
 * Copies static web app files cleanly into ./www for Capacitor Android packaging.
 * Zero bundler required.
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "www");

const ITEMS = [
  "index.html",
  "styles.css",
  "data.js",
  "sync.js",
  "app.js",
  "manifest.webmanifest",
  "assets"
];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

for (const item of ITEMS) {
  const src = path.join(root, item);
  if (fs.existsSync(src)) {
    copyRecursive(src, path.join(outDir, item));
  } else {
    console.warn(`[prepare-web] Skipping missing item: ${item}`);
  }
}

console.log(`[prepare-web] Built ./www with ${ITEMS.length} entries.`);
