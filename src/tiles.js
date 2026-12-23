// Original SVG mahjong tile faces, drawn in code. Suite palette:
// slate / emerald / amber with a crimson accent. No copied artwork.
const EMERALD = "#059669", AMBER = "#D97706", SLATE = "#334155", CRIMSON = "#DC2626", SKY = "#0284C7";
const NUM = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
const WIND = { east: "東", south: "南", west: "西", north: "北" };

// Pip arrangements on a 3x3 grid (col,row), classic counts.
const PIPS = {
  1: [[1, 1]],
  2: [[1, 0], [1, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  7: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
  8: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2], [1, 1]],
  9: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]],
};
const PIP_COLORS = [EMERALD, SKY, AMBER, CRIMSON];

function dotPip(cx, cy, r, color) {
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="3.2"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r * 0.45}" fill="${color}"/>`;
}
function bambooPip(cx, cy, color) {
  // One stylized bamboo stalk: two segments with a node.
  return `<g stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round">` +
    `<path d="M${cx - 4} ${cy - 10} q4 -3 8 0 l0 7 q-4 3 -8 0 z" fill="${color}" fill-opacity="0.18"/>` +
    `<path d="M${cx - 4} ${cy + 1} q4 -3 8 0 l0 7 q-4 3 -8 0 z" fill="${color}" fill-opacity="0.18"/>` +
    `<path d="M${cx - 5} ${cy - 1.5} h10"/></g>`;
}
function gridPips(n, render) {
  return PIPS[n].map(([c, r], i) => render(24 + c * 26, 34 + r * 32, PIP_COLORS[i % PIP_COLORS.length])).join("");
}
function text(x, y, size, fill, content, weight = 700) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="middle" font-family="'Noto Serif TC','Songti TC',serif">${content}</text>`;
}
function flowerArt(n) {
  const petals = [0, 72, 144, 216, 288].map((a) =>
    `<ellipse cx="50" cy="38" rx="11" ry="20" fill="${[CRIMSON, AMBER, "#DB2777", SKY][n - 1]}" fill-opacity="0.75" transform="rotate(${a + n * 18} 50 62)"/>`).join("");
  return petals + `<circle cx="50" cy="62" r="9" fill="${AMBER}"/>` +
    `<path d="M50 84 q-2 14 -10 20 M50 84 q4 12 12 16" stroke="${EMERALD}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
}
function seasonArt(n) {
  const art = [
    // spring sprout
    `<path d="M50 104 V64 M50 76 q-18 -2 -22 -20 q18 0 22 14 M50 68 q16 -4 18 -22 q-16 2 -18 16" stroke="${EMERALD}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    // summer sun
    `<circle cx="50" cy="62" r="17" fill="${AMBER}"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
      const rad = a * Math.PI / 180;
      return `<path d="M${50 + 23 * Math.cos(rad)} ${62 + 23 * Math.sin(rad)} L${50 + 31 * Math.cos(rad)} ${62 + 31 * Math.sin(rad)}" stroke="${AMBER}" stroke-width="5" stroke-linecap="round"/>`;
    }).join(""),
    // autumn leaf
    `<path d="M50 30 q26 22 0 52 q-26 -30 0 -52 M50 82 v22" fill="${CRIMSON}" fill-opacity="0.8" stroke="${CRIMSON}" stroke-width="3"/>`,
    // winter snowflake
    [0, 60, 120].map((a) => `<path d="M50 34 V94" stroke="${SKY}" stroke-width="5" stroke-linecap="round" transform="rotate(${a} 50 64)"/>`).join("") +
    `<circle cx="50" cy="64" r="6" fill="${SKY}"/>`,
  ];
  return art[n - 1];
}

export function faceLabel(face) {
  const [kind, v] = face.split("-");
  if (kind === "dots") return `${v} of Dots`;
  if (kind === "bamboo") return `${v} of Bamboo`;
  if (kind === "chars") return `${v} of Characters`;
  if (kind === "wind") return `${v[0].toUpperCase() + v.slice(1)} Wind`;
  if (kind === "dragon") return `${v[0].toUpperCase() + v.slice(1)} Dragon`;
  if (kind === "flower") return `Flower ${v}`;
  if (kind === "season") return `Season ${v}`;
  return face;
}
function cornerIndex(face) {
  const [kind, v] = face.split("-");
  const map = { dots: v + "●", bamboo: v + "竹", chars: v + "萬", wind: WIND[v], dragon: { red: "中", green: "發", white: "白" }[v], flower: "花" + v, season: "季" + v };
  return `<text x="7" y="16" font-size="12.5" font-weight="700" fill="${SLATE}" font-family="Inter,system-ui,sans-serif">${map[kind]}</text>`;
}

// Returns inner SVG markup for a 100x128 viewBox tile face.
export function tileFaceSVG(face) {
  const [kind, v] = face.split("-");
  let body = "";
  if (kind === "dots") {
    body = v === "1"
      ? dotPip(50, 66, 30, EMERALD) + dotPip(50, 66, 17, AMBER)
      : gridPips(+v, (x, y, c) => dotPip(x, y + 2, 10.5, c));
  } else if (kind === "bamboo") {
    body = v === "1"
      ? // ornate single stalk with leaves (our own motif, not the traditional bird)
        `<path d="M42 108 V40 q8 -8 16 0 V108 q-8 6 -16 0" fill="${EMERALD}" fill-opacity="0.2" stroke="${EMERALD}" stroke-width="4"/>` +
        `<path d="M42 62 h16 M42 86 h16" stroke="${EMERALD}" stroke-width="4"/>` +
        `<path d="M50 40 q-20 -14 -30 -4 q12 12 30 8 M50 40 q18 -16 30 -8 q-10 14 -30 12" fill="${AMBER}" fill-opacity="0.8"/>`
      : gridPips(+v, (x, y, c) => bambooPip(x, y + 2, c === SKY ? EMERALD : c));
  } else if (kind === "chars") {
    body = text(50, 58, 40, SLATE, NUM[+v]) + text(50, 108, 42, CRIMSON, "萬");
  } else if (kind === "wind") {
    body = text(50, 92, 62, SLATE, WIND[v]);
  } else if (kind === "dragon") {
    if (v === "red") body = text(50, 94, 64, CRIMSON, "中");
    else if (v === "green") body = text(50, 92, 56, EMERALD, "發");
    else body = `<rect x="24" y="30" width="52" height="70" rx="8" fill="none" stroke="${SKY}" stroke-width="6"/>` +
      `<rect x="36" y="42" width="28" height="46" rx="5" fill="none" stroke="${SKY}" stroke-width="3" stroke-opacity="0.55"/>`;
  } else if (kind === "flower") body = flowerArt(+v);
  else if (kind === "season") body = seasonArt(+v);
  return cornerIndex(face) + body;
}
