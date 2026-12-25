// The engine room, painted in detail with the tools in metal.js: the triple-expansion
// engine, its condenser and pipes, the pump valves and the switchboard. What stands still is
// painted once; the running gear and everything that shows a reading is drawn each frame.
// Without the textures every function here returns false and scene.js draws the plain room.
import { FLOORS } from "../game/ship.js";
import { COMPARTMENTS, TELEGRAPH } from "../game/systems.js";
import { hash } from "../game/world.js";
import { S, box, flange, getSurfaces, glow, label, paintFloor, pipe, plating, rivet, rivets, sheet, tile, upright, vertical, weep } from "./metal.js";

const TAU = Math.PI * 2;
const X0 = 34;
const X1 = 44;
const Y0 = FLOORS.tank;
const Y1 = FLOORS.main;
const DECK = FLOORS.tween;
const SHAFT = Y0 + 0.75; // in line with the propeller shaft in the tunnel
const THROW = 0.42;
const ROD = 2.0;
const GLAND = DECK - 0.45; // where the piston rods go up into the cylinders
const TOP = DECK + 2.25;
const CYLINDERS = [
  { x: 37.0, w: 1.3, phase: 0, name: "H.P." },
  { x: 39.2, w: 1.7, phase: (TAU * 2) / 3, name: "I.P." },
  { x: 41.6, w: 2.1, phase: (TAU * 4) / 3, name: "L.P." },
];
const COLUMNS = [35.9, 38.1, 40.3, 42.75];
const GAUGES = [0, 1, 2].map((g) => ({ x: 34.65, y: DECK + 1.15 + g * 0.34 }));
const ORDER_DIAL = { x: 35.0, y: DECK - 1.2 };
const BOARD = { x0: 42.78, x1: 43.78, y0: DECK + 0.45, y1: DECK + 1.95 };
const VALVES = COMPARTMENTS.map((c, i) => ({ id: c.id, x: 42.92 + (i % 4) * 0.28 + (i > 3 ? 0.14 : 0), y: Y0 + (i > 3 ? 0.78 : 1.2) }));

let art; // undefined until tried, null when the textures are missing

function getArt() {
  if (art !== undefined) return art;
  const surfaces = getSurfaces();
  if (!surfaces) return (art = null);
  art = { wall: paintWall(surfaces), engine: paintEngine(surfaces), floor: paintFloor(surfaces, X0, X1, Y0) };
  return art;
}

function disc(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

function stroke(c, points, colour, width) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.stroke();
}

function shape(c, points, fill) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}

function across(c, x0, x1, stops) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

// Light falling on something round and upright
const ROUND = [[0, "rgba(0,0,0,0.62)"], [0.22, "rgba(0,0,0,0.12)"], [0.38, "rgba(255,246,222,0.26)"], [0.55, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.68)"]];

function shadowed(c, blur, draw) {
  c.save();
  c.shadowColor = "rgba(0,0,0,0.8)";
  c.shadowBlur = blur;
  c.shadowOffsetX = blur * 0.35;
  c.shadowOffsetY = blur * 0.4;
  draw();
  c.restore();
}

// ───────────────────────────── the walls ─────────────────────────────
function paintWall(t) {
  const { canvas, c } = sheet(X0, X1, Y0, Y1);
  // White enamel above, green below, as the engineers keep it
  plating(c, t, t.enamel, X0, X1, Y0, Y1);
  c.save();
  c.globalCompositeOperation = "multiply";
  box(c, X0, Y0, X1, Y0 + 1.6, "#7f9a83");
  box(c, X0, DECK, X1, DECK + 1.1, "#7f9a83");
  c.restore();
  for (const y of [Y0 + 1.6, DECK + 1.1]) box(c, X0, y - 0.03, X1, y + 0.03, "#2f3a33");
  // Oil thrown on the wall behind the cranks, and the damp of the bilge
  for (const { x } of CYLINDERS) {
    c.save();
    c.translate(x, Y0 + 1.2);
    c.scale(0.7, 1);
    glow(c, 0, 0, 1.5, "rgba(24,16,8,0.6)");
    c.restore();
    for (let i = 0; i < 16; i += 1) disc(c, x + (hash(i, x * 10) - 0.5) * 1.9, Y0 + 1 + hash(i, x * 10 + 1) * 1.7, 0.008 + hash(i, 77) * 0.018, "rgba(20,13,6,0.5)");
  }
  box(c, X0, Y0, X1, Y0 + 1, vertical(c, Y0, Y0 + 1, [[0, "rgba(8,9,7,0.6)"], [1, "rgba(8,9,7,0)"]]));
  // Pipes along the shell
  pipe(c, [[X0, DECK + 3.05], [X1, DECK + 3.05]], 0.12, "#9a6a3c", "#54361c");
  pipe(c, [[X0, DECK - 0.62], [X1, DECK - 0.62]], 0.16, "#b7ab92", "#6f6654");
  for (let x = X0 + 0.8; x < X1; x += 1.7) {
    flange(c, x, DECK + 3.05, 0.12, false);
    flange(c, x + 0.5, DECK - 0.62, 0.16, false);
  }
  for (const top of [Y1, DECK]) {
    box(c, X0, top - 0.6, X1, top, vertical(c, top - 0.6, top, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.5)"]]));
    box(c, X0, top - 0.3, X1, top - 0.08, "#343a35");
    box(c, X0, top - 0.11, X1, top - 0.08, "rgba(230,235,220,0.2)");
    rivets(c, X0 + 0.1, top - 0.2, X1, top - 0.2, 0.22, 0.02);
  }
  // Spanners on their board, smallest to largest
  shadowed(c, 8, () => box(c, 34.35, DECK - 2.5, 35.2, DECK - 1.75, "#4f3a24"));
  for (let i = 0; i < 6; i += 1) {
    const x = 34.44 + i * 0.133;
    const long = 0.3 + i * 0.05;
    const y = DECK - 1.86;
    stroke(c, [[x, y], [x, y - long]], "#8f938f", 0.022 + i * 0.002);
    for (const end of [y, y - long]) {
      disc(c, x, end, 0.03 + i * 0.002, "#a3a7a2");
      disc(c, x, end, 0.014, "#3a2a18");
    }
  }
  return canvas;
}

// ───────────────────────────── the engine ─────────────────────────────
function paintEngine(t) {
  const { canvas, c } = sheet(X0, X1, Y0, Y1);
  condenser(c, t);
  // Bedplate, open in the middle of each bay for the crank to swing through
  shadowed(c, 20, () => box(c, 35.3, Y0, 43.0, Y0 + 0.62, "#2b322d"));
  cast(c, t, 35.3, Y0, 43.0, Y0 + 0.62);
  box(c, 35.3, Y0 + 0.57, 43.0, Y0 + 0.62, "rgba(255,246,222,0.25)");
  box(c, 35.2, Y0, 43.1, Y0 + 0.1, "#262c28");
  rivets(c, 35.4, Y0 + 0.14, 42.95, Y0 + 0.14, 0.34, 0.032);
  for (const { x } of CYLINDERS) {
    c.beginPath();
    c.roundRect(x - 0.62, Y0 + 0.2, 1.24, 0.44, [0.16, 0.16, 0, 0]);
    c.fillStyle = "#0b0c0a";
    c.fill();
    glow(c, x, Y0 + 0.24, 0.45, "rgba(90,62,24,0.35)");
  }
  // The shaft, end to end, and the thrust block where it leaves for the tunnel
  box(c, X0, SHAFT - 0.13, 42.9, SHAFT + 0.13, vertical(c, SHAFT - 0.13, SHAFT + 0.13, [[0, "#24282a"], [0.55, "#7d8486"], [0.75, "#c6ccca"], [1, "#5a6062"]]));
  shadowed(c, 10, () => box(c, 34.3, Y0, 34.75, SHAFT + 0.3, "#2f3733"));
  cast(c, t, 34.3, Y0, 34.75, SHAFT + 0.3);
  for (let i = 0; i < 4; i += 1) box(c, 34.35 + i * 0.1, SHAFT - 0.2, 34.39 + i * 0.1, SHAFT + 0.24, "rgba(0,0,0,0.4)");

  for (const x of COLUMNS) column(c, t, x);
  for (const cylinder of CYLINDERS) {
    // Slide bars that keep the crosshead true
    for (const side of [-0.27, 0.27]) {
      box(c, cylinder.x + side - 0.035, SHAFT + ROD - THROW - 0.25, cylinder.x + side + 0.035, GLAND, across(c, cylinder.x + side - 0.035, cylinder.x + side + 0.035, [[0, "#3c4240"], [0.4, "#b9bfba"], [1, "#4a504d"]]));
    }
  }
  // Steam: from the boilers over the heads to the first cylinder, spent steam down to the condenser
  steamLine(c, [[X1, DECK + 2.45], [43.3, DECK + 2.45], [43.3, DECK + 2.85], [37.0, DECK + 2.85], [37.0, TOP]]);
  for (let x = 38; x < 43; x += 1.25) box(c, x, DECK + 2.74, x + 0.05, DECK + 2.96, "rgba(60,48,34,0.65)");
  pipe(c, [[42.3, DECK + 0.1], [43.4, DECK + 0.1], [43.4, Y0 + 2.5]], 0.36, "#75877a", "#364038");
  flange(c, 43.4, DECK - 0.5, 0.38, true);
  // Steam chests between the cylinders, then the cylinders themselves
  for (const [x0, x1] of [[37.6, 38.4], [40.0, 40.6]]) {
    cast(c, t, x0, GLAND + 0.15, x1, TOP - 0.35);
    box(c, x0, GLAND + 0.15, x1, TOP - 0.35, "rgba(0,0,0,0.35)");
    for (const y of [GLAND + 0.3, TOP - 0.5]) rivets(c, x0 + 0.13, y, x1 - 0.13, y, 0.13, 0.026);
  }
  for (const cylinder of CYLINDERS) drawCylinder(c, t, cylinder);
  gaugeBoard(c);
  switchboard(c);
  pumpValves(c, t);
  return canvas;
}

// Painted iron castings
function cast(c, t, x0, y0, x1, y1) {
  c.fillStyle = tile(c, t.casting, 1.9, x0 * 1.3, y0);
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  box(c, x0, y0, x1, y1, vertical(c, y0, y1, [[0, "rgba(0,0,0,0.45)"], [1, "rgba(0,0,0,0.05)"]]));
}

export function steamLine(c, points) {
  c.save();
  pipe(c, points, 0.2, "#c0b498", "#756b57");
  c.restore();
}

function column(c, t, x) {
  const foot = Y0 + 0.62;
  const outline = [[x - 0.27, foot], [x + 0.27, foot], [x + 0.13, GLAND], [x - 0.13, GLAND]];
  shadowed(c, 14, () => shape(c, outline, "#2f3833"));
  shape(c, outline, tile(c, t.casting, 1.9, x, 0.4));
  shape(c, outline, across(c, x - 0.27, x + 0.27, [[0, "rgba(0,0,0,0.45)"], [0.3, "rgba(255,246,222,0.2)"], [0.6, "rgba(0,0,0,0.1)"], [1, "rgba(0,0,0,0.55)"]]));
  // Lightened down the middle
  shape(c, [[x - 0.12, foot + 0.35], [x + 0.12, foot + 0.35], [x + 0.055, GLAND - 0.35], [x - 0.055, GLAND - 0.35]], "rgba(0,0,0,0.45)");
  stroke(c, [[x + 0.12, foot + 0.35], [x + 0.055, GLAND - 0.35]], "rgba(255,246,222,0.25)", 0.014);
  // Main bearing: brass between iron, two big nuts
  box(c, x - 0.24, SHAFT - 0.22, x + 0.24, SHAFT + 0.05, "#39423c");
  c.beginPath();
  c.roundRect(x - 0.24, SHAFT + 0.02, 0.48, 0.2, 0.08);
  c.fillStyle = "#56635a";
  c.fill();
  box(c, x - 0.24, SHAFT - 0.01, x + 0.24, SHAFT + 0.035, "#b18c42");
  for (const side of [-0.16, 0.16]) rivet(c, x + side, SHAFT + 0.23, 0.045);
  box(c, x - 0.32, foot, x + 0.32, foot + 0.06, "#2b322d");
  weep(c, x + 0.1, SHAFT - 0.05, 0.55, 0.07, 0.4);
}

function drawCylinder(c, t, { x, w, name }) {
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  shadowed(c, 26, () => box(c, x0, GLAND, x1, TOP, "#2f3833"));
  // Teak lagging in staves, held by brass bands
  for (let i = 0, n = Math.round(w / 0.13); i < n; i += 1) {
    const a = x0 + (w * i) / n;
    const shade = hash(i, Math.round(x * 10));
    box(c, a, GLAND + 0.2, a + w / n, TOP - 0.2, `rgb(${104 + shade * 34},${64 + shade * 22},${36 + shade * 14})`);
    for (let k = 0; k < 4; k += 1) {
      const gx = a + 0.02 + hash(i * 5 + k, 3) * (w / n - 0.04);
      box(c, gx, GLAND + 0.2, gx + 0.006, TOP - 0.2, "rgba(30,14,6,0.35)");
    }
    box(c, a, GLAND + 0.2, a + 0.012, TOP - 0.2, "rgba(20,10,4,0.75)");
  }
  for (const y of [GLAND + 0.62, DECK + 0.95, TOP - 0.55]) {
    box(c, x0, y - 0.045, x1, y + 0.045, vertical(c, y - 0.045, y + 0.045, [[0, "#6d5222"], [0.65, "#cda654"], [1, "#8f7136"]]));
    box(c, x0, y - 0.06, x1, y - 0.045, "rgba(0,0,0,0.5)");
  }
  box(c, x0, GLAND, x1, TOP, across(c, x0, x1, ROUND));
  // Bottom flange with the gland the piston rod runs through; the cover and its nuts on top
  for (const [y0, y1, out] of [[GLAND, GLAND + 0.2, 0.07], [TOP - 0.2, TOP, 0.1]]) {
    cast(c, t, x0 - out, y0, x1 + out, y1);
    box(c, x0 - out, y0, x1 + out, y1, across(c, x0 - out, x1 + out, ROUND));
    box(c, x0 - out, y1 - 0.03, x1 + out, y1, "rgba(255,246,222,0.25)");
    rivets(c, x0 + 0.05, (y0 + y1) / 2, x1 - 0.05, (y0 + y1) / 2, 0.19, 0.036);
  }
  box(c, x - 0.13, GLAND - 0.1, x + 0.13, GLAND, across(c, x - 0.13, x + 0.13, [[0, "#5d4720"], [0.4, "#d3b468"], [1, "#5d4720"]]));
  c.beginPath();
  c.ellipse(x, TOP, w * 0.36, 0.12, 0, 0, Math.PI);
  c.fillStyle = "#4b574f";
  c.fill();
  c.beginPath();
  c.roundRect(x - 0.24, DECK + 1.28, 0.48, 0.2, 0.03);
  c.fillStyle = "#b18c42";
  c.fill();
  label(c, name, x, DECK + 1.375, 0.15, "#2c1f0c");
}

function condenser(c, t) {
  const [x0, y0, x1, y1] = [42.85, Y0 + 0.35, 43.88, Y0 + 2.6];
  shadowed(c, 20, () => {
    c.beginPath();
    c.roundRect(x0, y0, x1 - x0, y1 - y0, 0.3);
    c.fillStyle = "#2f3833";
    c.fill();
  });
  c.save();
  c.clip();
  cast(c, t, x0, y0, x1, y1);
  box(c, x0, y0, x1, y1, across(c, x0, x1, ROUND));
  for (const y of [Y0 + 1.6, y1 - 0.35]) {
    box(c, x0, y, x1, y + 0.12, "rgba(0,0,0,0.35)");
    rivets(c, x0 + 0.08, y + 0.06, x1 - 0.06, y + 0.06, 0.13, 0.024);
  }
  c.restore();
  weep(c, 43.2, Y0 + 2.2, 0.7, 0.1, 0.5);
}

function gaugeBoard(c) {
  shadowed(c, 10, () => {
    c.beginPath();
    c.roundRect(34.35, DECK + 0.85, 0.6, 1.3, 0.05);
    c.fillStyle = "#4a2f1c";
    c.fill();
  });
  c.strokeStyle = "rgba(255,226,180,0.2)";
  c.lineWidth = 0.015;
  c.stroke();
  for (const { x, y } of GAUGES) dial(c, x, y, 0.135);
  // The bridge's orders come down to this one
  shadowed(c, 10, () => disc(c, ORDER_DIAL.x, ORDER_DIAL.y, 0.42, "#8f7136"));
  dial(c, ORDER_DIAL.x, ORDER_DIAL.y, 0.39, false);
  TELEGRAPH.forEach((order, i) => {
    const a = orderAngle(i);
    label(c, order.id.toUpperCase(), ORDER_DIAL.x + Math.cos(a) * 0.23, ORDER_DIAL.y + Math.sin(a) * 0.23, 0.052, "#2a2418");
  });
}

const orderAngle = (i) => Math.PI * (0.95 - (i * 0.9) / (TELEGRAPH.length - 1));

function dial(c, x, y, r, ticks = true) {
  disc(c, x, y, r, vertical(c, y - r, y + r, [[0, "#6d5222"], [1, "#d3b468"]]));
  disc(c, x, y, r * 0.82, "#ddd6c0");
  for (let i = 0; ticks && i <= 8; i += 1) {
    const a = Math.PI * (1.2 - i * 0.175);
    stroke(c, [[x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.76], [x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62]], "#2a2418", r * 0.05);
  }
}

function switchboard(c) {
  const { x0, x1, y0, y1 } = BOARD;
  for (const x of [x0 + 0.05, x1 - 0.1]) box(c, x, DECK, x + 0.05, y0, "#2b2f2c");
  shadowed(c, 14, () => box(c, x0, y0, x1, y1, "#33383a"));
  // Slate, veined, in a brass frame
  box(c, x0, y0, x1, y1, vertical(c, y0, y1, [[0, "#2b3033"], [1, "#50585b"]]));
  for (let i = 0; i < 7; i += 1) stroke(c, [[x0 + hash(i, 1), y0 + hash(i, 2) * 1.5], [x0 + hash(i, 3), y0 + hash(i, 4) * 1.5]], "rgba(200,210,214,0.09)", 0.01);
  c.strokeStyle = "#8f7136";
  c.lineWidth = 0.03;
  c.strokeRect(x0, y0, x1 - x0, y1 - y0);
  dial(c, x0 + 0.27, y1 - 0.27, 0.17);
  dial(c, x1 - 0.27, y1 - 0.27, 0.17);
  // Copper jaws for the knife switches, and the main breaker's bracket
  for (const x of [x0 + 0.18, x0 + 0.36, x1 - 0.36, x1 - 0.18]) for (const y of [y0 + 0.2, y0 + 0.44]) box(c, x - 0.03, y - 0.02, x + 0.03, y + 0.02, "#b8703a");
  box(c, x0 + 0.42, y0 + 0.62, x1 - 0.42, y0 + 0.92, "#1b1e1f");
  label(c, "DYNAMO", (x0 + x1) / 2, y0 + 0.08, 0.08, "#c9bd9a");
}

function pumpValves(c, t) {
  // One chest, seven valves, one for each space that can flood
  for (const [y, from, to] of [[Y0 + 1.2, 0, 3], [Y0 + 0.78, 4, 6]]) {
    shadowed(c, 8, () => box(c, VALVES[from].x - 0.13, y - 0.1, VALVES[to].x + 0.13, y + 0.06, "#4b574f"));
    cast(c, t, VALVES[from].x - 0.13, y - 0.1, VALVES[to].x + 0.13, y + 0.06);
  }
  for (const { x, y } of VALVES) box(c, x - 0.03, Y0, x + 0.03, y - 0.1, across(c, x - 0.03, x + 0.03, [[0, "#3a2614"], [0.4, "#a87446"], [1, "#3a2614"]]));
}

// ───────────────────────────── each frame ─────────────────────────────
export function drawEngineRoomWall(ctx, room) {
  if (room.id !== "engine" && room.id !== "engine-upper") return false;
  const a = getArt();
  if (!a) return false;
  upright(ctx, a.wall, room.x0, room.y, room.x1, room.ceil, (Y1 - room.ceil) * S, (room.ceil - room.y) * S);
  return true;
}

export function drawEngineRoomFloor(ctx) {
  const a = getArt();
  if (a) upright(ctx, a.floor, X0, Y0 - 0.22, X1, Y0);
}

export function drawEngineRoom(ctx, time, crank, systems) {
  const a = getArt();
  if (!a) return false;
  upright(ctx, a.engine, X0, Y0, X1, Y1);
  coupling(ctx, 35.05, crank);
  for (const cylinder of CYLINDERS) runningGear(ctx, cylinder.x, crank + cylinder.phase);
  readings(ctx, time, systems);
  return true;
}

// Bolts on a flange coming round: the plainest sign that the shaft is turning
function coupling(ctx, x, crank) {
  box(ctx, x - 0.09, SHAFT - 0.26, x + 0.09, SHAFT + 0.26, vertical(ctx, SHAFT - 0.26, SHAFT + 0.26, [[0, "#1e2224"], [0.6, "#6d7476"], [0.8, "#aab0ae"], [1, "#4a5052"]]));
  box(ctx, x - 0.008, SHAFT - 0.26, x + 0.008, SHAFT + 0.26, "rgba(0,0,0,0.6)");
  for (let i = 0; i < 6; i += 1) {
    const at = crank + (i * TAU) / 6;
    if (Math.cos(at) > 0) box(ctx, x - 0.13, SHAFT + Math.sin(at) * 0.21 - 0.022, x + 0.13, SHAFT + Math.sin(at) * 0.21 + 0.022, "#c0c5c0");
  }
}

function runningGear(ctx, x, angle) {
  const px = x + Math.sin(angle) * THROW;
  const py = SHAFT + Math.cos(angle) * THROW;
  const head = py + Math.sqrt(ROD * ROD - (px - x) ** 2);
  // Valve gear: an eccentric beside the crank, its rod up to the steam chest
  const ex = x + 0.72;
  const ey = SHAFT + Math.cos(angle + 1.9) * 0.11;
  stroke(ctx, [[ex, ey], [ex, GLAND + 0.2]], "#4d5350", 0.05);
  stroke(ctx, [[ex - 0.008, ey], [ex - 0.008, GLAND + 0.2]], "#aeb4af", 0.018);
  disc(ctx, ex, ey, 0.17, "#2f3432");
  disc(ctx, ex, ey, 0.13, "#8f7136");
  disc(ctx, ex, SHAFT, 0.08, "#8b9290");
  // Piston rod, wet with oil
  box(ctx, x - 0.055, head, x + 0.055, GLAND - 0.08, across(ctx, x - 0.055, x + 0.055, [[0, "#4c5254"], [0.35, "#f0f3ee"], [0.6, "#9aa19f"], [1, "#3c4244"]]));
  // Crank web with its balance weight
  ctx.save();
  ctx.translate(x, SHAFT);
  ctx.rotate(-angle);
  ctx.beginPath();
  ctx.moveTo(-0.13, 0.5);
  ctx.quadraticCurveTo(0, 0.6, 0.13, 0.5);
  ctx.lineTo(0.2, 0);
  ctx.quadraticCurveTo(0.42, -0.1, 0.36, -0.36);
  ctx.quadraticCurveTo(0, -0.56, -0.36, -0.36);
  ctx.quadraticCurveTo(-0.42, -0.1, -0.2, 0);
  ctx.closePath();
  ctx.fillStyle = "#464d4c";
  ctx.fill();
  ctx.strokeStyle = "rgba(225,230,222,0.35)";
  ctx.lineWidth = 0.018;
  ctx.stroke();
  ctx.restore();
  disc(ctx, x, SHAFT, 0.15, "#9aa19f");
  disc(ctx, x, SHAFT, 0.1, "#5a6160");
  // Connecting rod: tapered, forged, with brasses at the big end
  const dx = x - px;
  const dy = head - py;
  const nx = dy / ROD;
  const ny = -dx / ROD;
  const quad = (a, b) => [[px + nx * a, py + ny * a], [x + nx * b, head + ny * b], [x - nx * b, head - ny * b], [px - nx * a, py - ny * a]];
  shape(ctx, quad(0.1, 0.065), "#545b59");
  shape(ctx, quad(0.065, 0.04), "#8d9491");
  stroke(ctx, [[px - nx * 0.05, py - ny * 0.05], [x - nx * 0.03, head - ny * 0.03]], "rgba(245,248,240,0.65)", 0.02);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-Math.atan2(dx, dy));
  box(ctx, -0.17, -0.17, 0.17, 0.17, "#6d7472");
  box(ctx, -0.17, -0.025, 0.17, 0.025, "#c9a24f");
  for (const side of [-0.13, 0.13]) for (const end of [-0.19, 0.19]) box(ctx, side - 0.03, end - 0.03, side + 0.03, end + 0.03, "#b3b9b4");
  disc(ctx, 0, 0, 0.1, "#c9a24f");
  disc(ctx, 0, 0, 0.07, "#d8dcd6");
  ctx.restore();
  // Crosshead running in its slides
  box(ctx, x - 0.29, head - 0.13, x + 0.29, head + 0.13, "#5c6361");
  box(ctx, x - 0.29, head + 0.09, x + 0.29, head + 0.13, "rgba(255,250,235,0.35)");
  for (const side of [-0.26, 0.2]) box(ctx, x + side, head - 0.17, x + side + 0.06, head + 0.17, "#b18c42");
  disc(ctx, x, head, 0.08, "#c5cac4");
  disc(ctx, x, head, 0.045, "#6d7472");
}

function pointer(ctx, x, y, angle, length, colour = "#15120c") {
  stroke(ctx, [[x - Math.cos(angle) * length * 0.25, y - Math.sin(angle) * length * 0.25], [x + Math.cos(angle) * length, y + Math.sin(angle) * length]], colour, 0.018);
  disc(ctx, x, y, 0.018, "#8f7136");
}

function readings(ctx, time, systems) {
  // Steam at the three stages of the engine, each lower than the last
  GAUGES.forEach(({ x, y }, i) => {
    const share = (systems.pressure / 220) * [0.55, 0.78, 1][i] + Math.sin(time * 0.7 + i) * 0.008;
    pointer(ctx, x, y, Math.PI * (1.2 - Math.min(1, share) * 1.4), 0.09);
  });
  pointer(ctx, ORDER_DIAL.x, ORDER_DIAL.y, orderAngle(Math.max(0, TELEGRAPH.findIndex((order) => order.id === systems.telegraph))), 0.15, "#8a2a1e");
  // Switchboard: needles up and blades home while there is current; both drop when the breaker goes
  const { x0, x1, y0, y1 } = BOARD;
  const live = systems.power ? 0.68 + Math.sin(time * 3.1) * 0.015 : 0;
  pointer(ctx, x0 + 0.27, y1 - 0.27, Math.PI * (1.2 - live * 1.4), 0.11);
  pointer(ctx, x1 - 0.27, y1 - 0.27, Math.PI * (1.2 - live * 1.1), 0.11);
  for (const x of [x0 + 0.18, x0 + 0.36, x1 - 0.36, x1 - 0.18]) box(ctx, x - 0.014, y0 + 0.18, x + 0.014, y0 + 0.5, "#d08a4e");
  const throwUp = systems.breakerTripped ? -0.1 + (systems.breakerReset ?? 0) * 0.2 : 0.1;
  const mid = (x0 + x1) / 2;
  stroke(ctx, [[mid, y0 + 0.77], [mid, y0 + 0.77 + throwUp]], "#c5cac4", 0.03);
  disc(ctx, mid, y0 + 0.77 + throwUp, 0.035, systems.breakerTripped ? "#c8402a" : "#1a1a1a");
  // Pump valves: green and open, or red and shut with the wheel turned across
  for (const { id, x, y } of VALVES) {
    const open = systems.valves[id];
    ctx.save();
    ctx.translate(x, y + 0.1);
    ctx.rotate(open ? 0 : Math.PI / 4);
    ctx.strokeStyle = open ? "#4f8f5a" : "#a83a2a";
    ctx.lineWidth = 0.028;
    ctx.beginPath();
    ctx.arc(0, 0, 0.1, 0, TAU);
    ctx.moveTo(-0.1, 0);
    ctx.lineTo(0.1, 0);
    ctx.moveTo(0, -0.1);
    ctx.lineTo(0, 0.1);
    ctx.stroke();
    ctx.restore();
    disc(ctx, x, y + 0.1, 0.028, "#c9a24f");
  }
}
