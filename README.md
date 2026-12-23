# Mahjong Solitaire

Daily layout plus five classic boards — Turtle, Pyramid, Fortress, Bridge,
Garden. Every deal is generated to be solvable. Hints, undo, shuffle,
streaks, and stats, all in your browser.

Play: https://718labs.github.io/mahjong-solitaire/

Client-only, zero-build vanilla HTML/CSS/ES modules. Installable PWA —
plays offline. Progress saved in localStorage on your device.

## Develop
- `npm test` — engine + PWA tests
- `npm run check` — syntax checks
- Serve the folder with any static server.

## Deploy
GitHub Pages from `main` root. Bump the `?v=` asset version in
`index.html` and the `sw.js` CACHE name together on CSS/JS changes.
