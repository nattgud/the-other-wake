// What the night breaks, and what mends it, painted in detail: torn plating and its shoring,
// ripped hatch covers, drums adrift, timber, lamps and the hurricane lantern.
// Still things are painted once (see `piece` in fittings.js), in their own small coordinates.
// Without the textures the painted ones return false and scene.js draws the plain ones.
import { hash } from "../game/world.js";
import { BRONZE, rounded, STEEL } from "./deckgear.js";
import { bar, disc, LIT, piece, plank, shadowed, shape, stroke } from "./fittings.js";
import { box, glow, label, rivet, rivets, tile, vertical, weep } from "./metal.js";

const TAU = Math.PI * 2;
const PINE = [158, 116, 68];
const DEAL = [150, 116, 76];
const RED = ["#3a0f0b", "#7e261c", "#c4513e"];

// A piece painted around (0, 0) and set down at (x, y), turned by `angle`
function put(ctx, x, y, angle, ...args) {
  ctx.save();
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  const done = piece(ctx, ...args);
  ctx.restore();
  return done;
}

// ───────────────────────────── timber ─────────────────────────────
// A baulk of shoring timber with its sawn ends
function baulk(c, x0, y0, x1, y1, seed) {
  shadowed(c, 6, () => box(c, x0, y0, x1, y1, "#5e4426"));
  plank(c, x0, y0, x1, y1, PINE, seed);
  box(c, x0, y1 - 0.016, x1, y1, "rgba(255,240,205,0.4)");
  box(c, x0, y0, x1, y0 + 0.03, "rgba(20,10,3,0.45)");
  for (const [a, b] of [[x0, x0 + 0.035], [x1 - 0.035, x1]]) box(c, a, y0 + 0.008, b, y1 - 0.006, "#c9a26c");
  const knot = x0 + (x1 - x0) * (0.25 + hash(seed, 5) * 0.5);
  c.beginPath();
  c.ellipse(knot, (y0 + y1) / 2, 0.035, 0.016, 0, 0, TAU);
  c.fillStyle = "rgba(52,28,10,0.75)";
  c.fill();
}

export function paintedTimber(ctx, x, y, count) {
  for (let i = 0; i < count; i += 1) {
    const inset = (i % 3) * 0.04;
    const shift = (hash(i, 7) - 0.5) * 0.08;
    if (!put(ctx, x + shift, y + Math.floor(i / 3) * 0.16, 0, `baulk${i % 6}`, -1, -0.04, 1, 0.18, (c) => baulk(c, -0.9 + inset, 0, 0.9 - inset, 0.145, 700 + i))) return false;
  }
  return true;
}

// ───────────────────────────── the hull ─────────────────────────────
// A hole torn in the shell: plates curled inwards, bright where they parted, rust below
function hole(c, t, big, seed) {
  const n = big ? 16 : 11;
  const R = big ? 0.42 : 0.17;
  const at = (i, k) => {
    const a = (i / n) * TAU;
    const r = R * (0.72 + hash(seed, i % n) * 0.55) * k;
    return [Math.cos(a) * r * 1.3, Math.sin(a) * r];
  };
  const ring = (k) => Array.from({ length: n }, (_, i) => at(i, k));
  glow(c, 0, 0, R * 2.3, "rgba(0,0,0,0.75)");
  for (let i = 0; i < 4; i += 1) weep(c, (hash(seed, 30 + i) - 0.5) * R * 2.4, -R * 0.4, R * 1.4, 0.09, 0.85);
  shadowed(c, 8, () => shape(c, ring(1.24), "#4a3a30"));
  c.save();
  c.beginPath();
  for (const [x, y] of ring(1.24)) c.lineTo(x, y);
  c.closePath();
  c.clip();
  c.fillStyle = tile(c, t.rust, 1.1);
  c.fillRect(-2, -2, 4, 4);
  box(c, -2, -2, 2, 2, vertical(c, -R, R, [[0, "rgba(0,0,0,0.1)"], [1, "rgba(0,0,0,0.6)"]]));
  c.restore();
  // Curled tongues of plate, every other one bent further in
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [at(i, 1.22), at(i + 1, 1.22)];
    const tip = at(i + 0.5, i % 2 ? 0.7 : 0.88);
    shape(c, [a, b, tip], i % 3 ? "#5f4a3b" : "#3b302a");
    stroke(c, [a, tip], "rgba(226,214,196,0.4)", 0.01);
    stroke(c, [b, tip], "rgba(0,0,0,0.6)", 0.014);
  }
  const mouth = ring(0.92);
  shape(c, mouth, "#030607");
  stroke(c, [...mouth, mouth[0]], "rgba(214,150,96,0.55)", 0.012);
  // Rivets left standing round it, and the empty holes of those that went
  for (let i = 0; i < n; i += 1) {
    const a = ((i + 0.5) / n) * TAU;
    const [x, y] = [Math.cos(a) * R * 1.95, Math.sin(a) * R * 1.55];
    if (hash(seed, 60 + i) > 0.35) rivet(c, x, y, 0.024);
    else disc(c, x, y, 0.02, "#050607");
  }
}

export function paintedHole(ctx, breach, x, y, big) {
  const seed = breach.id % 6;
  const r = big ? 1.1 : 0.5;
  return put(ctx, x, y, 0, `hole${big ? "B" : "S"}${seed}`, -r, -r, r, r, (c, t) => hole(c, t, big, 640 + seed * 9));
}

// Water under pressure: a glassy body, a bright core, and the broken water running down it
export function drawJet(ctx, points, flow, time, seed) {
  const [[x0, y0], [cx, cy], [x1, y1]] = points;
  const run = () => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
  };
  const w = 0.05 + 0.07 * flow;
  ctx.setLineDash([]);
  for (const [colour, width] of [[`rgba(120,160,172,${0.14 + flow * 0.08})`, w * 1.9], [`rgba(178,210,218,${0.18 + flow * 0.14})`, w]]) {
    run();
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  run();
  ctx.setLineDash([0.16, 0.1, 0.05, 0.13]);
  ctx.lineDashOffset = -time * 4 - seed;
  ctx.strokeStyle = `rgba(238,248,250,${0.3 + 0.22 * flow})`;
  ctx.lineWidth = w * 0.42;
  ctx.stroke();
  ctx.setLineDash([]);
}

// Planks over the hole, a cross piece, then a strut wedged down to the deck
export function paintedShoring(ctx, x, y, floor, patch) {
  const board = (key, angle, half, seed) => put(ctx, x, y, angle, key, -half - 0.05, -0.14, half + 0.05, 0.14, (c) => {
    baulk(c, -half, -0.09, half, 0.09, seed);
    for (const s of [-1, 1]) for (const dy of [-0.04, 0.04]) disc(c, s * (half - 0.11), dy, 0.014, "#1e1c1a");
  });
  if (patch > 0.15 && !board("shore-across", 0, 0.58, 731)) return false;
  if (patch > 0.4) board("shore-up", Math.PI / 2, 0.5, 732);
  if (patch > 0.7) {
    const dy = y - floor;
    const length = Math.hypot(0.9, dy);
    put(ctx, x, y, Math.atan2(-dy, 0.9), `strut${dy.toFixed(2)}`, -0.06, -0.12, length + 0.06, 0.12, (c) => baulk(c, 0, -0.07, length, 0.07, 733));
    // The wedge driven in under its foot
    shape(ctx, [[x + 0.72, floor], [x + 1.12, floor], [x + 1.12, floor + 0.13]], "#b08a54");
    stroke(ctx, [[x + 0.72, floor + 0.004], [x + 1.12, floor + 0.13]], LIT, 0.014);
  }
  return true;
}

// ───────────────────────────── hatch covers ─────────────────────────────
// Where the tarpaulin has gone: split boards, and the black hold between them
export function paintedTornHatch(ctx, x0, x1, y) {
  box(ctx, x0, y - 0.34, x1, y, "#06080a");
  const n = Math.max(1, Math.round((x1 - x0) / 0.3));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i += 1) {
    const kept = 0.35 + hash(i, 81) * 0.65;
    if (kept < 0.52) continue;
    const x = x0 + i * w;
    if (!put(ctx, x, y - 0.34, 0, `hatchboard${i % 5}`, 0, 0, 0.4, 0.36, (c) => {
      plank(c, 0.01, 0, 0.27, 0.33, DEAL, 760 + i, false);
      box(c, 0.01, 0.315, 0.27, 0.33, LIT);
      box(c, 0.25, 0, 0.27, 0.33, "rgba(0,0,0,0.5)");
      if (i % 5 === 1) shape(c, [[0.03, 0.34], [0.07, 0.24], [0.1, 0.27], [0.14, 0.15], [0.17, 0.26], [0.22, 0.34]], "#06080a");
      if (i % 5 === 3) shape(c, [[0.17, 0.34], [0.2, 0.2], [0.23, 0.22], [0.28, 0.1], [0.28, 0.34]], "#06080a");
    })) return;
  }
}

// The loose end of the tarpaulin, flogging
export function drawTarpaulin(ctx, ex, y, reach, flap) {
  const tipX = ex - 1.0 - reach;
  const tipY = y + 0.3 + flap * 1.6;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(ex, y);
    ctx.quadraticCurveTo(ex - 0.5, y + 0.6 + flap, tipX, tipY);
    ctx.lineTo(tipX + 0.2, y + 0.1 + flap * 1.2);
    ctx.quadraticCurveTo(ex - 0.3, y + 0.25 + flap * 0.5, ex + 0.2, y);
    ctx.closePath();
  };
  outline();
  const g = ctx.createLinearGradient(ex, y, tipX, tipY);
  for (const [at, colour] of [[0, "#4a4d37"], [0.35, "#7c7e5c"], [0.6, "#53563d"], [0.85, "#8a8a66"], [1, "#5e6046"]]) g.addColorStop(at, colour);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  outline();
  ctx.clip();
  for (let i = 1; i < 5; i += 1) {
    const k = i / 5;
    stroke(ctx, [[ex - k, y + 0.9 + flap * 1.4 * k], [ex + 0.12 - k * 0.8, y + flap * k]], i % 2 ? "rgba(16,16,8,0.45)" : "rgba(240,236,200,0.28)", 0.035);
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(22,22,12,0.7)";
  ctx.lineWidth = 0.018;
  outline();
  ctx.stroke();
  // Hem, eyelets and a frayed lashing
  stroke(ctx, [[tipX, tipY], [tipX + 0.2, y + 0.1 + flap * 1.2]], "#9a9a76", 0.035);
  for (const k of [0.25, 0.75]) disc(ctx, tipX + 0.03 + 0.2 * k, tipY + (y + 0.1 + flap * 1.2 - tipY) * k, 0.016, "#1a1a12");
  stroke(ctx, [[tipX, tipY], [tipX - 0.16, tipY + flap * 0.4], [tipX - 0.3, tipY - 0.06 + flap * 0.7]], "#a08a5c", 0.022);
}

export const paintedBatten = (ctx, x, y, angle, i) => put(ctx, x, y, angle, `batten${i % 3}`, -0.4, -0.03, 0.4, 0.11, (c) => {
  plank(c, -0.35, 0, 0.35, 0.075, DEAL, 780 + i);
  box(c, -0.35, 0.062, 0.35, 0.075, LIT);
  shape(c, [[0.35, 0], [0.24, 0.075], [0.36, 0.08]], "#c9a26c");
  disc(c, -0.22, 0.038, 0.012, "#1e1c1a");
});

// ───────────────────────────── drums adrift ─────────────────────────────
export function paintedDrum(ctx, i) {
  const coat = i % 2 ? ["#2a1a10", "#6a4426", "#a8794c"] : ["#1b221c", "#465241", "#86937a"];
  return piece(ctx, `drum${i}`, -0.36, -0.48, 0.36, 0.48, (c, t) => {
    box(c, -0.3, -0.44, 0.3, 0.44, rounded(c, -0.3, 0.3, coat));
    c.save();
    c.globalAlpha = 0.4;
    c.fillStyle = tile(c, t.rust, 1.3, i * 0.4, 0);
    c.fillRect(-0.3, -0.44, 0.6, 0.88);
    c.restore();
    label(c, i % 2 ? "LAMP OIL" : "COLZA", 0, 0, 0.1, "rgba(232,222,190,0.8)");
    for (let k = 0; k < 3; k += 1) weep(c, -0.2 + hash(i, k) * 0.42, 0.4 - hash(i, k + 5) * 0.3, 0.25, 0.05, 0.8);
    // Rolling hoops, and the rims
    for (const y of [-0.44, -0.18, 0.13, 0.39]) {
      box(c, -0.32, y, 0.32, y + 0.055, rounded(c, -0.32, 0.32, coat));
      box(c, -0.32, y + 0.042, 0.32, y + 0.055, LIT);
      box(c, -0.3, y - 0.022, 0.3, y, "rgba(0,0,0,0.45)");
    }
    box(c, -0.3, -0.44, 0.3, 0.44, rounded(c, -0.3, 0.3, ["rgba(0,0,0,0.5)", "rgba(0,0,0,0)", "rgba(255,244,214,0.12)"]));
    box(c, 0.08, 0.445, 0.16, 0.475, "#a98440");
  });
}

// The stump the ventilator cowl was torn from
export const paintedVentStump = (ctx, x, y) => put(ctx, x, y, 0, "vent-stump", -0.45, 0, 0.45, 0.62, (c) => {
  shape(c, [[-0.35, 0], [-0.33, 0.5], [-0.2, 0.42], [-0.08, 0.56], [0.06, 0.44], [0.2, 0.52], [0.33, 0.4], [0.35, 0]], rounded(c, -0.35, 0.35, ["#5a5446", "#a19985", "#d2cbb7"]));
  stroke(c, [[-0.33, 0.5], [-0.2, 0.42], [-0.08, 0.56], [0.06, 0.44], [0.2, 0.52], [0.33, 0.4]], "#5a2c18", 0.03);
  box(c, -0.42, 0, 0.42, 0.08, "#3a3f40");
  box(c, -0.42, 0.066, 0.42, 0.08, LIT);
  rivets(c, -0.36, 0.13, 0.36, 0.13, 0.12, 0.016);
  for (const at of [-0.2, 0.1]) weep(c, at, 0.45, 0.3, 0.07, 0.8);
});

// ───────────────────────────── lamps ─────────────────────────────
// A masthead lantern: a black iron case with a brass cap and a ribbed lens
export const paintedMastLamp = (ctx, x, y) => put(ctx, x, y, 0, "mast-lamp", -0.08, -0.14, 0.42, 0.52, (c) => {
  box(c, -0.06, 0.1, 0.05, 0.16, "#2a2e30");
  shape(c, [[0.02, 0.32], [0.28, 0.32], [0.2, 0.42], [0.1, 0.42]], rounded(c, 0.02, 0.28, BRONZE));
  disc(c, 0.15, 0.44, 0.03, "#a98440");
  box(c, 0, -0.05, 0.3, 0.33, rounded(c, 0, 0.3, STEEL));
  box(c, 0.045, 0, 0.255, 0.285, "#171a1b");
  box(c, 0.06, 0.02, 0.24, 0.28, "#f6ecd0");
  for (let k = 0; k < 6; k += 1) box(c, 0.06, 0.035 + k * 0.043, 0.24, 0.045 + k * 0.043, "rgba(150,110,50,0.45)");
  for (const at of [0.055, 0.145, 0.235]) box(c, at, 0, at + 0.012, 0.285, "#23282a");
  box(c, -0.01, -0.09, 0.31, -0.045, rounded(c, -0.01, 0.31, BRONZE));
});

// An enamelled shade on its flex, drawn hanging from (0, 0)
export function paintedShade(ctx, x, y, warm, lit) {
  const enamel = warm ? ["#16281c", "#3d6246", "#86a88a"] : ["#22282a", "#5c6664", "#a5aca6"];
  ctx.fillStyle = lit ? "#fff2d0" : "#4a4740";
  ctx.beginPath();
  ctx.arc(x, y - 0.42, 0.07, 0, TAU);
  ctx.fill();
  if (!lit) stroke(ctx, [[x - 0.03, y - 0.46], [x, y - 0.4], [x + 0.03, y - 0.45]], "#15130f", 0.008); // burnt out
  return put(ctx, x, y, 0, `shade${warm ? "W" : "C"}`, -0.22, -0.42, 0.22, -0.18, (c) => {
    box(c, -0.035, -0.29, 0.035, -0.22, rounded(c, -0.035, 0.035, BRONZE));
    c.beginPath();
    c.moveTo(-0.17, -0.38);
    c.quadraticCurveTo(-0.13, -0.29, -0.045, -0.27);
    c.lineTo(0.045, -0.27);
    c.quadraticCurveTo(0.13, -0.29, 0.17, -0.38);
    c.closePath();
    c.fillStyle = rounded(c, -0.17, 0.17, enamel);
    c.fill();
    box(c, -0.18, -0.392, 0.18, -0.374, "#e2dcc6");
    box(c, -0.18, -0.396, 0.18, -0.388, "rgba(0,0,0,0.5)");
  });
}

// The hurricane lantern, hung from (0, 0) in its own coordinates
export function paintedLantern(ctx, time, lit) {
  if (!piece(ctx, "lantern-back", -0.14, -0.36, 0.14, 0.02, (c) => {
    // Side tubes that feed the flame, then the tank and the cap
    for (const s of [-1, 1]) {
      stroke(c, [[s * 0.075, -0.3], [s * 0.107, -0.26], [s * 0.107, -0.14], [s * 0.05, -0.095]], "#2c0b08", 0.026);
      stroke(c, [[s * 0.075, -0.3], [s * 0.107, -0.26], [s * 0.107, -0.14], [s * 0.05, -0.095]], "#a23a2b", 0.016);
      stroke(c, [[s * 0.103, -0.25], [s * 0.103, -0.15]], "rgba(255,214,190,0.5)", 0.005);
    }
    shape(c, [[-0.095, -0.335], [0.095, -0.335], [0.1, -0.29], [0.05, -0.262], [-0.05, -0.262], [-0.1, -0.29]], rounded(c, -0.1, 0.1, RED));
    box(c, -0.1, -0.3, 0.1, -0.292, "rgba(255,220,200,0.4)");
    disc(c, 0.062, -0.283, 0.014, "#c9a24f");
    box(c, -0.04, -0.268, 0.04, -0.25, rounded(c, -0.04, 0.04, BRONZE));
    shape(c, [[-0.06, -0.118], [0.06, -0.118], [0.042, -0.085], [0.03, -0.055], [-0.03, -0.055], [-0.042, -0.085]], rounded(c, -0.06, 0.06, RED));
    box(c, -0.045, -0.088, 0.045, -0.08, "#2c0b08");
    bar(c, [[-0.075, -0.11], [-0.07, -0.05], [-0.03, -0.012], [0.03, -0.012], [0.07, -0.05], [0.075, -0.11]], 0.01, "iron");
  })) return false;
  ctx.beginPath();
  ctx.ellipse(0, -0.185, 0.066, 0.07, 0, 0, TAU);
  if (lit) {
    const g = ctx.createRadialGradient(0, -0.2, 0.005, 0, -0.19, 0.075);
    g.addColorStop(0, "#fffbe6");
    g.addColorStop(0.5, "#ffdf94");
    g.addColorStop(1, "#d8923c");
    ctx.fillStyle = g;
  } else ctx.fillStyle = "#4a4a44";
  ctx.fill();
  if (lit) {
    ctx.beginPath();
    ctx.ellipse(0, -0.2, 0.016, 0.034 + Math.sin(time * 17) * 0.004 + Math.sin(time * 5.3) * 0.003, 0, 0, TAU);
    ctx.fillStyle = "#fffdf2";
    ctx.fill();
  }
  // The wire guard over the glass
  for (const [a, b] of [[[-0.064, -0.165], [0.064, -0.205]], [[-0.064, -0.205], [0.064, -0.165]]]) stroke(ctx, [a, b], "rgba(70,24,16,0.75)", 0.006);
  return true;
}

// ───────────────────────────── carried about ─────────────────────────────
export const paintedPlank = (ctx) => put(ctx, 0.2, 1.12, Math.PI / 2, "carried-timber", -0.72, -0.09, 0.72, 0.09, (c) => baulk(c, -0.68, -0.055, 0.68, 0.055, 744));

export const paintedShell = (ctx) => piece(ctx, "carried-shell", 0.08, 0.92, 0.28, 1.62, (c) => {
  box(c, 0.12, 0.95, 0.24, 1.43, rounded(c, 0.12, 0.24, BRONZE));
  box(c, 0.11, 0.95, 0.25, 0.975, "#5d4720");
  c.beginPath();
  c.moveTo(0.122, 1.42);
  c.quadraticCurveTo(0.125, 1.53, 0.18, 1.6);
  c.quadraticCurveTo(0.235, 1.53, 0.238, 1.42);
  c.closePath();
  c.fillStyle = rounded(c, 0.12, 0.24, STEEL);
  c.fill();
  box(c, 0.12, 1.42, 0.24, 1.44, "#b4662c");
});

// Slung across the back, muzzle up
export const paintedRifle = (ctx) => put(ctx, -0.22, 0.85, Math.atan2(1.1, 0.32), "rifle", -0.04, -0.1, 1.2, 0.1, (c) => {
  box(c, 0.42, 0.004, 1.15, 0.028, "#23282b");
  box(c, 0.42, 0.02, 1.15, 0.027, "rgba(210,225,230,0.5)");
  box(c, 1.12, 0.026, 1.135, 0.05, "#23282b");
  shape(c, [[0, -0.06], [0, 0.045], [0.3, 0.02], [0.98, 0.012], [0.98, -0.022], [0.42, -0.03], [0.3, -0.024]], "#4a2a16");
  stroke(c, [[0.01, 0.038], [0.3, 0.014], [0.96, 0.006]], "rgba(230,170,110,0.45)", 0.008);
  box(c, -0.01, -0.062, 0.015, 0.047, "#a98440");
  box(c, 0.33, -0.012, 0.47, 0.03, "#3b4246");
  stroke(c, [[0.4, 0.02], [0.4, 0.055]], "#8b9294", 0.014);
  disc(c, 0.4, 0.058, 0.013, "#8b9294");
  for (const x of [0.62, 0.9]) box(c, x, -0.026, x + 0.018, 0.03, "#23282b");
});
