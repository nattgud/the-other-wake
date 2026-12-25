// Tools for painting rooms in detail: photographed metal (public/assets/CREDITS.md) under
// drawn plates, rivets, pipes and rust. Used by stokehold.js and engineroom.js.
import { customImage } from "../assets/assets.js";
import { hash } from "../game/world.js";

const TAU = Math.PI * 2;
export const S = 150; // pixels per metre in the painted canvases

let surfaces; // undefined until tried, null when the textures are missing

export function getSurfaces() {
  if (surfaces !== undefined) return surfaces;
  const images = ["wall", "rust", "worn", "tread"].map((key) => customImage(`texture:${key}`)?.image);
  if (images.some((image) => !image)) return (surfaces = null);
  const [wall, rust, worn, tread] = images;
  surfaces = {
    wall: surface(wall, { lift: 0.75, tint: "#dfe6dc", grey: 0.35 }),
    iron: surface(worn, { lift: 0.25, tint: "#8d8078", grey: 0.6 }),
    rust: surface(worn, { lift: 0.35, tint: "#d8b090", grey: 0 }),
    lagging: surface(rust, { lift: 0, tint: "#cfc2a8", grey: 0.55 }),
    enamel: surface(wall, { lift: 1.5, tint: "#e6e2cf", grey: 0.72 }),
    casting: surface(wall, { lift: 0.9, tint: "#8fa396", grey: 0.45 }),
    tread: surface(tread, { lift: 0.8, tint: "#d8d0c8", grey: 0.5 }),
  };
  return surfaces;
}

// ───────────────────────────── painting tools ─────────────────────────────
export function canvasOf(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  return canvas;
}

// A photograph made ready for the game: brighter (the night is added later), greyer, tinted
export function surface(image, { lift, tint, grey }) {
  const canvas = canvasOf(image.width, image.height);
  const c = canvas.getContext("2d");
  c.drawImage(image, 0, 0);
  c.globalCompositeOperation = "lighter";
  for (let left = lift; left > 0; left -= 1) {
    c.globalAlpha = Math.min(1, left);
    c.drawImage(image, 0, 0);
  }
  c.globalCompositeOperation = "saturation";
  c.globalAlpha = grey;
  c.fillStyle = "#808080";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "multiply";
  c.fillStyle = tint;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export function sheet(X0, X1, Y0, Y1) {
  const canvas = canvasOf((X1 - X0) * S, (Y1 - Y0) * S);
  const c = canvas.getContext("2d");
  c.setTransform(S, 0, 0, -S, -X0 * S, Y1 * S); // ship metres, y up
  return { canvas, c };
}

export function tile(c, source, metres, dx = 0, dy = 0) {
  const pattern = c.createPattern(source, "repeat");
  pattern.setTransform(new DOMMatrix().translateSelf(dx, dy).scaleSelf(metres / source.width, -metres / source.height));
  return pattern;
}

export function box(c, x0, y0, x1, y1, fill) {
  c.fillStyle = fill;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
}

export function vertical(c, y0, y1, stops) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  return g;
}

export function glow(c, x, y, r, inner, outer = "rgba(0,0,0,0)") {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// A domed rivet head: shadow below, body, a catch of light above
export function rivet(c, x, y, r = 0.026) {
  c.fillStyle = "rgba(0,0,0,0.5)";
  c.beginPath();
  c.arc(x + r * 0.3, y - r * 0.5, r * 1.25, 0, TAU);
  c.fill();
  const g = c.createRadialGradient(x - r * 0.3, y + r * 0.4, 0, x, y, r);
  g.addColorStop(0, "rgba(214,206,190,0.75)");
  g.addColorStop(0.55, "rgba(110,102,92,0.75)");
  g.addColorStop(1, "rgba(40,36,32,0.85)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

export function rivets(c, x0, y0, x1, y1, gap, r) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / gap));
  for (let i = 0; i <= n; i += 1) rivet(c, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r);
}

// Rust that has run down from (x, y)
export function weep(c, x, y, length, width, alpha) {
  c.fillStyle = vertical(c, y, y - length, [[0, `rgba(112,54,22,${alpha})`], [0.4, `rgba(104,52,24,${alpha * 0.5})`], [1, "rgba(90,45,20,0)"]]);
  c.beginPath();
  c.moveTo(x - width / 2, y);
  c.lineTo(x + width / 2, y);
  c.lineTo(x + width * 0.15, y - length);
  c.lineTo(x - width * 0.15, y - length);
  c.fill();
}

export function pipe(c, points, w, light, dark) {
  c.lineJoin = "round";
  const stroke = (colour, width, dx, dy) => {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy)));
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.stroke();
  };
  stroke("rgba(0,0,0,0.35)", w * 1.15, w * 0.35, -w * 0.55);
  stroke(dark, w, 0, 0);
  stroke(light, w * 0.6, -w * 0.06, w * 0.08);
  stroke("rgba(255,250,235,0.28)", w * 0.16, -w * 0.16, w * 0.22);
}

export function flange(c, x, y, w, upright) {
  const [a, b] = upright ? [w * 0.95, w * 0.3] : [w * 0.3, w * 0.95];
  box(c, x - a, y - b, x + a, y + b, "#3b3732");
  box(c, x - a, y + b * 0.3, x + a, y + b * 0.75, "rgba(255,245,225,0.14)");
}

// Riveted shell plating with its frames, rusting from the bottom up
export function plating(c, t, paint, X0, X1, Y0, Y1) {
  const plateW = 2;
  const plateH = 1.3;
  for (let row = 0; Y0 + row * plateH < Y1; row += 1) {
    const y = Y0 + row * plateH;
    for (let x = X0 - (row % 2); x < X1; x += plateW) {
      const n = row * 17 + Math.round(x);
      c.fillStyle = tile(c, paint, 2.6, hash(n, 1) * 5, hash(n, 2) * 5);
      c.fillRect(x, y, plateW, plateH);
      box(c, x, y, x + plateW, y + plateH, hash(n, 3) > 0.5 ? `rgba(255,255,240,${hash(n, 4) * 0.07})` : `rgba(0,0,0,${hash(n, 4) * 0.16})`);
    }
  }
  // Paint gone to rust: along the bottom, and in patches
  rustPatch(c, t.rust, X0, Y0, X1, Y0 + 1.3, 0.8, true);
  for (let i = 0; i < 9; i += 1) {
    const x = X0 + hash(i, 5) * 9;
    const y = Y0 + 0.8 + hash(i, 6) * 6;
    const r = 0.35 + hash(i, 7) * 0.6;
    rustPatch(c, t.rust, x - r, y - r, x + r, y + r, 0.6, false);
  }
  // Seams, lapped: a dark line, a lit edge, rivets either side
  for (let row = 0; Y0 + row * plateH < Y1; row += 1) {
    const y = Y0 + row * plateH;
    box(c, X0, y - 0.025, X1, y, "rgba(0,0,0,0.5)");
    box(c, X0, y, X1, y + 0.012, "rgba(235,240,225,0.25)");
    rivets(c, X0 + 0.05, y + 0.07, X1, y + 0.07, 0.125, 0.018);
    for (let x = X0 - (row % 2) + plateW; x < X1; x += plateW) {
      box(c, x - 0.012, y, x + 0.012, y + plateH, "rgba(0,0,0,0.45)");
      box(c, x + 0.012, y, x + 0.022, y + plateH, "rgba(235,240,225,0.18)");
      rivets(c, x + 0.07, y + 0.14, x + 0.07, y + plateH - 0.08, 0.125, 0.016);
      if (hash(row, Math.round(x)) > 0.4) weep(c, x + 0.02, y + plateH * 0.9, 0.5 + hash(row, 9) * 0.6, 0.07, 0.5);
    }
  }
  // Frames: angle irons standing out from the shell
  for (let x = X0 + 0.55; x < X1; x += 1.22) {
    const g = c.createLinearGradient(x - 0.02, 0, x + 0.4, 0);
    g.addColorStop(0, "rgba(0,0,0,0.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x, Y0, 0.4, Y1 - Y0);
    c.fillStyle = tile(c, paint, 1.7, x, 0);
    c.fillRect(x - 0.08, Y0, 0.16, Y1 - Y0);
    box(c, x - 0.08, Y0, x - 0.05, Y1, "rgba(235,240,225,0.28)");
    box(c, x + 0.03, Y0, x + 0.08, Y1, "rgba(0,0,0,0.42)");
    rivets(c, x - 0.02, Y0 + 0.2, x - 0.02, Y1 - 0.1, 0.3, 0.02);
    weep(c, x, Y0 + 1.6 + hash(Math.round(x * 9), 1) * 2, 1, 0.1, 0.45);
  }
}

// Rust with a soft edge: the photograph seen through a fading mask
export function rustPatch(c, source, x0, y0, x1, y1, alpha, fromBelow) {
  const w = x1 - x0;
  const h = y1 - y0;
  const patch = canvasOf(w * S, h * S);
  const p = patch.getContext("2d");
  p.setTransform(S, 0, 0, -S, -x0 * S, y1 * S);
  p.fillStyle = tile(p, source, 2.2, x0 * 0.7, y0);
  p.fillRect(x0, y0, w, h);
  p.globalCompositeOperation = "destination-in";
  if (fromBelow) p.fillStyle = vertical(p, y0, y1, [[0, "#000"], [1, "rgba(0,0,0,0)"]]);
  else {
    const g = p.createRadialGradient(x0 + w / 2, y0 + h / 2, 0, x0 + w / 2, y0 + h / 2, w / 2);
    g.addColorStop(0, "#000");
    g.addColorStop(1, "rgba(0,0,0,0)");
    p.fillStyle = g;
  }
  p.fillRect(x0, y0, w, h);
  c.save();
  c.globalAlpha = alpha;
  c.translate(x0, y1);
  c.scale(1, -1);
  c.drawImage(patch, 0, 0, w, h);
  c.restore();
}

export function label(c, text, x, y, size, colour) {
  c.save();
  c.translate(x, y);
  c.scale(0.01, -0.01);
  c.font = `bold ${size * 100}px Georgia, serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = colour;
  c.fillText(text, 0, 0);
  c.restore();
}

// ───────────────────────────── the floor ─────────────────────────────
export function paintFloor(t, X0, X1, Y0) {
  const canvas = canvasOf((X1 - X0) * S, 0.22 * S);
  const c = canvas.getContext("2d");
  c.setTransform(S, 0, 0, -S, -X0 * S, Y0 * S);
  const y0 = Y0 - 0.22;
  // Tread plates seen almost edge on
  const pattern = c.createPattern(t.tread, "repeat");
  pattern.setTransform(new DOMMatrix().translateSelf(0, Y0).scaleSelf(1.4 / t.tread.width, -0.45 / t.tread.height));
  c.fillStyle = pattern;
  c.fillRect(X0, y0, X1 - X0, 0.22);
  box(c, X0, y0, X1, Y0, vertical(c, y0, Y0, [[0, "rgba(0,0,0,0.85)"], [0.6, "rgba(0,0,0,0.25)"], [1, "rgba(0,0,0,0)"]]));
  box(c, X0, Y0 - 0.018, X1, Y0, "rgba(235,215,185,0.45)");
  for (let x = X0 + 1.25; x < X1; x += 1.25) box(c, x - 0.012, y0, x + 0.012, Y0, "rgba(0,0,0,0.7)");
  return canvas;
}

export function upright(ctx, canvas, x0, y0, x1, y1, cropTop = 0, cropHeight = canvas.height) {
  ctx.save();
  ctx.translate(x0, y1);
  ctx.scale(1, -1);
  ctx.drawImage(canvas, 0, cropTop, canvas.width, cropHeight, 0, 0, x1 - x0, y1 - y0);
  ctx.restore();
}
