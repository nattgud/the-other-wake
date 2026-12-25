// What every room shares: decks, bulkheads, doors, stairs and railings, painted in detail
// with the tools in metal.js. Each piece is painted once, the first time it comes into view.
// Without the textures every function here returns false and scene.js draws the plain ones.
import { FLOORS, ROOMS, roomAt } from "../game/ship.js";
import { hash } from "../game/world.js";
import { box, getSurfaces, pipe, rivet, rivets, sheet, tile, upright, vertical, weep } from "./metal.js";

const TAU = Math.PI * 2;
export const TEAK = [138, 98, 58];
export const MAHOGANY = [104, 52, 30];
const DEAL = [104, 84, 60];
export const LIT = "rgba(255,244,218,0.28)";
const painted = new Map();

export function piece(ctx, key, x0, y0, x1, y1, paint) {
  const t = getSurfaces();
  if (!t) return false;
  let canvas = painted.get(key);
  if (!canvas) {
    const made = sheet(x0, x1, y0, y1);
    paint(made.c, t);
    canvas = made.canvas;
    painted.set(key, canvas);
  }
  upright(ctx, canvas, x0, y0, x1, y1);
  return true;
}

const n10 = (v) => Math.round(v * 10) + 500;

// ───────────────────────────── timber and bars ─────────────────────────────
export function plank(c, x0, y0, x1, y1, colour, seed, along = true) {
  const k = 0.82 + hash(seed, 1) * 0.36;
  box(c, x0, y0, x1, y1, `rgb(${colour.map((v) => Math.round(v * k)).join(",")})`);
  const across = along ? y1 - y0 : x1 - x0;
  for (let i = 0, n = Math.max(2, Math.round(across / 0.022)); i < n; i += 1) {
    const at = hash(seed, 10 + i) * across;
    const dark = `rgba(24,11,4,${0.12 + hash(seed, 40 + i) * 0.25})`;
    if (along) box(c, x0 + hash(seed, 70 + i) * (x1 - x0) * 0.4, y0 + at, x1 - hash(seed, 90 + i) * (x1 - x0) * 0.4, y0 + at + 0.007, dark);
    else box(c, x0 + at, y0 + hash(seed, 70 + i) * (y1 - y0) * 0.3, x0 + at + 0.007, y1 - hash(seed, 90 + i) * (y1 - y0) * 0.3, dark);
  }
}

export function stroke(c, points, colour, width) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.stroke();
}

export function shape(c, points, fill) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

export function shadowed(c, blur, draw) {
  c.save();
  c.shadowColor = "rgba(0,0,0,0.7)";
  c.shadowBlur = blur;
  c.shadowOffsetX = blur * 0.5;
  c.shadowOffsetY = blur * 0.5;
  draw();
  c.restore();
}

const PAINTS = {
  white: { bar: "#d6cfbb", under: "#8b8473" },
  iron: { bar: "#80847c", under: "#40443f" },
  brass: { bar: "#cda654", under: "#6d5222" },
  teak: { bar: "#a3743f", under: "#5a3a1c" },
};

export function disc(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

export function bar(c, points, width, paint) {
  c.save();
  c.lineCap = "round";
  pipe(c, points, width, PAINTS[paint].bar, PAINTS[paint].under);
  c.restore();
}

// ───────────────────────────── railings ─────────────────────────────
// Stanchions with ball joints, a teak or iron top rail and two bars under it
function railing(c, x0, x1, y, { top, posts, gap, height }) {
  for (const level of [0.36, 0.68]) bar(c, [[x0, y + height * level], [x1, y + height * level]], 0.026, posts);
  const n = Math.max(1, Math.round((x1 - x0 - 0.2) / gap));
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + 0.1 + ((x1 - x0 - 0.2) * i) / n;
    bar(c, [[x, y + 0.02], [x, y + height]], 0.042, posts);
    for (const level of [0.36, 0.68]) rivet(c, x, y + height * level, 0.034);
    box(c, x - 0.07, y, x + 0.07, y + 0.035, PAINTS[posts].under);
  }
  bar(c, [[x0, y + height], [x1, y + height]], top === "teak" ? 0.07 : 0.05, top);
}

export function drawRailing(ctx, x0, x1, y) {
  return piece(ctx, `rail${x0},${y}`, x0 - 0.1, y - 0.05, x1 + 0.1, y + 1.15, (c) => railing(c, x0, x1, y, { top: "teak", posts: "white", gap: 1.3, height: 1.02 }));
}

// The plated bulwark along the well decks
export function drawBulwark(ctx, x0, x1) {
  const y = FLOORS.main;
  return piece(ctx, `bulwark${x0}`, x0, y, x1, y + 1.2, (c, t) => {
    c.fillStyle = tile(c, t.iron, 2.4, x0, 0);
    c.fillRect(x0, y, x1 - x0, 1.05);
    box(c, x0, y, x1, y + 1.05, vertical(c, y, y + 1.05, [[0, "rgba(10,12,14,0.72)"], [1, "rgba(10,12,14,0.4)"]]));
    for (let x = x0 + 0.6; x < x1; x += 1.2) {
      // Stays, bracketed to the deck
      shape(c, [[x - 0.03, y], [x + 0.2, y], [x + 0.05, y + 0.95], [x - 0.03, y + 0.95]], "#3b3f3f");
      stroke(c, [[x - 0.02, y], [x - 0.02, y + 0.95]], LIT, 0.014);
      rivets(c, x - 0.09, y + 0.1, x - 0.09, y + 0.9, 0.16, 0.016);
    }
    for (let x = x0 + 1; x < x1 - 1; x += 2.6) {
      box(c, x, y + 0.04, x + 0.8, y + 0.32, "#07090a");
      stroke(c, [[x, y + 0.04], [x, y + 0.32], [x + 0.8, y + 0.32], [x + 0.8, y + 0.04]], "#565a58", 0.025);
      stroke(c, [[x, y + 0.18], [x + 0.8, y + 0.18]], "#474b49", 0.022);
      weep(c, x + 0.15, y + 1, 0.6, 0.08, 0.5);
    }
    for (let x = x0, i = 0; x < x1; x += 2.75, i += 1) plank(c, x, y + 1.0, Math.min(x1, x + 2.73), y + 1.11, TEAK, i + n10(x0));
    box(c, x0, y + 1.09, x1, y + 1.11, LIT);
    box(c, x0, y + 0.97, x1, y + 1.0, "rgba(0,0,0,0.6)");
  });
}

// ───────────────────────────── decks ─────────────────────────────
const BARE = new Set(["hold", "bunker", "store", "forepeak", "tunnel", "steering", "casing"]);

export function drawDeck(ctx, room) {
  const { x0, x1, y } = room;
  if (room.kind === "engine-upper" || room.kind === "boiler-top") {
    return piece(ctx, `deck${room.id}`, x0, y - 0.24, x1, y + 1.1, (c) => {
      // Open grating on angle irons, with its handrail
      box(c, x0, y - 0.19, x1, y - 0.05, "rgba(6,7,7,0.6)");
      for (let x = x0; x < x1; x += 0.09) {
        box(c, x, y - 0.17, x + 0.03, y - 0.03, "#33373a");
        box(c, x, y - 0.17, x + 0.008, y - 0.03, "rgba(230,235,225,0.22)");
      }
      box(c, x0, y - 0.045, x1, y, "#5a5f5c");
      box(c, x0, y - 0.012, x1, y, "rgba(240,240,225,0.5)");
      box(c, x0, y - 0.22, x1, y - 0.165, "#3b403d");
      box(c, x0, y - 0.18, x1, y - 0.165, LIT);
      railing(c, x0, x1, y, { top: "iron", posts: "iron", gap: 1.6, height: 0.98 });
    });
  }
  return piece(ctx, `deck${room.id}`, x0, y - 0.24, x1, y, (c, t) => {
    // The plate and its beam, seen in section
    c.fillStyle = tile(c, t.iron, 1.8, x0, y);
    c.fillRect(x0, y - 0.24, x1 - x0, 0.24);
    box(c, x0, y - 0.24, x1, y, "rgba(20,22,23,0.6)");
    rivets(c, x0 + 0.1, y - 0.13, x1 - 0.05, y - 0.13, 0.3, 0.02);
    box(c, x0, y - 0.215, x1, y - 0.2, "rgba(235,238,225,0.13)");
    const wood = room.open ? TEAK : BARE.has(room.kind) ? DEAL : MAHOGANY;
    if (room.floor === "tank" || room.kind === "casing") {
      box(c, x0, y - 0.06, x1, y, "#4a4640");
      box(c, x0, y - 0.016, x1, y, "rgba(235,215,185,0.4)");
      for (let x = x0 + 1.25; x < x1; x += 1.25) box(c, x - 0.01, y - 0.06, x + 0.01, y, "rgba(0,0,0,0.7)");
    } else {
      for (let x = x0, i = 0; x < x1; i += 1) {
        const end = Math.min(x1, x + 1.6 + hash(i, n10(x0)) * 1.8);
        plank(c, x, y - 0.075, end, y, wood, i * 3 + n10(y));
        box(c, end - 0.014, y - 0.075, end, y, "#120c08");
        x = end;
      }
      box(c, x0, y - 0.014, x1, y, LIT);
    }
    box(c, x0, y - 0.095, x1, y - 0.072, "rgba(0,0,0,0.6)");
  });
}

// Deckhead over rooms with nothing above them
export function drawRoof(ctx, room) {
  const [x0, x1, y] = [room.x0 - 0.1, room.x1 + 0.1, room.ceil];
  return piece(ctx, `roof${room.id}`, x0, y, x1, y + 0.22, (c, t) => {
    c.fillStyle = tile(c, t.iron, 1.8, x0, y);
    c.fillRect(x0, y, x1 - x0, 0.15);
    box(c, x0, y, x1, y + 0.15, "rgba(20,22,23,0.55)");
    rivets(c, x0 + 0.1, y + 0.07, x1 - 0.05, y + 0.07, 0.24, 0.02);
    box(c, x0, y + 0.14, x1, y + 0.2, vertical(c, y + 0.14, y + 0.2, [[0, "#8b8473"], [1, "#ded7c4"]]));
  });
}

// ───────────────────────────── bulkheads and doors ─────────────────────────────
function plate(c, t, x, y0, y1) {
  c.fillStyle = tile(c, t.iron, 1.6, x, y0);
  c.fillRect(x - 0.08, y0, 0.16, y1 - y0);
  box(c, x - 0.08, y0, x + 0.08, y1, "rgba(24,27,28,0.55)");
  box(c, x - 0.08, y0, x - 0.055, y1, "rgba(235,238,225,0.2)");
  box(c, x + 0.04, y0, x + 0.08, y1, "rgba(0,0,0,0.4)");
  rivets(c, x, y0 + 0.14, x, y1 - 0.1, 0.2, 0.02);
}

// A bracket plate in the corner where bulkhead meets deckhead
function knee(c, x, y, side) {
  shape(c, [[x + side * 0.08, y], [x + side * 0.38, y], [x + side * 0.08, y - 0.38]], "#383d3c");
  stroke(c, [[x + side * 0.38, y], [x + side * 0.08, y - 0.38]], "rgba(235,238,225,0.22)", 0.016);
  rivets(c, x + side * 0.12, y - 0.07, x + side * 0.26, y - 0.07, 0.07, 0.014);
}

const isIron = (door) => door.floor === "tank" || door.floor === "tween" || door.x === 12 || door.x === 84;

export function drawBulkheadPainted(ctx, x, y0, y1, door, shut) {
  if (!door) {
    return piece(ctx, `bulk${x},${y0},${y1}`, x - 0.4, y0 - 0.2, x + 0.4, y1, (c, t) => {
      plate(c, t, x, y0 - 0.2, y1);
      for (const side of [-1, 1]) if (enclosed(x, side, y0)) knee(c, x, y1, side);
    });
  }
  const top = y0 + (door.watertight ? 1.75 : 1.95);
  const done = piece(ctx, `door${x},${y0},${y1}`, x - 0.55, y0, x + 0.55, y1, (c, t) => {
    plate(c, t, x, top, y1);
    if (door.watertight) watertightFrame(c, t, x, y0, top, y1);
    else {
      const side = enclosed(x, 1, y0) ? 1 : -1;
      if (isIron(door)) ironDoor(c, t, x, y0, top, side);
      else woodenDoor(c, x, y0, top, side);
    }
  });
  if (done && door.watertight) slidingDoor(ctx, x, y0, top, shut);
  return done;
}

function enclosed(x, side, y) {
  const room = ROOMS.find((r) => r.y === y && (side > 0 ? r.x0 : r.x1) === x);
  return Boolean(room && !room.open);
}

// The leaf stands half open into the room, so it is seen narrowed
const LEAF = 0.34;

function woodenDoor(c, x, y0, top, side) {
  box(c, x - 0.09, y0, x + 0.09, top, "rgba(8,5,3,0.4)");
  const a = x + side * 0.1;
  const b = x + side * (0.1 + LEAF);
  const [l, r] = [Math.min(a, b), Math.max(a, b)];
  shadowed(c, 12, () => box(c, l, y0 + 0.05, r, top - 0.04, "#4a2616"));
  plank(c, l, y0 + 0.05, r, top - 0.04, MAHOGANY, n10(x), false);
  for (const [lo, hi] of [[0.16, 0.78], [0.92, 1.12]]) {
    box(c, l + 0.06, y0 + lo, r - 0.06, y0 + hi, "rgba(0,0,0,0.42)");
    plank(c, l + 0.085, y0 + lo + 0.035, r - 0.075, y0 + hi - 0.02, MAHOGANY, n10(x) + 3, false);
    box(c, l + 0.085, y0 + lo + 0.03, r - 0.075, y0 + lo + 0.045, LIT);
  }
  // Frosted pane over the panels
  box(c, l + 0.055, y0 + 1.24, r - 0.055, top - 0.14, "#8f7136");
  box(c, l + 0.075, y0 + 1.26, r - 0.075, top - 0.16, "#7d8b86");
  shape(c, [[l + 0.075, y0 + 1.3], [l + 0.15, top - 0.16], [l + 0.2, top - 0.16], [l + 0.11, y0 + 1.26]], "rgba(255,255,255,0.25)");
  rivet(c, b - side * 0.045, y0 + 1.0, 0.035);
  // Frame, lintel and worn brass sill
  for (const s of [-1, 1]) {
    const e = x + s * 0.115;
    plank(c, e - 0.035, y0, e + 0.035, top, MAHOGANY, n10(x) + 9 + s, false);
    box(c, e - 0.035, y0, e - 0.022, top, LIT);
  }
  plank(c, x - 0.18, top - 0.03, x + 0.18, top + 0.09, MAHOGANY, n10(x) + 5);
  box(c, x - 0.18, top + 0.075, x + 0.18, top + 0.09, LIT);
  box(c, x - 0.15, y0, x + 0.15, y0 + 0.06, vertical(c, y0, y0 + 0.06, [[0, "#5d4720"], [1, "#d3b468"]]));
}

function ironDoor(c, t, x, y0, top, side) {
  box(c, x - 0.09, y0, x + 0.09, top, "rgba(4,5,5,0.45)");
  const a = x + side * 0.1;
  const b = x + side * (0.1 + LEAF);
  const [l, r] = [Math.min(a, b), Math.max(a, b)];
  shadowed(c, 12, () => box(c, l, y0 + 0.12, r, top - 0.05, "#363b39"));
  c.fillStyle = tile(c, t.casting, 1.5, x, y0);
  c.fillRect(l, y0 + 0.12, r - l, top - 0.17 - y0);
  box(c, l, y0 + 0.12, r, top - 0.05, vertical(c, y0, top, [[0, "rgba(0,0,0,0.5)"], [1, "rgba(0,0,0,0.12)"]]));
  rivets(c, l + 0.035, y0 + 0.17, l + 0.035, top - 0.1, 0.13, 0.014);
  rivets(c, r - 0.035, y0 + 0.17, r - 0.035, top - 0.1, 0.13, 0.014);
  // Stiffeners and the dogs that clamp it shut
  for (const y of [y0 + 0.5, y0 + 1.45]) {
    box(c, l, y, r, y + 0.07, "#474e4a");
    box(c, l, y + 0.055, r, y + 0.07, LIT);
    stroke(c, [[b, y + 0.17], [b - side * 0.13, y + 0.2]], "#a9ada4", 0.034);
  }
  weep(c, (l + r) / 2, y0 + 0.5, 0.35, 0.09, 0.6);
  for (const s of [-1, 1]) {
    const e = x + s * 0.115;
    box(c, e - 0.035, y0, e + 0.035, top, "#4c524f");
    box(c, e - 0.035, y0, e - 0.02, top, LIT);
    rivets(c, e + 0.006, y0 + 0.2, e + 0.006, top - 0.1, 0.21, 0.013);
  }
  box(c, x - 0.17, top - 0.04, x + 0.17, top + 0.06, "#4c524f");
  box(c, x - 0.17, top + 0.045, x + 0.17, top + 0.06, LIT);
  // A sill to step over, bright with boots
  box(c, x - 0.15, y0, x + 0.15, y0 + 0.12, "#40433f");
  box(c, x - 0.15, y0 + 0.095, x + 0.15, y0 + 0.12, "#a39c8a");
}

function watertightFrame(c, t, x, y0, top, y1) {
  // Slides for the door, up to the wheel and screw that drive it
  for (const s of [-1, 1]) {
    const e = x + s * 0.17;
    c.fillStyle = tile(c, t.casting, 1.5, e, y0);
    c.fillRect(e - 0.045, y0, 0.09, Math.min(y1, top + 1.8) - y0);
    box(c, e - 0.045, y0, e - 0.025, Math.min(y1, top + 1.8), LIT);
    rivets(c, e + 0.01, y0 + 0.1, e + 0.01, Math.min(y1, top + 1.8) - 0.05, 0.17, 0.018);
  }
  box(c, x - 0.24, top, x + 0.24, top + 0.08, "#565d59");
  box(c, x - 0.24, y0, x + 0.24, y0 + 0.1, "#40433f");
  box(c, x - 0.24, y0 + 0.08, x + 0.24, y0 + 0.1, "#a39c8a");
}

let slide = 0; // 0 open, 1 shut

function slidingDoor(ctx, x, y0, top, shut) {
  slide += ((shut ? 1 : 0) - slide) * 0.06;
  const drop = (1 - slide) * 1.7;
  const lo = y0 + 0.1 + drop;
  const hi = top - 0.02 + drop;
  box(ctx, x - 0.13, lo, x + 0.13, hi, "#6a716c");
  box(ctx, x - 0.13, lo, x - 0.09, hi, "rgba(240,242,230,0.3)");
  box(ctx, x + 0.06, lo, x + 0.13, hi, "rgba(0,0,0,0.35)");
  for (let i = 0; i < 4; i += 1) {
    const y = lo + ((hi - lo) * (i + 0.5)) / 4;
    box(ctx, x - 0.13, y - 0.035, x + 0.13, y + 0.035, "#4c524f");
    box(ctx, x - 0.13, y + 0.02, x + 0.13, y + 0.035, "rgba(240,242,230,0.25)");
  }
  // Red along the bottom edge, so it can be seen from across the room whether it is down
  box(ctx, x - 0.13, lo, x + 0.13, lo + 0.08, "#a03426");
}

// A closed cabin door in the wall behind, seen from the front
export function drawCabinDoor(ctx, x, y) {
  return piece(ctx, `cabin${x}`, x - 0.1, y, x + 0.95, y + 2.1, (c) => {
    shadowed(c, 10, () => box(c, x - 0.05, y, x + 0.9, y + 2.0, "#4a2616"));
    for (const e of [x - 0.05, x + 0.82]) plank(c, e, y, e + 0.08, y + 2.0, MAHOGANY, n10(e), false);
    plank(c, x - 0.08, y + 1.94, x + 0.93, y + 2.04, MAHOGANY, n10(x) + 1);
    plank(c, x + 0.04, y + 0.03, x + 0.81, y + 1.93, MAHOGANY, n10(x) + 2, false);
    for (const [lo, hi] of [[0.18, 0.82], [0.98, 1.5]]) for (const l of [x + 0.12, x + 0.46]) {
      box(c, l, y + lo, l + 0.27, y + hi, "rgba(0,0,0,0.42)");
      plank(c, l + 0.03, y + lo + 0.035, l + 0.25, y + hi - 0.025, MAHOGANY, n10(l) + 3, false);
      box(c, l + 0.03, y + lo + 0.03, l + 0.25, y + lo + 0.045, LIT);
    }
    box(c, x + 0.25, y + 1.6, x + 0.6, y + 1.75, "#8f7136");
    box(c, x + 0.27, y + 1.62, x + 0.58, y + 1.73, "#e6dfc9");
    rivet(c, x + 0.76, y + 0.94, 0.042);
  });
}

// ───────────────────────────── stairs ─────────────────────────────
export function drawStairs(ctx, connector) {
  const { bottom, top } = connector;
  const dir = Math.sign(top.x - bottom.x);
  const x0 = Math.min(bottom.x, top.x) - 0.7;
  const x1 = Math.max(bottom.x, top.x) + 0.7;
  // The opening in the deck above, no wider than the deck itself
  const over = ROOMS.filter((r) => r.y === top.y && r.x0 <= top.x + 0.01 && r.x1 >= top.x - 0.01);
  const hole = [
    Math.max(Math.min(top.x, top.x - dir * 1.2), Math.min(...over.map((r) => r.x0))),
    Math.min(Math.max(top.x, top.x - dir * 1.2), Math.max(...over.map((r) => r.x1))),
  ];
  return piece(ctx, `stairs${connector.id}`, x0 - 0.3, bottom.y - 0.05, x1 + 0.3, top.y + 1.15, (c, t) => {
    const open = roomAt(bottom.x, bottom.y)?.open;
    const style = connector.id === "officers-stairs" ? "saloon" : open ? "deck" : "works";
    const dx = top.x - bottom.x;
    const dy = top.y - bottom.y;
    const len = Math.hypot(dx, dy);
    // The way up through the deck
    box(c, hole[0], top.y - 0.23, hole[1], top.y, "rgba(5,5,6,0.9)");
    for (const e of hole) box(c, e - 0.025, top.y - 0.23, e + 0.025, top.y + 0.01, "#565b58");

    const stringer = (shift, fill, light) => {
      // A deep plank or channel lying under the line of the treads
      const nx = (-dy / len) * 0.1 * dir;
      const ny = (dx / len) * 0.1 * dir;
      const s = [0, shift];
      const a = [bottom.x + s[0], bottom.y + s[1]];
      const b = [top.x + s[0], top.y + s[1]];
      const quad = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]];
      c.save();
      c.beginPath();
      c.rect(x0 - 0.3, bottom.y, x1 - x0 + 0.6, dy);
      c.clip();
      shadowed(c, 10, () => shape(c, quad, "#26282a"));
      shape(c, quad, fill);
      stroke(c, [quad[0], quad[1]], light, 0.02);
      stroke(c, [quad[3], quad[2]], "rgba(0,0,0,0.5)", 0.022);
      c.restore();
    };
    const metal = tile(c, style === "deck" ? t.enamel : t.casting, 1.7, bottom.x, bottom.y);
    stringer(0.04, style === "saloon" ? "#3c1d10" : "#33383a", "rgba(255,244,218,0.12)");
    const steps = Math.round(dy / 0.22);
    for (let s = 1; s <= steps; s += 1) {
      const x = bottom.x + (dx * s) / steps;
      const y = bottom.y + (dy * s) / steps;
      const [l, r] = [x - 0.17, x + 0.13].map((v) => (dir > 0 ? v : 2 * x - v)).sort((p, q) => p - q);
      if (style === "works") {
        box(c, l, y - 0.045, r, y, "#5b5f5b");
        for (let k = l + 0.02; k < r - 0.02; k += 0.045) box(c, k, y - 0.02, k + 0.02, y - 0.004, "rgba(255,244,218,0.3)");
      } else plank(c, l, y - 0.055, r, y, style === "deck" ? TEAK : MAHOGANY, s + n10(bottom.x));
      box(c, l, y - 0.075, r, y - 0.045, "rgba(0,0,0,0.5)");
      const nose = dir > 0 ? l : r;
      box(c, nose - 0.018, y - 0.055, nose + 0.018, y + 0.004, style === "works" ? "#a8aa9f" : "#c9a24f");
    }
    stringer(-0.09, style === "saloon" ? "#6b3820" : metal, LIT);
    if (style !== "saloon") for (let s = 1; s < steps; s += 1) rivet(c, bottom.x + (dx * s) / steps, bottom.y + (dy * s) / steps - 0.09, 0.02);
    if (style === "works") for (let i = 0; i < 4; i += 1) weep(c, bottom.x + dx * (0.2 + i * 0.2), bottom.y + dy * (0.2 + i * 0.2) - 0.14, 0.22, 0.06, 0.5);

    // Handrail on its stanchions, turned down at both ends
    const post = style === "deck" ? "white" : style === "saloon" ? "brass" : "iron";
    const rail = style === "works" ? "iron" : "teak";
    for (const u of [0.02, 0.35, 0.67, 1]) {
      const x = bottom.x + dx * u;
      const y = bottom.y + dy * u;
      bar(c, [[x, y - 0.03], [x, y + 0.93]], 0.038, post);
      rivet(c, x, y + 0.5, 0.03);
    }
    bar(c, [[bottom.x, bottom.y + 0.5], [top.x, top.y + 0.5]], 0.026, post);
    bar(c, [[bottom.x - dir * 0.13, bottom.y + 0.8], [bottom.x - dir * 0.05, bottom.y + 0.93], [top.x, top.y + 0.95], [top.x + dir * 0.14, top.y + 0.95]], style === "works" ? 0.046 : 0.06, rail);
    c.beginPath();
    c.arc(top.x + dir * 0.14, top.y + 0.95, 0.045, 0, TAU);
    c.fillStyle = style === "works" ? "#80847c" : "#cda654";
    c.fill();
  });
}
