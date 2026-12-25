// The wheelhouse and the chart room, painted in detail with the tools in metal.js. The
// panelling and furniture are painted once; the wheel, compass, telegraph and clock follow
// the ship and are drawn each frame. Without the textures drawBridgeRoom returns false and
// scene.js draws the plain rooms.
import { BRIDGE_ROOF, FLOORS } from "../game/ship.js";
import { TELEGRAPH } from "../game/systems.js";
import { hash } from "../game/world.js";
import { bar, disc, LIT, MAHOGANY, plank, shadowed, shape, stroke, TEAK } from "./fittings.js";
import { books, BRASS, clockFace, clockHands, panelling, WOOD } from "./joinery.js";
import { box, getSurfaces, glow, label, rivet, sheet, vertical } from "./metal.js";

const TAU = Math.PI * 2;
const X0 = 52;
const X1 = 60;
const Y = FLOORS.bridge;
const TOP = BRIDGE_ROOF;
const WHEEL = { x: 57.2, y: Y + 1.2 };
const COMPASS = { x: 56.2, y: Y + 1.13 };
const ORDER = { x: 58.8, y: Y + 1.25 };
const CLOCK = { x: 54.62, y: Y + 1.95 };

let art; // undefined until tried, null when the textures are missing

function getArt(windows) {
  if (art !== undefined) return art;
  if (!getSurfaces()) return (art = null);
  const { canvas, c } = sheet(X0, X1, Y, TOP);
  panelling(c, X0, X1, Y, TOP, WOOD);
  for (const [room, xs] of Object.entries(windows)) if (room === "wheelhouse" || room === "chartroom") for (const x of xs) windowFrame(c, x);
  chartRoom(c);
  wheelhouse(c);
  return (art = canvas);
}

// ───────────────────────────── painted once ─────────────────────────────
function windowFrame(c, x) {
  const y = Y + 1.05;
  shadowed(c, 12, () => box(c, x - 0.46, y - 0.02, x + 0.46, y + 1.12, "#3a1c10"));
  for (const e of [x - 0.46, x + 0.37]) plank(c, e, y - 0.02, e + 0.09, y + 1.12, MAHOGANY, Math.round(e * 10), false);
  for (const e of [y, y + 1.02]) plank(c, x - 0.46, e, x + 0.46, e + 0.1, MAHOGANY, Math.round(e * 10));
  // Cut out the panes: the weather is drawn behind
  c.clearRect(x - 0.37, y + 0.08, 0.74, 0.94);
  plank(c, x - 0.025, y + 0.08, x + 0.025, y + 1.02, MAHOGANY, Math.round(x * 10) + 7, false);
  for (const l of [x - 0.37, x + 0.025]) {
    box(c, l, y + 0.08, l + 0.345, y + 1.02, "rgba(170,195,200,0.06)");
    shape(c, [[l + 0.04, y + 0.3], [l + 0.18, y + 1.0], [l + 0.27, y + 1.0], [l + 0.13, y + 0.3]], "rgba(255,255,255,0.09)");
    // Salt dried in the lower corners
    for (let i = 0; i < 14; i += 1) disc(c, l + 0.01 + hash(i, Math.round(l * 10)) * 0.32, y + 0.09 + hash(i, 5) ** 2 * 0.3, 0.004 + hash(i, 6) * 0.007, "rgba(225,232,230,0.28)");
  }
  box(c, x - 0.37, y + 0.98, x + 0.37, y + 1.02, "rgba(0,0,0,0.45)");
  // Sill, and the leather strap that lets the sash down
  plank(c, x - 0.52, y - 0.05, x + 0.52, y + 0.03, MAHOGANY, Math.round(x * 10) + 9);
  box(c, x - 0.52, y + 0.015, x + 0.52, y + 0.03, LIT);
  box(c, x - 0.03, y - 0.27, x + 0.03, y + 0.0, "#2c1a10");
  rivet(c, x, y - 0.03, 0.022);
}

function chartRoom(c) {
  // Chart table: shallow drawers with cup handles
  shadowed(c, 18, () => box(c, 52.58, Y, 54.72, Y + 0.95, "#3a1c10"));
  plank(c, 52.58, Y, 54.72, Y + 0.95, MAHOGANY, 400);
  for (let row = 0; row < 4; row += 1) for (let col = 0; col < 2; col += 1) {
    const [x, y] = [52.66 + col * 1.01, Y + 0.1 + row * 0.205];
    box(c, x, y, x + 0.97, y + 0.185, "rgba(0,0,0,0.55)");
    plank(c, x + 0.012, y + 0.014, x + 0.958, y + 0.175, [118, 64, 36], 410 + row * 2 + col);
    box(c, x + 0.012, y + 0.163, x + 0.958, y + 0.175, LIT);
    for (const h of [x + 0.24, x + 0.73]) {
      c.beginPath();
      c.ellipse(h, y + 0.08, 0.055, 0.04, 0, 0, Math.PI);
      c.fillStyle = "#c9a24f";
      c.fill();
    }
  }
  plank(c, 52.48, Y + 0.95, 54.82, Y + 1.04, TEAK, 420);
  box(c, 52.48, Y + 1.025, 54.82, Y + 1.04, LIT);
  // The chart, curling at the edge, held down by a lead weight and the parallel rule
  shape(c, [[52.82, Y + 1.04], [54.18, Y + 1.04], [54.24, Y + 1.1], [54.1, Y + 1.075], [52.9, Y + 1.075], [52.78, Y + 1.12]], "#e0d6b8");
  stroke(c, [[52.95, Y + 1.06], [54.05, Y + 1.06]], "rgba(50,60,90,0.6)", 0.01);
  box(c, 53.1, Y + 1.075, 53.55, Y + 1.105, "#2a211a");
  for (const h of [53.2, 53.45]) disc(c, h, Y + 1.11, 0.018, "#c9a24f");
  box(c, 53.75, Y + 1.075, 53.87, Y + 1.13, "#4b4f50");
  stroke(c, [[53.95, Y + 1.08], [54.0, Y + 1.23], [54.06, Y + 1.08]], "#c9a24f", 0.014);
  // Chronometer in its box, lid up
  shadowed(c, 8, () => box(c, 54.3, Y + 1.04, 54.62, Y + 1.24, "#4a2616"));
  plank(c, 54.3, Y + 1.04, 54.62, Y + 1.24, MAHOGANY, 430);
  plank(c, 54.31, Y + 1.24, 54.61, Y + 1.5, MAHOGANY, 431);
  box(c, 54.34, Y + 1.27, 54.58, Y + 1.47, "#1f3a30");
  c.beginPath();
  c.ellipse(54.46, Y + 1.25, 0.11, 0.05, 0, 0, Math.PI);
  c.fillStyle = "#e6dfc9";
  c.fill();
  c.strokeStyle = "#c9a24f";
  c.lineWidth = 0.018;
  c.stroke();
  // Pilot books behind their bar, rolled charts in the rack above
  plank(c, 52.12, Y + 1.66, 53.1, Y + 1.71, MAHOGANY, 440);
  books(c, 52.17, 53.05, Y + 1.71);
  bar(c, [[52.12, Y + 1.8], [53.1, Y + 1.8]], 0.018, "brass");
  for (let i = 0; i < 5; i += 1) {
    const x = 52.22 + i * 0.19;
    disc(c, x, Y + 2.2, 0.08, "#8f866c");
    disc(c, x - 0.008, Y + 2.208, 0.068, "#d9d0b4");
    c.beginPath();
    c.arc(x, Y + 2.2, 0.04, 0, TAU);
    c.strokeStyle = "rgba(80,66,40,0.7)";
    c.lineWidth = 0.008;
    c.stroke();
  }
  plank(c, 52.12, Y + 2.08, 53.1, Y + 2.13, MAHOGANY, 441);
  clockFace(c, CLOCK);
}

function wheelhouse(c) {
  // Speaking tube to the engine room, with its whistle in
  bar(c, [[55.22, TOP - 0.16], [55.22, Y + 1.5]], 0.06, "brass");
  shape(c, [[55.17, Y + 1.5], [55.27, Y + 1.5], [55.31, Y + 1.38], [55.13, Y + 1.38]], "#c9a24f");
  box(c, 55.19, Y + 1.33, 55.25, Y + 1.39, "#5d4720");
  label(c, "E.R.", 55.22, Y + 1.24, 0.07, "#d3b468");
  // Flag locker, a pigeonhole to each flag
  const flags = ["#a83a2a", "#d8d0b8", "#2f4f8a", "#cda33a", "#d8d0b8", "#a83a2a", "#1e1e20", "#2f4f8a"];
  shadowed(c, 12, () => box(c, 59.13, Y, 59.88, Y + 0.86, "#3a1c10"));
  plank(c, 59.13, Y, 59.88, Y + 0.86, MAHOGANY, 450);
  for (let i = 0; i < 8; i += 1) {
    const [x, y] = [59.17 + (i % 4) * 0.172, Y + 0.2 + Math.floor(i / 4) * 0.3];
    box(c, x, y, x + 0.15, y + 0.26, "#120906");
    box(c, x + 0.015, y + 0.01, x + 0.135, y + 0.11 + hash(i, 8) * 0.06, flags[i]);
    box(c, x + 0.015, y + 0.055, x + 0.135, y + 0.066, "rgba(0,0,0,0.35)");
  }
  // Teak grating for the helmsman to stand on
  box(c, 56.65, Y, 57.95, Y + 0.075, "#1a0f08");
  for (let x = 56.65; x < 57.94; x += 0.1) plank(c, x, Y, x + 0.055, Y + 0.075, TEAK, Math.round(x * 100));
  plank(c, 56.63, Y + 0.05, 57.97, Y + 0.08, TEAK, 455);
  // Steering stand
  shadowed(c, 12, () => shape(c, [[57.0, Y + 0.08], [57.4, Y + 0.08], [57.3, Y + 0.9], [57.1, Y + 0.9]], "#3a2c12"));
  const brass = c.createLinearGradient(57.02, 0, 57.38, 0);
  for (const [at, colour] of [[0, "#4a3816"], [0.35, "#e0bf74"], [0.6, "#a98440"], [1, "#46340f"]]) brass.addColorStop(at, colour);
  shape(c, [[57.0, Y + 0.08], [57.4, Y + 0.08], [57.29, Y + 0.9], [57.11, Y + 0.9]], brass);
  for (const [y, w] of [[0.08, 0.24], [0.5, 0.17], [0.88, 0.14]]) box(c, 57.2 - w, Y + y, 57.2 + w, Y + y + 0.05, brass);
  disc(c, WHEEL.x, WHEEL.y, 0.2, "#6d5222");
  disc(c, WHEEL.x, WHEEL.y, 0.17, "#a98440");
  // Binnacle: fluted stand, soft-iron spheres, brass hood with a window on the card
  shadowed(c, 12, () => shape(c, [[55.92, Y], [56.48, Y], [56.38, Y + 0.98], [56.02, Y + 0.98]], "#3a1c10"));
  for (let i = 0; i < 6; i += 1) {
    const [a, b] = [i / 6, (i + 1) / 6];
    const at = (u, y) => [y ? 56.02 + u * 0.36 : 55.94 + u * 0.52, Y + (y ? 0.98 : 0.08)];
    shape(c, [at(a, 0), at(b, 0), at(b, 1), at(a, 1)], ["#54290f", "#7d4526", "#96562f", "#844a28", "#663618", "#40200e"][i]);
    stroke(c, [at(a, 0), at(a, 1)], "rgba(0,0,0,0.55)", 0.01);
  }
  plank(c, 55.88, Y, 56.52, Y + 0.09, MAHOGANY, 460);
  box(c, 55.78, Y + 1.02, 56.62, Y + 1.05, "#8f7136");
  for (const [x, dark, light] of [[55.8, "#4a120e", "#c4483a"], [56.6, "#10244a", "#5078b8"]]) {
    disc(c, x, Y + 1.09, 0.1, dark);
    glow(c, x - 0.03, Y + 1.12, 0.065, light);
  }
  c.beginPath();
  c.ellipse(COMPASS.x, Y + 0.98, 0.24, 0.42, 0, 0, Math.PI);
  const hood = c.createLinearGradient(55.96, 0, 56.44, 0);
  for (const [at, colour] of [[0, "#54401a"], [0.35, "#ecca80"], [0.6, "#b08a44"], [1, "#46340f"]]) hood.addColorStop(at, colour);
  c.fillStyle = hood;
  c.fill();
  box(c, 55.94, Y + 0.95, 56.46, Y + 1.0, "#a98440");
  disc(c, COMPASS.x, COMPASS.y, 0.128, "#5d4720");
  // Engine telegraph
  shadowed(c, 10, () => box(c, 58.72, Y + 0.05, 58.88, Y + 1.0, "#3a2c12"));
  bar(c, [[58.8, Y + 0.05], [58.8, Y + 1.0]], 0.13, "brass");
  box(c, 58.62, Y, 58.98, Y + 0.07, "#8f7136");
  shadowed(c, 12, () => disc(c, ORDER.x, ORDER.y, 0.29, "#8f7136"));
  disc(c, ORDER.x, ORDER.y, 0.28, vertical(c, ORDER.y - 0.28, ORDER.y + 0.28, BRASS));
  disc(c, ORDER.x, ORDER.y, 0.235, "#e2dbc5");
  TELEGRAPH.forEach((order, i) => {
    for (const side of [-0.5, 0.5]) {
      const a = orderAngle(i + side);
      stroke(c, [[ORDER.x + Math.cos(a) * 0.07, ORDER.y + Math.sin(a) * 0.07], [ORDER.x + Math.cos(a) * 0.235, ORDER.y + Math.sin(a) * 0.235]], "#54401a", 0.009);
    }
    const a = orderAngle(i);
    label(c, order.id.toUpperCase(), ORDER.x + Math.cos(a) * 0.162, ORDER.y + Math.sin(a) * 0.162, 0.042, i ? "#241c12" : "#8a2a1e");
  });
  // Whistle lanyard with a turk's head on the end
  stroke(c, [[59.5, TOP - 0.16], [59.5, Y + 1.32]], "#b39d72", 0.022);
  for (let y = Y + 1.34; y < TOP - 0.2; y += 0.05) stroke(c, [[59.492, y], [59.508, y + 0.02]], "#6d5a38", 0.01);
  disc(c, 59.5, Y + 1.3, 0.04, "#d3bd8d");
  stroke(c, [[59.5, Y + 1.27], [59.5, Y + 1.18]], "#b39d72", 0.035);
}

const orderAngle = (i) => Math.PI * (0.93 - (i * 0.86) / (TELEGRAPH.length - 1));

// ───────────────────────────── each frame ─────────────────────────────
export function drawBridgeRoom(ctx, room, windows, glass, time, state) {
  if (room.id !== "wheelhouse" && room.id !== "chartroom") return false;
  const painted = getArt(windows);
  if (!painted) return false;
  for (const x of windows[room.id]) box(ctx, x - 0.4, Y + 1.1, x + 0.4, Y + 2.1, glass);
  // Each room shows its own part of the one painting
  const scale = painted.width / (X1 - X0);
  ctx.save();
  ctx.translate(room.x0, TOP);
  ctx.scale(1, -1);
  ctx.drawImage(painted, (room.x0 - X0) * scale, 0, (room.x1 - room.x0) * scale, painted.height, 0, 0, room.x1 - room.x0, TOP - Y);
  ctx.restore();
  if (room.id === "chartroom") clockHands(ctx, CLOCK, state.clock);
  else {
    compassCard(ctx, state.systems.heading, time);
    orderHandle(ctx, state.systems.telegraph);
    wheel(ctx, state.systems, time);
  }
  return true;
}

function compassCard(ctx, heading, time) {
  const { x, y } = COMPASS;
  disc(ctx, x, y, 0.105, "#e2dbc5");
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((heading * Math.PI) / 180 + Math.sin(time * 0.9) * 0.05);
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(TAU / 8);
    const long = i % 2 ? 0.055 : 0.09;
    shape(ctx, [[-0.016, 0.01], [0, long], [0.016, 0.01]], i === 7 ? "#a83a2a" : "#241c12");
  }
  ctx.restore();
  box(ctx, x - 0.006, y + 0.075, x + 0.006, y + 0.11, "#a83a2a"); // lubber line
}

function orderHandle(ctx, order) {
  const a = orderAngle(Math.max(0, TELEGRAPH.findIndex((entry) => entry.id === order)));
  const [dx, dy] = [Math.cos(a), Math.sin(a)];
  stroke(ctx, [[ORDER.x + dx * 0.2, ORDER.y + dy * 0.2], [ORDER.x + dx * 0.38, ORDER.y + dy * 0.38]], "#cda654", 0.035);
  stroke(ctx, [[ORDER.x + dx * 0.34, ORDER.y + dy * 0.34], [ORDER.x + dx * 0.45, ORDER.y + dy * 0.45]], "#3a1c10", 0.055);
  stroke(ctx, [[ORDER.x, ORDER.y], [ORDER.x + dx * 0.1, ORDER.y + dy * 0.1]], "#15120c", 0.02);
  disc(ctx, ORDER.x, ORDER.y, 0.03, "#8f7136");
}

function wheel(ctx, systems, time) {
  // Jammed, it stands dead still
  const sway = systems.steeringJammed ? 0 : Math.sin(time * 0.31) * 0.2;
  ctx.save();
  ctx.translate(WHEEL.x, WHEEL.y);
  ctx.rotate(sway + (systems.heading * Math.PI) / 90);
  for (let i = 0; i < 8; i += 1) {
    ctx.rotate(TAU / 8);
    box(ctx, -0.022, 0.08, 0.022, 0.42, "#6e3a1e");
    box(ctx, -0.022, 0.08, -0.008, 0.42, "rgba(255,226,190,0.3)");
    box(ctx, -0.03, 0.2, 0.03, 0.28, "#8a4c2a");
    // Turned handle; the king spoke has its brass cap
    shape(ctx, [[-0.016, 0.5], [-0.03, 0.57], [-0.018, 0.66], [0.018, 0.66], [0.03, 0.57], [0.016, 0.5]], i === 7 ? "#cda654" : "#7d4526");
    box(ctx, -0.02, 0.5, -0.008, 0.64, "rgba(255,226,190,0.3)");
  }
  const ring = (r, width, colour) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.lineWidth = width;
    ctx.strokeStyle = colour;
    ctx.stroke();
  };
  ring(0.46, 0.09, "#3a1c10");
  ring(0.46, 0.074, "#7d4526");
  ring(0.485, 0.014, "rgba(255,226,190,0.35)");
  ring(0.445, 0.016, "#cda654");
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) * TAU) / 8;
    stroke(ctx, [[Math.cos(a) * 0.425, Math.sin(a) * 0.425], [Math.cos(a) * 0.5, Math.sin(a) * 0.5]], "rgba(20,8,3,0.7)", 0.008);
  }
  disc(ctx, 0, 0, 0.115, "#5d4720");
  disc(ctx, 0, 0, 0.1, "#cda654");
  disc(ctx, 0, 0, 0.045, "#7a5e2a");
  ctx.restore();
}
