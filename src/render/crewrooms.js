// The engineers' mess, the galley and the crew's fo'c'sle, painted in detail. quarters.js
// paints each once and calls `live` every frame for whatever swings, slides or steams.
import { hash } from "../game/world.js";
import { bar, disc, LIT, MAHOGANY, plank, shadowed, shape, stroke } from "./fittings.js";
import { cloth, CREAM, drawer } from "./joinery.js";
import { box, glow, label, rivet, rivets, vertical } from "./metal.js";

const TAU = Math.PI * 2;
const PINE = [150, 108, 66];
const WHITE = { board: [206, 204, 192], frame: [120, 116, 104], panel: [150, 146, 132], grain: 0.25 };

function rounded(c, x, y, w, h, r, fill) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

// Light on something round and upright, from x0 to x1
function round(c, x0, x1, dark, mid, light) {
  const g = c.createLinearGradient(x0, 0, x1, 0);
  for (const [at, colour] of [[0, dark], [0.3, light], [0.6, mid], [1, dark]]) g.addColorStop(at, colour);
  return g;
}

function mug(c, x, y, colour) {
  rounded(c, x - 0.055, y, 0.11, 0.115, 0.012, colour);
  box(c, x - 0.055, y + 0.1, x + 0.055, y + 0.115, "#27364a");
  box(c, x - 0.04, y + 0.01, x - 0.025, y + 0.095, "rgba(255,255,255,0.4)");
  c.beginPath();
  c.arc(x + 0.06, y + 0.055, 0.032, -Math.PI / 2, Math.PI / 2);
  c.strokeStyle = colour;
  c.lineWidth = 0.015;
  c.stroke();
}

function paper(c, x, y, w, h, tilt, colour = "#ddd5bb") {
  c.save();
  c.translate(x, y);
  c.rotate(tilt);
  box(c, -w / 2, -h, w / 2, 0, colour);
  for (let k = 1; k < h / 0.045 - 1; k += 1) box(c, -w * 0.38, -k * 0.045 - 0.02, w * (0.36 - hash(k, Math.round(x * 50)) * 0.2), -k * 0.045 - 0.012, "rgba(40,34,26,0.5)");
  disc(c, 0, -0.012, 0.01, "#a83a2a");
  c.restore();
}

// ───────────────────────────── engineers' mess ─────────────────────────────
function mess(c, y) {
  // Shelf with a fiddle rail, mugs hung and standing
  for (const x of [34.98, 38.0]) shape(c, [[x, y + 1.96], [x + 0.04, y + 1.96], [x + 0.04, y + 1.82], [x, y + 1.88]], "#5a3a1c");
  shadowed(c, 8, () => box(c, 34.9, y + 1.94, 38.12, y + 1.99, "#5a3a1c"));
  plank(c, 34.9, y + 1.94, 38.12, y + 1.99, PINE, 800);
  for (let m = 0; m < 9; m += 1) mug(c, 35.1 + m * 0.33, y + 1.99, m % 3 ? "#e0dccf" : "#3f6284");
  bar(c, [[34.9, y + 2.05], [38.12, y + 2.05]], 0.016, "teak");
  // Notices, and the watch bill nobody reads any more
  shadowed(c, 8, () => box(c, 36.02, y + 1.24, 36.98, y + 1.84, "#5a3a1c"));
  plank(c, 36.02, y + 1.24, 36.98, y + 1.84, PINE, 801);
  box(c, 36.07, y + 1.29, 36.93, y + 1.79, "#4d5a48");
  paper(c, 36.24, y + 1.76, 0.25, 0.36, 0.04);
  paper(c, 36.53, y + 1.75, 0.22, 0.26, -0.06, "#d8c9a0");
  paper(c, 36.79, y + 1.77, 0.2, 0.42, 0.02);
  // Boiler suits on their pegs
  plank(c, 38.2, y + 1.76, 38.84, y + 1.83, PINE, 802);
  for (const [x, colour] of [[38.36, "#4a5a6c"], [38.67, "#5c5648"]]) {
    disc(c, x, y + 1.77, 0.022, "#c9a24f");
    shape(c, [[x - 0.05, y + 1.76], [x + 0.05, y + 1.76], [x + 0.14, y + 1.62], [x + 0.12, y + 0.86], [x - 0.12, y + 0.86], [x - 0.14, y + 1.62]], colour);
    stroke(c, [[x, y + 1.7], [x + 0.01, y + 0.88]], "rgba(0,0,0,0.35)", 0.014);
    stroke(c, [[x - 0.09, y + 1.6], [x - 0.08, y + 0.9]], "rgba(255,255,255,0.13)", 0.02);
    for (let i = 0; i < 5; i += 1) glow(c, x + (hash(i, Math.round(x * 10)) - 0.5) * 0.18, y + 0.95 + hash(i, 5) * 0.6, 0.05, "rgba(10,8,6,0.5)");
  }
  // Table under oilcloth, benches bolted either side
  plank(c, 34.62, y + 0.4, 38.42, y + 0.47, PINE, 803);
  box(c, 34.62, y + 0.455, 38.42, y + 0.47, LIT);
  for (const x of [34.95, 36.5, 38.05]) {
    plank(c, x - 0.035, y, x + 0.035, y + 0.4, PINE, Math.round(x * 10), false);
    shape(c, [[x - 0.13, y], [x + 0.13, y], [x + 0.03, y + 0.1], [x - 0.03, y + 0.1]], "#5a3a1c");
  }
  for (const x of [34.8, 38.14]) plank(c, x, y, x + 0.1, y + 0.74, PINE, Math.round(x * 10) + 1, false);
  shadowed(c, 12, () => box(c, 34.58, y + 0.7, 38.46, y + 0.8, "#5a3a1c"));
  plank(c, 34.58, y + 0.71, 38.46, y + 0.8, PINE, 804);
  for (let i = 0; i < 48; i += 1) box(c, 34.58 + i * 0.081, y + 0.74, 34.58 + i * 0.081 + 0.0405, y + 0.81, i % 2 ? "#a84436" : "#d8d0ba");
  for (let i = 0; i < 48; i += 1) box(c, 34.62 + i * 0.081, y + 0.7, 34.66 + i * 0.081, y + 0.74, i % 2 ? "#d8d0ba" : "#8f382c");
  // Teapot, bread, tin plates and a hand of cards left face down
  rounded(c, 36.18, y + 0.81, 0.3, 0.2, 0.08, "#2f5570");
  box(c, 36.22, y + 0.95, 36.28, y + 0.98, "rgba(255,255,255,0.4)");
  disc(c, 36.33, y + 1.03, 0.022, "#1b2a38");
  stroke(c, [[36.47, y + 0.88], [36.57, y + 0.98]], "#2f5570", 0.035);
  c.beginPath();
  c.arc(36.17, y + 0.91, 0.06, Math.PI / 2, Math.PI * 1.5);
  c.strokeStyle = "#1b2a38";
  c.lineWidth = 0.02;
  c.stroke();
  for (const x of [35.25, 37.2]) {
    c.beginPath();
    c.ellipse(x, y + 0.82, 0.15, 0.022, 0, 0, TAU);
    c.fillStyle = "#e6e2d6";
    c.fill();
    stroke(c, [[x - 0.14, y + 0.825], [x + 0.14, y + 0.825]], "#2f4f8a", 0.009);
  }
  mug(c, 35.55, y + 0.81, "#e0dccf");
  mug(c, 37.5, y + 0.81, "#e0dccf");
  rounded(c, 36.72, y + 0.81, 0.28, 0.13, 0.06, "#a86c34");
  for (let i = 0; i < 3; i += 1) stroke(c, [[36.79 + i * 0.07, y + 0.9], [36.82 + i * 0.07, y + 0.94]], "#d8a868", 0.014);
  for (let i = 0; i < 4; i += 1) box(c, 37.76 + i * 0.07, y + 0.81, 37.86 + i * 0.07, y + 0.818 + i * 0.004, i % 2 ? "#e6dfc9" : "#8a2a1e");
}

// ───────────────────────────── galley ─────────────────────────────
function galley(c, y) {
  // White tiles to shoulder height, a dark course along the top
  for (let row = 0; row < 12; row += 1) for (let i = 0; i < 43; i += 1) {
    const x = 39 + i * 0.12 - (row % 2) * 0.06;
    const shade = 196 + Math.round(hash(row, i) * 26);
    box(c, x, y + row * 0.12, x + 0.112, y + row * 0.12 + 0.112, row === 11 ? "#34505a" : `rgb(${shade},${shade - 3},${shade - 14})`);
    box(c, x, y + row * 0.12 + 0.1, x + 0.112, y + row * 0.12 + 0.112, "rgba(255,255,255,0.22)");
    if (hash(row + 40, i) > 0.965) stroke(c, [[x, y + row * 0.12 + 0.03], [x + 0.07, y + row * 0.12 + 0.11]], "rgba(60,50,36,0.6)", 0.008);
  }
  box(c, 39, y, 44, y + 0.6, vertical(c, y, y + 0.6, [[0, "rgba(40,28,14,0.6)"], [1, "rgba(40,28,14,0)"]]));
  // Soot and steam-stain above the range
  glow(c, 41.8, y + 1.7, 0.9, "rgba(40,28,16,0.4)");
  // Flue with its damper
  box(c, 41.7, y + 0.96, 41.95, y + 2.8, round(c, 41.7, 41.95, "#151516", "#2f3032", "#5a5c5e"));
  for (const at of [1.5, 2.1, 2.6]) box(c, 41.67, y + at, 41.98, y + at + 0.05, "#434548");
  stroke(c, [[41.95, y + 1.72], [42.08, y + 1.72]], "#a9ada4", 0.022);
  // Copper pans on the rail
  bar(c, [[40.62, y + 2.2], [41.6, y + 2.2]], 0.026, "brass");
  for (const [x, r] of [[40.76, 0.13], [41.08, 0.115], [41.38, 0.1]]) {
    stroke(c, [[x, y + 2.19], [x, y + 2.19 - 0.2]], "#5d4720", 0.024);
    const cy = y + 1.99 - r;
    disc(c, x + 0.02, cy - 0.025, r, "rgba(0,0,0,0.35)");
    disc(c, x, cy, r, "#7a3f1e");
    disc(c, x, cy, r * 0.9, "#b8683a");
    glow(c, x - r * 0.3, cy + r * 0.35, r * 0.6, "rgba(255,206,160,0.75)");
  }
  // The range: black iron, bright rail, fire glowing behind the bars
  shadowed(c, 18, () => box(c, 40.6, y, 42.6, y + 0.92, "#131314"));
  box(c, 40.6, y + 0.07, 42.6, y + 0.92, vertical(c, y, y + 0.92, [[0, "#191a1b"], [1, "#3a3c3f"]]));
  for (const x of [40.64, 42.44]) box(c, x, y, x + 0.12, y + 0.08, "#202122");
  for (const [x0, x1, y0, y1] of [[40.76, 41.54, 0.42, 0.8], [40.76, 41.54, 0.15, 0.38], [41.64, 42.48, 0.15, 0.8]]) {
    rounded(c, x0, y + y0, x1 - x0, y1 - y0, 0.035, "#0e0f10");
    rounded(c, x0 + 0.02, y + y0 + 0.02, x1 - x0 - 0.04, y1 - y0 - 0.04, 0.025, "#303235");
    box(c, x0 + 0.05, y + y1 - 0.045, x1 - 0.05, y + y1 - 0.03, "rgba(255,255,255,0.14)");
    for (const h of [y0 + 0.06, y1 - 0.06]) box(c, x0 - 0.015, y + h - 0.025, x0 + 0.03, y + h + 0.025, "#565a5e");
  }
  label(c, "MERROW", 42.06, y + 0.6, 0.085, "#8a8e90");
  bar(c, [[41.76, y + 0.42], [42.36, y + 0.42]], 0.03, "brass");
  bar(c, [[40.96, y + 0.72], [41.34, y + 0.72]], 0.026, "brass");
  // Fire bars (they shine in the light mask at this very spot)
  box(c, 40.88, y + 0.22, 41.42, y + 0.35, "#120805");
  box(c, 40.9, y + 0.25, 41.4, y + 0.32, vertical(c, y + 0.25, y + 0.32, [[0, "#ffb050"], [1, "#d0522a"]]));
  for (let i = 0; i < 6; i += 1) box(c, 40.95 + i * 0.08, y + 0.21, 40.967 + i * 0.08, y + 0.36, "#1b1512");
  box(c, 40.52, y + 0.9, 42.68, y + 0.97, "#4b4e51");
  box(c, 40.52, y + 0.955, 42.68, y + 0.97, "rgba(255,255,255,0.3)");
  bar(c, [[40.5, y + 0.84], [42.7, y + 0.84]], 0.034, "brass");
  // Fiddle rail that keeps the pots aboard
  for (const x of [40.58, 41.6, 42.62]) bar(c, [[x, y + 0.97], [x, y + 1.13]], 0.022, "brass");
  // Dresser with a chopping board, knife and onions
  shadowed(c, 12, () => box(c, 39.52, y, 40.44, y + 0.86, "#5a3a1c"));
  plank(c, 39.52, y, 40.44, y + 0.86, PINE, 820);
  for (const x of [39.56, 39.99]) {
    drawer(c, x, y + 0.63, x + 0.41, y + 0.8, 821);
    box(c, x + 0.01, y + 0.1, x + 0.4, y + 0.59, "rgba(0,0,0,0.42)");
    plank(c, x + 0.03, y + 0.12, x + 0.38, y + 0.57, PINE, Math.round(x * 100), false);
  }
  plank(c, 39.48, y + 0.86, 40.48, y + 0.92, [186, 150, 104], 822);
  box(c, 39.6, y + 0.92, 40.05, y + 0.945, "#c9a270");
  shape(c, [[39.66, y + 0.945], [39.9, y + 0.945], [39.9, y + 0.985], [39.7, y + 0.975]], "#c5cac4");
  box(c, 39.9, y + 0.948, 40.02, y + 0.978, "#2a1a10");
  for (const [x, r] of [[40.16, 0.05], [40.26, 0.055], [40.21, 0.045]]) disc(c, x, y + 0.92 + r + (x === 40.21 ? 0.075 : 0), r, x === 40.26 ? "#b87c3a" : "#a0602c");
  bar(c, [[39.55, y + 1.98], [40.5, y + 1.98]], 0.026, "iron");
  // Sink under the plate rack
  box(c, 43.16, y, 43.88, y + 0.62, "rgba(0,0,0,0.35)");
  stroke(c, [[43.5, y + 0.62], [43.5, y + 0.3], [43.62, y + 0.22], [43.62, y]], "#8a6a3a", 0.05);
  rounded(c, 43.1, y + 0.6, 0.82, 0.32, 0.05, "#d6d3c6");
  box(c, 43.1, y + 0.87, 43.92, y + 0.92, "#eeebde");
  box(c, 43.13, y + 0.63, 43.89, y + 0.7, "rgba(0,0,0,0.16)");
  stroke(c, [[43.72, y + 0.92], [43.72, y + 1.12], [43.6, y + 1.12], [43.6, y + 1.06]], "#c9a24f", 0.03);
  plank(c, 43.18, y + 1.94, 43.92, y + 1.99, PINE, 830);
  plank(c, 43.18, y + 1.62, 43.92, y + 1.67, PINE, 831);
  for (let i = 0; i < 9; i += 1) {
    const x = 43.25 + i * 0.075;
    c.beginPath();
    c.ellipse(x, y + 1.8, 0.022, 0.13, 0, 0, TAU);
    c.fillStyle = i % 4 === 2 ? "#5b7ea0" : "#e8e4d8";
    c.fill();
    box(c, x + 0.03, y + 1.65, x + 0.042, y + 1.95, "#7a5a34");
  }
}

function galleyLive(ctx, time, y) {
  // Two pots slide in their fiddles as she rolls
  const slide = Math.sin(time * 0.6) * 0.04;
  const a = 40.8 + slide;
  const b = 42.03 - slide;
  rounded(ctx, a, y + 0.97, 0.52, 0.34, 0.04, round(ctx, a, a + 0.52, "#34373a", "#75797c", "#b9bdbe"));
  box(ctx, a - 0.02, y + 1.29, a + 0.54, y + 1.33, "#8f9496");
  disc(ctx, a + 0.26, y + 1.36, 0.028, "#1c1c1d");
  rounded(ctx, b, y + 0.97, 0.46, 0.24, 0.07, round(ctx, b, b + 0.46, "#5a2c14", "#a65c32", "#e09a68"));
  stroke(ctx, [[b + 0.44, y + 1.1], [b + 0.56, y + 1.22]], "#8a4a28", 0.045);
  ctx.beginPath();
  ctx.arc(b + 0.23, y + 1.2, 0.13, 0, Math.PI);
  ctx.strokeStyle = "#2a1a10";
  ctx.lineWidth = 0.024;
  ctx.stroke();
  bar(ctx, [[40.5, y + 1.11], [42.7, y + 1.11]], 0.02, "brass");
  // Steam off the spout
  for (let i = 0; i < 5; i += 1) {
    const u = (time * 0.35 + i / 5) % 1;
    disc(ctx, b + 0.58 + Math.sin(time * 1.3 + i * 2) * 0.05 * u + u * 0.08, y + 1.25 + u * 0.7, 0.03 + u * 0.08, `rgba(235,235,225,${0.16 * (1 - u)})`);
  }
  // Ladles on the rail
  for (let u = 0; u < 5; u += 1) {
    const x = 39.62 + u * 0.19;
    const end = x + Math.sin(time * 1.1 + u) * 0.03;
    stroke(ctx, [[x, y + 1.98], [end, y + 1.56]], "#8d9290", 0.02);
    if (u % 2) shape(ctx, [[end - 0.05, y + 1.57], [end + 0.05, y + 1.57], [end + 0.04, y + 1.42], [end - 0.04, y + 1.42]], "#9aa09e");
    else {
      disc(ctx, end, y + 1.51, 0.06, "#6c7270");
      disc(ctx, end - 0.01, y + 1.52, 0.045, "#b3b9b6");
    }
  }
}

// ───────────────────────────── crew's fo'c'sle ─────────────────────────────
const BLANKETS = [["#5f6a4a", "#6a4a3c"], ["#3c4a5c", "#6b6248"], ["#6a3a34", "#4c5a54"]];

function focsle(c, y) {
  for (let b = 0; b < 3; b += 1) {
    const x0 = 85 + b * 2.4;
    const x1 = x0 + 1.95;
    box(c, x0, y, x1, y + 1.0, "rgba(10,6,4,0.4)");
    // Boots and a kit bag stowed under the bottom bunk
    for (let i = 0; i < 2; i += 1) {
      const bx = x0 + 0.35 + i * 0.16 + b * 0.25;
      shape(c, [[bx, y], [bx + 0.17, y], [bx + 0.16, y + 0.06], [bx + 0.08, y + 0.08], [bx + 0.08, y + 0.19], [bx, y + 0.19]], i ? "#2a211b" : "#382c23");
    }
    rounded(c, x0 + 1.3, y, 0.46, 0.17, 0.07, "#8a8064");
    [0.22, 0.98].forEach((level, k) => {
      // Mattress, blanket, pillow behind a leeboard
      const colour = BLANKETS[b][k];
      cloth(c, x0 + 0.07, y + level + 0.1, x1 - 0.07, y + level + 0.24, "#a89f84", b * 7 + k);
      shape(c, [[x0 + 0.5, y + level + 0.1], [x1 - 0.07, y + level + 0.1], [x1 - 0.07, y + level + 0.25], [x0 + 1.5, y + level + 0.31 - k * 0.03], [x0 + 1.0, y + level + 0.27], [x0 + 0.55, y + level + 0.28]], colour);
      stroke(c, [[x0 + 0.6, y + level + 0.265], [x1 - 0.1, y + level + 0.24]], "rgba(255,245,220,0.2)", 0.014);
      for (let i = 0; i < 6; i += 1) stroke(c, [[x0 + 0.7 + i * 0.2, y + level + 0.12], [x0 + 0.66 + i * 0.2 + hash(i, b) * 0.1, y + level + 0.25]], "rgba(0,0,0,0.25)", 0.014);
      rounded(c, x0 + 0.1, y + level + 0.22, 0.4, 0.12, 0.05, "#cfc8b0");
      plank(c, x0, y + level, x1, y + level + 0.16, PINE, 840 + b * 5 + k);
      box(c, x0, y + level + 0.145, x1, y + level + 0.16, LIT);
      box(c, x0, y + level - 0.05, x1, y + level, "rgba(0,0,0,0.5)");
    });
    for (const x of [x0, x1 - 0.08]) {
      plank(c, x, y, x + 0.08, y + 2.16, PINE, Math.round(x * 10), false);
      box(c, x, y, x + 0.014, y + 2.16, LIT);
    }
    // Curtain on its wire, drawn back
    stroke(c, [[x0, y + 2.1], [x1, y + 2.1]], "#a9ada4", 0.012);
    const drawn = [[86.42, 86.86], [87.5, 87.86], [91.2, 91.66]][b];
    cloth(c, drawn[0], y + 1.24, drawn[1], y + 2.1, ["#6b4a38", "#4d5b4c", "#5b4a60"][b], b + 60);
    for (let i = 0; i < 5; i += 1) disc(c, drawn[0] + 0.04 + i * 0.09, y + 2.1, 0.015, "#c9a24f");
    // Somebody at home
    const px = [85.35, 89.0, 89.96][b];
    paper(c, px, y + 1.84, 0.17, 0.22, (b - 1) * 0.07, "#cbb994");
    disc(c, px, y + 1.75, 0.035, "#5c4a38");
    shape(c, [[px - 0.055, y + 1.64], [px + 0.055, y + 1.64], [px + 0.03, y + 1.72], [px - 0.03, y + 1.72]], "#5c4a38");
    // Foot rungs up to the top bunk
    for (const at of [0.5, 0.78]) box(c, x1 - 0.16, y + at, x1 - 0.02, y + at + 0.035, "#7d7f78");
  }
  // The bunk that has been wet all night
  for (let i = 0; i < 4; i += 1) glow(c, 88.4 + i * 0.22, y + 0.44, 0.24, "rgba(6,14,18,0.6)");
  for (let i = 0; i < 6; i += 1) stroke(c, [[88.35 + i * 0.15, y + 0.22], [88.35 + i * 0.15, y + 0.08 + hash(i, 81) * 0.1]], "rgba(150,185,195,0.5)", 0.01);
  c.beginPath();
  c.ellipse(88.75, y + 0.012, 0.5, 0.02, 0, 0, TAU);
  c.fillStyle = "rgba(140,175,185,0.5)";
  c.fill();
  // Peg rail for the oilskins
  plank(c, 92.98, y + 2.08, 94.7, y + 2.16, PINE, 870);
  for (let i = 0; i < 4; i += 1) disc(c, 93.2 + i * 0.42, y + 2.1, 0.024, "#c9a24f");
  // Sea chests, roped and painted; a concertina left on one
  for (const [x0, x1, h, colour, name] of [[92.45, 93.45, 0.5, "#3f5648", "J. HALE"], [93.6, 94.55, 0.44, "#5a3a2a", ""]]) {
    shadowed(c, 10, () => box(c, x0, y, x1, y + h, "#241a12"));
    plank(c, x0, y, x1, y + h, PINE, Math.round(x0 * 10));
    c.save();
    c.globalAlpha = 0.72;
    box(c, x0, y, x1, y + h, colour);
    c.restore();
    box(c, x0 - 0.03, y + h - 0.09, x1 + 0.03, y + h, colour);
    box(c, x0 - 0.03, y + h - 0.015, x1 + 0.03, y + h, LIT);
    for (const x of [x0 + 0.04, x1 - 0.1]) {
      box(c, x, y, x + 0.06, y + h, "#33363a");
      rivets(c, x + 0.03, y + 0.05, x + 0.03, y + h - 0.05, 0.12, 0.012);
    }
    box(c, (x0 + x1) / 2 - 0.05, y + h - 0.17, (x0 + x1) / 2 + 0.05, y + h - 0.06, "#c9a24f");
    if (name) label(c, name, (x0 + x1) / 2, y + 0.18, 0.09, "#cfc5a4");
  }
  for (let i = 0; i < 8; i += 1) box(c, 92.72 + i * 0.032, y + 0.5, 92.742 + i * 0.032, y + 0.68, i % 2 ? "#8a2a1e" : "#d3c49c");
  for (const x of [92.66, 92.975]) {
    box(c, x, y + 0.5, x + 0.06, y + 0.69, "#3a1c10");
    rivet(c, x + 0.03, y + 0.6, 0.016);
  }
}

function focsleLive(ctx, time, y) {
  // Oilskins swinging from their pegs all together, as if somebody had just walked past
  for (let o = 0; o < 4; o += 1) {
    const x = 93.2 + o * 0.42;
    ctx.save();
    ctx.translate(x, y + 2.09);
    ctx.rotate(Math.sin(time * 0.9 + o * 0.35) * 0.07);
    shape(ctx, [[-0.05, 0], [0.05, 0], [0.16, -0.13], [0.2, -0.62], [0.13, -0.64], [0.15, -1.12], [-0.15, -1.12], [-0.13, -0.64], [-0.2, -0.62], [-0.16, -0.13]], o % 2 ? "#a08a34" : "#b89c3e");
    shape(ctx, [[0.03, -0.02], [0.16, -0.13], [0.2, -0.62], [0.13, -0.64], [0.15, -1.12], [0.05, -1.12]], "rgba(40,28,4,0.35)");
    stroke(ctx, [[0, -0.05], [0.005, -1.1]], "rgba(50,36,8,0.6)", 0.014);
    stroke(ctx, [[-0.1, -0.16], [-0.09, -1.06]], "rgba(255,244,190,0.3)", 0.022);
    for (let k = 0; k < 4; k += 1) disc(ctx, 0.03, -0.24 - k * 0.2, 0.014, "#2a2010");
    ctx.restore();
  }
}

export const CREW_ROOMS = {
  mess: { walls: CREAM, furnish: mess, live() {} },
  galley: { walls: WHITE, furnish: galley, live: (ctx, time, state, conditions, y) => galleyLive(ctx, time, y) },
  focsle: { walls: CREAM, furnish: focsle, live: (ctx, time, state, conditions, y) => focsleLive(ctx, time, y) },
};
