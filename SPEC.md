# Mahjong Solitaire — Spec

718labs game. Client-only, zero-build vanilla HTML/CSS/ES modules.
Live target: https://718labs.github.io/mahjong-solitaire/

## Standard
- Model after Five Dice / Five Letters / Solitaire / Sudoku style guide:
  slate/emerald/amber tokens, Space Grotesk/Inter/JetBrains Mono,
  mobile-first responsive, modern clean, a bit gamey.
- No server-side components. All state in localStorage.
- Versioned CSS/JS asset URLs `?v=YYYYMMDD-<tag>`; bump on any CSS/JS
  change, and bump the `sw.js` CACHE name to match.

## Game
- 144 tiles: dots/bamboo/characters 1–9 ×4, winds ×4, dragons ×4,
  4 flowers, 4 seasons. Flowers match flowers, seasons match seasons.
- Original SVG tile faces drawn in code (`src/tiles.js`): suite palette,
  corner indices, ivory tile body with bevel/shadow. No copied artwork.
- Layouts: Turtle, Pyramid, Fortress, Bridge, Garden (144 positions each).
- Solvable deals by reverse-removal generation: repeatedly remove two free
  positions and assign a matching pair; reversed removal order is a valid
  solution. Verified by test replay.
- Free tile: nothing overlapping above, and left or right side open.
  Blocked tiles dimmed; free tiles full brightness.
- Daily layout: date-seeded deterministic deal, layout rotates daily,
  streak + wins in localStorage. Stale daily saves auto-discard.
- Play: tap select/match, hint (glows a matching pair), undo (incl. shuffle),
  shuffle remaining when stuck (counted, preserves multiset, tries to stay
  solvable), timer, tiles-left + available-moves HUD, pause, win/no-moves
  states, share result, stats per layout, save/resume, Web Audio sounds
  with mute, light/dark themes, rules dialog.
- Rules dialog includes a permanent "Install on your phone" section
  (Android Install button, iOS Share → Add to Home Screen, desktop
  Chrome/Edge install icon).

## PWA
- `manifest.webmanifest` (standalone, 192/512 any + 512 maskable icons),
  `sw.js` precaches app shell + icons, cache-first static, network-first
  navigation with cache fallback, skipWaiting/clients.claim.
- Install hint (`src/pwa.js`): beforeinstallprompt button on Android/Chrome,
  iOS Add to Home Screen hint, dismissible and remembered, hidden standalone.
- Favicons: favicon.ico, favicon-32.png, apple-touch-icon.png,
  icon-192.png, icon-512.png, maskable-512.png.

## Tests
`npm test` — tile composition, layout counts/uniqueness, matching rules,
free-tile logic, solvable-generation replay for all layouts, daily
determinism/rotation, shuffle multiset + move guarantee, PWA wiring,
tile-face rendering for every face.
