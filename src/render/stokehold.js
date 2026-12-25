// The stokehold, painted in detail: photographed metal (public/assets/CREDITS.md) under
// drawn plates, rivets, doors, pipes and soot. Everything that never moves is painted once
// into two canvases, so a frame costs two image draws plus the fire.
// Without the textures every function here returns false and scene.js draws the plain room.
import { FLOORS } from "../game/ship.js";
import { hash } from "../game/world.js";
import { S, box, flange, getSurfaces, glow, label, paintFloor, pipe, plating, rivet, rivets, sheet, tile, upright, vertical, weep } from "./metal.js";

const TAU = Math.PI * 2;
const X0 = 44;
const X1 = 54;
const Y0 = FLOORS.tank;
const Y1 = FLOORS.main;
export const FURNACE_X = [46.6, 49.0, 51.4];
const MOUTH = Y0 + 1.4;
const BOILER = { x0: 45.1, x1: 52.9, y0: Y0 + 0.4, y1: FLOORS.tween + 1.3, r: 1.2 };

let art; // undefined until tried, null when the textures are missing

function getArt() {
  if (art !== undefined) return art;
  const surfaces = getSurfaces();
  if (!surfaces) return (art = null);
  art = { wall: paintWall(surfaces), boiler: paintBoiler(surfaces), floor: paintFloor(surfaces, X0, X1, Y0) };
  return art;
}

// ───────────────────────────── the walls ─────────────────────────────
function paintWall(surfaces) {
  const { canvas, c } = sheet(X0, X1, Y0, Y1);
  plating(c, surfaces, surfaces.wall, X0, X1, Y0, Y1);
  // Lagged steam pipe and two bare ones along the boiler tops
  c.save();
  pipe(c, [[X0, 1.72], [X1, 1.72]], 0.24, "#b7ab92", "#6f6654");
  for (let x = X0 + 0.7; x < X1; x += 1.3) box(c, x, 1.6, x + 0.05, 1.84, "rgba(60,48,34,0.6)");
  pipe(c, [[X0, 2.12], [X1, 2.12]], 0.1, "#8d6a44", "#4e3621");
  pipe(c, [[X0, -1.38], [44.8, -1.38], [44.8, Y0 + 0.5]], 0.11, "#7c8076", "#3c403a");
  for (const y of [-2.1, -3.6]) flange(c, 44.8, y, 0.11, true);
  // The bilge valve on the aft pipe
  c.strokeStyle = "#8a3024";
  c.lineWidth = 0.04;
  c.beginPath();
  c.arc(44.8, -2.85, 0.15, 0, TAU);
  c.moveTo(44.65, -2.85);
  c.lineTo(44.95, -2.85);
  c.moveTo(44.8, -3.0);
  c.lineTo(44.8, -2.7);
  c.stroke();
  c.restore();
  // Coal dust: heaviest low down and by the bunker door
  box(c, X0, Y0, X1, Y0 + 1.6, vertical(c, Y0, Y0 + 1.6, [[0, "rgba(8,7,6,0.72)"], [1, "rgba(8,7,6,0)"]]));
  glow(c, 53.8, Y0 + 0.6, 2.4, "rgba(6,6,6,0.6)");
  for (const top of [Y1, FLOORS.tween]) box(c, X0, top - 0.7, X1, top, vertical(c, top - 0.7, top, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.6)"]]));
  // Deck beams
  for (const top of [Y1, FLOORS.tween]) {
    box(c, X0, top - 0.3, X1, top - 0.08, "#2c302c");
    box(c, X0, top - 0.11, X1, top - 0.08, "rgba(230,235,220,0.18)");
    rivets(c, X0 + 0.1, top - 0.2, X1, top - 0.2, 0.22, 0.02);
  }
  return canvas;
}

// ───────────────────────────── the boiler ─────────────────────────────
function shell(c, inset = 0) {
  const { x0, x1, y0, y1, r } = BOILER;
  c.beginPath();
  c.roundRect(x0 + inset, y0 + inset, x1 - x0 - inset * 2, y1 - y0 - inset * 2, r - inset * 0.8);
}

function paintBoiler(t) {
  const { canvas, c } = sheet(X0, X1, Y0, Y1);
  const { x0, x1, y0, y1 } = BOILER;
  const mid = (x0 + x1) / 2;
  // Its shadow on the wall behind
  c.save();
  c.shadowColor = "rgba(0,0,0,0.85)";
  c.shadowBlur = 45;
  c.shadowOffsetX = 14;
  c.shadowOffsetY = 12;
  shell(c);
  c.fillStyle = "#2a2623";
  c.fill();
  c.restore();

  c.save();
  shell(c);
  c.clip();
  c.fillStyle = tile(c, t.iron, 3.4, 0.6, 0.3);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  box(c, x0, y0, x1, y1, "rgba(34,27,23,0.42)");
  // Rounded away at the rim, lit a little from above
  const round = c.createRadialGradient(mid, -2, 1.2, mid, -2.2, 4.6);
  round.addColorStop(0, "rgba(255,235,210,0.12)");
  round.addColorStop(0.55, "rgba(0,0,0,0)");
  round.addColorStop(1, "rgba(0,0,0,0.6)");
  c.fillStyle = round;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Plate seams
  for (const x of [47.8, 50.2]) {
    box(c, x - 0.015, y0, x + 0.015, -2.5, "rgba(0,0,0,0.55)");
    box(c, x + 0.015, y0, x + 0.028, -2.5, "rgba(255,240,215,0.16)");
    for (const side of [-0.09, 0.09]) rivets(c, x + side, y0 + 0.3, x + side, -2.6, 0.16, 0.026);
  }
  box(c, x0, -2.52, x1, -2.49, "rgba(0,0,0,0.6)");
  box(c, x0, -2.49, x1, -2.475, "rgba(255,240,215,0.18)");
  for (const y of [-2.6, -2.4]) rivets(c, x0 + 0.2, y, x1 - 0.2, y, 0.16, 0.026);
  c.restore();

  // Rim: a turned flange with a double row of rivets
  shell(c, 0.06);
  c.strokeStyle = "#2a2522";
  c.lineWidth = 0.14;
  c.stroke();
  shell(c, 0.015);
  c.strokeStyle = "rgba(255,238,210,0.2)";
  c.lineWidth = 0.02;
  c.stroke();
  rimRivets(c, 0.06, 0.15);
  rimRivets(c, 0.2, 0.2);

  // Smokebox doors, one over each furnace
  for (const fx of FURNACE_X) smokebox(c, t, fx);
  // Stay nuts between them
  for (const x of [47.8, 50.2]) for (const y of [-2.05, -1.55, -0.6, -0.1]) rivet(c, x, y, 0.05);

  FURNACE_X.forEach((fx, i) => furnaceFront(c, t, fx, i + 1));

  // Rust running from the seam, soot climbing over it
  for (let i = 0; i < 22; i += 1) weep(c, x0 + 0.5 + hash(i, 11) * 6.8, -2.45 - hash(i, 12) * 0.2, 0.3 + hash(i, 13) * 0.9, 0.05 + hash(i, 14) * 0.08, 0.5);
  for (const fx of FURNACE_X) {
    c.save();
    shell(c);
    c.clip();
    c.translate(fx, MOUTH + 0.55);
    c.scale(0.55, 1);
    glow(c, 0, 0.1, 1.1, "rgba(5,4,4,0.6)");
    c.restore();
  }
  brassPlate(c, mid, 0.06);

  // The uptake to the funnel, and the stools she stands on
  c.fillStyle = tile(c, t.iron, 2.6);
  c.fillRect(45.6, y1, 2.6, FLOORS.main - y1);
  box(c, 45.6, y1, 48.2, FLOORS.main, "rgba(20,18,16,0.35)");
  box(c, 45.6, y1, 45.66, FLOORS.main, "rgba(255,240,215,0.16)");
  box(c, 47.9, y1, 48.2, FLOORS.main, "rgba(0,0,0,0.45)");
  rivets(c, 45.75, y1 + 0.12, 48.1, y1 + 0.12, 0.17, 0.024);
  rivets(c, 45.75, y1 + 1.4, 48.1, y1 + 1.4, 0.17, 0.024);
  for (const x of [45.9, 48.0, 50.4, 52.2]) {
    box(c, x - 0.28, Y0, x + 0.28, y0 + 0.08, "#23201d");
    box(c, x - 0.28, y0 - 0.04, x + 0.28, y0, "rgba(255,240,215,0.14)");
  }
  return canvas;
}

function rimRivets(c, inset, gap) {
  const { x0, x1, y0, y1, r } = BOILER;
  const ax0 = x0 + inset;
  const ax1 = x1 - inset;
  const ay0 = y0 + inset;
  const ay1 = y1 - inset;
  const rr = r - inset * 0.8;
  rivets(c, ax0 + rr, ay0, ax1 - rr, ay0, gap, 0.024);
  rivets(c, ax0 + rr, ay1, ax1 - rr, ay1, gap, 0.024);
  rivets(c, ax0, ay0 + rr, ax0, ay1 - rr, gap, 0.024);
  rivets(c, ax1, ay0 + rr, ax1, ay1 - rr, gap, 0.024);
  const n = Math.round((rr * Math.PI) / 2 / gap);
  for (const [cx, cy, from] of [[ax1 - rr, ay1 - rr, 0], [ax0 + rr, ay1 - rr, 1], [ax0 + rr, ay0 + rr, 2], [ax1 - rr, ay0 + rr, 3]]) {
    for (let i = 1; i < n; i += 1) {
      const a = ((from + i / n) * Math.PI) / 2;
      rivet(c, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.024);
    }
  }
}

function smokebox(c, t, fx) {
  const w = 0.82;
  const lo = -2.2;
  const hi = -0.3;
  c.save();
  c.shadowColor = "rgba(0,0,0,0.8)";
  c.shadowBlur = 14;
  c.shadowOffsetY = 6;
  c.beginPath();
  c.roundRect(fx - w, lo, w * 2, hi - lo, [0.1, 0.1, 0.45, 0.45]);
  c.fillStyle = "#38322d";
  c.fill();
  c.restore();
  c.save();
  c.clip();
  c.fillStyle = tile(c, t.iron, 2.1, fx, 1);
  c.globalAlpha = 0.6;
  c.fillRect(fx - w, lo, w * 2, hi - lo);
  c.globalAlpha = 1;
  box(c, fx - w, lo, fx + w, hi, vertical(c, lo, hi, [[0, "rgba(0,0,0,0.5)"], [0.7, "rgba(0,0,0,0.12)"], [1, "rgba(255,235,205,0.14)"]]));
  // Two leaves meeting in the middle
  box(c, fx - 0.012, lo, fx + 0.012, hi, "rgba(0,0,0,0.75)");
  box(c, fx + 0.012, lo, fx + 0.024, hi, "rgba(255,240,215,0.2)");
  c.restore();
  for (const side of [-1, 1]) {
    for (const y of [lo + 0.32, hi - 0.55]) {
      // Strap hinges
      box(c, Math.min(fx + side * w * 1.04, fx + side * 0.2), y - 0.045, Math.max(fx + side * w * 1.04, fx + side * 0.2), y + 0.045, "#241f1b");
      box(c, Math.min(fx + side * w * 1.04, fx + side * 0.2), y + 0.02, Math.max(fx + side * w * 1.04, fx + side * 0.2), y + 0.038, "rgba(255,240,215,0.2)");
      for (const at of [0.3, 0.55, 0.78]) rivet(c, fx + side * at, y, 0.022);
    }
  }
  // The latch bar, worn bright where hands have been
  box(c, fx - 0.2, -1.32, fx + 0.2, -1.24, "#4a423a");
  box(c, fx - 0.14, -1.27, fx + 0.14, -1.25, "rgba(240,225,200,0.5)");
}

function furnaceFront(c, t, fx, number) {
  // A cast ring bolted to the shell
  c.save();
  c.shadowColor = "rgba(0,0,0,0.9)";
  c.shadowBlur = 16;
  c.shadowOffsetY = 7;
  c.beginPath();
  c.arc(fx, MOUTH, 0.62, 0, TAU);
  c.fillStyle = "#2b2622";
  c.fill();
  c.restore();
  const ring = c.createLinearGradient(fx, MOUTH - 0.62, fx, MOUTH + 0.62);
  ring.addColorStop(0, "#1b1714");
  ring.addColorStop(1, "#5a5047");
  c.strokeStyle = ring;
  c.lineWidth = 0.13;
  c.beginPath();
  c.arc(fx, MOUTH, 0.55, 0, TAU);
  c.stroke();
  for (let i = 0; i < 16; i += 1) rivet(c, fx + Math.cos((i / 16) * TAU) * 0.55, MOUTH + Math.sin((i / 16) * TAU) * 0.55, 0.027);
  // The door, scorched red-brown by years of heat
  c.save();
  c.beginPath();
  c.arc(fx, MOUTH, 0.42, 0, TAU);
  c.clip();
  c.fillStyle = tile(c, t.rust, 1.3, fx, 0.4);
  c.fillRect(fx - 0.5, MOUTH - 0.5, 1, 1);
  glow(c, fx, MOUTH, 0.46, "rgba(20,8,4,0.25)", "rgba(6,4,3,0.85)");
  c.restore();
  c.strokeStyle = "rgba(255,230,195,0.22)";
  c.lineWidth = 0.018;
  c.beginPath();
  c.arc(fx, MOUTH, 0.41, 0.3, 2.8);
  c.stroke();
  for (const y of [-0.2, 0.2]) {
    box(c, fx - 0.6, MOUTH + y - 0.035, fx - 0.18, MOUTH + y + 0.035, "#1d1916");
    box(c, fx - 0.6, MOUTH + y + 0.012, fx - 0.18, MOUTH + y + 0.026, "rgba(255,240,215,0.22)");
  }
  box(c, fx + 0.3, MOUTH - 0.03, fx + 0.6, MOUTH + 0.03, "#6d6357");
  // Air slots, black until the fire is drawn through them
  for (const s of SLOTS) box(c, fx + s - 0.028, MOUTH - 0.15, fx + s + 0.028, MOUTH + 0.15, "#050303");
  // Ash pit
  c.beginPath();
  c.roundRect(fx - 0.34, Y0 + 0.62, 0.68, 0.2, 0.05);
  c.fillStyle = "#0a0706";
  c.fill();
  c.strokeStyle = "#4a423a";
  c.lineWidth = 0.03;
  c.stroke();
  // Frame for the fuel gauge, and the furnace number
  c.beginPath();
  c.roundRect(fx - 0.35, Y0 + 2.1, 0.7, 0.22, 0.03);
  c.fillStyle = "#1a1512";
  c.fill();
  c.strokeStyle = "#8f7136";
  c.lineWidth = 0.022;
  c.stroke();
  label(c, String(number), fx - 0.52, Y0 + 2.21, 0.22, "#d8c9a4");
}

const SLOTS = [-0.13, -0.03, 0.07, 0.17];

function brassPlate(c, x, y) {
  c.beginPath();
  c.roundRect(x - 0.55, y - 0.12, 1.1, 0.24, 0.03);
  c.fillStyle = vertical(c, y - 0.12, y + 0.12, [[0, "#6d5222"], [0.6, "#b18c42"], [1, "#d3b468"]]);
  c.fill();
  c.strokeStyle = "rgba(0,0,0,0.6)";
  c.lineWidth = 0.015;
  c.stroke();
  label(c, "S.S. MERROW", x, y, 0.12, "#3a2a10");
}

// ───────────────────────────── each frame ─────────────────────────────
// The back wall of the stokehold or of the boiler tops above it
export function drawStokeholdWall(ctx, room) {
  if (room.id !== "stokehold" && room.id !== "boiler-top") return false;
  const a = getArt();
  if (!a) return false;
  upright(ctx, a.wall, room.x0, room.y, room.x1, room.ceil, (Y1 - room.ceil) * S, (room.ceil - room.y) * S);
  return true;
}

export function drawStokeholdFloor(ctx) {
  const a = getArt();
  if (a) upright(ctx, a.floor, X0, Y0 - 0.22, X1, Y0);
}

function heat(time, fx, fuel) {
  return (0.78 + Math.sin(time * 13 + fx) * 0.1 + Math.sin(time * 7.3 + fx * 2) * 0.1) * Math.min(1, fuel * 1.6);
}

export function drawBoilerFront(ctx, time, systems) {
  const a = getArt();
  if (!a) return false;
  upright(ctx, a.boiler, X0, Y0, X1, Y1);
  FURNACE_X.forEach((fx, i) => {
    const fuel = systems.furnaces[i];
    const h = heat(time, fx, fuel);
    // The iron round the door takes on some of the heat
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, fx, MOUTH, 0.75, `rgba(190,60,14,${h * 0.42})`, "rgba(120,30,0,0)");
    glow(ctx, fx, Y0 + 0.6, 0.8, `rgba(200,80,20,${h * 0.4})`, "rgba(120,30,0,0)");
    ctx.restore();
    fire(ctx, fx, h, time);
    box(ctx, fx - 0.3, Y0 + 2.15, fx - 0.3 + 0.6 * fuel, Y0 + 2.27, fuel < 0.3 ? "#c8502a" : "#c9a24f");
  });
  return true;
}

// Fire behind the slots, embers raked in the ash pit
function fire(ctx, fx, h, time) {
  if (h < 0.02) return;
  SLOTS.forEach((s, i) => {
    const lick = 0.8 + Math.sin(time * 11 + i * 2 + fx) * 0.2;
    box(ctx, fx + s - 0.026, MOUTH - 0.148, fx + s + 0.026, MOUTH + 0.148, vertical(ctx, MOUTH - 0.15, MOUTH + 0.15,
      [[0, `rgba(255,214,120,${h})`], [0.55 * lick, `rgba(255,132,36,${h})`], [1, `rgba(150,34,8,${h * 0.8})`]]));
  });
  for (let i = 0; i < 9; i += 1) {
    const pulse = 0.55 + 0.45 * Math.sin(time * (1.3 + hash(i, 21)) + i * 2.1 + fx);
    ctx.fillStyle = `rgba(255,${90 + Math.round(pulse * 90)},30,${h * (0.45 + pulse * 0.55)})`;
    ctx.beginPath();
    ctx.ellipse(fx - 0.28 + i * 0.07, Y0 + 0.67 + hash(i, 22) * 0.035, 0.04, 0.026 + hash(i, 23) * 0.02, 0, 0, TAU);
    ctx.fill();
  }
}

function sparks(systems, time, each) {
  FURNACE_X.forEach((fx, i) => {
    const h = Math.min(1, systems.furnaces[i] * 1.6);
    for (let k = 0; k < 7 * h; k += 1) {
      const life = 1.4 + hash(k, i + 31) * 1.6;
      const t = (time + hash(k, i + 41) * 9) / life;
      const turn = Math.floor(t);
      const u = t - turn;
      const x = fx + (hash(turn, k + 51) - 0.5) * 0.6 + Math.sin(u * 5 + k) * 0.12;
      each(x, Y0 + 0.7 + u * (0.7 + hash(turn, k + 61) * 0.9), (1 - u) * (u < 0.1 ? u * 10 : 1));
    }
  });
}

// The gauge glass, and the safety valve's pipe with the lever a man can reach
export function drawBoilerFittings(ctx, time, systems, shake) {
  const [x, lo, hi] = [52.36, FLOORS.tween - 0.95, FLOORS.tween + 0.15];
  box(ctx, x - 0.12, lo - 0.04, x + 0.12, hi + 0.04, "#1d1a17");
  box(ctx, x - 0.045, lo, x + 0.045, hi, "#5d6e70");
  const level = lo + (hi - lo) * (0.56 + Math.sin(time * 1.1) * 0.02);
  box(ctx, x - 0.045, lo, x + 0.045, level, "#28484c");
  box(ctx, x - 0.045, level - 0.012, x + 0.045, level, "#a9c4c0");
  box(ctx, x - 0.03, lo, x - 0.014, hi, "rgba(255,255,255,0.35)");
  for (const y of [lo, hi]) {
    box(ctx, x - 0.09, y - 0.05, x + 0.09, y + 0.05, vertical(ctx, y - 0.05, y + 0.05, [[0, "#5a4018"], [0.6, "#d8ae58"], [1, "#8d6a2c"]]));
    rivet(ctx, x + 0.13, y, 0.028);
  }
  const px = 53.25;
  const pivot = Y0 + 1.5;
  pipe(ctx, [[px, FLOORS.tween + 1.1], [px, pivot]], 0.12, "#a5977f", "#3a342b");
  for (const y of [FLOORS.tween + 1.06, FLOORS.tween - 0.35, pivot + 0.2]) flange(ctx, px, y, 0.12, true);
  // A cast lever with a turned brass grip; it rattles and glows when the valve has stuck
  ctx.save();
  ctx.translate(px, pivot);
  ctx.rotate(Math.atan2(-0.35, 0.5 + shake));
  const iron = systems.valveStuck ? [[0, "#5a1c10"], [0.65, "#d8603a"], [1, "#8a3018"]] : [[0, "#1f2224"], [0.65, "#7d868a"], [1, "#3a4043"]];
  box(ctx, 0, -0.03, 0.4, 0.03, vertical(ctx, -0.03, 0.03, iron));
  box(ctx, 0.36, -0.042, 0.62, 0.042, vertical(ctx, -0.042, 0.042, [[0, "#5a4018"], [0.65, "#e0b862"], [1, "#8d6a2c"]]));
  for (const at of [0.4, 0.49, 0.58]) box(ctx, at, -0.042, at + 0.012, 0.042, "rgba(40,25,8,0.55)");
  ctx.beginPath();
  ctx.arc(0, 0, 0.1, 0, TAU);
  ctx.fillStyle = vertical(ctx, -0.1, 0.1, [[0, "#1f2224"], [1, "#6d7679"]]);
  ctx.fill();
  ctx.restore();
  rivet(ctx, px, pivot, 0.04);
}

export function drawSparks(ctx, time, systems) {
  if (!getArt()) return;
  sparks(systems, time, (x, y, a) => box(ctx, x - 0.011, y - 0.011, x + 0.011, y + 0.011, `rgba(255,170,70,${a})`));
}

// What shines by its own light. Returns false when the plain boiler is in use.
export function drawStokeholdMask(ctx, time, systems) {
  if (!getArt()) return false;
  FURNACE_X.forEach((fx, i) => {
    const h = Math.min(1, systems.furnaces[i] * 1.6);
    ctx.fillStyle = `rgba(0,255,0,${h})`;
    for (const s of SLOTS) ctx.fillRect(fx + s - 0.028, MOUTH - 0.15, 0.056, 0.3);
    ctx.fillRect(fx - 0.31, Y0 + 0.64, 0.62, 0.1);
    glow(ctx, fx, MOUTH, 0.6, `rgba(0,120,0,${h})`, "rgba(0,0,0,0)");
  });
  sparks(systems, time, (x, y, a) => box(ctx, x - 0.02, y - 0.02, x + 0.02, y + 0.02, `rgba(0,255,0,${a})`));
  return true;
}

// Coal on the plates by the bunker door, lump by lump, as big as the pile really is
export function drawCoalPile(ctx, amount) {
  if (!getArt()) return false;
  const pile = Math.min(1, amount / 40);
  if (pile <= 0.01) return true;
  const width = 0.6 + pile * 2.6;
  const height = 0.2 + pile * 0.95;
  const rows = 9;
  for (let row = rows; row >= 0; row -= 1) {
    const up = row / rows;
    const count = Math.ceil((1 - up * 0.75) * width * 7);
    for (let i = 0; i < count; i += 1) {
      const n = row * 71 + i;
      const along = (i + hash(n, 1) * 0.7) / count;
      const x = 54 - along * width * (1 - up * 0.8);
      const y = Y0 + 0.05 + up * height * (1 - along * 0.25) + (hash(n, 2) - 0.5) * 0.05;
      const r = 0.07 + hash(n, 3) * 0.075;
      const shade = 20 + Math.floor(hash(n, 4) * 26);
      ctx.beginPath();
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * TAU + hash(n, 5);
        const rr = r * (0.7 + hash(n, 6 + k) * 0.45);
        if (k) ctx.lineTo(x + Math.cos(a) * rr, Math.max(Y0, y + Math.sin(a) * rr));
        else ctx.moveTo(x + Math.cos(a) * rr, Math.max(Y0, y + Math.sin(a) * rr));
      }
      ctx.fillStyle = `rgb(${shade},${shade},${shade + 4})`;
      ctx.fill();
      // Here and there a broken face catches the light, each at its own angle
      if (hash(n, 13) > 0.45) continue;
      const tilt = hash(n, 14) * 2.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(tilt) * r * 0.7, y + Math.sin(tilt) * r * 0.7);
      ctx.lineTo(x + Math.cos(tilt + 0.8) * r * 0.6, y + Math.sin(tilt + 0.8) * r * 0.6);
      ctx.fillStyle = `rgba(150,160,178,${0.06 + hash(n, 12) * 0.2})`;
      ctx.fill();
    }
  }
  return true;
}
