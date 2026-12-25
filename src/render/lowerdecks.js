// The working spaces painted in detail: steering gear, holds, bunkers, bosun's store, chain
// locker, shaft tunnel, funnel casing and the cabin alleyway. quarters.js paints each room
// once and calls `live` every frame for whatever turns, swings or gets used up.
import { ARMS } from "../game/combat.js";
import { FLOORS } from "../game/ship.js";
import { STATIONS } from "../game/systems.js";
import { hash } from "../game/world.js";
import { BRONZE, chain, link, rope, rounded, STEEL } from "./deckgear.js";
import { bar, disc, drawCabinDoor, LIT, piece, plank, shadowed, shape, stroke, TEAK } from "./fittings.js";
import { CREAM, face } from "./joinery.js";
import { box, flange, glow, label, pipe, plating, rivet, rivets, tile, vertical, weep } from "./metal.js";

const TAU = Math.PI * 2;
const DEAL = [150, 116, 76];
const PINE = [158, 116, 68];

// Riveted plating under a wash of colour
const plated = (metal, wash) => (c, t, room) => {
  c.save();
  c.beginPath();
  c.rect(room.x0, room.y, room.x1 - room.x0, room.ceil - room.y);
  c.clip();
  plating(c, t, t[metal], room.x0, room.x1, room.y, room.ceil);
  box(c, room.x0, room.y, room.x1, room.ceil, wash);
  c.restore();
  // Deck beams overhead
  box(c, room.x0, room.ceil - 0.3, room.x1, room.ceil, vertical(c, room.ceil - 0.3, room.ceil, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.55)"]]));
  box(c, room.x0, room.y, room.x1, room.y + 0.5, vertical(c, room.y, room.y + 0.5, [[0, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0)"]]));
};

function sack(c, x, y, w, h, seed) {
  const tone = 128 + Math.round(hash(seed, 1) * 26);
  c.beginPath();
  c.moveTo(x + 0.03, y);
  c.bezierCurveTo(x - 0.05, y + h * 0.35, x - 0.02, y + h * 0.9, x + 0.07, y + h);
  c.quadraticCurveTo(x + w / 2, y + h * (0.86 + hash(seed, 2) * 0.1), x + w - 0.07, y + h);
  c.bezierCurveTo(x + w + 0.02, y + h * 0.9, x + w + 0.05, y + h * 0.35, x + w - 0.03, y);
  c.closePath();
  const g = c.createLinearGradient(x, y + h, x + w * 0.6, y);
  g.addColorStop(0, `rgb(${tone + 40},${tone + 16},${tone - 28})`);
  g.addColorStop(1, `rgb(${tone - 48},${tone - 62},${tone - 84})`);
  c.fillStyle = g;
  c.fill();
  c.strokeStyle = "rgba(24,16,6,0.7)";
  c.lineWidth = 0.014;
  c.stroke();
  for (let i = 0; i < 4; i += 1) stroke(c, [[x + w * (0.2 + i * 0.2), y + h * 0.86], [x + w * (0.24 + i * 0.17), y + h * (0.55 + hash(seed, 4 + i) * 0.2)]], "rgba(30,20,8,0.4)", 0.013);
  stroke(c, [[x + 0.07, y + h * 0.93], [x + w - 0.07, y + h * 0.92]], "rgba(70,50,22,0.9)", 0.014);
  if (hash(seed, 3) > 0.6) label(c, "GRAIN", x + w / 2, y + h * 0.42, 0.075, "rgba(50,34,18,0.75)");
}

function cask(c, x, y, w, h, seed) {
  const bulge = 0.035;
  c.beginPath();
  c.moveTo(x + 0.03, y);
  c.quadraticCurveTo(x - bulge, y + h / 2, x + 0.03, y + h);
  c.lineTo(x + w - 0.03, y + h);
  c.quadraticCurveTo(x + w + bulge, y + h / 2, x + w - 0.03, y);
  c.closePath();
  c.save();
  c.clip();
  for (let i = 0; i < 8; i += 1) {
    plank(c, x - 0.02 + (i * (w + 0.04)) / 8, y, x - 0.02 + ((i + 1) * (w + 0.04)) / 8, y + h, [118, 78, 44], seed + i, false);
    box(c, x - 0.02 + (i * (w + 0.04)) / 8, y, x - 0.012 + (i * (w + 0.04)) / 8, y + h, "rgba(16,8,2,0.7)");
  }
  const g = c.createLinearGradient(x, 0, x + w, 0);
  for (const [at, colour] of [[0, "rgba(0,0,0,0.5)"], [0.3, "rgba(255,240,210,0.16)"], [0.55, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.65)"]]) g.addColorStop(at, colour);
  for (const at of [0.04, 0.24, 0.68, 0.88]) {
    box(c, x - 0.02, y + h * at, x + w + 0.02, y + h * at + 0.045, "#4b5052");
    box(c, x - 0.02, y + h * at + 0.034, x + w + 0.02, y + h * at + 0.045, LIT);
  }
  box(c, x - 0.02, y, x + w + 0.02, y + h, g);
  c.restore();
  disc(c, x + w / 2, y + h * 0.48, 0.028, "#2a1608");
}

const MARKS = ["KINGSPORT", "ARKHAM", "BOSTON", "INNSMOUTH", "HALIFAX"];

function crate(c, x, y, w, h, seed) {
  shadowed(c, 12, () => box(c, x, y, x + w, y + h, "#2a190c"));
  const boards = Math.max(3, Math.round(h / 0.17));
  for (let i = 0; i < boards; i += 1) {
    plank(c, x, y + (i * h) / boards, x + w, y + ((i + 1) * h) / boards, DEAL, seed + i);
    box(c, x, y + (i * h) / boards, x + w, y + (i * h) / boards + 0.012, "rgba(14,7,2,0.75)");
  }
  // Battens round the edge, and one across
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  const slope = Math.atan2(h, w) * (hash(seed, 11) > 0.5 ? 1 : -1);
  c.save();
  c.translate(x + w / 2, y + h / 2);
  c.rotate(slope);
  box(c, -w, -0.06, w, 0.075, "rgba(0,0,0,0.45)");
  plank(c, -w, -0.045, w, 0.075, PINE, seed + 20);
  c.restore();
  c.restore();
  for (const [x0, y0, x1, y1, along] of [[x, y, x + w, y + 0.1, true], [x, y + h - 0.1, x + w, y + h, true], [x, y, x + 0.1, y + h, false], [x + w - 0.1, y, x + w, y + h, false]]) {
    plank(c, x0, y0, x1, y1, PINE, seed + Math.round(x0 * 9 + y0 * 7), along);
    if (along) box(c, x0, y1 - 0.012, x1, y1, LIT);
    else box(c, x0, y0, x0 + 0.01, y1, LIT);
  }
  for (const nx of [x + 0.05, x + w - 0.05]) for (const ny of [y + 0.05, y + h * 0.35, y + h * 0.65, y + h - 0.05]) disc(c, nx, ny, 0.012, "#2c2d2c");
  if (w > 1.1 && hash(seed, 12) > 0.35) {
    const mark = MARKS[Math.floor(hash(seed, 13) * MARKS.length)];
    plank(c, x + w / 2 - 0.42, y + h / 2 - 0.09, x + w / 2 + 0.42, y + h / 2 + 0.09, DEAL, seed + 30);
    label(c, mark, x + w / 2, y + h / 2, 0.11, "rgba(28,18,10,0.88)");
  }
}

// ───────────────────────────── holds ─────────────────────────────
function hold(c, y, room) {
  const seed = Math.round(room.x0 * 7 + y * 13);
  // Spar ceiling: battens along the frames, to keep the cargo off the sweating plates
  for (let level = 0.55, k = 0; level < room.ceil - y - 0.55; level += 0.62, k += 1) {
    for (let x = room.x0, i = 0; x < room.x1; i += 1) {
      const end = Math.min(room.x1, x + 2.44);
      if (hash(seed + k, i) > 0.12) {
        box(c, x + 0.02, y + level - 0.035, end, y + level, "rgba(0,0,0,0.5)");
        plank(c, x, y + level, end - 0.02, y + level + 0.14, [106, 82, 56], seed + k * 13 + i);
        box(c, x, y + level + 0.128, end - 0.02, y + level + 0.14, "rgba(255,240,210,0.18)");
      }
      x = end;
    }
  }
  plank(c, room.x0, y, room.x1, y + 0.1, [98, 76, 52], seed);
  box(c, room.x0, y + 0.088, room.x1, y + 0.1, LIT);
  // The same stowage as ever: kind, width and height come from the hold's own seed
  let x = room.x0 + 0.3;
  let i = 0;
  while (x < room.x1 - 1) {
    const kind = hash(seed, i);
    const width = 0.9 + hash(seed + 1, i) * 1.4;
    if (x + width > room.x1 - 0.3) break;
    const stack = 1 + Math.floor(hash(seed + 2, i) * 3);
    let top = y + 0.1;
    glow(c, x + width / 2, y + 0.1, width * 0.8, "rgba(0,0,0,0.45)");
    for (let s = 0; s < stack; s += 1) {
      const h = kind < 0.45 ? 0.7 + hash(seed + 3, i * 7 + s) * 0.4 : kind < 0.75 ? 0.45 : 0.6;
      if (top + h > room.ceil - 0.5) break;
      const n = seed + i * 40 + s * 11;
      if (kind < 0.45) crate(c, x, top, width, h, n);
      else if (kind < 0.75) for (let k = 0; k < Math.floor(width / 0.45); k += 1) sack(c, x + k * 0.45, top, 0.44, h + 0.03, n + k);
      else for (let k = 0; k < Math.floor(width / 0.55); k += 1) cask(c, x + k * 0.55, top, 0.51, h, n + k * 9);
      top += h;
    }
    if (stack > 1) {
      rope(c, [[x + width * 0.28, y + 0.1], [x + width * 0.28, top + 0.01]], 0.035);
      rope(c, [[x + width * 0.74, y + 0.1], [x + width * 0.74, top + 0.01]], 0.035);
      rope(c, [[x - 0.02, top + 0.01], [x + width + 0.02, top + 0.01]], 0.035);
    }
    x += width + 0.25 + hash(seed + 4, i) * 0.8;
    i += 1;
  }
}

// ───────────────────────────── bunkers ─────────────────────────────
function bunker(c, y, room) {
  const height = room.floor === "tank" ? 3.2 : 1.95;
  const from = room.x0 + 0.75;
  const surface = (x) => height * (1 - (1 - Math.min(1, Math.max(0, (x - from) / (room.x1 - from)))) ** 1.9);
  // Coal dust up the plating, and the chute it comes down
  box(c, room.x0, y, room.x1, room.ceil, "rgba(8,8,10,0.35)");
  shape(c, [[room.x1 - 1.5, room.ceil], [room.x1 - 0.5, room.ceil], [room.x1 - 0.7, room.ceil - 0.6], [room.x1 - 1.3, room.ceil - 0.6]], "#24282a");
  stroke(c, [[room.x1 - 1.5, room.ceil], [room.x1 - 1.3, room.ceil - 0.6], [room.x1 - 0.7, room.ceil - 0.6]], "rgba(235,238,225,0.3)", 0.025);
  label(c, room.floor === "tank" ? "BUNKER · 90 TONS" : "NO NAKED LIGHTS", room.x0 + 1.9, room.ceil - 0.75, 0.13, "rgba(214,204,176,0.7)");
  const line = Array.from({ length: 41 }, (_, i) => [from + ((room.x1 - from) * i) / 40, y + surface(from + ((room.x1 - from) * i) / 40)]);
  shape(c, [[from, y], ...line, [room.x1, y]], "#0c0c0e");
  for (let up = height; up > -0.05; up -= 0.075) {
    for (let x = from - 0.1; x < room.x1; x += 0.1) {
      const n = Math.round(up * 400) * 97 + Math.round(x * 100);
      const cx = x + hash(n, 1) * 0.09;
      const cy = y + up + (hash(n, 2) - 0.5) * 0.06;
      const depth = surface(cx) - (cy - y);
      if (depth < -0.03) continue;
      const r = 0.05 + hash(n, 3) * 0.075;
      const shade = Math.round(20 + hash(n, 4) * 22 + 16 * Math.max(0, 1 - depth / 0.7));
      const points = Array.from({ length: 6 }, (_, k) => {
        const a = (k / 6) * TAU + hash(n, 5);
        const rr = r * (0.7 + hash(n, 6 + k) * 0.45);
        return [Math.min(room.x1, cx + Math.cos(a) * rr), Math.max(y, cy + Math.sin(a) * rr)];
      });
      shape(c, points, `rgb(${shade},${shade},${shade + 5})`);
      // Broken faces that catch the light
      if (hash(n, 13) > 0.5) shape(c, [[cx, cy], points[1], points[2]], `rgba(168,178,196,${0.08 + hash(n, 12) * 0.24})`);
    }
  }
  // A shovel stuck in the heap and the trimmer's barrow
  const sx = from + 0.55;
  stroke(c, [[sx, y + 0.25], [sx - 0.35, y + 1.25]], "#3a2412", 0.06);
  stroke(c, [[sx - 0.005, y + 0.26], [sx - 0.355, y + 1.25]], "#8a6236", 0.035);
  stroke(c, [[sx - 0.45, y + 1.22], [sx - 0.26, y + 1.29]], "#8a6236", 0.045);
}

// ───────────────────────────── bosun's store ─────────────────────────────
function coil(c, x, y, r, seed) {
  // A hawser flaked down in rings, seen from the side
  const rows = Math.round(r / 0.075);
  for (let k = 0; k < rows; k += 1) {
    const w = r * (1 - (k / rows) ** 2 * 0.35) + (hash(seed, k) - 0.5) * 0.04;
    c.save();
    c.lineCap = "round";
    rope(c, [[x - w, y + 0.05 + k * 0.082], [x - w * 0.4, y + 0.035 + k * 0.082], [x + w * 0.4, y + 0.035 + k * 0.082], [x + w, y + 0.05 + k * 0.082]], 0.085, k % 2 ? "#a08a5c" : "#8f7a4e");
    c.restore();
  }
}

function store(c, y, room) {
  // Shelf along the ship's side: paint, oil, twine, lamps
  for (let x = 85.2; x < 92.8; x += 1.5) shape(c, [[x, y + 2.0], [x + 0.05, y + 2.0], [x + 0.05, y + 1.72], [x, y + 1.8]], "#5a3a1c");
  shadowed(c, 10, () => box(c, 84.95, y + 1.98, 92.85, y + 2.05, "#4a2f16"));
  plank(c, 84.95, y + 1.98, 92.85, y + 2.05, DEAL, 950);
  box(c, 84.95, y + 2.038, 92.85, y + 2.05, LIT);
  const colours = ["#8a2820", "#c6bfab", "#3f5048", "#2f3a4a", "#a98440"];
  for (let i = 0; i < 19; i += 1) {
    const x = 85.15 + i * 0.41 + hash(i, 61) * 0.08;
    const h = 0.18 + hash(i, 62) * 0.12;
    if (i % 5 === 3) {
      // A lamp trimmed and ready
      box(c, x - 0.07, y + 2.05, x + 0.07, y + 2.11, "#8f7136");
      box(c, x - 0.05, y + 2.11, x + 0.05, y + 2.27, "rgba(205,222,215,0.6)");
      shape(c, [[x - 0.08, y + 2.27], [x + 0.08, y + 2.27], [x + 0.03, y + 2.35], [x - 0.03, y + 2.35]], "#a98440");
      continue;
    }
    box(c, x - 0.1, y + 2.05, x + 0.1, y + 2.05 + h, rounded(c, x - 0.1, x + 0.1, STEEL));
    box(c, x - 0.1, y + 2.08, x + 0.1, y + 2.05 + h * 0.65, colours[Math.floor(hash(i, 63) * 5)]);
    box(c, x - 0.07, y + 2.08, x - 0.045, y + 2.05 + h * 0.65, "rgba(255,255,255,0.25)");
    if (hash(i, 64) > 0.6) stroke(c, [[x + 0.05, y + 2.05 + h], [x + 0.045, y + 2.05 + h * 0.4]], colours[Math.floor(hash(i, 63) * 5)], 0.02);
  }
  // Hanging from pegs beneath: blocks, coils of line, a lifebuoy
  for (const x of [86.7, 87.35, 90.6]) {
    disc(c, x, y + 1.9, 0.025, "#8b9294");
    stroke(c, [[x, y + 1.9], [x, y + 1.76]], "#8b9294", 0.022);
    shadowed(c, 8, () => {
      c.beginPath();
      c.ellipse(x, y + 1.6, 0.13, 0.19, 0, 0, TAU);
      c.fillStyle = "#7a5230";
      c.fill();
    });
    stroke(c, [[x, y + 1.78], [x, y + 1.42]], "#3a3f40", 0.045);
    disc(c, x, y + 1.6, 0.05, "#c9a24f");
  }
  for (const x of [88.05, 91.2, 91.75]) {
    for (let k = 0; k < 4; k += 1) {
      c.beginPath();
      c.ellipse(x + (k - 1.5) * 0.018, y + 1.62, 0.14 - k * 0.012, 0.27 - k * 0.012, 0, 0, TAU);
      c.strokeStyle = k % 2 ? "#b09a6a" : "#6d5a34";
      c.lineWidth = 0.028;
      c.stroke();
    }
    stroke(c, [[x - 0.1, y + 1.68], [x + 0.1, y + 1.66]], "#8f7a4e", 0.05);
  }
  c.beginPath();
  c.arc(92.4, y + 1.45, 0.27, 0, TAU);
  c.strokeStyle = "#c6bfab";
  c.lineWidth = 0.14;
  c.stroke();
  for (let i = 0; i < 4; i += 1) {
    c.beginPath();
    c.arc(92.4, y + 1.45, 0.27, i * 1.571 + 0.6, i * 1.571 + 0.95);
    c.strokeStyle = "#8a2820";
    c.stroke();
  }
  // The shell locker
  const s = ARMS.shells.x;
  shadowed(c, 14, () => box(c, s - 0.5, y, s + 0.5, y + 1.12, "#2a2f2c"));
  box(c, s - 0.5, y, s + 0.5, y + 1.12, vertical(c, y, y + 1.12, [[0, "#39413c"], [1, "#5f6b62"]]));
  for (const x of [s - 0.47, s + 0.01]) {
    box(c, x, y + 0.08, x + 0.46, y + 1.05, "rgba(0,0,0,0.3)");
    box(c, x + 0.025, y + 0.1, x + 0.435, y + 1.03, "#4c5850");
    box(c, x + 0.025, y + 1.015, x + 0.435, y + 1.03, LIT);
    rivets(c, x + 0.06, y + 0.14, x + 0.06, y + 0.98, 0.16, 0.014);
  }
  label(c, "SHELLS", s, y + 0.8, 0.13, "#d8c9a0");
  label(c, "4 IN", s, y + 0.62, 0.09, "#d8c9a0");
  bar(c, [[s - 0.06, y + 0.38], [s - 0.06, y + 0.52]], 0.03, "brass");
  bar(c, [[s + 0.06, y + 0.38], [s + 0.06, y + 0.52]], 0.03, "brass");
  // One stood ready on top
  for (const x of [s - 0.28, s - 0.1]) {
    box(c, x - 0.055, y + 1.12, x + 0.055, y + 1.4, rounded(c, x - 0.055, x + 0.055, BRONZE));
    shape(c, [[x - 0.055, y + 1.4], [x + 0.055, y + 1.4], [x + 0.03, y + 1.55], [x, y + 1.6], [x - 0.03, y + 1.55]], "#4a5053");
  }
  coil(c, 87.2, y, 0.5, 71);
  coil(c, 88.25, y, 0.42, 72);
  coil(c, 92.55, y, 0.36, 73);
}

// Baulks of shoring timber, one per repair left
export function drawTimber(ctx, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const inset = (i % 3) * 0.04;
    const at = y + Math.floor(i / 3) * 0.17;
    const x0 = x - 0.9 + inset;
    const x1 = x + 0.9 - inset - hash(i, 91) * 0.1;
    const lift = (i % 3) * 0.018;
    plank(ctx, x0, at + lift, x1, at + lift + 0.13, PINE, 960 + i);
    box(ctx, x0, at + lift + 0.118, x1, at + lift + 0.13, LIT);
    box(ctx, x0, at + lift, x1, at + lift + 0.012, "rgba(0,0,0,0.5)");
    box(ctx, x1 - 0.05, at + lift, x1, at + lift + 0.13, "#c39a62");
  }
}

// ───────────────────────────── chain locker ─────────────────────────────
function forepeak(c, y, room) {
  chain(c, [[86.0, room.ceil], [86.15, y + 2.4], [86.6, y + 1.1]], 0.12);
  chain(c, [[88.5, room.ceil], [88.35, y + 2.2], [88.0, y + 1.0]], 0.12);
  for (const x of [86.0, 88.5]) {
    c.beginPath();
    c.ellipse(x, room.ceil - 0.06, 0.26, 0.08, 0, 0, TAU);
    c.strokeStyle = "#565d5f";
    c.lineWidth = 0.07;
    c.stroke();
  }
  // Two hundred fathoms of cable where it fell
  glow(c, 87.2, y + 0.3, 2.4, "rgba(0,0,0,0.6)");
  for (let i = 0; i < 330; i += 1) {
    const u = i / 330;
    const x = room.x0 + 0.55 + hash(5, i) * 4.7;
    const heap = 1.25 * Math.exp(-(((x - 87.2) / 1.35) ** 2)) + 0.12;
    c.save();
    c.translate(x, y + 0.08 + heap * (1 - u) * (0.75 + hash(6, i) * 0.3));
    c.rotate(hash(7, i) * TAU);
    link(c, 0.125, hash(8, i) > 0.3);
    c.restore();
  }
  // Tide line of old sea water
  box(c, room.x0, y, room.x1, y + 0.05, "rgba(120,150,150,0.25)");
}

// ───────────────────────────── shaft tunnel ─────────────────────────────
const SHAFT = FLOORS.tank + 0.75;

function tunnel(c, y, room) {
  const top = room.ceil;
  const { x0, x1 } = room;
  // The arch: dark at its crown, ribbed every four feet
  box(c, x0, top - 0.7, x1, top, vertical(c, top - 0.7, top, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.7)"]]));
  for (let x = x0 + 0.3; x < x1; x += 1.22) {
    shape(c, [[x - 0.09, y], [x + 0.09, y], [x + 0.09, top - 0.45], [x + 0.2, top], [x - 0.2, top], [x - 0.09, top - 0.45]], "#4c5652");
    stroke(c, [[x - 0.085, y], [x - 0.085, top - 0.45], [x - 0.19, top]], "rgba(235,240,225,0.3)", 0.018);
    box(c, x + 0.05, y, x + 0.09, top - 0.45, "rgba(0,0,0,0.4)");
    rivets(c, x, y + 0.2, x, top - 0.5, 0.2, 0.016);
  }
  // Bilge suction and lubricating water along the side
  pipe(c, [[x0, y + 1.72], [x1, y + 1.72]], 0.11, "#8a7a5a", "#40382a");
  pipe(c, [[x0, y + 1.52], [x1, y + 1.52]], 0.06, "#8b9294", "#33383a");
  for (let x = x0 + 1.6; x < x1; x += 3.66) {
    flange(c, x, y + 1.72, 0.11, false);
    weep(c, x, y + 1.66, 0.8, 0.1, 0.65);
  }
  label(c, "SHAFT TUNNEL · KEEP CLEAR OF COUPLINGS", 28, y + 1.32, 0.09, "rgba(214,204,176,0.75)");
  // Walkway plates over the bilge
  box(c, x0, y, x1, y + 0.08, "#3f4442");
  box(c, x0, y + 0.066, x1, y + 0.08, "rgba(235,238,225,0.4)");
  for (let x = x0 + 0.1; x < x1; x += 0.14) box(c, x, y + 0.02, x + 0.07, y + 0.045, "rgba(0,0,0,0.35)");
}

export function drawPaintedShaft(ctx, crank, bearing) {
  const y0 = FLOORS.tank;
  const painted = piece(ctx, "shaft", 6, SHAFT - 0.18, 34.2, SHAFT + 0.18, (c) => box(c, 6, SHAFT - 0.17, 34.2, SHAFT + 0.17, rounded(c, SHAFT - 0.17, SHAFT + 0.17, STEEL, true)));
  if (!painted) return false;
  // Keyways and coupling bolts come round, so you can see her turn
  for (let x = 6.6; x < 34; x += 1.5) {
    const at = SHAFT + Math.sin(crank + x * 0.4) * 0.13;
    if (Math.cos(crank + x * 0.4) > 0) box(ctx, x, at - 0.016, x + 0.7, at + 0.016, "rgba(12,14,15,0.6)");
  }
  for (let x = 11.25; x < 34; x += 4.5) {
    for (const dx of [-0.09, 0.02]) {
      box(ctx, x + dx, SHAFT - 0.3, x + dx + 0.09, SHAFT + 0.3, rounded(ctx, SHAFT - 0.3, SHAFT + 0.3, STEEL, true));
    }
    for (let i = 0; i < 6; i += 1) {
      const a = crank + (i * TAU) / 6;
      if (Math.cos(a) < 0) continue;
      box(ctx, x - 0.14, SHAFT + Math.sin(a) * 0.24 - 0.028, x + 0.16, SHAFT + Math.sin(a) * 0.24 + 0.028, "#a9afb0");
    }
  }
  for (let x = 9; x < 34; x += 4.5) {
    piece(ctx, `plummer${x}`, x - 0.55, y0, x + 0.55, SHAFT + 0.62, (c) => {
      shape(c, [[x - 0.5, y0], [x + 0.5, y0], [x + 0.42, SHAFT - 0.16], [x - 0.42, SHAFT - 0.16]], "#3f5048");
      stroke(c, [[x - 0.49, y0], [x - 0.42, SHAFT - 0.17]], LIT, 0.02);
      box(c, x - 0.45, SHAFT - 0.24, x + 0.45, SHAFT + 0.02, "#4c5e55");
      c.beginPath();
      c.moveTo(x - 0.4, SHAFT + 0.02);
      c.bezierCurveTo(x - 0.4, SHAFT + 0.34, x + 0.4, SHAFT + 0.34, x + 0.4, SHAFT + 0.02);
      c.fillStyle = vertical(c, SHAFT, SHAFT + 0.3, [[0, "#43534b"], [1, "#7d9085"]]);
      c.fill();
      box(c, x - 0.46, SHAFT, x + 0.46, SHAFT + 0.03, "#1c2320");
      for (const dx of [-0.38, 0.38]) {
        box(c, x + dx - 0.035, SHAFT - 0.05, x + dx + 0.035, SHAFT + 0.12, "#8b9294");
        rivet(c, x + dx, SHAFT + 0.13, 0.03);
      }
      // Oil cup
      bar(c, [[x, SHAFT + 0.24], [x, SHAFT + 0.36]], 0.03, "brass");
      box(c, x - 0.06, SHAFT + 0.36, x + 0.06, SHAFT + 0.5, "rgba(200,160,70,0.7)");
      box(c, x - 0.075, SHAFT + 0.5, x + 0.075, SHAFT + 0.54, "#c9a24f");
    });
  }
  if (bearing.state !== "ok") {
    const heat = bearing.state === "seized" ? 0.9 : 0.5 + Math.min(0.4, (150 - bearing.timer) / 300);
    glow(ctx, STATIONS.bearing.x, SHAFT, 0.9, `rgba(255,${Math.round(90 + (1 - heat) * 80)},40,${heat})`, "rgba(255,80,20,0)");
    box(ctx, STATIONS.bearing.x - 0.42, SHAFT - 0.2, STATIONS.bearing.x + 0.42, SHAFT + 0.2, `rgba(255,${Math.round(90 + (1 - heat) * 80)},40,${heat * 0.7})`);
  }
  return true;
}

// ───────────────────────────── funnel casing ─────────────────────────────
function casing(c, y, room, t) {
  const [x0, x1] = [45.4, 48.3];
  shadowed(c, 18, () => box(c, x0, y, x1, room.ceil, "#20211f"));
  c.fillStyle = tile(c, t.lagging, 2.2);
  c.fillRect(x0, y, x1 - x0, room.ceil - y);
  const g = c.createLinearGradient(x0, 0, x1, 0);
  for (const [at, colour] of [[0, "rgba(0,0,0,0.55)"], [0.3, "rgba(255,240,214,0.08)"], [0.6, "rgba(0,0,0,0.12)"], [1, "rgba(0,0,0,0.65)"]]) g.addColorStop(at, colour);
  box(c, x0, y, x1, room.ceil, g);
  for (const at of [0.06, 0.95, 1.85, 2.62]) {
    box(c, x0 - 0.04, y + at, x1 + 0.04, y + at + 0.1, "#33383a");
    box(c, x0 - 0.04, y + at + 0.086, x1 + 0.04, y + at + 0.1, LIT);
    rivets(c, x0 + 0.05, y + at + 0.05, x1, y + at + 0.05, 0.18, 0.02);
  }
  // Heat behind the foot of it, and a door for the sweep
  box(c, x0, y, x1, y + 0.8, vertical(c, y, y + 0.8, [[0, "rgba(190,84,30,0.28)"], [1, "rgba(190,84,30,0)"]]));
  box(c, 46.35, y + 1.12, 47.15, y + 1.76, "#17191a");
  box(c, 46.39, y + 1.16, 47.11, y + 1.72, "#454b4c");
  rivets(c, 46.45, y + 1.22, 47.05, y + 1.22, 0.15, 0.02);
  rivets(c, 46.45, y + 1.66, 47.05, y + 1.66, 0.15, 0.02);
  for (const at of [1.28, 1.56]) box(c, 46.28, y + at, 46.44, y + at + 0.07, "#6a7072");
  bar(c, [[47.0, y + 1.36], [47.0, y + 1.52]], 0.035, "brass");
  label(c, "UPTAKE", 46.72, y + 1.44, 0.1, "#d8c9a0");
  label(c, "DANGER · HOT", 47.55, y + 2.05, 0.12, "#c96a4a");
  // Steam to the deck machinery, lagged, with a stop valve
  for (const [at, w, light, dark] of [[2.45, 0.15, "#b9ad92", "#5c5340"], [2.18, 0.09, "#8b9294", "#33383a"]]) {
    for (const [a, b] of [[44, x0], [x1, 49]]) pipe(c, [[a, y + at], [b, y + at]], w, light, dark);
  }
  for (const x of [44.7, 48.7]) flange(c, x, y + 2.45, 0.15, false);
  pipe(c, [[44.95, y + 2.45], [44.95, y + 0.1]], 0.1, "#b9ad92", "#5c5340");
  c.beginPath();
  c.arc(44.95, y + 1.3, 0.14, 0, TAU);
  c.strokeStyle = "#8a2820";
  c.lineWidth = 0.035;
  c.stroke();
  for (let i = 0; i < 3; i += 1) stroke(c, [[44.95 - Math.cos(i * 1.047) * 0.14, y + 1.3 - Math.sin(i * 1.047) * 0.14], [44.95 + Math.cos(i * 1.047) * 0.14, y + 1.3 + Math.sin(i * 1.047) * 0.14]], "#8a2820", 0.02);
  // Fire buckets
  plank(c, 48.38, y + 1.5, 48.95, y + 1.56, TEAK, 980);
  bucket(c, 48.53, y + 1.18);
  bucket(c, 48.8, y + 1.18);
}

function bucket(c, x, y) {
  shape(c, [[x - 0.08, y], [x + 0.08, y], [x + 0.12, y + 0.24], [x - 0.12, y + 0.24]], rounded(c, x - 0.12, x + 0.12, ["#3a0f0b", "#8a2820", "#b8503f"]));
  stroke(c, [[x - 0.12, y + 0.24], [x + 0.12, y + 0.24]], "#d8a090", 0.014);
  stroke(c, [[x - 0.11, y + 0.24], [x, y + 0.35], [x + 0.11, y + 0.24]], "#8b9294", 0.014);
}

// ───────────────────────────── steering gear ─────────────────────────────
const TILLER = { x: 2.75, y: FLOORS.main + 0.5 };

function steering(c, y) {
  // Steering chains led along the deck, in their guards
  box(c, 3.3, y, 5.3, y + 0.05, "#2c3133");
  // The engine: bedplate, two steam cylinders on their columns
  shadowed(c, 14, () => box(c, 5.1, y, 7.9, y + 0.26, "#23282a"));
  box(c, 5.1, y, 7.9, y + 0.26, vertical(c, y, y + 0.26, [[0, "#23282a"], [1, "#4a5053"]]));
  box(c, 5.1, y + 0.245, 7.9, y + 0.26, LIT);
  rivets(c, 5.2, y + 0.1, 7.8, y + 0.1, 0.26, 0.024);
  for (const x of [5.75, 7.2]) {
    for (const s of [-1, 1]) shape(c, [[x + s * 0.3, y + 0.26], [x + s * 0.18, y + 0.26], [x + s * 0.14, y + 0.72], [x + s * 0.24, y + 0.72]], "#3f5048");
    box(c, x - 0.29, y + 0.7, x + 0.29, y + 1.22, rounded(c, x - 0.29, x + 0.29, ["#1d2823", "#4c6156", "#8aa094"]));
    for (const at of [0.68, 1.18]) {
      box(c, x - 0.33, y + at, x + 0.33, y + at + 0.07, "#33403a");
      box(c, x - 0.33, y + at + 0.058, x + 0.33, y + at + 0.07, LIT);
      rivets(c, x - 0.28, y + at + 0.035, x + 0.28, y + at + 0.035, 0.112, 0.016);
    }
    box(c, x - 0.29, y + 0.84, x + 0.29, y + 0.87, "#c9a24f");
    box(c, x - 0.29, y + 1.04, x + 0.29, y + 1.07, "#c9a24f");
    pipe(c, [[x, y + 1.25], [x, y + 1.42], [6.47, y + 1.42], [6.47, y + 2.8]], 0.075, "#b8683a", "#4a2412");
  }
  label(c, "HASTIE · GREENOCK", 6.48, y + 0.17, 0.08, "#c9a24f");
  box(c, 6.36, y + 1.85, 6.6, y + 1.98, "#8f7136");
  c.beginPath();
  c.arc(6.47, y + 1.92, 0.12, 0, TAU);
  c.strokeStyle = "#8a2820";
  c.lineWidth = 0.03;
  c.stroke();
  face(c, 7.2, y + 1.62, 0.15);
  // Rudder stock coming up through its gland
  box(c, TILLER.x - 0.36, y, TILLER.x + 0.36, y + 0.12, "#2c3133");
  rivets(c, TILLER.x - 0.3, y + 0.07, TILLER.x + 0.3, y + 0.07, 0.12, 0.022);
  box(c, TILLER.x - 0.13, y + 0.1, TILLER.x + 0.13, y + 0.6, rounded(c, TILLER.x - 0.13, TILLER.x + 0.13, STEEL));
  // Emergency hand wheel on its pedestal
  shape(c, [[9.2, y], [9.6, y], [9.48, y + 1.1], [9.32, y + 1.1]], "#3f5048");
  stroke(c, [[9.21, y], [9.33, y + 1.1]], LIT, 0.018);
  label(c, "HAND GEAR", 9.4, y + 1.85, 0.085, "rgba(214,204,176,0.85)");
  // Carpenter's bench: vice, plane, shavings, and his tools on the bulkhead behind
  shadowed(c, 10, () => box(c, 10.35, y + 1.22, 11.72, y + 2.0, "#4a2f16"));
  plank(c, 10.35, y + 1.22, 11.72, y + 2.0, TEAK, 990);
  stroke(c, [[10.45, y + 1.72], [10.62, y + 1.8]], "#6b3820", 0.09);
  shape(c, [[10.6, y + 1.85], [10.62, y + 1.72], [11.22, y + 1.62], [11.24, y + 1.68]], "#b9bfbe");
  for (let i = 0; i < 4; i += 1) {
    const x = 11.32 + i * 0.1;
    box(c, x - 0.012, y + 1.5, x + 0.012, y + 1.72, "#a9afb0");
    box(c, x - 0.022, y + 1.7, x + 0.022, y + 1.86, "#8a5c30");
  }
  stroke(c, [[10.5, y + 1.5], [10.5, y + 1.3]], "#8a5c30", 0.035);
  box(c, 10.41, y + 1.47, 10.6, y + 1.55, "#565d5f");
  c.beginPath();
  c.arc(10.95, y + 1.42, 0.1, 0, TAU);
  c.strokeStyle = "#a98440";
  c.lineWidth = 0.022;
  c.stroke();
  for (const x of [10.1, 11.72]) plank(c, x, y, x + 0.11, y + 0.86, PINE, Math.round(x * 10), false);
  shadowed(c, 10, () => box(c, 10.0, y + 0.84, 11.92, y + 0.95, "#4a2f16"));
  plank(c, 10.0, y + 0.84, 11.92, y + 0.95, PINE, 991);
  box(c, 10.0, y + 0.938, 11.92, y + 0.95, LIT);
  box(c, 11.5, y + 0.95, 11.78, y + 1.12, "#4a5053");
  box(c, 11.6, y + 0.95, 11.64, y + 1.15, "#17191a");
  stroke(c, [[11.4, y + 1.03], [11.9, y + 1.03]], "#8b9294", 0.025);
  box(c, 10.5, y + 0.95, 10.85, y + 1.02, "#8a5c30");
  shape(c, [[10.55, y + 1.02], [10.64, y + 1.02], [10.6, y + 1.11]], "#6b3820");
  for (let i = 0; i < 9; i += 1) {
    c.beginPath();
    c.arc(10.9 + hash(i, 95) * 0.5, y + 0.965 + hash(i, 96) * 0.02, 0.025, 0, 4.5);
    c.strokeStyle = "#d8b27a";
    c.lineWidth = 0.01;
    c.stroke();
  }
}

function steeringLive(ctx, time, state, conditions, y) {
  drawTimber(ctx, STATIONS.carpenter.x - 0.6, y, state.systems.timber.carpenter ?? 4);
  // Quadrant, chains and engine all move together; jammed, they stay hard over
  const helm = state.systems.steeringJammed ? 0.3 : Math.sin(time * 0.31) * 0.25;
  const { x, y: ty } = TILLER;
  ctx.save();
  ctx.translate(x, ty);
  ctx.rotate(-helm);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 0.8, Math.PI * 0.18, Math.PI * 0.82);
  ctx.closePath();
  ctx.fillStyle = "#23282a";
  ctx.fill();
  ctx.strokeStyle = "#6a7072";
  ctx.lineWidth = 0.1;
  ctx.stroke();
  for (let i = 0; i <= 14; i += 1) {
    const a = Math.PI * (0.19 + (i / 14) * 0.62);
    stroke(ctx, [[Math.cos(a) * 0.8, Math.sin(a) * 0.8], [Math.cos(a) * 0.88, Math.sin(a) * 0.88]], "#8b9294", 0.045);
  }
  stroke(ctx, [[0, 0], [0, 0.78]], "#7d8486", 0.11);
  stroke(ctx, [[-0.02, 0.05], [-0.02, 0.74]], "rgba(240,242,230,0.35)", 0.025);
  disc(ctx, 0, 0, 0.17, "#565d5f");
  disc(ctx, 0, 0, 0.08, "#c9a24f");
  ctx.restore();
  // Chain from the quadrant to the engine's drum, creeping as the helm goes over
  const creep = ((helm * 0.6) % 0.3 + 0.3) % 0.3;
  ctx.save();
  ctx.beginPath();
  ctx.rect(3.45, y, 2.75, 0.5);
  ctx.clip();
  chain(ctx, [[3.1 + creep, y + 0.33], [6.7 + creep, y + 0.33]], 0.05);
  chain(ctx, [[3.1 - creep, y + 0.14], [6.7 - creep, y + 0.14]], 0.05);
  ctx.restore();
  disc(ctx, 6.47, y + 0.62, 0.4, "#17191a");
  disc(ctx, 6.47, y + 0.62, 0.37, "#4a5053");
  disc(ctx, 6.47, y + 0.62, 0.28, "#23282a");
  for (let i = 0; i < 5; i += 1) {
    const a = helm * 7 + (i * TAU) / 5;
    stroke(ctx, [[6.47, y + 0.62], [6.47 + Math.cos(a) * 0.32, y + 0.62 + Math.sin(a) * 0.32]], "#7d8486", 0.055);
  }
  disc(ctx, 6.47, y + 0.62, 0.09, "#c9a24f");
  // Pressure on the gauge
  const g = Math.PI * (1.15 - 0.55 * (state.systems.pressure > 1 ? Math.min(1, state.systems.pressure / 180) : state.systems.pressure));
  stroke(ctx, [[7.2, y + 1.62], [7.2 + Math.cos(g) * 0.1, y + 1.62 + Math.sin(g) * 0.1]], "#15120c", 0.013);
  // Hand wheel
  for (let i = 0; i < 6; i += 1) {
    const a = helm * 0.4 + (i * TAU) / 6;
    stroke(ctx, [[9.4, y + 1.2], [9.4 + Math.cos(a) * 0.52, y + 1.2 + Math.sin(a) * 0.52]], "#6b3820", 0.045);
  }
  for (const [colour, width] of [["#3a1c10", 0.085], ["#8a4c2a", 0.055]]) {
    ctx.beginPath();
    ctx.arc(9.4, y + 1.2, 0.41, 0, TAU);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  disc(ctx, 9.4, y + 1.2, 0.08, "#c9a24f");
}

// ───────────────────────────── cabin alleyway ─────────────────────────────
function cabins(c, y) {
  bar(c, [[57.4, y + 1.02], [59.3, y + 1.02]], 0.045, "brass");
  for (const x of [57.6, 58.35, 59.1]) box(c, x - 0.02, y + 0.96, x + 0.02, y + 1.02, "#8f7136");
  // Wash basin, mirror and towel
  shadowed(c, 10, () => box(c, 60.98, y, 61.72, y + 0.8, "#4a2414"));
  plank(c, 60.98, y, 61.72, y + 0.8, [128, 78, 46], 1001, false);
  for (const x of [61.01, 61.36]) {
    box(c, x, y + 0.08, x + 0.33, y + 0.72, "rgba(0,0,0,0.4)");
    plank(c, x + 0.02, y + 0.1, x + 0.31, y + 0.7, [142, 90, 54], Math.round(x * 100), false);
  }
  box(c, 60.93, y + 0.8, 61.77, y + 0.86, "#d3cfc0");
  shape(c, [[61.05, y + 0.86], [61.65, y + 0.86], [61.7, y + 0.95], [61.0, y + 0.95]], "#e2ded0");
  stroke(c, [[61.35, y + 0.95], [61.35, y + 1.1], [61.25, y + 1.1], [61.25, y + 1.05]], "#c9a24f", 0.025);
  box(c, 61.1, y + 1.3, 61.6, y + 1.98, "#5d4720");
  box(c, 61.13, y + 1.33, 61.57, y + 1.95, vertical(c, y + 1.33, y + 1.95, [[0, "#59686a"], [1, "#a3b0ae"]]));
  stroke(c, [[61.2, y + 1.42], [61.45, y + 1.86]], "rgba(255,255,255,0.3)", 0.045);
  box(c, 60.88, y + 0.5, 60.96, y + 0.76, "#c9c2ae");
}

export const LOWER_ROOMS = {
  steering: { walls: plated("wall", "rgba(74,92,70,0.28)"), furnish: steering, live: steeringLive },
  hold: { walls: plated("iron", "rgba(70,48,30,0.38)"), furnish: hold, live() {} },
  bunker: { walls: plated("iron", "rgba(28,26,26,0.45)"), furnish: bunker, live() {} },
  store: {
    walls: plated("iron", "rgba(84,64,42,0.35)"),
    furnish: store,
    live: (ctx, time, state, conditions, y) => drawTimber(ctx, STATIONS.bosun.x - 0.9, y, state.systems.timber.bosun ?? 6),
  },
  forepeak: { walls: plated("iron", "rgba(52,44,38,0.42)"), furnish: forepeak, live() {} },
  tunnel: { walls: plated("wall", "rgba(58,74,68,0.3)"), furnish: tunnel, live() {} },
  casing: { walls: plated("wall", "rgba(74,92,78,0.25)"), furnish: casing, live() {} },
  cabins: {
    walls: CREAM,
    furnish: cabins,
    live: (ctx, time, state, conditions, y) => { for (const x of [56.4, 59.4]) drawCabinDoor(ctx, x, y); },
  },
};
