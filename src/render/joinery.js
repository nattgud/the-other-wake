// Joinery and small brass shared by the living quarters: panelled walls, portholes, books,
// clocks, chairs. Used by bridge.js, quarters.js and crewrooms.js.
import { hash } from "../game/world.js";
import { bar, disc, LIT, MAHOGANY, plank, shadowed, shape, stroke } from "./fittings.js";
import { box, rivet, vertical } from "./metal.js";

const TAU = Math.PI * 2;
export const BRASS = [[0, "#5d4720"], [0.6, "#cda654"], [1, "#8f7136"]];
export const WOOD = { board: [92, 50, 30], frame: MAHOGANY, panel: [92, 50, 30], grain: 1 };
export const CREAM = { board: [198, 188, 158], frame: [112, 66, 38], panel: [128, 78, 46], grain: 0.35 };

// Narrow boards above, framed panels below the rail, painted beams overhead
export function panelling(c, x0, x1, y, top, { board, frame, panel, grain }) {
  const seed = Math.round(x0 * 7 + y * 31) + 900;
  for (let i = 0, x = x0; x < x1 - 0.01; i += 1, x += 0.16) {
    const flat = board.map((v) => Math.round(v * (0.93 + hash(seed + i, 2) * 0.12)));
    if (grain === 1) plank(c, x, y, x + 0.16, top, board, seed + i, false);
    else box(c, x, y, x + 0.16, top, `rgb(${flat.join(",")})`);
    box(c, x, y, x + 0.01, top, `rgba(12,5,2,${0.6 * grain})`);
    box(c, x + 0.01, y, x + 0.018, top, "rgba(255,236,206,0.12)");
  }
  const n = Math.round((x1 - x0) / 0.8);
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i += 1) {
    const x = x0 + i * w;
    plank(c, x, y, x + w, y + 0.92, frame, seed + i + 100);
    box(c, x + 0.08, y + 0.2, x + w - 0.08, y + 0.82, "rgba(0,0,0,0.5)");
    plank(c, x + 0.11, y + 0.24, x + w - 0.1, y + 0.8, panel, seed + i + 120, false);
    box(c, x + 0.11, y + 0.235, x + w - 0.1, y + 0.25, LIT);
    box(c, x - 0.006, y, x + 0.006, y + 0.92, "rgba(0,0,0,0.5)");
  }
  plank(c, x0, y, x1, y + 0.13, frame, seed + 140);
  box(c, x0, y + 0.12, x1, y + 0.13, LIT);
  plank(c, x0, y + 0.9, x1, y + 0.98, frame, seed + 141);
  box(c, x0, y + 0.965, x1, y + 0.98, LIT);
  box(c, x0, y + 0.84, x1, y + 0.9, "rgba(0,0,0,0.35)");
  box(c, x0, top - 0.55, x1, top, vertical(c, top - 0.55, top, [[0, "rgba(0,0,0,0)"], [1, "rgba(0,0,0,0.5)"]]));
  box(c, x0, top - 0.16, x1, top, "#b9b09a");
  box(c, x0, top - 0.16, x1, top - 0.12, "#7c745f");
  for (let x = x0 + 0.4; x < x1; x += 0.8) {
    box(c, x, top - 0.24, x + 0.14, top, "#a89f89");
    box(c, x, top - 0.24, x + 0.02, top, LIT);
    box(c, x + 0.11, top - 0.24, x + 0.14, top, "rgba(0,0,0,0.35)");
  }
  box(c, x0, y, x1, y + 0.5, vertical(c, y, y + 0.5, [[0, "rgba(0,0,0,0.4)"], [1, "rgba(0,0,0,0)"]]));
}

// A brass scuttle with its bolts and hinge. The glass is cut out: the weather is drawn behind.
export function scuttle(c, x, y) {
  shadowed(c, 10, () => disc(c, x, y, 0.25, "#5d4720"));
  disc(c, x, y, 0.245, vertical(c, y - 0.24, y + 0.24, BRASS));
  for (let i = 0; i < 8; i += 1) rivet(c, x + Math.cos((i * TAU) / 8 + 0.39) * 0.22, y + Math.sin((i * TAU) / 8 + 0.39) * 0.22, 0.014);
  disc(c, x, y, 0.196, "#4a3816");
  box(c, x - 0.29, y - 0.05, x - 0.22, y + 0.05, "#8f7136");
  shape(c, [[x + 0.21, y - 0.035], [x + 0.32, y - 0.02], [x + 0.32, y + 0.02], [x + 0.21, y + 0.035]], "#cda654");
  c.save();
  c.globalCompositeOperation = "destination-out";
  disc(c, x, y, 0.18, "#000");
  c.restore();
  c.beginPath();
  c.arc(x, y, 0.135, 2.1, 3.1);
  c.strokeStyle = "rgba(255,255,255,0.24)";
  c.lineWidth = 0.026;
  c.stroke();
  for (let i = 0; i < 14; i += 1) disc(c, x + (hash(i, Math.round(x * 10)) - 0.5) * 0.24, y - 0.15 + hash(i, 4) ** 2 * 0.14, 0.006, "rgba(225,232,230,0.3)");
}

export function books(c, x0, x1, y) {
  const covers = ["#6a2a22", "#2c4a36", "#34385c", "#7a5626", "#51433a"];
  for (let i = 0, x = x0; x < x1 - 0.1; i += 1) {
    const w = 0.055 + hash(i, 1) * 0.05;
    const h = 0.23 + hash(i, 2) * 0.1;
    box(c, x, y, x + w, y + h, covers[i % 5]);
    box(c, x, y, x + 0.012, y + h, "rgba(255,240,215,0.25)");
    box(c, x + 0.012, y + h * 0.7, x + w - 0.008, y + h * 0.78, "#c9a24f");
    x += w + 0.006;
  }
}

// A round brass instrument with a pale face
export function face(c, x, y, r) {
  shadowed(c, 10, () => disc(c, x, y, r, "#8f7136"));
  disc(c, x, y, r * 0.95, vertical(c, y - r, y + r, BRASS));
  disc(c, x, y, r * 0.78, "#e2dbc5");
}

export function clockFace(c, { x, y }) {
  face(c, x, y, 0.2);
  for (let i = 0; i < 12; i += 1) {
    const a = (i * TAU) / 12;
    const from = i % 3 ? 0.13 : 0.112;
    stroke(c, [[x + Math.cos(a) * from, y + Math.sin(a) * from], [x + Math.cos(a) * 0.146, y + Math.sin(a) * 0.146]], "#241c12", 0.012);
  }
}

export function clockHands(ctx, { x, y }, clock) {
  // The ship's clock counts minutes from six in the evening
  const minutes = 18 * 60 + clock;
  for (const [turn, length, width] of [[minutes / 720, 0.085, 0.02], [minutes / 60, 0.13, 0.013]]) {
    const a = Math.PI / 2 - turn * TAU;
    stroke(ctx, [[x, y], [x + Math.cos(a) * length, y + Math.sin(a) * length]], "#15120c", width);
  }
  disc(ctx, x, y, 0.016, "#8f7136");
}

// A swivel chair, its pillar screwed to the deck. dir is the way its sitter faces.
export function chair(c, x, y, dir, leather = "#6a2a22") {
  box(c, x - 0.15, y, x + 0.15, y + 0.035, "#3b3f3f");
  box(c, x - 0.03, y, x + 0.03, y + 0.42, "#565d59");
  box(c, x - 0.03, y, x - 0.012, y + 0.42, LIT);
  plank(c, x - 0.23, y + 0.4, x + 0.23, y + 0.45, MAHOGANY, Math.round(x * 10));
  c.beginPath();
  c.roundRect(x - 0.22, y + 0.44, 0.44, 0.075, 0.03);
  c.fillStyle = leather;
  c.fill();
  box(c, x - 0.19, y + 0.495, x + 0.19, y + 0.508, LIT);
  const back = x - dir * 0.21;
  stroke(c, [[back, y + 0.42], [back - dir * 0.05, y + 0.96]], "#6b3820", 0.045);
  stroke(c, [[back - dir * 0.025, y + 0.66], [back - dir * 0.05, y + 0.93]], leather, 0.085);
  disc(c, back - dir * 0.052, y + 0.97, 0.032, "#8a4c2a");
}

// Cloth lying over something, with a few folds
export function cloth(c, x0, y0, x1, y1, colour, seed) {
  box(c, x0, y0, x1, y1, colour);
  for (let i = 0, n = Math.round((x1 - x0) / 0.12); i < n; i += 1) {
    const x = x0 + ((i + hash(seed, i)) / n) * (x1 - x0);
    box(c, x, y0, x + 0.02, y1, "rgba(0,0,0,0.16)");
    box(c, x + 0.02, y0, x + 0.03, y1, "rgba(255,250,235,0.14)");
  }
}

export function drawer(c, x0, y0, x1, y1, seed) {
  box(c, x0, y0, x1, y1, "rgba(0,0,0,0.55)");
  plank(c, x0 + 0.014, y0 + 0.014, x1 - 0.014, y1 - 0.01, [118, 64, 36], seed);
  box(c, x0 + 0.014, y1 - 0.022, x1 - 0.014, y1 - 0.01, LIT);
  const m = (x0 + x1) / 2;
  bar(c, [[m - 0.06, (y0 + y1) / 2], [m + 0.06, (y0 + y1) / 2]], 0.022, "brass");
}
