// Mahjong Solitaire engine — pure logic, no DOM.
// Coordinates: x in half-tile-widths (tile footprint 2 wide), y in tile rows
// (footprint 1 tall, may be offset by 0.5), z = layer.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---- Faces ---------------------------------------------------------------
// 144 tiles: dots/bamboo/characters 1-9 x4, winds x4, dragons x4,
// flowers 4 unique, seasons 4 unique.
export function allFaces() {
  const faces = [];
  for (const suit of ["dots", "bamboo", "chars"])
    for (let n = 1; n <= 9; n++) for (let c = 0; c < 4; c++) faces.push(`${suit}-${n}`);
  for (const w of ["east", "south", "west", "north"]) for (let c = 0; c < 4; c++) faces.push(`wind-${w}`);
  for (const d of ["red", "green", "white"]) for (let c = 0; c < 4; c++) faces.push(`dragon-${d}`);
  for (let n = 1; n <= 4; n++) faces.push(`flower-${n}`);
  for (let n = 1; n <= 4; n++) faces.push(`season-${n}`);
  return faces;
}
// 72 matching pairs for reverse-removal generation.
export function facePairs() {
  const pairs = [];
  for (const suit of ["dots", "bamboo", "chars"])
    for (let n = 1; n <= 9; n++) { pairs.push([`${suit}-${n}`, `${suit}-${n}`]); pairs.push([`${suit}-${n}`, `${suit}-${n}`]); }
  for (const w of ["east", "south", "west", "north"]) { pairs.push([`wind-${w}`, `wind-${w}`]); pairs.push([`wind-${w}`, `wind-${w}`]); }
  for (const d of ["red", "green", "white"]) { pairs.push([`dragon-${d}`, `dragon-${d}`]); pairs.push([`dragon-${d}`, `dragon-${d}`]); }
  pairs.push(["flower-1", "flower-2"], ["flower-3", "flower-4"]);
  pairs.push(["season-1", "season-2"], ["season-3", "season-4"]);
  return pairs;
}
export function facesMatch(a, b) {
  if (a === b) return true;
  if (a.startsWith("flower-") && b.startsWith("flower-")) return true;
  if (a.startsWith("season-") && b.startsWith("season-")) return true;
  return false;
}

// ---- Layouts -------------------------------------------------------------
// Each layer: rows of tile counts, centered on board width W (half-units).
// Upper layers offset by 1 half-unit so tiles straddle the ones below.
function layerRows(counts, W, z, yStart = 0, xShift = 0) {
  const pos = [];
  counts.forEach((count, r) => {
    const startX = (W - count * 2) / 2 + xShift;
    for (let i = 0; i < count; i++) pos.push({ x: startX + i * 2, y: yStart + r, z });
  });
  return pos;
}
function buildLayout(W, layers) {
  // layers: [{counts, yStart, xShift}]
  const positions = [];
  layers.forEach((l, z) => positions.push(...layerRows(l.counts, W, z, l.yStart || 0, l.xShift || 0)));
  return { width: W, height: Math.max(...positions.map((p) => p.y)) + 1, positions };
}

export const LAYOUTS = {
  turtle: () => buildLayout(30, [
    { counts: [8, 11, 12, 12, 12, 12, 11, 8] },          // 86
    { counts: [6, 8, 8, 8, 6], yStart: 1.5, xShift: 1 }, // 36
    { counts: [4, 6, 6, 4], yStart: 2, xShift: 0 },      // 20
    { counts: [1], yStart: 3.5, xShift: 0 },              // 1
    { counts: [1], yStart: 3.5, xShift: 0 },              // 1  -> 144
  ]),
  pyramid: () => buildLayout(30, [
    { counts: [14, 14, 14, 14, 14, 14, 14] },             // 98
    { counts: [10, 10, 10], yStart: 2, xShift: 1 },       // 30
    { counts: [6, 6], yStart: 2.5, xShift: 0 },           // 12
    { counts: [2, 2], yStart: 3, xShift: 1 },             // 4 -> 144
  ]),
  fortress: () => buildLayout(30, [
    { counts: [13, 13, 13, 13, 13, 13, 13, 13] },         // 104
    { counts: [4, 4, 4, 4], yStart: 2, xShift: -7 },      // 16 left tower
    { counts: [4, 4, 4, 4], yStart: 2, xShift: 7 },       // 16 right tower (z=2 layer fn uses index; fixed below)
    { counts: [2, 2, 2, 2], yStart: 2, xShift: 0 },       // 8
  ]),
  bridge: () => buildLayout(32, [
    { counts: [15, 15, 15, 15, 15, 15] },                 // 90
    { counts: [12, 12, 12], yStart: 1.5, xShift: 1 },     // 36
    { counts: [8, 8], yStart: 2, xShift: 0 },             // 16
    { counts: [2], yStart: 2.5, xShift: 0 },              // 2 -> 144
  ]),
  garden: () => buildLayout(28, [
    { counts: [10, 12, 12, 12, 12, 12, 12, 10] },         // 92
    { counts: [8, 8, 8, 8], yStart: 2, xShift: 1 },       // 32
    { counts: [6, 6, 6], yStart: 2.5, xShift: 0 },        // 18
    { counts: [2], yStart: 3.5, xShift: 0 },              // 2 -> 144
  ]),
};
// Fortress towers must share z=1; rebuild with explicit z handling.
LAYOUTS.fortress = () => {
  const W = 30, positions = [];
  positions.push(...layerRows([13, 13, 13, 13, 13, 13, 13, 13], W, 0));
  positions.push(...layerRows([4, 4, 4, 4], W, 1, 2, -7));
  positions.push(...layerRows([4, 4, 4, 4], W, 1, 2, 7));
  positions.push(...layerRows([2, 2, 2, 2], W, 2, 2, 0));
  return { width: W, height: 8, positions };
};
export const LAYOUT_NAMES = Object.keys(LAYOUTS);

// ---- Free-tile rules -----------------------------------------------------
const overlaps = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 1;
export function isFree(tile, tiles) {
  // tiles: array of present tiles (including tile itself)
  let leftBlocked = false, rightBlocked = false;
  for (const o of tiles) {
    if (o === tile || o.id === tile.id) continue;
    if (o.z > tile.z && overlaps(o, tile)) return false; // covered
    if (o.z === tile.z && Math.abs(o.y - tile.y) < 1) {
      if (o.x === tile.x - 2) leftBlocked = true;
      if (o.x === tile.x + 2) rightBlocked = true;
    }
  }
  return !leftBlocked || !rightBlocked;
}
export function freeTiles(tiles) { return tiles.filter((t) => isFree(t, tiles)); }
export function availableMoves(tiles) {
  const free = freeTiles(tiles);
  const moves = [];
  for (let i = 0; i < free.length; i++)
    for (let j = i + 1; j < free.length; j++)
      if (facesMatch(free[i].face, free[j].face)) moves.push([free[i], free[j]]);
  return moves;
}

// ---- Solvable generation (reverse removal) -------------------------------
// Repeatedly remove two free positions, assigning them a matching pair.
// The removal order reversed is a valid solution, so deals are solvable.
export function generateDeal(layoutName, rng) {
  const layout = LAYOUTS[layoutName]();
  for (let attempt = 0; attempt < 500; attempt++) {
    const positions = layout.positions.map((p, i) => ({ ...p, id: i, face: null }));
    const pairs = shuffle(facePairs(), rng);
    const remaining = positions.slice();
    const solution = [];
    let ok = true;
    while (remaining.length) {
      const free = freeTiles(remaining);
      if (free.length < 2) { ok = false; break; }
      const picked = shuffle(free, rng).slice(0, 2);
      const pair = pairs.pop();
      picked[0].face = pair[0]; picked[1].face = pair[1];
      solution.push([picked[0].id, picked[1].id]);
      for (const p of picked) remaining.splice(remaining.indexOf(p), 1);
    }
    if (ok) return { layout: layoutName, width: layout.width, height: layout.height, tiles: positions, solution };
  }
  throw new Error("generation failed");
}

// Shuffle faces among remaining tiles, preserving the multiset. Tries to
// keep the position solvable via reverse removal; falls back to a plain
// shuffle that at least leaves one move when possible.
export function shuffleRemaining(tiles, rng) {
  const faces = tiles.map((t) => t.face);
  // Pair up faces into matching pairs for reverse-removal reassignment.
  const pool = faces.slice();
  const pairs = [];
  while (pool.length) {
    const a = pool.pop();
    const idx = pool.findIndex((f) => facesMatch(a, f));
    if (idx === -1) { pairs.length = 0; break; }
    pairs.push([a, pool.splice(idx, 1)[0]]);
  }
  if (pairs.length) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const copies = tiles.map((t) => ({ ...t, face: null }));
      const remaining = copies.slice();
      const ps = shuffle(pairs, rng);
      let ok = true;
      while (remaining.length) {
        const free = freeTiles(remaining);
        if (free.length < 2) { ok = false; break; }
        const picked = shuffle(free, rng).slice(0, 2);
        const pair = ps.pop();
        picked[0].face = pair[0]; picked[1].face = pair[1];
        for (const p of picked) remaining.splice(remaining.indexOf(p), 1);
      }
      if (ok) return copies;
    }
  }
  // Fallback: plain shuffle, prefer one with a move.
  let best = null;
  for (let i = 0; i < 100; i++) {
    const fs = shuffle(faces, rng);
    const candidate = tiles.map((t, k) => ({ ...t, face: fs[k] }));
    if (availableMoves(candidate).length) return candidate;
    best = candidate;
  }
  return best;
}

export function dailyLayout(dateStr) {
  const day = Math.floor(Date.parse(dateStr + "T00:00:00Z") / 86400000);
  return LAYOUT_NAMES[((day % LAYOUT_NAMES.length) + LAYOUT_NAMES.length) % LAYOUT_NAMES.length];
}
export function dailyDeal(dateStr) {
  const rng = mulberry32(hashSeed("mahjong-solitaire-" + dateStr));
  return generateDeal(dailyLayout(dateStr), rng);
}
