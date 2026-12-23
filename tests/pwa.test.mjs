import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.dirname(fileURLToPath(new URL("../package.json", import.meta.url)));
const read = (p) => readFileSync(path.join(root, p), "utf8");

test("manifest is installable-shaped", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.equal(m.name, "Mahjong Solitaire");
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, ".");
  const sizes = m.icons.map((i) => i.sizes + ":" + i.purpose);
  assert.ok(sizes.includes("192x192:any"));
  assert.ok(sizes.includes("512x512:any"));
  assert.ok(sizes.includes("512x512:maskable"));
  for (const icon of m.icons) assert.ok(existsSync(path.join(root, icon.src)), icon.src);
});

test("index wires manifest, icons, versioned assets, install help", () => {
  const html = read("index.html");
  assert.match(html, /rel="manifest"/);
  assert.match(html, /apple-touch-icon/);
  assert.match(html, /apple-mobile-web-app-capable/);
  assert.match(html, /app\.js\?v=/);
  assert.match(html, /Install on your phone/);
  assert.match(html, /Add to Home Screen/);
});

test("service worker precaches shell and icons", () => {
  const sw = read("sw.js");
  for (const f of ["index.html", "manifest.webmanifest", "icon-512.png", "maskable-512.png", "src/engine.js", "src/tiles.js"])
    assert.ok(sw.includes(f), f);
  assert.match(sw, /skipWaiting/);
});

test("tile faces render for every face type", async () => {
  const { tileFaceSVG, faceLabel } = await import("../src/tiles.js");
  const { allFaces } = await import("../src/engine.js");
  for (const face of new Set(allFaces())) {
    const svg = tileFaceSVG(face);
    assert.ok(svg.length > 40, face);
    assert.ok(faceLabel(face).length > 2, face);
  }
});
