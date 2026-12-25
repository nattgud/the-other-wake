// The captain's cabin, the saloon and the wireless room (and, from crewrooms.js, the mess,
// the galley and the fo'c'sle), painted in detail with the tools in
// metal.js and joinery.js. Each is painted once; clocks and dials are drawn each frame.
// Without the textures drawQuarters returns false and scene.js draws the plain rooms.
import { FLOORS } from "../game/ship.js";
import { hash } from "../game/world.js";
import { bar, disc, LIT, MAHOGANY, plank, shadowed, shape, stroke, TEAK } from "./fittings.js";
import { CREW_ROOMS } from "./crewrooms.js";
import { chair, clockFace, clockHands, cloth, CREAM, drawer, face, panelling, scuttle, WOOD } from "./joinery.js";
import { LOWER_ROOMS } from "./lowerdecks.js";
import { box, getSurfaces, glow, label, rivet, sheet, upright, vertical } from "./metal.js";

const TAU = Math.PI * 2;
const UPPER = FLOORS.upper;
const MAIN = FLOORS.main;
const GLASS = { x: 54.2, y: UPPER + 1.62 }; // the captain's barometer
const SALOON_CLOCK = { x: 53.45, y: MAIN + 2.12 };
const METERS = [0, 1, 2].map((d) => ({ x: 41.8 + d * 0.38, y: UPPER + 1.42 }));

const ROOMS_PAINTED = {
  captain: { walls: WOOD, furnish: captain, live: captainLive },
  saloon: { walls: WOOD, furnish: saloon, live: (ctx, time, state) => clockHands(ctx, SALOON_CLOCK, state.clock) },
  radio: { walls: CREAM, furnish: wireless, live: wirelessLive },
  ...CREW_ROOMS,
  ...LOWER_ROOMS, // by kind: there are several holds and bunkers
};
const art = new Map();

export function drawQuarters(ctx, room, portholes, glassAt, time, state, conditions) {
  const plan = ROOMS_PAINTED[room.id] ?? ROOMS_PAINTED[room.kind];
  if (!plan || !getSurfaces()) return false;
  let canvas = art.get(room.id);
  if (!canvas) {
    const made = sheet(room.x0, room.x1, room.y, room.ceil);
    if (typeof plan.walls === "function") plan.walls(made.c, getSurfaces(), room);
    else panelling(made.c, room.x0, room.x1, room.y, room.ceil, plan.walls);
    plan.furnish(made.c, room.y, room, getSurfaces());
    for (const x of portholes) scuttle(made.c, x, room.y + 1.55);
    canvas = made.canvas;
    art.set(room.id, canvas);
  }
  const y = room.y + 1.55;
  for (const x of portholes) disc(ctx, x, y, 0.19, glassAt(y));
  upright(ctx, canvas, room.x0, room.y, room.x1, room.ceil);
  plan.live(ctx, time, state, conditions, room.y);
  return true;
}

// ───────────────────────────── captain's cabin ─────────────────────────────
function captain(c, y) {
  // Bunk built in over its drawers, with a leeboard to keep him in it
  shadowed(c, 14, () => box(c, 50.5, y, 52.4, y + 0.56, "#3a1c10"));
  plank(c, 50.5, y, 52.4, y + 0.56, MAHOGANY, 500);
  for (let i = 0; i < 3; i += 1) drawer(c, 50.56 + i * 0.61, y + 0.12, 51.13 + i * 0.61, y + 0.46, 501 + i);
  cloth(c, 50.55, y + 0.56, 52.35, y + 0.76, "#d9d2bd", 510);
  cloth(c, 51.05, y + 0.6, 52.35, y + 0.83, "#7a2c26", 511);
  box(c, 51.05, y + 0.7, 52.35, y + 0.73, "#c9a24f");
  c.beginPath();
  c.roundRect(50.57, y + 0.74, 0.46, 0.17, 0.07);
  c.fillStyle = "#e8e2d0";
  c.fill();
  box(c, 50.62, y + 0.76, 50.98, y + 0.785, "rgba(0,0,0,0.15)");
  plank(c, 50.5, y + 0.52, 52.4, y + 0.66, MAHOGANY, 520);
  box(c, 50.5, y + 0.645, 52.4, y + 0.66, LIT);
  for (const x of [50.46, 52.38]) plank(c, x, y, x + 0.07, y + 1.06, MAHOGANY, Math.round(x * 10), false);
  // His photograph over the bunk
  box(c, 51.72, y + 1.28, 51.98, y + 1.62, "#8f7136");
  box(c, 51.745, y + 1.305, 51.955, y + 1.595, "#c8b997");
  disc(c, 51.85, y + 1.49, 0.04, "#5c4a38");
  shape(c, [[51.77, y + 1.31], [51.93, y + 1.31], [51.9, y + 1.43], [51.8, y + 1.43]], "#5c4a38");
  // Her builder's painting: a steamer in a seaway
  shadowed(c, 12, () => box(c, 52.28, y + 1.24, 53.72, y + 2.06, "#5d4720"));
  box(c, 52.28, y + 1.24, 53.72, y + 2.06, vertical(c, y + 1.24, y + 2.06, [[0, "#6d5222"], [0.6, "#c39c4e"], [1, "#8f7136"]]));
  c.save();
  c.beginPath();
  c.rect(52.37, y + 1.33, 1.26, 0.64);
  c.clip();
  box(c, 52.37, y + 1.33, 53.63, y + 1.97, vertical(c, y + 1.5, y + 1.97, [[0, "#a9a68c"], [0.4, "#75838a"], [1, "#465663"]]));
  for (let i = 0; i < 9; i += 1) {
    c.beginPath();
    c.ellipse(52.4 + hash(i, 61) * 1.2, y + 1.78 + hash(i, 62) * 0.18, 0.12 + hash(i, 63) * 0.15, 0.025, 0.1, 0, TAU);
    c.fillStyle = "rgba(215,210,190,0.22)";
    c.fill();
  }
  shape(c, [[52.68, y + 1.6], [53.4, y + 1.63], [53.32, y + 1.49], [52.74, y + 1.49]], "#1d1c1c");
  box(c, 52.95, y + 1.61, 53.14, y + 1.68, "#cfc4a4");
  box(c, 53.0, y + 1.67, 53.06, y + 1.79, "#a8782c");
  for (const x of [52.8, 53.28]) stroke(c, [[x, y + 1.6], [x, y + 1.83]], "#2a221a", 0.012);
  shape(c, [[53.03, y + 1.79], [52.55, y + 1.9], [52.5, y + 1.83], [52.8, y + 1.8]], "rgba(40,38,36,0.55)");
  for (let i = 0; i < 12; i += 1) {
    const x = 52.36 + i * 0.11;
    const h = y + 1.46 + hash(i, 64) * 0.07;
    shape(c, [[x - 0.08, y + 1.33], [x + 0.03, h], [x + 0.14, y + 1.33]], i % 2 ? "#2f4a52" : "#3c5a60");
    stroke(c, [[x - 0.02, h - 0.03], [x + 0.03, h], [x + 0.06, h - 0.02]], "rgba(225,230,220,0.6)", 0.01);
  }
  c.restore();
  // Barometer on its wall plate
  plank(c, 54.08, y + 1.28, 54.32, y + 1.96, MAHOGANY, 530, false);
  face(c, GLASS.x, GLASS.y, 0.17);
  for (let i = 0; i <= 6; i += 1) {
    const a = Math.PI * (1.2 - i * 0.233);
    stroke(c, [[GLASS.x + Math.cos(a) * 0.1, GLASS.y + Math.sin(a) * 0.1], [GLASS.x + Math.cos(a) * 0.125, GLASS.y + Math.sin(a) * 0.125]], "#241c12", 0.01);
  }
  // Writing desk: the log lies open under a brass lamp
  shadowed(c, 14, () => box(c, 52.86, y + 0.7, 54.72, y + 0.8, "#3a1c10"));
  box(c, 53.5, y + 0.05, 54.1, y + 0.7, "rgba(0,0,0,0.5)");
  for (const x of [52.92, 54.1]) {
    plank(c, x, y, x + 0.56, y + 0.72, MAHOGANY, Math.round(x * 10));
    for (let i = 0; i < 3; i += 1) drawer(c, x + 0.04, y + 0.08 + i * 0.21, x + 0.52, y + 0.27 + i * 0.21, 540 + i);
  }
  plank(c, 52.84, y + 0.72, 54.74, y + 0.8, MAHOGANY, 550);
  box(c, 52.84, y + 0.785, 54.74, y + 0.8, LIT);
  shape(c, [[52.95, y + 0.8], [53.42, y + 0.8], [53.4, y + 0.85], [53.2, y + 0.825], [52.97, y + 0.85]], "#e6dfc9");
  box(c, 52.93, y + 0.795, 53.44, y + 0.81, "#2c3350");
  box(c, 53.56, y + 0.8, 53.66, y + 0.88, "#1b2430");
  stroke(c, [[53.62, y + 0.88], [53.72, y + 1.06]], "#d9d2bd", 0.014);
  box(c, 54.24, y + 0.8, 54.44, y + 0.83, "#8f7136");
  bar(c, [[54.34, y + 0.82], [54.34, y + 1.08]], 0.028, "brass");
  shape(c, [[54.16, y + 1.05], [54.52, y + 1.05], [54.42, y + 1.2], [54.26, y + 1.2]], "#2f6b4c");
  stroke(c, [[54.17, y + 1.055], [54.51, y + 1.055]], "#cda654", 0.016);
  chair(c, 53.8, y, -1);
  // The arms locker: iron-bound, padlocked
  shadowed(c, 12, () => box(c, 55.08, y, 55.52, y + 1.94, "#2a2f2c"));
  box(c, 55.08, y, 55.52, y + 1.94, vertical(c, y, y + 1.94, [[0, "#39413c"], [1, "#59655d"]]));
  box(c, 55.115, y + 0.06, 55.485, y + 1.88, "rgba(0,0,0,0.28)");
  for (const at of [0.3, 0.95, 1.6]) {
    box(c, 55.08, y + at, 55.52, y + at + 0.07, "#474e4a");
    box(c, 55.08, y + at + 0.056, 55.52, y + at + 0.07, LIT);
    for (const x of [55.13, 55.3, 55.47]) rivet(c, x, y + at + 0.035, 0.018);
  }
  box(c, 55.4, y + 1.1, 55.47, y + 1.2, "#c9a24f");
  c.beginPath();
  c.arc(55.435, y + 1.2, 0.028, 0, Math.PI);
  c.strokeStyle = "#a9ada4";
  c.lineWidth = 0.014;
  c.stroke();
  label(c, "ARMS", 55.29, y + 1.42, 0.085, "#d8c9a0");
}

function captainLive(ctx, time, state, conditions) {
  // The glass falls as the sea gets up
  const fall = Math.min(1, conditions.weather.waves / 6);
  const a = Math.PI * (0.1 + fall * 0.95) + Math.sin(time * 0.8) * 0.01;
  stroke(ctx, [[GLASS.x - Math.cos(a) * 0.035, GLASS.y - Math.sin(a) * 0.035], [GLASS.x + Math.cos(a) * 0.105, GLASS.y + Math.sin(a) * 0.105]], "#15120c", 0.013);
  disc(ctx, GLASS.x, GLASS.y, 0.015, "#8f7136");
}

// ───────────────────────────── saloon ─────────────────────────────
function saloon(c, y) {
  // Buttoned settee along the ship's side
  plank(c, 50.2, y, 55.3, y + 0.4, MAHOGANY, 600);
  for (const [y0, y1] of [[0.38, 0.52], [0.52, 1.04]]) {
    for (let x = 50.2; x < 55.29; x += 0.51) {
      c.beginPath();
      c.roundRect(x + 0.006, y + y0, 0.498, y1 - y0, 0.05);
      c.fillStyle = vertical(c, y + y0, y + y1, [[0, "#4a1814"], [0.7, "#7d2f28"], [1, "#96433a"]]);
      c.fill();
      if (y1 > 1) for (const [bx, by] of [[0.13, 0.66], [0.38, 0.66], [0.255, 0.79], [0.13, 0.92], [0.38, 0.92]]) {
        disc(c, x + bx, y + by, 0.022, "rgba(20,4,2,0.55)");
        disc(c, x + bx - 0.004, y + by + 0.004, 0.011, "#c9a24f");
      }
    }
  }
  plank(c, 50.15, y + 1.03, 55.35, y + 1.1, MAHOGANY, 601);
  box(c, 50.15, y + 1.085, 55.35, y + 1.1, LIT);
  // Sideboard with the good decanters in their rack
  shadowed(c, 12, () => box(c, 49.5, y, 50.14, y + 0.92, "#3a1c10"));
  plank(c, 49.5, y, 50.14, y + 0.92, MAHOGANY, 610, false);
  drawer(c, 49.54, y + 0.64, 50.1, y + 0.82, 611);
  for (const x of [49.55, 49.83]) {
    box(c, x, y + 0.1, x + 0.26, y + 0.6, "rgba(0,0,0,0.45)");
    plank(c, x + 0.025, y + 0.125, x + 0.24, y + 0.58, WOOD.panel, Math.round(x * 100), false);
  }
  plank(c, 49.46, y + 0.88, 50.18, y + 0.94, MAHOGANY, 612);
  for (const [x, colour] of [[49.62, "#8a4a1c"], [49.8, "#5a1a1c"], [49.98, "#a8762c"]]) {
    c.beginPath();
    c.roundRect(x - 0.055, y + 0.94, 0.11, 0.15, 0.03);
    c.fillStyle = colour;
    c.fill();
    box(c, x - 0.018, y + 1.08, x + 0.018, y + 1.16, "#b9c4c0");
    disc(c, x, y + 1.18, 0.024, "#d5ddd8");
    box(c, x - 0.038, y + 0.96, x - 0.022, y + 1.07, "rgba(255,255,255,0.35)");
  }
  bar(c, [[49.5, y + 1.02], [50.12, y + 1.02]], 0.02, "brass");
  // Company's crest and clock between the scuttles
  shadowed(c, 8, () => box(c, 51.2, y + 1.36, 51.9, y + 1.84, "#5d4720"));
  box(c, 51.2, y + 1.36, 51.9, y + 1.84, "#a98440");
  box(c, 51.25, y + 1.41, 51.85, y + 1.79, "#d6caa8");
  label(c, "S.S. MERROW", 51.55, y + 1.69, 0.072, "#2f3a4a");
  shape(c, [[51.33, y + 1.55], [51.77, y + 1.57], [51.71, y + 1.47], [51.38, y + 1.47]], "#2f3a4a");
  box(c, 51.51, y + 1.56, 51.56, y + 1.64, "#8a2a1e");
  clockFace(c, SALOON_CLOCK);
  // Long table laid for a dinner nobody has come to
  chairs(c, y);
  for (const x of [50.75, 53.0, 55.1]) {
    plank(c, x - 0.07, y + 0.06, x + 0.07, y + 0.72, MAHOGANY, Math.round(x * 10), false);
    plank(c, x - 0.17, y, x + 0.17, y + 0.07, MAHOGANY, Math.round(x * 10) + 1);
  }
  shadowed(c, 12, () => box(c, 50.42, y + 0.7, 55.42, y + 0.8, "#3a1c10"));
  plank(c, 50.42, y + 0.7, 55.42, y + 0.78, MAHOGANY, 620);
  cloth(c, 50.52, y + 0.62, 55.32, y + 0.8, "#ddd7c5", 621);
  for (let i = 0; i < 24; i += 1) shape(c, [[50.52 + i * 0.2, y + 0.62], [50.72 + i * 0.2, y + 0.62], [50.62 + i * 0.2, y + 0.585]], "#c9c2ae");
  // Fiddles: the rails that keep plates on a rolling table
  bar(c, [[50.5, y + 0.845], [55.34, y + 0.845]], 0.022, "teak");
  for (let i = 0; i < 5; i += 1) {
    const x = 51.02 + i * 0.96;
    c.beginPath();
    c.ellipse(x, y + 0.815, 0.15, 0.03, 0, 0, TAU);
    c.fillStyle = "#f0ebdc";
    c.fill();
    stroke(c, [[x - 0.14, y + 0.82], [x + 0.14, y + 0.82]], "#34508a", 0.01);
    // Glass, and a napkin folded to a point
    shape(c, [[x + 0.2, y + 0.92], [x + 0.29, y + 0.92], [x + 0.265, y + 0.8], [x + 0.225, y + 0.8]], "rgba(205,222,220,0.5)");
    shape(c, [[x - 0.05, y + 0.82], [x + 0.05, y + 0.82], [x, y + 0.95]], "#e6e0cf");
  }
  // Cruet in the middle
  box(c, 52.72, y + 0.8, 53.0, y + 0.83, "#a9ada4");
  for (const x of [52.78, 52.86, 52.94]) box(c, x - 0.022, y + 0.83, x + 0.022, y + 0.95, x > 52.9 ? "#7a3a1c" : "#b9c4c0");
  stroke(c, [[52.86, y + 0.95], [52.86, y + 1.02]], "#a9ada4", 0.014);
}

function chairs(c, y) {
  for (let i = 0; i < 4; i += 1) chair(c, 51.45 + i * 0.98, y, i < 2 ? 1 : -1, "#7a2c26");
}

// ───────────────────────────── wireless room ─────────────────────────────
function wireless(c, y) {
  // Aerial lead coming down through the roof on its insulators
  stroke(c, [[41.62, y + 2.6], [41.62, y + 2.28], [41.8, y + 2.14]], "#a8703c", 0.018);
  for (const at of [2.5, 2.42, 2.34]) {
    c.beginPath();
    c.ellipse(41.62, y + at, 0.055, 0.026, 0, 0, TAU);
    c.fillStyle = "#e6e2d6";
    c.fill();
  }
  // Message hooks and the operating rules
  box(c, 40.62, y + 1.72, 41.0, y + 2.16, "#6b3820");
  box(c, 40.65, y + 1.75, 40.97, y + 2.13, "#dcd4ba");
  label(c, "SILENCE", 40.81, y + 2.07, 0.06, "#8a2a1e");
  for (let i = 0; i < 6; i += 1) box(c, 40.69, y + 1.98 - i * 0.035, 40.93 - hash(i, 71) * 0.08, y + 1.987 - i * 0.035, "rgba(40,34,26,0.55)");
  for (let i = 0; i < 4; i += 1) {
    c.save();
    c.translate(41.24, y + 1.74);
    c.rotate((hash(i, 72) - 0.5) * 0.3);
    box(c, -0.1, -0.26, 0.1, 0, i % 2 ? "#ddd5bb" : "#cfc6a8");
    for (let k = 0; k < 4; k += 1) box(c, -0.075, -0.2 + k * 0.045, 0.06, -0.193 + k * 0.045, "rgba(40,34,26,0.45)");
    c.restore();
  }
  disc(c, 41.24, y + 1.73, 0.02, "#a9ada4");
  // Bench, with the accumulators in their glass jars beneath
  for (let i = 0; i < 5; i += 1) {
    const x = 41.98 + i * 0.27;
    box(c, x, y + 0.13, x + 0.23, y + 0.48, "#36423f");
    box(c, x + 0.02, y + 0.15, x + 0.21, y + 0.4, "#5d746d");
    for (let k = 0; k < 4; k += 1) box(c, x + 0.04 + k * 0.045, y + 0.16, x + 0.055 + k * 0.045, y + 0.38, "#2a3230");
    box(c, x + 0.03, y + 0.16, x + 0.045, y + 0.44, "rgba(255,255,255,0.22)");
    for (const [dx, colour] of [[0.05, "#a83a2a"], [0.18, "#22262a"]]) disc(c, x + dx, y + 0.5, 0.022, colour);
    if (i < 4) stroke(c, [[x + 0.18, y + 0.5], [x + 0.25, y + 0.55], [x + 0.32, y + 0.5]], "#b8703a", 0.014);
  }
  plank(c, 41.92, y + 0.07, 43.38, y + 0.13, TEAK, 700);
  for (const x of [40.62, 43.36]) plank(c, x, y, x + 0.09, y + 0.8, MAHOGANY, Math.round(x * 10), false);
  shadowed(c, 12, () => box(c, 40.55, y + 0.76, 43.52, y + 0.84, "#3a1c10"));
  plank(c, 40.55, y + 0.76, 43.52, y + 0.85, MAHOGANY, 701);
  box(c, 40.55, y + 0.835, 43.52, y + 0.85, LIT);
  // Receiver: ebonite panel in an oak case
  shadowed(c, 14, () => box(c, 41.5, y + 0.85, 42.88, y + 1.76, "#2a170c"));
  plank(c, 41.5, y + 0.85, 42.88, y + 1.76, [122, 76, 42], 710);
  box(c, 41.55, y + 0.9, 42.83, y + 1.71, vertical(c, y + 0.9, y + 1.71, [[0, "#15161a"], [1, "#2d2f35"]]));
  for (const { x, y: my } of METERS) face(c, x, my, 0.135);
  for (let i = 0; i < 3; i += 1) {
    const x = 41.8 + i * 0.38;
    // Tuning knobs over engraved scales
    c.beginPath();
    c.arc(x, y + 1.09, 0.115, 0, Math.PI);
    c.strokeStyle = "rgba(222,214,190,0.6)";
    c.lineWidth = 0.014;
    c.stroke();
    disc(c, x, y + 1.09, 0.085, "#0b0b0d");
    disc(c, x - 0.012, y + 1.102, 0.062, "#2f3036");
    const a = 0.7 + i * 0.8;
    stroke(c, [[x, y + 1.09], [x + Math.cos(a) * 0.08, y + 1.09 + Math.sin(a) * 0.08]], "#e2dbc5", 0.012);
  }
  for (let i = 0; i < 6; i += 1) disc(c, 41.62 + i * 0.228, y + 0.94, 0.017, "#cda654");
  // Valve box above it, open-fronted so they can cool
  shadowed(c, 10, () => box(c, 41.7, y + 1.76, 42.64, y + 2.18, "#2a170c"));
  plank(c, 41.7, y + 1.76, 42.64, y + 2.18, [122, 76, 42], 720);
  box(c, 41.75, y + 1.8, 42.59, y + 2.14, "#140f0c");
  for (let v = 0; v < 3; v += 1) {
    const x = 41.91 + v * 0.22;
    glow(c, x, y + 1.97, 0.2, "rgba(255,150,60,0.4)");
    box(c, x - 0.045, y + 1.8, x + 0.045, y + 1.85, "#0c0c0d");
    c.beginPath();
    c.roundRect(x - 0.058, y + 1.85, 0.116, 0.25, 0.055);
    c.fillStyle = vertical(c, y + 1.85, y + 2.1, [[0, "#f0b868"], [0.5, "#ffdf9c"], [1, "#a8804c"]]);
    c.fill();
    stroke(c, [[x - 0.025, y + 1.87], [x - 0.025, y + 2.02], [x + 0.025, y + 2.02], [x + 0.025, y + 1.87]], "#c2571c", 0.012);
  }
  // Morse key on its slab, message pad and pencil
  box(c, 40.88, y + 0.85, 41.28, y + 0.88, "#1b1c20");
  stroke(c, [[40.95, y + 0.93], [41.2, y + 0.925]], "#cda654", 0.026);
  box(c, 41.05, y + 0.88, 41.09, y + 0.94, "#8f7136");
  disc(c, 40.95, y + 0.95, 0.034, "#111216");
  box(c, 43.0, y + 0.85, 43.32, y + 0.875, "#ddd5bb");
  stroke(c, [[43.05, y + 0.885], [43.24, y + 0.89]], "#a83a2a", 0.014);
  // Spare headphones on a hook
  c.beginPath();
  c.arc(41.24, y + 1.3, 0.1, 0, Math.PI);
  c.strokeStyle = "#565d59";
  c.lineWidth = 0.022;
  c.stroke();
  for (const x of [41.14, 41.34]) {
    c.beginPath();
    c.ellipse(x, y + 1.28, 0.034, 0.055, 0, 0, TAU);
    c.fillStyle = "#17181b";
    c.fill();
  }
  disc(c, 41.24, y + 1.41, 0.017, "#c9a24f");
  chair(c, 41.45, y, 1, "#3f4a3c");
}

function wirelessLive(ctx, time, state) {
  // Needles stir with whatever is out there; dead when the current is
  const live = state.systems.power ? 1 : 0;
  METERS.forEach(({ x, y }, i) => {
    const reading = live * (0.45 + i * 0.12 + Math.sin(time * (1.7 + i)) * 0.05 + Math.max(0, Math.sin(time * 7.3 + i * 2)) * 0.06);
    const a = Math.PI * (0.85 - reading * 0.7);
    stroke(ctx, [[x, y - 0.04], [x + Math.cos(a) * 0.1, y - 0.04 + Math.sin(a) * 0.12]], "#15120c", 0.013);
    disc(ctx, x, y - 0.04, 0.015, "#8f7136");
  });
}
