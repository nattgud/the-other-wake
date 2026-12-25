// What stands on the open decks, painted in detail: boats, ventilators, hatches, winches, the
// forecastle gear, the deck gun, the funnel and the masts. Still things are painted once
// (see `piece` in fittings.js); whatever swings or recoils is drawn each frame.
// Without the textures the painted ones return false and scene.js draws the plain ones.
import { BRIDGE_ROOF, FLOORS } from "../game/ship.js";
import { hash } from "../game/world.js";
import { bar, disc, LIT, piece, plank, shadowed, shape, stroke, TEAK } from "./fittings.js";
import { box, glow, label, rivet, rivets, tile, vertical, weep } from "./metal.js";

const TAU = Math.PI * 2;
const { upper: UPPER, main: MAIN } = FLOORS;

// Light across something round that stands upright (or lies along, with y0/y1)
export function rounded(c, a, b, [dark, mid, light], lying = false) {
  const g = lying ? c.createLinearGradient(0, a, 0, b) : c.createLinearGradient(a, 0, b, 0);
  const stops = lying ? [[0, dark], [0.45, mid], [0.75, light], [1, mid]] : [[0, mid], [0.28, light], [0.6, mid], [1, dark]];
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}
export const STEEL = ["#1c1f21", "#4a5053", "#8b9294"];
export const BRONZE = ["#4a3614", "#a98440", "#ecd08a"];
const CREAM = ["#6f6858", "#aaa28e", "#cfc8b4"];

export function rope(c, points, width, colour = "#a08a5c") {
  stroke(c, points, "rgba(30,20,8,0.8)", width * 1.35);
  stroke(c, points, colour, width);
  c.save();
  c.setLineDash([width * 0.7, width * 0.7]);
  stroke(c, points, "rgba(60,42,16,0.45)", width * 0.8);
  c.restore();
}

// Stud-link cable: links seen flat and edge-on by turns
export function chain(c, points, size) {
  let flat = true;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const length = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(length / (size * 1.5)));
    for (let k = 0; k < n; k += 1) {
      c.save();
      c.translate(x0 + ((x1 - x0) * (k + 0.5)) / n, y0 + ((y1 - y0) * (k + 0.5)) / n);
      c.rotate(Math.atan2(y1 - y0, x1 - x0));
      link(c, size, flat);
      c.restore();
      flat = !flat;
    }
  }
}

export function link(c, size, flat) {
  c.beginPath();
  c.ellipse(0, 0, size, flat ? size * 0.55 : size * 0.14, 0, 0, TAU);
  c.lineWidth = size * 0.52;
  c.strokeStyle = "#191614";
  c.stroke();
  c.lineWidth = size * 0.34;
  c.strokeStyle = "#5e5048";
  c.stroke();
  if (flat) stroke(c, [[0, -size * 0.45], [0, size * 0.45]], "#4a3f39", size * 0.24);
  stroke(c, [[-size * 0.6, size * (flat ? 0.5 : 0.1)], [size * 0.5, size * (flat ? 0.55 : 0.1)]], "rgba(235,215,190,0.35)", size * 0.1);
}

// ───────────────────────────── boats ─────────────────────────────
export function paintedLifeboat(ctx, x0, x1, y) {
  return piece(ctx, `boat${x0}`, x0 - 0.45, UPPER, x1 + 0.45, y + 2.35, (c) => {
    const at = (u) => x0 + (x1 - x0) * u;
    const sheer = (u) => y + 0.9 + 0.14 * (2 * u - 1) ** 2;
    const keel = (u) => y + 0.98 * Math.abs(2 * u - 1) ** 5;
    const run = (level) => Array.from({ length: 41 }, (_, i) => [at(i / 40), sheer(i / 40) + (keel(i / 40) - sheer(i / 40)) * level]);
    const mid = (x0 + x1) / 2;
    // Davits, with the falls and their blocks
    for (const side of [-1, 1]) {
      const foot = side < 0 ? x0 + 0.3 : x1 - 0.3;
      const arm = Array.from({ length: 13 }, (_, i) => {
        const u = i / 12;
        return [foot + side * 0.5 * u * u, UPPER + (1 - (1 - u) ** 2) * (y + 2.15 - UPPER)];
      });
      bar(c, arm, 0.1, "white");
      box(c, foot - 0.12, UPPER, foot + 0.12, UPPER + 0.06, "#5b564a");
      const [hx, hy] = arm[12];
      for (const dx of [-0.035, 0.035]) stroke(c, [[hx + dx, hy - 0.1], [foot + side * 0.12 + dx, y + 1.12]], "#b09a6a", 0.02);
      for (const [bx, by] of [[hx, hy - 0.12], [foot + side * 0.12, y + 1.14]]) {
        c.beginPath();
        c.ellipse(bx, by, 0.06, 0.09, 0, 0, TAU);
        c.fillStyle = "#6b4526";
        c.fill();
        disc(c, bx, by, 0.022, "#c9a24f");
      }
    }
    // Chocks she rests in
    for (const x of [x0 + 1.15, x1 - 1.15]) {
      plank(c, x - 0.13, UPPER, x + 0.13, y + 0.25, TEAK, Math.round(x * 10), false);
      box(c, x - 0.2, UPPER, x + 0.2, UPPER + 0.07, "#3b3f3f");
    }
    // Clinker planking, each strake casting a line of shadow on the next
    const hull = [...run(0), ...run(1).reverse()];
    shadowed(c, 14, () => shape(c, hull, "#8a8474"));
    c.save();
    c.beginPath();
    hull.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.clip();
    box(c, x0, y - 0.1, x1, y + 1.2, vertical(c, y, y + 1.05, [[0, "#6d685b"], [0.55, "#a8a290"], [1, "#c6bfab"]]));
    for (let k = 1; k < 8; k += 1) {
      stroke(c, run(k / 8), "rgba(30,26,18,0.55)", 0.022);
      stroke(c, run(k / 8 + 0.025), "rgba(255,250,232,0.35)", 0.014);
    }
    for (let i = 0; i < 26; i += 1) glow(c, at(hash(i, 21)), y + hash(i, 22) * 0.5, 0.2, "rgba(70,54,30,0.22)");
    for (const x of [x0 + 0.75, x1 - 0.75, mid + 1.3]) weep(c, x, y + 0.8, 0.5, 0.06, 0.5);
    c.restore();
    stroke(c, run(0.09), "#5a3a1c", 0.1);
    stroke(c, run(0.07), "#a3743f", 0.07);
    stroke(c, run(1), "#4a3a26", 0.05);
    label(c, "S.S. MERROW", mid - 1.35, y + 0.6, 0.13, "#2c3238");
    label(c, x0 < 50 ? "No 2" : "No 1", x1 - 1.35, y + 0.6, 0.13, "#2c3238");
    // Grab lines looped along her side
    for (let i = 0; i < 8; i += 1) {
      const a = 0.12 + i * 0.095;
      const loop = Array.from({ length: 7 }, (_, k) => [at(a + (k / 6) * 0.095), sheer(a + (k / 6) * 0.095) - 0.14 - Math.sin((k / 6) * Math.PI) * 0.13]);
      stroke(c, loop, "#5a4a2c", 0.03);
      stroke(c, loop, "#bba878", 0.018);
      rivet(c, loop[0][0], loop[0][1], 0.02);
    }
    // Canvas cover, sagging between its ridge and the lacing
    const ridge = (u) => sheer(u) + Math.sin(u * Math.PI) ** 0.6 * 0.3 - 0.025 * Math.abs(Math.sin(u * Math.PI * 5));
    const cover = Array.from({ length: 41 }, (_, i) => [at(0.03 + (i / 40) * 0.94), ridge(0.03 + (i / 40) * 0.94)]);
    shape(c, [...cover, ...cover.map(([px], i) => [px, sheer(0.03 + (i / 40) * 0.94) - 0.03]).reverse()], vertical(c, y + 0.9, y + 1.3, [[0, "#45472f"], [1, "#80805e"]]));
    for (let i = 1; i < 10; i += 1) {
      const u = i / 10;
      stroke(c, [[at(u), ridge(u) - 0.01], [at(u + (hash(i, 31) - 0.5) * 0.02), sheer(u)]], "rgba(20,20,8,0.45)", 0.025);
      stroke(c, [[at(u) + 0.025, ridge(u) - 0.02], [at(u) + 0.03, sheer(u)]], "rgba(240,236,200,0.2)", 0.018);
    }
    stroke(c, cover, "rgba(240,236,200,0.35)", 0.014);
  });
}

// ───────────────────────────── ventilators ─────────────────────────────
export function paintedVentilator(ctx, x, y, h) {
  return piece(ctx, `vent${x}`, x - 0.4, y, x + 0.75, y + h + 0.75, (c) => {
    const top = y + h;
    box(c, x - 0.17, y, x + 0.17, top, rounded(c, x - 0.17, x + 0.17, CREAM));
    for (const at of [0.42, h - 0.12]) {
      box(c, x - 0.19, y + at, x + 0.19, y + at + 0.05, "#8b8473");
      box(c, x - 0.19, y + at + 0.036, x + 0.19, y + at + 0.05, LIT);
      rivets(c, x - 0.15, y + at + 0.02, x + 0.15, y + at + 0.02, 0.1, 0.012);
    }
    shape(c, [[x - 0.27, y], [x + 0.27, y], [x + 0.18, y + 0.14], [x - 0.18, y + 0.14]], "#6d685b");
    weep(c, x - 0.05, y + 0.42, 0.4, 0.07, 0.6);
    // The cowl, turned to the wind
    c.beginPath();
    c.moveTo(x - 0.17, top - 0.04);
    c.bezierCurveTo(x - 0.24, top + 0.42, x + 0.02, top + 0.62, x + 0.3, top + 0.6);
    c.lineTo(x + 0.42, top - 0.2);
    c.bezierCurveTo(x + 0.26, top - 0.2, x + 0.18, top - 0.14, x + 0.17, top - 0.04);
    c.closePath();
    const g = c.createLinearGradient(x - 0.2, top + 0.5, x + 0.35, top - 0.2);
    for (const [at, colour] of [[0, "#cfc8b4"], [0.5, "#a8a08c"], [1, "#675f4f"]]) g.addColorStop(at, colour);
    c.fillStyle = g;
    c.fill();
    c.save();
    c.translate(x + 0.37, top + 0.2);
    c.rotate(0.15);
    for (const [rx, ry, colour] of [[0.21, 0.43, "#d8d1bd"], [0.18, 0.39, "#4a0f0c"], [0.15, 0.36, "#8a2820"]]) {
      c.beginPath();
      c.ellipse(rx === 0.15 ? 0.02 : 0, rx === 0.15 ? -0.02 : 0, rx, ry, 0, 0, TAU);
      c.fillStyle = colour;
      c.fill();
    }
    c.beginPath();
    c.ellipse(-0.04, -0.06, 0.09, 0.25, 0, 0, TAU);
    c.fillStyle = "#140605";
    c.fill();
    c.restore();
    for (const dx of [-0.24, 0.24]) stroke(c, [[x + dx * 0.7, y + 0.85], [x + dx, y + 0.85], [x + dx, y + 0.72]], "#6d685b", 0.024);
  });
}

// ───────────────────────────── hatches, winches, hand pump ─────────────────────────────
export function paintedHatch(ctx, { id, x0, x1 }) {
  const y = MAIN;
  return piece(ctx, id, x0 - 0.12, y, x1 + 0.12, y + 0.96, (c, t) => {
    c.fillStyle = tile(c, t.iron, 1.9, x0, 0);
    c.fillRect(x0, y, x1 - x0, 0.72);
    box(c, x0, y, x1, y + 0.72, vertical(c, y, y + 0.72, [[0, "rgba(12,14,15,0.75)"], [1, "rgba(30,34,35,0.35)"]]));
    for (let x = x0 + 0.5; x < x1; x += 1.0) {
      shape(c, [[x - 0.1, y], [x + 0.1, y], [x + 0.03, y + 0.42], [x - 0.03, y + 0.42]], "#474c4b");
      stroke(c, [[x - 0.095, y], [x - 0.03, y + 0.42]], LIT, 0.014);
      weep(c, x + 0.3, y + 0.42, 0.36, 0.08, 0.6);
    }
    rivets(c, x0 + 0.08, y + 0.07, x1 - 0.05, y + 0.07, 0.2, 0.017);
    // Tarpaulin drawn tight over the boards
    const boards = Math.round((x1 - x0) / 0.75);
    const top = Array.from({ length: boards * 2 + 1 }, (_, i) => [x0 + 0.2 + ((x1 - x0 - 0.4) * i) / (boards * 2), y + 0.9 - (i % 2) * 0.022]);
    shape(c, [[x0 - 0.05, y + 0.46], ...top, [x1 + 0.05, y + 0.46]], vertical(c, y + 0.46, y + 0.92, [[0, "#3a3d2b"], [0.75, "#6a6c4e"], [1, "#8a8a66"]]));
    for (let i = 0; i < boards * 3; i += 1) {
      const x = x0 + 0.15 + ((x1 - x0 - 0.3) * (i + hash(i, 41))) / (boards * 3);
      stroke(c, [[x, y + 0.86], [x + (hash(i, 42) - 0.5) * 0.12, y + 0.62]], i % 3 ? "rgba(18,18,8,0.32)" : "rgba(240,236,200,0.18)", 0.028);
    }
    for (const x of [x0 + (x1 - x0) / 3, x0 + ((x1 - x0) * 2) / 3]) {
      stroke(c, [[x, y + 0.88], [x, y + 0.6]], "rgba(18,18,8,0.7)", 0.02);
      stroke(c, [[x + 0.03, y + 0.88], [x + 0.03, y + 0.6]], "rgba(240,236,200,0.3)", 0.01);
    }
    // Batten bar, and the wedges that hold it
    box(c, x0 - 0.05, y + 0.49, x1 + 0.05, y + 0.57, "#33383a");
    box(c, x0 - 0.05, y + 0.555, x1 + 0.05, y + 0.57, LIT);
    for (let x = x0 + 0.3; x < x1; x += 0.6) {
      box(c, x - 0.02, y + 0.43, x + 0.16, y + 0.63, "#23282a");
      plank(c, x, y + 0.45, x + 0.14, y + 0.61, [158, 116, 68], Math.round(x * 10));
      rivet(c, x + 0.07, y + 0.415, 0.016);
    }
    // Locking bars across the top
    for (const x of [x0 + 1.4, x1 - 1.4]) {
      stroke(c, [[x, y + 0.42], [x, y + 0.92]], "#23282a", 0.07);
      stroke(c, [[x - 0.012, y + 0.42], [x - 0.012, y + 0.92]], "#6a7072", 0.03);
    }
  });
}

// The foot of the mast, with the cargo winch bolted down before it
export function paintedWinch(ctx, mx) {
  const y = MAIN;
  return piece(ctx, `winch${mx}`, mx - 1.15, y, mx + 1.15, y + 1.5, (c) => {
    box(c, mx - 0.22, y, mx + 0.22, y + 1.5, rounded(c, mx - 0.22, mx + 0.22, MAST));
    for (const at of [0.1, 1.2]) box(c, mx - 0.25, y + at, mx + 0.25, y + at + 0.1, "#23282a");
    box(c, mx - 0.95, y, mx + 0.95, y + 0.13, "#2c3133");
    box(c, mx - 0.95, y + 0.115, mx + 0.95, y + 0.13, LIT);
    for (const s of [-1, 1]) shape(c, [[mx + s * 0.72, y + 0.12], [mx + s * 0.42, y + 0.12], [mx + s * 0.5, y + 0.82], [mx + s * 0.62, y + 0.82]], "#3f5048");
    // Drum with its wire, warping ends either side
    box(c, mx - 0.95, y + 0.55, mx + 0.95, y + 0.69, rounded(c, y + 0.55, y + 0.69, STEEL, true));
    box(c, mx - 0.4, y + 0.36, mx + 0.4, y + 0.88, rounded(c, y + 0.36, y + 0.88, ["#241d14", "#6a5a42", "#a8946c"], true));
    for (let x = mx - 0.38; x < mx + 0.38; x += 0.035) stroke(c, [[x, y + 0.36], [x + 0.012, y + 0.88]], "rgba(20,14,8,0.6)", 0.011);
    for (const s of [-1, 1]) {
      box(c, mx + s * 0.42 - 0.03, y + 0.28, mx + s * 0.42 + 0.03, y + 0.96, rounded(c, y + 0.28, y + 0.96, STEEL, true));
      shape(c, [[mx + s * 0.72, y + 0.48], [mx + s * 0.8, y + 0.52], [mx + s * 0.95, y + 0.42], [mx + s * 0.95, y + 0.82], [mx + s * 0.8, y + 0.72], [mx + s * 0.72, y + 0.76]], rounded(c, y + 0.42, y + 0.82, STEEL, true));
    }
    stroke(c, [[mx + 0.62, y + 0.8], [mx + 0.76, y + 1.16]], "#8b9294", 0.03);
    disc(c, mx + 0.76, y + 1.18, 0.04, "#8a2820");
  });
}

export function paintedHandPump(ctx, x) {
  const y = MAIN;
  return piece(ctx, "handpump", x - 0.6, y, x + 0.6, y + 1.3, (c) => {
    box(c, x - 0.2, y, x + 0.2, y + 0.07, "#2c3133");
    box(c, x - 0.12, y + 0.05, x + 0.12, y + 0.75, rounded(c, x - 0.12, x + 0.12, ["#30120e", "#7d2f28", "#b85a4c"]));
    for (const at of [0.1, 0.68]) box(c, x - 0.15, y + at, x + 0.15, y + at + 0.06, "#8f7136");
    bar(c, [[x + 0.1, y + 0.5], [x + 0.3, y + 0.5], [x + 0.32, y + 0.36]], 0.07, "brass");
    bar(c, [[x, y + 0.72], [x, y + 0.98]], 0.045, "iron");
    bar(c, [[x - 0.5, y + 1.14], [x + 0.25, y + 0.94]], 0.05, "teak");
    disc(c, x, y + 1.0, 0.04, "#c9a24f");
  });
}

// ───────────────────────────── forecastle ─────────────────────────────
export function paintedBollards(ctx, x) {
  const y = UPPER;
  return piece(ctx, `bitts${x}`, x - 0.5, y, x + 0.5, y + 0.62, (c) => {
    box(c, x - 0.42, y, x + 0.42, y + 0.06, "#33383a");
    box(c, x - 0.42, y + 0.048, x + 0.42, y + 0.06, LIT);
    for (const bx of [x - 0.2, x + 0.2]) {
      box(c, bx - 0.1, y + 0.05, bx + 0.1, y + 0.5, rounded(c, bx - 0.1, bx + 0.1, STEEL));
      c.beginPath();
      c.ellipse(bx, y + 0.51, 0.135, 0.055, 0, 0, TAU);
      c.fillStyle = "#7d8486";
      c.fill();
      for (let k = 0; k < 4; k += 1) rope(c, [[bx - 0.12, y + 0.14 + k * 0.06], [bx + 0.12, y + 0.155 + k * 0.06]], 0.045);
    }
    rope(c, [[x - 0.12, y + 0.17], [x + 0.12, y + 0.33]], 0.04);
    rope(c, [[x - 0.12, y + 0.33], [x + 0.12, y + 0.17]], 0.04);
  });
}

export function paintedForecastle(ctx) {
  const y = UPPER;
  return piece(ctx, "forecastle", 87.2, y, 95.8, y + 1.8, (c) => {
    // Cable running from the windlass to the hawse, through its stopper
    chain(c, [[88.9, y + 0.66], [89.6, y + 0.2], [90.2, y + 0.09], [95.3, y + 0.09]], 0.085);
    box(c, 93.0, y, 93.4, y + 0.12, "#2c3133");
    shape(c, [[93.05, y + 0.1], [93.35, y + 0.1], [93.3, y + 0.24], [93.1, y + 0.24]], "#565d5f");
    box(c, 95.05, y, 95.6, y + 0.07, "#474c4b");
    // Windlass: bed, cheeks, gypsy with its whelps, warping drum and brake
    box(c, 87.45, y, 89.55, y + 0.14, "#2c3133");
    box(c, 87.45, y + 0.125, 89.55, y + 0.14, LIT);
    rivets(c, 87.55, y + 0.07, 89.45, y + 0.07, 0.27, 0.02);
    shape(c, [[87.75, y + 0.14], [89.25, y + 0.14], [88.85, y + 0.86], [88.15, y + 0.86]], "#3f5048");
    stroke(c, [[87.75, y + 0.14], [88.15, y + 0.86], [88.85, y + 0.86]], "rgba(235,240,225,0.25)", 0.02);
    shadowed(c, 12, () => disc(c, 88.5, y + 0.75, 0.46, "#1c1f21"));
    disc(c, 88.5, y + 0.75, 0.44, vertical(c, y + 0.3, y + 1.2, [[0, "#2c3133"], [1, "#7d8486"]]));
    for (let i = 0; i < 24; i += 1) {
      const a = (i * TAU) / 24;
      box(c, 88.5 + Math.cos(a) * 0.45 - 0.028, y + 0.75 + Math.sin(a) * 0.45 - 0.028, 88.5 + Math.cos(a) * 0.45 + 0.028, y + 0.75 + Math.sin(a) * 0.45 + 0.028, "#565d5f");
    }
    disc(c, 88.5, y + 0.75, 0.35, "#23282a");
    for (let i = 0; i < 6; i += 1) stroke(c, [[88.5, y + 0.75], [88.5 + Math.cos((i * TAU) / 6) * 0.36, y + 0.75 + Math.sin((i * TAU) / 6) * 0.36]], "#687072", 0.07);
    disc(c, 88.5, y + 0.75, 0.15, "#8b9294");
    disc(c, 88.5, y + 0.75, 0.08, "#c9a24f");
    for (let i = 0; i < 6; i += 1) rivet(c, 88.5 + Math.cos((i * TAU) / 6 + 0.5) * 0.115, y + 0.75 + Math.sin((i * TAU) / 6 + 0.5) * 0.115, 0.014);
    bar(c, [[87.7, y + 0.14], [87.62, y + 1.05]], 0.04, "iron");
    c.beginPath();
    c.ellipse(87.62, y + 1.07, 0.16, 0.05, 0, 0, TAU);
    c.strokeStyle = "#c9a24f";
    c.lineWidth = 0.03;
    c.stroke();
    // The belfry
    for (const x of [91.66, 92.26]) {
      plank(c, x, y, x + 0.08, y + 1.42, TEAK, Math.round(x * 100), false);
      box(c, x - 0.03, y, x + 0.11, y + 0.07, "#8f7136");
    }
    shape(c, [[91.5, y + 1.42], [92.5, y + 1.42], [92.3, y + 1.56], [92.0, y + 1.64], [91.7, y + 1.56]], "#8a5c30");
    stroke(c, [[91.5, y + 1.43], [92.5, y + 1.43]], "#3a2412", 0.03);
    stroke(c, [[91.52, y + 1.45], [91.7, y + 1.56], [92.0, y + 1.64], [92.3, y + 1.56]], LIT, 0.018);
    disc(c, 92, y + 1.67, 0.04, "#c9a24f");
  });
}

export function drawShipsBell(ctx, swing) {
  ctx.save();
  ctx.translate(92, UPPER + 1.42);
  ctx.rotate(swing);
  stroke(ctx, [[0, -0.1], [swing * 0.5, -0.46]], "#2a2014", 0.03);
  disc(ctx, swing * 0.5, -0.46, 0.035, "#2a2014");
  shape(ctx, [[-0.05, 0], [0.05, 0], [0.12, -0.05], [0.15, -0.26], [0.23, -0.4], [-0.23, -0.4], [-0.15, -0.26], [-0.12, -0.05]], rounded(ctx, -0.23, 0.23, BRONZE));
  stroke(ctx, [[-0.2, -0.36], [0.2, -0.36]], "rgba(70,46,12,0.7)", 0.014);
  stroke(ctx, [[-0.13, -0.1], [0.13, -0.1]], "rgba(70,46,12,0.5)", 0.01);
  ctx.restore();
}

export function paintedAnchor(ctx, x, y) {
  return piece(ctx, "anchor", x - 0.7, y - 1.5, x + 0.6, y + 0.45, (c) => {
    for (const [r, colour] of [[0.3, "#565d5f"], [0.21, "#0b0c0d"]]) disc(c, x, y + 0.1, r, colour);
    for (let i = 0; i < 8; i += 1) rivet(c, x + Math.cos((i * TAU) / 8) * 0.255, y + 0.1 + Math.sin((i * TAU) / 8) * 0.255, 0.018);
    // Stockless anchor hove right up, flukes against the plating
    box(c, x - 0.07, y - 1.15, x + 0.07, y + 0.08, rounded(c, x - 0.07, x + 0.07, STEEL));
    shape(c, [[x - 0.38, y - 1.3], [x + 0.38, y - 1.3], [x + 0.3, y - 1.02], [x - 0.3, y - 1.02]], "#4a5053");
    for (const s of [-1, 1]) {
      shape(c, [[x + s * 0.24, y - 1.28], [x + s * 0.46, y - 1.24], [x + s * 0.42, y - 0.42], [x + s * 0.24, y - 0.9]], "#5e6567");
      stroke(c, [[x + s * 0.25, y - 0.92], [x + s * 0.42, y - 0.44]], "rgba(235,238,225,0.4)", 0.018);
    }
    box(c, x - 0.38, y - 1.05, x + 0.38, y - 1.03, LIT);
    weep(c, x, y - 0.2, 1.1, 0.35, 0.5);
  });
}

// ───────────────────────────── on the bridge roof, and the lights ─────────────────────────────
export function paintedBridgeTop(ctx) {
  const y = BRIDGE_ROOF + 0.18;
  return piece(ctx, "standard-compass", 56, y, 57, y + 1.5, (c) => {
    shape(c, [[56.24, y], [56.66, y], [56.59, y + 0.86], [56.31, y + 0.86]], "#4a2414");
    plank(c, 56.32, y + 0.06, 56.58, y + 0.86, TEAK, 910, false);
    box(c, 56.27, y + 0.84, 56.63, y + 0.91, "#c9a24f");
    for (const x of [56.17, 56.73]) disc(c, x, y + 0.86, 0.085, "#2f3a44");
    for (const x of [56.15, 56.71]) disc(c, x, y + 0.885, 0.03, "rgba(235,238,225,0.4)");
    c.beginPath();
    c.ellipse(56.45, y + 0.91, 0.2, 0.26, 0, 0, Math.PI);
    c.fillStyle = rounded(c, 56.25, 56.65, BRONZE);
    c.fill();
    box(c, 56.38, y + 0.94, 56.52, y + 1.05, "#10181c");
  });
}

// Their lenses shine in the light mask at these very spots
export function paintedLights(ctx) {
  const a = piece(ctx, "sidelight", 59.95, 8.75, 60.6, 9.5, (c) => {
    box(c, 60.0, 8.85, 60.5, 9.35, "#15302a");
    box(c, 60.0, 9.33, 60.56, 9.38, "#3f5048");
    box(c, 60.09, 8.92, 60.41, 9.28, "#8f7136");
    box(c, 60.12, 8.95, 60.38, 9.25, "#2a8a4a");
    for (let i = 0; i < 6; i += 1) box(c, 60.12, 8.96 + i * 0.05, 60.38, 8.975 + i * 0.05, "rgba(210,255,220,0.35)");
  });
  const y = UPPER + 1.05;
  const b = piece(ctx, "sternlight", 0.8, y - 0.1, 1.35, y + 0.5, (c) => {
    box(c, 0.9, y, 1.25, y + 0.3, "#8f7136");
    shape(c, [[0.88, y + 0.3], [1.27, y + 0.3], [1.14, y + 0.42], [1.01, y + 0.42]], "#c9a24f");
    box(c, 0.95, y + 0.05, 1.2, y + 0.25, "#efe8cc");
    for (let i = 0; i < 4; i += 1) box(c, 0.95, y + 0.06 + i * 0.05, 1.2, y + 0.07 + i * 0.05, "rgba(110,90,50,0.4)");
  });
  return a && b;
}

// ───────────────────────────── the deck gun ─────────────────────────────
export function drawDeckGun(ctx, x, y, recoil) {
  ctx.save();
  ctx.translate(x, y);
  // Pedestal bolted to the deck
  shape(ctx, [[-0.5, 0], [0.5, 0], [0.46, 0.08], [0.24, 0.14], [0.18, 0.82], [-0.18, 0.82], [-0.24, 0.14], [-0.46, 0.08]], rounded(ctx, -0.45, 0.45, STEEL));
  for (const bx of [-0.4, -0.3, 0.3, 0.4]) disc(ctx, bx, 0.09, 0.025, "#8b9294");
  shape(ctx, [[-0.34, 0.8], [0.34, 0.8], [0.26, 1.22], [-0.26, 1.22]], "#3d464a");
  // Barrel, sliding back in its cradle when she fires
  const back = -recoil * 0.4;
  box(ctx, -0.55, 0.92, 1.1, 1.04, rounded(ctx, 0.92, 1.04, STEEL, true));
  box(ctx, -0.85 + back, 1.04, -0.3 + back, 1.34, rounded(ctx, 1.04, 1.34, STEEL, true));
  shape(ctx, [[-0.3 + back, 1.06], [1.3 + back, 1.08], [3.1 + back, 1.12], [3.1 + back, 1.25], [1.3 + back, 1.3], [-0.3 + back, 1.32]], rounded(ctx, 1.06, 1.32, STEEL, true));
  for (const bx of [0.95, 1.3]) box(ctx, bx + back, 1.06, bx + 0.05 + back, 1.32, "#2c3133");
  box(ctx, 3.0 + back, 1.095, 3.12 + back, 1.275, "#565d5f");
  box(ctx, 3.11 + back, 1.14, 3.125 + back, 1.23, "#08090a");
  stroke(ctx, [[-0.86 + back, 1.18], [-1.0 + back, 1.06]], "#c9a24f", 0.04);
  // Gunlayer's wheel and sight
  ctx.beginPath();
  ctx.arc(-0.12, 0.98, 0.17, 0, TAU);
  ctx.strokeStyle = "#c9a24f";
  ctx.lineWidth = 0.028;
  ctx.stroke();
  for (let i = 0; i < 4; i += 1) stroke(ctx, [[-0.12, 0.98], [-0.12 + Math.cos(i * 1.571 + 0.5) * 0.17, 0.98 + Math.sin(i * 1.571 + 0.5) * 0.17]], "#a98440", 0.016);
  stroke(ctx, [[0.0, 1.33], [0.0, 1.48], [0.34, 1.48]], "#8f7136", 0.035);
  // Shield, riveted, with the sighting slot
  shape(ctx, [[0.4, 0.62], [0.52, 1.92], [0.72, 1.92], [0.7, 0.62]], rounded(ctx, 0.4, 0.74, STEEL));
  stroke(ctx, [[0.41, 0.64], [0.53, 1.91], [0.71, 1.91]], "rgba(235,238,225,0.4)", 0.018);
  box(ctx, 0.5, 1.45, 0.71, 1.52, "#0d0f10");
  for (let i = 0; i < 6; i += 1) disc(ctx, 0.62, 0.72 + i * 0.22, 0.02, "#a9afb0");
  ctx.restore();
}

// ───────────────────────────── the funnel ─────────────────────────────
export function paintedFunnel(ctx, top, rake) {
  const y = UPPER;
  return piece(ctx, "funnel", 43.8, y, 48.9, top + 0.15, (c, t) => {
    const lean = rake / (top - y);
    c.save();
    c.transform(1, 0, lean, 1, -lean * y, 0); // painted upright, then raked aft
    const [x0, x1] = [44.9, 48.5];
    c.fillStyle = tile(c, t.enamel, 2.6);
    c.fillRect(x0, y, x1 - x0, top - y);
    c.save();
    c.globalCompositeOperation = "multiply";
    box(c, x0, y, x1, 12.7, "#c69a56");
    box(c, x0, 12.6, x1, 13.2, "#8a2820");
    box(c, x0, 13.2, x1, top, "#34302e");
    c.restore();
    // Plates in rings
    for (let at = y + 0.02, row = 0; at < top - 0.2; at += 1.4, row += 1) {
      box(c, x0, at + 1.36, x1, at + 1.4, "rgba(0,0,0,0.42)");
      box(c, x0, at + 1.4, x1, at + 1.415, "rgba(255,245,215,0.3)");
      rivets(c, x0 + 0.06, at + 1.3, x1, at + 1.3, 0.13, 0.017);
      for (let x = x0 + 0.6 + (row % 2) * 0.6; x < x1; x += 1.2) {
        box(c, x, at, x + 0.018, at + 1.38, "rgba(0,0,0,0.32)");
        rivets(c, x + 0.06, at + 0.1, x + 0.06, at + 1.25, 0.14, 0.014);
        if (hash(row, Math.round(x)) > 0.45) weep(c, x, at + 1.3, 1.0, 0.1, 0.5);
      }
    }
    // Soot run down from the lip, salt and rust up from the deck
    box(c, x0, 11.2, x1, top, vertical(c, 11.2, top, [[0, "rgba(16,14,14,0)"], [1, "rgba(16,14,14,0.6)"]]));
    for (let i = 0; i < 16; i += 1) shape(c, [[x0 + i * 0.23, 13.3], [x0 + i * 0.23 + 0.16, 13.3], [x0 + i * 0.23 + 0.08, 12.4 - hash(i, 51) * 2.2]], "rgba(18,15,14,0.22)");
    box(c, x0, y, x1, y + 1.6, vertical(c, y, y + 1.6, [[0, "rgba(74,40,18,0.6)"], [1, "rgba(74,40,18,0)"]]));
    // It is round: the shadow goes on last
    const g = c.createLinearGradient(x0, 0, x1, 0);
    for (const [at, colour] of [[0, "rgba(0,0,0,0.45)"], [0.25, "rgba(255,244,214,0.14)"], [0.5, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.62)"]]) g.addColorStop(at, colour);
    box(c, x0, y, x1, top, g);
    for (const at of [9.4, 12.35, top - 0.1]) {
      box(c, x0 - 0.05, at, x1 + 0.05, at + 0.1, "#2c2a28");
      box(c, x0 - 0.05, at + 0.085, x1 + 0.05, at + 0.1, LIT);
    }
    // Rungs, and the steam pipe up to the whistle
    for (const dx of [0, 0.32]) stroke(c, [[45.35 + dx, y + 0.4], [45.35 + dx, top - 0.3]], "#4a4036", 0.03);
    for (let at = y + 0.6; at < top - 0.3; at += 0.3) stroke(c, [[45.35, at], [45.67, at]], "#5d5246", 0.028);
    bar(c, [[48.2, y + 0.3], [48.2, 13.25]], 0.08, "brass");
    for (let at = y + 1; at < 13; at += 1.7) box(c, 48.1, at, 48.3, at + 0.07, "#4a3a1c");
    box(c, 48.06, 13.25, 48.34, 13.75, rounded(c, 48.06, 48.34, BRONZE));
    box(c, 48.02, 13.42, 48.38, 13.47, "#3a2a10");
    disc(c, 48.2, 13.78, 0.09, "#cda654");
    // Bolted to its casing
    box(c, x0 - 0.12, y, x1 + 0.12, y + 0.22, "#3b3732");
    box(c, x0 - 0.12, y + 0.205, x1 + 0.12, y + 0.22, LIT);
    rivets(c, x0 - 0.02, y + 0.11, x1, y + 0.11, 0.22, 0.026);
    c.restore();
  });
}

// ───────────────────────────── masts ─────────────────────────────
const MAST = ["#2c241c", "#665440", "#8c7760"];

export function drawMast(ctx, mx) {
  shape(ctx, [[mx - 0.22, MAIN], [mx + 0.22, MAIN], [mx + 0.15, 16], [mx - 0.15, 16]], rounded(ctx, mx - 0.21, mx + 0.21, MAST));
  shape(ctx, [[mx - 0.09, 15.6], [mx + 0.09, 15.6], [mx + 0.045, 23.5], [mx - 0.045, 23.5]], rounded(ctx, mx - 0.09, mx + 0.09, MAST));
  disc(ctx, mx, 23.55, 0.09, "#a98440");
  for (const at of [5.2, 7.9, 10.6, 13.3, 15.4]) box(ctx, mx - 0.21, at, mx + 0.21, at + 0.12, "#23211f");
  // Shrouds and ratlines
  for (const s of [-1, 1]) {
    for (const foot of [1.3, 1.75, 2.2]) stroke(ctx, [[mx + s * 0.12, 15.7], [mx + s * foot, MAIN + 1.05]], "#2a2622", 0.03);
    for (let i = 1; i < 26; i += 1) {
      const u = i / 27;
      const y = MAIN + 1.05 + (15.7 - MAIN - 1.05) * u;
      stroke(ctx, [[mx + s * (0.12 + 1.18 * (1 - u)), y], [mx + s * (0.12 + 2.08 * (1 - u)), y]], "#3a332a", 0.018);
    }
  }
  // Crosstrees
  box(ctx, mx - 0.95, 15.75, mx + 0.95, 15.92, "#4a3826");
  box(ctx, mx - 0.95, 15.89, mx + 0.95, 15.92, "rgba(255,240,210,0.25)");
  for (const s of [-1, 1]) stroke(ctx, [[mx + s * 0.85, 15.9], [mx, 20.5]], "#2a2622", 0.022);
  // Derricks lowered into their crutches, with topping lift and purchase
  for (const s of [-1, 1]) {
    const heel = [mx + s * 0.3, MAIN + 1.4];
    const head = [mx + s * 6.5, MAIN + 2.6];
    stroke(ctx, [[head[0], MAIN], [head[0], head[1] - 0.05]], "#2c3133", 0.1);
    stroke(ctx, [[head[0] - 0.16, head[1] + 0.12], [head[0] - 0.08, head[1] - 0.1], [head[0] + 0.08, head[1] - 0.1], [head[0] + 0.16, head[1] + 0.12]], "#2c3133", 0.05);
    stroke(ctx, [heel, head], "#33261a", 0.18);
    stroke(ctx, [[heel[0], heel[1] + 0.02], [head[0], head[1] + 0.02]], "#7a5c3c", 0.12);
    stroke(ctx, [[heel[0], heel[1] + 0.045], [head[0], head[1] + 0.045]], "#a8855a", 0.035);
    for (const u of [0.04, 0.35, 0.65, 0.96]) disc(ctx, heel[0] + (head[0] - heel[0]) * u, heel[1] + (head[1] - heel[1]) * u, 0.095, "#23211f");
    stroke(ctx, [[mx, 15.8], [head[0], head[1] + 0.12]], "#2a2622", 0.03);
    stroke(ctx, [[mx, 14.9], [head[0] - s * 0.4, head[1] + 0.05]], "#2a2622", 0.02);
    for (const [bx, by] of [[mx + s * 0.25, 15.35], [head[0] - s * 0.12, head[1] + 0.34]]) {
      disc(ctx, bx, by, 0.11, "#4a3018");
      disc(ctx, bx, by, 0.04, "#a98440");
    }
  }
  box(ctx, mx + 0.15, 7.35, mx + 0.5, 7.42, "#26282b"); // masthead lamp bracket
}

// ───────────────────────────── rudder and screw ─────────────────────────────
export function paintedRudder(ctx) {
  return piece(ctx, "rudder", 0.7, -6.1, 3.0, MAIN, (c, t) => {
    box(c, 2.62, -1.0, 2.8, MAIN, rounded(c, 2.62, 2.8, STEEL));
    const blade = [[2.6, -1.0], [2.6, -5.9], [1.0, -5.6], [0.9, -1.6]];
    shape(c, blade, "#5f2219");
    c.save();
    c.beginPath();
    blade.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.clip();
    c.fillStyle = tile(c, t.iron, 2.2);
    c.fillRect(0.8, -6, 2, 5.2);
    box(c, 0.8, -6, 2.8, -0.9, "rgba(122,44,32,0.62)");
    for (const y of [-1.9, -2.9, -3.9, -4.9]) {
      box(c, 0.9, y - 0.07, 2.6, y + 0.07, "#4a1a13");
      box(c, 0.9, y + 0.052, 2.6, y + 0.07, LIT);
      rivets(c, 1.05, y, 2.5, y, 0.16, 0.02);
    }
    // Weed and barnacles towards the trailing edge
    for (let i = 0; i < 70; i += 1) disc(c, 0.95 + hash(i, 81) ** 2 * 1.5, -5.7 + hash(i, 82) * 3.8, 0.015 + hash(i, 83) * 0.03, i % 3 ? "rgba(70,92,60,0.6)" : "rgba(196,188,164,0.55)");
    c.restore();
    stroke(c, [...blade, blade[0]], "#2a0d08", 0.05);
    for (const y of [-1.4, -3.4, -5.4]) box(c, 2.48, y - 0.12, 2.86, y + 0.12, "#3b3f3f");
  });
}

// Four blades seen edge-on as they come round, the near ones last
export function drawScrew(ctx, x, y, crank) {
  box(ctx, x, y - 0.12, 8, y + 0.12, rounded(ctx, y - 0.12, y + 0.12, STEEL, true));
  const blades = [0, 1, 2, 3].map((i) => crank + (i * TAU) / 4).sort((a, b) => Math.sin(a) - Math.sin(b));
  for (const a of blades) {
    const span = Math.cos(a) * 1.75;
    const width = 0.18 + Math.abs(Math.sin(a)) * 0.35;
    ctx.beginPath();
    ctx.ellipse(x - 0.05, y + span / 2, width, Math.abs(span / 2) + 0.05, 0, 0, TAU);
    ctx.fillStyle = rounded(ctx, x - 0.05 - width, x - 0.05 + width, Math.sin(a) > 0 ? BRONZE : ["#33240e", "#6f5729", "#93763c"]);
    ctx.fill();
    ctx.strokeStyle = "rgba(40,26,8,0.7)";
    ctx.lineWidth = 0.025;
    ctx.stroke();
  }
  shape(ctx, [[x + 0.3, y - 0.27], [x + 0.3, y + 0.27], [x - 0.15, y + 0.27], [x - 0.48, y], [x - 0.15, y - 0.27]], rounded(ctx, y - 0.27, y + 0.27, BRONZE, true));
}
