import { generateDeal, dailyDeal, dailyLayout, availableMoves, freeTiles, facesMatch, shuffleRemaining, mulberry32, LAYOUT_NAMES } from "./engine.js";
import { tileFaceSVG, faceLabel } from "./tiles.js";
import "./pwa.js";

const $ = (id) => document.getElementById(id);
const SAVE_KEY = "mahjong-solitaire-save";
const STATS_KEY = "mahjong-solitaire-stats";
const PREF_KEY = "mahjong-solitaire-prefs";
const NAMES = { turtle: "Turtle", pyramid: "Pyramid", fortress: "Fortress", bridge: "Bridge", garden: "Garden" };

let mode = "daily";           // "daily" or layout name
let deal = null;              // {layout,width,height,tiles}
let remaining = new Map();    // id -> tile
let selected = null;
let history = [];             // [{a,b}] removed pairs, or {shuffle:[faces by id]}
let hints = 0, shuffles = 0, movesMade = 0;
let elapsed = 0, timer = null, paused = false, finished = false, started = false;
let prefs = load(PREF_KEY, { theme: "dark", sound: true });
let stats = load(STATS_KEY, { layouts: {}, daily: { streak: 0, lastWin: null, wins: 0 } });

function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD local

// ---- Sound (Web Audio, no assets) ----
let audioCtx = null;
function beep(freq, dur = 0.07, type = "sine", gain = 0.05) {
  if (!prefs.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
  } catch {}
}
const sndSelect = () => beep(660, 0.05, "triangle");
const sndMatch = () => { beep(880, 0.08, "triangle"); setTimeout(() => beep(1174, 0.1, "triangle"), 70); };
const sndBad = () => beep(196, 0.12, "sawtooth", 0.03);
const sndWin = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.16, "triangle"), i * 110));

// ---- Game flow ----
function newGame(nextMode) {
  mode = nextMode;
  deal = mode === "daily" ? dailyDeal(today()) : generateDeal(mode, mulberry32((Math.random() * 2 ** 31) | 0));
  remaining = new Map(deal.tiles.map((t) => [t.id, t]));
  selected = null; history = []; hints = 0; shuffles = 0; movesMade = 0;
  elapsed = 0; paused = false; finished = false; started = false;
  stopTimer(); render(); persist();
}
function statFor(layout) {
  stats.layouts[layout] = stats.layouts[layout] || { played: 0, won: 0, best: null, totalTime: 0 };
  return stats.layouts[layout];
}
function startTimer() {
  if (timer || finished) return;
  timer = setInterval(() => { if (!paused) { elapsed++; $("hud-time").textContent = fmtTime(elapsed); } }, 1000);
}
function stopTimer() { clearInterval(timer); timer = null; }
const fmtTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function tilesLeft() { return [...remaining.values()]; }

function onTile(tile) {
  if (paused || finished) return;
  const free = freeTiles(tilesLeft()).some((t) => t.id === tile.id);
  if (!free) { sndBad(); setStatus(`${faceLabel(tile.face)} is blocked — it needs an open side and nothing on top.`); return; }
  if (!started) { started = true; statFor(deal.layout).played++; save(STATS_KEY, stats); startTimer(); }
  if (selected === tile.id) { selected = null; render(); return; }
  if (selected == null) { selected = tile.id; sndSelect(); render(); return; }
  const other = remaining.get(selected);
  if (facesMatch(other.face, tile.face)) {
    history.push({ a: other, b: tile });
    remaining.delete(other.id); remaining.delete(tile.id);
    selected = null; movesMade++; sndMatch();
    render(); persist(); checkEnd();
  } else {
    selected = tile.id; sndSelect(); render();
  }
}
function checkEnd() {
  if (remaining.size === 0) return win();
  if (availableMoves(tilesLeft()).length === 0) {
    finished = true; stopTimer();
    $("end-title").textContent = "No moves left";
    $("end-detail").textContent = `${remaining.size} tiles remain. Shuffle to keep going, undo, or start a new board.`;
    $("shuffle-end-btn").hidden = false;
    $("share-btn").hidden = true;
    $("end-overlay").hidden = false;
    sndBad(); persist();
  }
}
function win() {
  finished = true; stopTimer(); sndWin();
  const s = statFor(deal.layout);
  s.won++; s.totalTime += elapsed;
  s.best = s.best == null ? elapsed : Math.min(s.best, elapsed);
  let streakNote = "";
  if (mode === "daily" && stats.daily.lastWin !== today()) {
    const yesterday = new Date(Date.now() - 86400000).toLocaleDateString("en-CA");
    stats.daily.streak = stats.daily.lastWin === yesterday ? stats.daily.streak + 1 : 1;
    stats.daily.lastWin = today(); stats.daily.wins++;
    streakNote = ` Daily streak: ${stats.daily.streak}.`;
  }
  save(STATS_KEY, stats);
  $("end-title").textContent = "Cleared! 🎉";
  $("end-detail").textContent = `${NAMES[deal.layout]} cleared in ${fmtTime(elapsed)} · ${hints} hints · ${shuffles} shuffles.${streakNote}`;
  $("shuffle-end-btn").hidden = true;
  $("share-btn").hidden = false;
  $("end-overlay").hidden = false;
  renderStreak(); persist();
}
function undo() {
  const last = history.pop();
  if (!last || paused) return;
  if (last.shuffle) {
    for (const [id, face] of last.shuffle) { const t = remaining.get(id); if (t) t.face = face; }
    shuffles = Math.max(0, shuffles - 1);
  } else {
    remaining.set(last.a.id, last.a); remaining.set(last.b.id, last.b);
    movesMade = Math.max(0, movesMade - 1);
  }
  selected = null; finished = false; $("end-overlay").hidden = true;
  if (started) startTimer();
  render(); persist();
}
function hint() {
  if (paused || finished) return;
  const moves = availableMoves(tilesLeft());
  if (!moves.length) { setStatus("No moves available — shuffle or undo."); return; }
  hints++;
  const [a, b] = moves[Math.floor(Math.random() * moves.length)];
  render();
  for (const t of [a, b]) document.querySelector(`[data-tile="${t.id}"]`)?.classList.add("hinted");
  setStatus(`Hint: match the two glowing ${faceLabel(a.face)} tiles.`);
  persist();
}
function doShuffle() {
  if (paused || remaining.size === 0) return;
  const before = tilesLeft().map((t) => [t.id, t.face]);
  const shuffled = shuffleRemaining(tilesLeft(), mulberry32((Math.random() * 2 ** 31) | 0));
  for (const t of shuffled) remaining.get(t.id).face = t.face;
  history.push({ shuffle: before });
  shuffles++; selected = null; finished = false;
  $("end-overlay").hidden = true;
  if (started) startTimer();
  setStatus("Remaining tiles shuffled.");
  render(); persist(); checkEnd();
}

// ---- Rendering ----
function render() {
  document.querySelectorAll(".mode-tab").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  $("mode-label").textContent = mode === "daily" ? `Daily · ${NAMES[deal.layout]} · ${today()}` : NAMES[deal.layout];
  $("hud-time").textContent = fmtTime(elapsed);
  $("hud-tiles").textContent = remaining.size;
  $("hud-moves").textContent = availableMoves(tilesLeft()).length;
  $("shuffle-count").textContent = shuffles ? `×${shuffles}` : "";
  $("undo-btn").disabled = !history.length;
  renderStreak();

  const board = $("board");
  const W = deal.width + 1, H = deal.height + 0.35; // padding for z-offset
  board.style.aspectRatio = `${W * 0.78} / ${H * 2}`; // tile w:h = 0.78, x unit = half tile
  const freeIds = new Set(freeTiles(tilesLeft()).map((t) => t.id));
  board.innerHTML = "";
  const sorted = tilesLeft().sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
  for (const t of sorted) {
    const el = document.createElement("button");
    el.className = "tile" + (freeIds.has(t.id) ? " free" : " blocked") + (selected === t.id ? " selected" : "");
    el.dataset.tile = t.id;
    el.setAttribute("aria-label", faceLabel(t.face) + (freeIds.has(t.id) ? ", free" : ", blocked"));
    const tw = 2 / W * 100, th = 1 / H * 100;
    el.style.left = `${(t.x + 0.5) / W * 100}%`;
    el.style.top = `${(t.y + 0.18) / H * 100}%`;
    el.style.width = `${tw}%`;
    el.style.height = `${th}%`;
    el.style.zIndex = t.z * 20 + Math.round(t.y * 2);
    el.style.transform = `translate(${-t.z * 0.14}em, ${-t.z * 0.14}em)`;
    el.innerHTML = `<span class="face"><svg viewBox="0 0 100 128" aria-hidden="true">${tileFaceSVG(t.face)}</svg></span>`;
    el.addEventListener("click", () => onTile(t));
    board.appendChild(el);
  }
}
function renderStreak() {
  const badge = $("streak-badge");
  badge.hidden = !stats.daily.streak;
  badge.textContent = stats.daily.streak ? `🔥${stats.daily.streak}` : "";
}
function setStatus(msg) { $("status-line").textContent = msg; }

// ---- Persistence ----
function persist() {
  save(SAVE_KEY, {
    mode, layout: deal.layout, width: deal.width, height: deal.height,
    tiles: deal.tiles, remainingIds: [...remaining.keys()],
    history: history.map((h) => h.shuffle ? { shuffle: h.shuffle } : { a: h.a.id, b: h.b.id }),
    hints, shuffles, movesMade, elapsed, started, finished,
    date: today(),
  });
}
function restore() {
  const s = load(SAVE_KEY, null);
  if (!s || !s.tiles || s.tiles.length !== 144) return false;
  if (s.mode === "daily" && s.date !== today()) return false; // stale daily
  mode = s.mode;
  deal = { layout: s.layout, width: s.width, height: s.height, tiles: s.tiles };
  const byId = new Map(s.tiles.map((t) => [t.id, t]));
  remaining = new Map(s.remainingIds.map((id) => [id, byId.get(id)]));
  history = (s.history || []).map((h) => h.shuffle ? h : { a: byId.get(h.a), b: byId.get(h.b) });
  hints = s.hints || 0; shuffles = s.shuffles || 0; movesMade = s.movesMade || 0;
  elapsed = s.elapsed || 0; started = !!s.started; finished = !!s.finished;
  selected = null; paused = false;
  render();
  if (started && !finished) startTimer();
  if (finished) checkEnd();
  return true;
}

// ---- Stats dialog ----
function showStats() {
  const rows = LAYOUT_NAMES.map((n) => {
    const s = stats.layouts[n] || { played: 0, won: 0, best: null, totalTime: 0 };
    const avg = s.won ? fmtTime(Math.round(s.totalTime / s.won)) : "—";
    return `<tr><td>${NAMES[n]}</td><td>${s.played}</td><td>${s.won}</td><td>${s.best == null ? "—" : fmtTime(s.best)}</td><td>${avg}</td></tr>`;
  }).join("");
  $("stats-body").innerHTML =
    `<p>Daily streak: <strong>${stats.daily.streak}</strong> · Daily wins: <strong>${stats.daily.wins}</strong></p>` +
    `<table><tr><th>Layout</th><th>Played</th><th>Won</th><th>Best</th><th>Avg</th></tr>${rows}</table>`;
  $("stats-dialog").showModal();
}

// ---- Wiring ----
document.querySelectorAll(".mode-tab").forEach((b) =>
  b.addEventListener("click", () => { if (b.dataset.mode !== mode) newGame(b.dataset.mode); }));
$("new-btn").addEventListener("click", () => newGame(mode));
$("again-btn").addEventListener("click", () => { $("end-overlay").hidden = true; newGame(mode); });
$("shuffle-end-btn").addEventListener("click", doShuffle);
$("undo-btn").addEventListener("click", undo);
$("hint-btn").addEventListener("click", hint);
$("shuffle-btn").addEventListener("click", doShuffle);
$("pause-btn").addEventListener("click", () => { paused = true; $("pause-overlay").hidden = false; });
$("resume-btn").addEventListener("click", () => { paused = false; $("pause-overlay").hidden = true; });
$("rules-btn").addEventListener("click", () => $("rules-dialog").showModal());
$("stats-btn").addEventListener("click", showStats);
$("share-btn").addEventListener("click", async () => {
  const text = `Mahjong Solitaire ${mode === "daily" ? "Daily " + today() : NAMES[deal.layout]} — cleared in ${fmtTime(elapsed)}, ${hints} hints, ${shuffles} shuffles. https://718labs.github.io/mahjong-solitaire/`;
  try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setStatus("Result copied."); } } catch {}
});
function applyPrefs() {
  document.documentElement.dataset.theme = prefs.theme;
  $("sound-btn").textContent = prefs.sound ? "♪" : "∅";
  save(PREF_KEY, prefs);
}
$("theme-btn").addEventListener("click", () => { prefs.theme = prefs.theme === "dark" ? "light" : "dark"; applyPrefs(); });
$("sound-btn").addEventListener("click", () => { prefs.sound = !prefs.sound; applyPrefs(); });

applyPrefs();
if (!restore()) newGame("daily");
