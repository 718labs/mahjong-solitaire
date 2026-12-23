import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allFaces, facePairs, facesMatch, LAYOUTS, LAYOUT_NAMES,
  isFree, freeTiles, availableMoves, generateDeal, shuffleRemaining,
  dailyDeal, dailyLayout, mulberry32,
} from "../src/engine.js";

test("tile set is 144 with correct composition", () => {
  const faces = allFaces();
  assert.equal(faces.length, 144);
  const count = (p) => faces.filter((f) => f.startsWith(p)).length;
  assert.equal(count("dots-"), 36);
  assert.equal(count("bamboo-"), 36);
  assert.equal(count("chars-"), 36);
  assert.equal(count("wind-"), 16);
  assert.equal(count("dragon-"), 12);
  assert.equal(count("flower-"), 4);
  assert.equal(count("season-"), 4);
  assert.equal(facePairs().length, 72);
});

test("every layout has 144 unique positions", () => {
  for (const name of LAYOUT_NAMES) {
    const l = LAYOUTS[name]();
    assert.equal(l.positions.length, 144, name);
    const keys = new Set(l.positions.map((p) => `${p.x},${p.y},${p.z}`));
    assert.equal(keys.size, 144, name);
  }
});

test("matching rules incl flowers/seasons", () => {
  assert.ok(facesMatch("dots-3", "dots-3"));
  assert.ok(!facesMatch("dots-3", "dots-4"));
  assert.ok(!facesMatch("dots-3", "bamboo-3"));
  assert.ok(facesMatch("flower-1", "flower-4"));
  assert.ok(facesMatch("season-2", "season-3"));
  assert.ok(!facesMatch("flower-1", "season-1"));
  assert.ok(!facesMatch("wind-east", "wind-west"));
});

test("free-tile logic: covered, both sides blocked, one side open", () => {
  const t = (id, x, y, z) => ({ id, x, y, z, face: "dots-1" });
  const center = t(0, 10, 2, 0);
  assert.ok(isFree(center, [center]));
  assert.ok(isFree(center, [center, t(1, 8, 2, 0)]));            // left blocked only
  assert.ok(!isFree(center, [center, t(1, 8, 2, 0), t(2, 12, 2, 0)])); // both sides
  assert.ok(!isFree(center, [center, t(1, 11, 2.5, 1)]));        // covered, straddling
  assert.ok(!isFree(center, [center, t(1, 9, 1.5, 2)]));         // covered from higher layer
  assert.ok(isFree(center, [center, t(1, 10, 4, 1)]));           // above but not overlapping
  assert.ok(isFree(center, [center, t(1, 8, 4, 0), t(2, 12, 0, 0)])); // neighbors not same row
});

test("generated deals are solvable by construction (solution replays)", () => {
  for (const name of LAYOUT_NAMES) {
    for (const seed of [1, 42, 20261223]) {
      const deal = generateDeal(name, mulberry32(seed));
      assert.equal(deal.tiles.length, 144);
      // face multiset matches the full set
      assert.deepEqual(deal.tiles.map((t) => t.face).sort(), allFaces().sort());
      // replay solution in reverse removal order = generation order
      const remaining = new Map(deal.tiles.map((t) => [t.id, t]));
      for (const [a, b] of deal.solution) {
        const ta = remaining.get(a), tb = remaining.get(b);
        assert.ok(ta && tb, `${name}/${seed} pair present`);
        assert.ok(facesMatch(ta.face, tb.face), `${name}/${seed} pair matches`);
        const left = [...remaining.values()];
        assert.ok(isFree(ta, left) && isFree(tb, left), `${name}/${seed} pair free`);
        remaining.delete(a); remaining.delete(b);
      }
      assert.equal(remaining.size, 0);
      assert.ok(availableMoves(deal.tiles).length > 0, `${name} has opening moves`);
    }
  }
});

test("daily deal is deterministic and layout rotates", () => {
  const a = dailyDeal("2026-12-23"), b = dailyDeal("2026-12-23");
  assert.equal(a.layout, b.layout);
  assert.deepEqual(a.tiles.map((t) => t.face), b.tiles.map((t) => t.face));
  const layouts = new Set(["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"].map(dailyLayout));
  assert.equal(layouts.size, 5);
});

test("shuffle preserves multiset and leaves a move", () => {
  const deal = generateDeal("turtle", mulberry32(7));
  // remove some pairs first to simulate mid-game
  const remaining = new Map(deal.tiles.map((t) => [t.id, t]));
  for (const [a, b] of deal.solution.slice(0, 30)) { remaining.delete(a); remaining.delete(b); }
  const tiles = [...remaining.values()];
  const shuffled = shuffleRemaining(tiles, mulberry32(99));
  assert.deepEqual(shuffled.map((t) => t.face).sort(), tiles.map((t) => t.face).sort());
  assert.deepEqual(shuffled.map((t) => t.id).sort((x, y) => x - y), tiles.map((t) => t.id).sort((x, y) => x - y));
  assert.ok(availableMoves(shuffled).length > 0);
});

test("freeTiles on a fresh deal is a sane subset", () => {
  const deal = generateDeal("garden", mulberry32(3));
  const free = freeTiles(deal.tiles);
  assert.ok(free.length > 10 && free.length < 144);
});
