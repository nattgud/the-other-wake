// The thing beneath the Merrow. Glimpsed through the night (a range of "hills" in the
// lightning, a shadow under the keel, lights far down) and seen whole only at dawn.
// Everything is procedural and seeded so it is the same shape every time it is drawn.
import { hash } from "../game/world.js";
import { KEEL_Y } from "../game/ship.js";
import { revealEye, revealRise } from "../game/story.js";
import { FINALE_SECONDS, finaleTime } from "../game/combat.js";
import { soundingDepth } from "../game/systems.js";

const TAU = Math.PI * 2;
export const BEAST_X = 430; // world metres ahead of the ship's midships origin
const HALF_WIDTH = 560;
const HEIGHT = 360;

// Rough, many-scaled noise along the outline: rock, not a drawn curve
function rough(u) {
  let value = 0;
  let amp = 0.05;
  let freq = 5;
  for (let octave = 0; octave < 6; octave += 1) {
    value += Math.sin(u * freq + hash(60, octave) * 6.28) * amp;
    amp *= 0.55;
    freq *= 2.1;
  }
  return value;
}

// Height of the great mass above its base, for u in [-1, 1]. Lopsided: a high, heavy
// brow to the left, a long shoulder falling away to the right.
function crown(u) {
  const skew = u + 0.3 * (1 - u * u);
  const body = Math.pow(Math.max(0, 1 - skew * skew), 0.62);
  const brow = Math.exp(-((u + 0.32) ** 2) / 0.02) * 0.16;
  const shoulder = Math.exp(-((u - 0.45) ** 2) / 0.05) * 0.08;
  return Math.max(0, body * (0.82 + rough(u)) + brow + shoulder);
}

// Horns, or towers of coral grown on it over ages; some broken off short
const SPIRES = Array.from({ length: 9 }, (_, i) => {
  const u = -0.6 + hash(71, i) * 1.0;
  const broken = hash(75, i) < 0.3;
  return { u, height: (broken ? 0.05 : 0.12) + hash(72, i) * 0.3 * (1 - Math.abs(u + 0.15)), width: 0.018 + hash(73, i) * 0.035, lean: (hash(74, i) - 0.5) * 0.12, broken };
});

function mixColour(a, b, t) {
  return a.map((v, i) => Math.round(v * (1 - t) + b[i] * t));
}

function rgba(c, alpha = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

// One outline: crown plus spires, as a single path. base is the sea surface.
function silhouettePath(ctx, cx, base, halfWidth, height, steps = 160) {
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth * 1.05, base - height * 0.05);
  for (let i = 0; i <= steps; i += 1) {
    const u = -1 + (i / steps) * 2;
    const x = cx + u * halfWidth;
    let y = base + crown(u) * height;
    for (const spire of SPIRES) {
      const d = (u - spire.u) / spire.width;
      if (Math.abs(d) >= 1) continue;
      const profile = spire.broken ? Math.min(1, (1 - Math.abs(d)) * 3) : (1 - Math.abs(d)) ** 1.8;
      y = Math.max(y, base + (crown(spire.u) * 0.97 + spire.height * profile * (1 + rough(u * 3) * 0.6)) * height);
    }
    ctx.lineTo(x, y);
  }
  ctx.lineTo(cx + halfWidth * 1.05, base - height * 0.05);
  ctx.closePath();
}

// A far-off ridge, seen only in a lightning flash. Drawn in the background layer.
export function drawHorizonGlimpse(ctx, view, state, conditions) {
  const flash = conditions.weather.lightning;
  if (flash < 0.05) return;
  const story = state.story;
  const seen = story?.active.some((ev) => ev.type === "horizon") || (state.clock > 330 && state.clock < 640);
  if (!seen) return;
  ctx.save();
  ctx.setTransform(view.bgWorldMatrix);
  const k = 0.03; // a long way off, and still it stands over the masts
  ctx.translate(view.focus.x + view.worldWidth * 0.3, 0.9);
  ctx.scale(k, k);
  // The flash lights the low cloud behind it, so the ridge stands out black
  const glow = ctx.createLinearGradient(0, 0, 0, HEIGHT * 0.9);
  glow.addColorStop(0, `rgba(170, 185, 205, ${Math.min(0.55, flash * 0.7)})`);
  glow.addColorStop(1, "rgba(170, 185, 205, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(-HALF_WIDTH * 40, -10, HALF_WIDTH * 80, HEIGHT * 0.9);
  silhouettePath(ctx, 0, -10, HALF_WIDTH, HEIGHT * 0.55, 90);
  ctx.fillStyle = `rgba(4, 6, 9, ${Math.min(0.92, flash * 1.4)})`;
  ctx.fill();
  ctx.restore();
}

// The dawn: it rises ahead of her and comes on. Background layer, world coordinates.
// Its great still bulk is drawn once into an offscreen picture; only the moving parts
// (eyes, limbs, pouring water, mist) are drawn each frame, so the dawn stays smooth.
let beastCache = null;

function beastPicture() {
  if (beastCache) return beastCache;
  const k = 1.1; // pixels per metre
  const left = -HALF_WIDTH * 1.08;
  const top = HEIGHT * 1.55;
  const bottom = -12;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(-left * 2 * k);
  canvas.height = Math.ceil((top - bottom) * k);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(k, 0, 0, -k, -left * k, top * k);
  ctx.filter = "blur(1.2px)";
  const flesh = [12, 16, 17];
  const rim = [46, 52, 52];
  const base = 0;
  const height = HEIGHT;
  silhouettePath(ctx, 0, base, HALF_WIDTH, height);
  const body = ctx.createLinearGradient(0, base + height * 1.2, 0, base);
  body.addColorStop(0, rgba(rim));
  body.addColorStop(0.25, rgba(flesh));
  body.addColorStop(1, rgba(mixColour(flesh, [4, 8, 10], 0.5)));
  ctx.fillStyle = body;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Folds and strata following its shape, like the growth of something that never stopped growing
  for (let n = 0; n < 26; n += 1) {
    const f = 0.12 + (n / 25) * 0.86 + (hash(81, n) - 0.5) * 0.03;
    ctx.strokeStyle = `rgba(0,0,0,${0.16 + hash(82, n) * 0.2})`;
    ctx.lineWidth = 1.5 + hash(83, n) * 3.5;
    let drawing = false;
    ctx.beginPath();
    for (let i = 0; i <= 120; i += 1) {
      const u = -1 + (i / 120) * 2;
      const gap = Math.sin(u * (7 + n) + hash(84, n) * 9) > 0.55;
      const x = u * HALF_WIDTH * (0.98 - f * 0.1);
      const y = base + crown(u) * height * f + rough(u * 2 + n) * 14;
      if (gap) {
        drawing = false;
        continue;
      }
      if (drawing) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
      drawing = true;
    }
    ctx.stroke();
  }
  // Pale crusts of barnacle and dead coral in patches, thickest low down
  for (let c = 0; c < 46; c += 1) {
    const u0 = hash(85, c) * 1.9 - 0.95;
    const h0 = hash(86, c) ** 1.6 * crown(u0) * 0.8;
    const patch = 8 + hash(87, c) * 26;
    for (let i = 0; i < 22; i += 1) {
      const a = hash(88 + c, i) * TAU;
      const d = hash(89 + c, i) ** 0.6 * patch;
      const r = 0.6 + hash(90 + c, i) * 2.6;
      ctx.fillStyle = rgba([110, 110, 96], 0.04 + hash(91 + c, i) * 0.12);
      ctx.beginPath();
      ctx.ellipse(u0 * HALF_WIDTH + Math.cos(a) * d * 1.6, base + h0 * height + Math.sin(a) * d, r * 1.3, r, a, 0, TAU);
      ctx.fill();
    }
  }
  // Long hanging growth from the brow
  ctx.strokeStyle = rgba([18, 26, 20], 0.8);
  ctx.lineWidth = 3;
  for (let i = 0; i < 40; i += 1) {
    const u = -0.55 + hash(88, i) * 0.6;
    const x = u * HALF_WIDTH;
    const y = base + crown(u) * height * (0.78 + hash(89, i) * 0.1);
    const len = 30 + hash(90, i) * 90;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 4, y - len * 0.5, x + 6, y - len);
    ctx.stroke();
  }
  // The socket of the great eye, heavy folds of lid
  const ex = -HALF_WIDTH * 0.3;
  const ey = base + crown(-0.3) * height * 0.62;
  const socket = ctx.createRadialGradient(ex, ey, 62 * 0.6, ex, ey, 62 * 2.1);
  socket.addColorStop(0, "rgba(0,0,0,0.55)");
  socket.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = socket;
  ctx.beginPath();
  ctx.ellipse(ex, ey, 62 * 2.1, 40 * 2.2, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  beastCache = { canvas, k, left, top };
  return beastCache;
}

// Where it stands, in world metres ahead of the ship: it comes closer through the dawn,
// lunges at her when it charges, and is driven back by a shell.
export function beastX(state) {
  const f = state.story?.finale;
  if (!f) return BEAST_X;
  const ft = finaleTime(state.clock);
  let d = 430 - 170 * Math.min(1, Math.max(0, (ft - 7) / 20));
  if (f.surge) d -= 150 * Math.min(1, Math.max(0, 1 - (f.surge.at - state.seconds) / 15)) ** 2;
  d += 90 * f.recoil;
  if (ft > FINALE_SECONDS - 12) d += (ft - (FINALE_SECONDS - 12)) * 20;
  return 48 + d;
}

export function drawLeviathan(ctx, view, state, conditions, fx = {}) {
  const rise = revealRise(state.clock);
  if (rise <= 0) return;
  const t = state.seconds;
  const { sky } = conditions;
  const base = -HEIGHT * 0.18 + 0.9;
  const cx = beastX(state);
  const haze = sky.horizon;
  const flesh = mixColour([14, 19, 20], haze, 0.32);
  const sink = -(1 - rise) * HEIGHT * 1.25; // rising out of the sea: the far sea covers what is still under
  const flash = conditions.weather.lightning;

  ctx.save();
  ctx.setTransform(view.bgWorldMatrix);

  // Lesser humps of the same body, much further off
  for (const [offset, scale] of [[-1500, 0.32], [1350, 0.42], [2300, 0.2]]) {
    const hx = cx + offset;
    const hh = HEIGHT * scale * rise;
    ctx.beginPath();
    ctx.moveTo(hx - 420 * scale * 2, base);
    for (let i = 0; i <= 40; i += 1) {
      const u = -1 + i / 20;
      ctx.lineTo(hx + u * 420 * scale * 2, base + Math.pow(Math.max(0, 1 - u * u), 0.7) * hh * (1 + Math.sin(u * 11 + offset) * 0.04));
    }
    ctx.closePath();
    ctx.fillStyle = rgba(mixColour(flesh, haze, 0.45));
    ctx.fill();
  }

  // The great bulk, from the picture
  const picture = beastPicture();
  ctx.save();
  ctx.translate(cx + picture.left, base + sink + picture.top);
  ctx.scale(1 / picture.k, -1 / picture.k);
  ctx.globalAlpha = 1;
  ctx.drawImage(picture.canvas, 0, 0);
  // the haze of the dawn lies over it
  ctx.globalCompositeOperation = "source-atop";
  ctx.restore();
  ctx.save();
  ctx.translate(0, sink);
  silhouettePath(ctx, cx, base, HALF_WIDTH, HEIGHT, 60);
  ctx.fillStyle = rgba(haze, 0.22);
  ctx.fill();
  if (flash > 0.05) {
    ctx.fillStyle = `rgba(200, 210, 230, ${Math.min(0.35, flash * 0.4)})`;
    ctx.fill();
  }

  // The eye, and then the others all over it, opening one after another
  const open = revealEye(state.clock);
  const ex = cx - HALF_WIDTH * 0.3;
  const ey = base + crown(-0.3) * HEIGHT * 0.62;
  const rx = 62;
  const ry = 40;
  if (open > 0.01) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry * open, 0, 0, TAU);
    ctx.clip();
    const iris = ctx.createRadialGradient(ex, ey, 2, ex, ey, rx);
    iris.addColorStop(0, "rgb(236, 210, 130)");
    iris.addColorStop(0.45, "rgb(190, 140, 60)");
    iris.addColorStop(1, "rgb(60, 40, 18)");
    ctx.fillStyle = iris;
    ctx.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
    ctx.fillStyle = "rgb(4, 3, 2)";
    ctx.beginPath();
    ctx.ellipse(ex + Math.sin(t * 0.15) * 6, ey, rx * 0.72, 4 + 5 * open, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  // A shell bursting on it: fire and smoke on that hide, for a moment
  const burst = t - (fx.gunHitAt ?? -9);
  if (burst >= 0 && burst < 1.2) {
    const bx = ex + 40;
    const by = ey - 30;
    const r = 18 + burst * 60;
    const fire = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    fire.addColorStop(0, `rgba(255, 230, 160, ${1 - burst / 1.2})`);
    fire.addColorStop(0.4, `rgba(255, 130, 40, ${0.8 * (1 - burst / 1.2)})`);
    fire.addColorStop(1, "rgba(40, 30, 30, 0)");
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 22; i += 1) {
    const u = -0.85 + hash(110, i) * 1.6;
    const o = Math.max(0, Math.min(1, open * 1.8 - hash(111, i) * 0.9));
    if (o < 0.03) continue;
    const sx = cx + u * HALF_WIDTH;
    const sy = base + crown(u) * HEIGHT * (0.15 + hash(112, i) * 0.55);
    const r = 5 + hash(113, i) * 11;
    ctx.fillStyle = `rgba(205, 190, 120, ${0.85 * o})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, r, r * 0.6 * o, (hash(114, i) - 0.5) * 0.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgb(4,3,2)";
    ctx.beginPath();
    ctx.ellipse(sx + Math.sin(t * 0.3 + i) * r * 0.2, sy, r * 0.7, Math.max(0.6, r * 0.12 * o), 0, 0, TAU);
    ctx.fill();
  }

  // Limbs, or things like limbs, rising out of the sea about its foot and writhing
  const limbRise = Math.max(0, Math.min(1, rise * 1.6 - 0.4));
  if (limbRise > 0) {
    ctx.fillStyle = rgba(mixColour(flesh, [2, 4, 5], 0.4), 0.95);
    for (let n = 0; n < 11; n += 1) {
      const fx = cx + (hash(120, n) * 2.6 - 1.3) * HALF_WIDTH;
      const len = (90 + hash(121, n) * 220) * limbRise;
      const w0 = 10 + hash(122, n) * 18;
      const phase = hash(123, n) * TAU;
      ctx.beginPath();
      for (let side = -1; side <= 1; side += 2) {
        for (let sIdx = 0; sIdx <= 24; sIdx += 1) {
          const step = side < 0 ? sIdx : 24 - sIdx;
          const f = step / 24;
          const sway = Math.sin(t * (0.35 + hash(124, n) * 0.3) + phase + f * 4) * 40 * f * f + Math.sin(f * 9 + phase) * 6 * f;
          const w = (w0 * (1 - f) ** 1.2 + 0.8) * side;
          ctx.lineTo(fx + sway + w, base - sink + f * len);
        }
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // Sea-mist hanging about its foot
  const mist = ctx.createLinearGradient(0, base + HEIGHT * 0.4 + 60, 0, 0.9);
  mist.addColorStop(0, rgba(haze, 0));
  mist.addColorStop(0.6, rgba(mixColour(haze, [200, 205, 210], 0.2), 0.35));
  mist.addColorStop(1, rgba(mixColour(haze, [200, 205, 210], 0.2), 0.8));
  ctx.fillStyle = mist;
  ctx.fillRect(cx - HALF_WIDTH * 3, 0.9, HALF_WIDTH * 6, base + HEIGHT * 0.4 + 60);

  // Whole seas pour off it as it rises
  const pouring = Math.max(0, Math.min(1, (1 - rise) * 2.2 + 0.3));
  ctx.lineCap = "round";
  ctx.setLineDash([18, 26]);
  for (let i = 0; i < 60; i += 1) {
    const u = -0.97 + (i / 59) * 1.94 + (hash(91, i) - 0.5) * 0.01;
    const top = base + sink + crown(u) * HEIGHT * (0.55 + hash(92, i) * 0.4);
    if (top < 0.9) continue;
    const x = cx + u * HALF_WIDTH + (hash(93, i) - 0.5) * 8;
    ctx.lineDashOffset = -t * (40 + hash(94, i) * 30);
    ctx.strokeStyle = `rgba(215, 225, 230, ${(0.12 + hash(95, i) * 0.25) * pouring})`;
    ctx.lineWidth = 1.5 + hash(96, i) * 4;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + u * 6, 0.9);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // Foam where it breaks the surface
  ctx.fillStyle = `rgba(220, 228, 232, ${0.35 * pouring + 0.15})`;
  for (let i = 0; i < 50; i += 1) {
    const u = -1.1 + hash(97, i) * 2.2;
    ctx.beginPath();
    ctx.ellipse(cx + u * HALF_WIDTH, 0.9 + hash(98, i) * 4, 10 + hash(99, i) * 40, 2 + hash(100, i) * 4, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// The body of whatever passes under the keel: where its back is, in world coordinates.
// A close pass (the scrape) drags its back right along her bottom plating.
// Whatever the echo sounder finds is really there: look out of a porthole and it is under
// her, a back in the dark at the depth the dial shows, keeping pace with her.
const sounded = { fade: 0, at: 0, depth: 6 };
const FLEE = 1.8; // seconds it takes to swim out of sight
function soundedBody(state) {
  const now = performance.now() / 1000;
  const dt = Math.min(0.1, Math.max(0, now - sounded.at));
  sounded.at = now;
  const t = state.seconds;
  // Looked at, it swims off: a lunge out of sight, sideways and down, in under two seconds
  const fled = state.story?.fled;
  const since = fled ? t - fled.at : Infinity;
  if (since >= 0 && since < FLEE) {
    const k = since / FLEE;
    sounded.fade = 0;
    const top = KEEL_Y - 0.3 - Math.min(sounded.depth * 1.83, 22) * 0.45 - k * k * 14;
    const cx = 48 + Math.sin(fled.at * 0.12) * 40 + fled.dir * k * k * 520;
    const back = (u) => top - (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 18 + Math.abs(Math.sin(u * 17 + 0.4)) * 0.9 + Math.sin(u * 5 + t * 0.05) * 0.6;
    const backAt = (x) => {
      const u = (x - cx) / 260;
      return Math.abs(u) >= 1 ? -Infinity : back(u);
    };
    return { p: 0.5, fade: 1 - k * k, cx, top, back, backAt, pore: 3.5, sheen: 0.7 };
  }
  const depth = state.story?.glimpse?.kind === "pass" ? null : soundingDepth(state);
  // The lights event sounds far too deep to see: it has its own lights below
  const here = depth !== null && depth < 60;
  if (here) sounded.depth += (depth - sounded.depth) * Math.min(1, dt * 2);
  sounded.fade += ((here ? 1 : 0) - sounded.fade) * Math.min(1, dt * 0.8);
  if (sounded.fade < 0.02) return null;
  const fade = sounded.fade;
  const cx = 48 + Math.sin(t * 0.12) * 40;
  // Fathoms to metres, squeezed so the deeper readings still sit where a porthole can see
  const top = KEEL_Y - 0.3 - Math.min(sounded.depth * 1.83, 22) * 0.45;
  const back = (u) => top - (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 18 + Math.abs(Math.sin(u * 17 + 0.4)) * 0.9 + Math.sin(u * 5 + t * 0.05) * 0.6;
  const backAt = (x) => {
    const u = (x - cx) / 260;
    return Math.abs(u) >= 1 ? -Infinity : back(u);
  };
  return { p: 0.5, fade, cx, top, back, backAt, pore: 3.5, sheen: 0.7 };
}

function shadowBody(state) {
  const glimpse = state.story?.glimpse;
  if (!glimpse || glimpse.kind !== "shadow") return soundedBody(state);
  const p = (state.seconds - glimpse.from) / (glimpse.until - glimpse.from);
  const fade = Math.min(1, p * 5, (1 - p) * 5);
  if (fade <= 0) return null;
  const cx = -220 + p * 520;
  const top = KEEL_Y - (glimpse.close ? 0.25 : 0.9);
  const back = (u) => top - (1 - Math.sqrt(Math.max(0, 1 - u * u))) * 18 + Math.abs(Math.sin(u * 17 + 0.4)) * 0.9 + Math.sin(u * 5) * 0.6;
  const backAt = (x) => {
    const u = (x - cx) / 260;
    return Math.abs(u) >= 1 ? -Infinity : back(u);
  };
  return { p, fade, cx, top, back, backAt };
}

// Faint sparks of life in the black water: barely there, until something big moves
// through them and they flare along its back, and go out where its body blots them.
export function drawPlankton(ctx, view, state, emissive = false) {
  const bounds = view.worldBounds;
  if (!bounds) return;
  const t = state.seconds;
  const body = shadowBody(state) ?? passBody(state);
  const cell = 2.6;
  for (let gx = Math.floor(bounds.x0 / cell) - 1; gx <= Math.ceil(bounds.x1 / cell); gx += 1) {
    for (let gy = 1; gy <= 14; gy += 1) {
      const id = gx * 97 + gy * 13;
      let x = gx * cell + hash(301, id) * cell + Math.sin(t * 0.13 + id) * 0.5;
      const y = -1.6 - (gy - 1 + hash(302, id)) * cell + Math.sin(t * 0.09 + id * 0.7) * 0.4;
      let bright = 0.06 + 0.07 * Math.max(0, Math.sin(t * (0.25 + hash(303, id) * 0.5) + id));
      if (body) {
        const by = body.backAt(x);
        if (y < by) continue; // behind its body
        const gap = y - by;
        if (gap < 5) {
          const stir = (1 - gap / 5) * body.fade;
          bright += stir * (0.55 + 0.25 * Math.sin(t * 3 + id));
          x += Math.sin(t * 1.7 + id) * stir * 0.6;
        }
      }
      const r = 0.045 + hash(304, id) * 0.04;
      ctx.fillStyle = emissive ? `rgb(0,${Math.round(255 * Math.min(1, bright))},0)` : `rgba(150, 225, 210, ${Math.min(1, bright * 2.2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
  }
}

// Something passing under the keel. Foreground, in the sea, world coordinates.
export function drawShadowBelow(ctx, state, emissive = false) {
  const body = shadowBody(state);
  if (!body) return;
  const { fade, cx, top, back } = body;
  const pore = body.pore ?? 1;
  ctx.save();
  if (!emissive) {
    // No edge to it: a darkness in the dark, thickening as it goes down
    ctx.filter = "blur(9px)";
    ctx.fillStyle = `rgba(0, 0, 0, ${0.7 * fade})`;
    ctx.beginPath();
    ctx.moveTo(cx - 260, top - 30);
    for (let i = 0; i <= 80; i += 1) ctx.lineTo(cx + (-1 + i / 40) * 260, back(-1 + i / 40));
    ctx.lineTo(cx + 260, top - 30);
    ctx.closePath();
    ctx.fill();
    ctx.filter = "blur(2px)";
  }
  // A faint cold sheen along its back, and pale pores that open and close
  ctx.strokeStyle = emissive ? `rgba(0, 70, 0, ${fade})` : `rgba(120, 170, 165, ${(body.sheen ?? 0.3) * fade})`;
  ctx.lineWidth = 0.08 * Math.sqrt(pore);
  ctx.beginPath();
  for (let i = 0; i <= 160; i += 1) {
    const u = -1 + i / 80;
    if (i) ctx.lineTo(cx + u * 260, back(u));
    else ctx.moveTo(cx + u * 260, back(u));
  }
  ctx.stroke();
  for (let i = 0; i < 70; i += 1) {
    const u = hash(211, i) * 2 - 1;
    const open = Math.max(0, Math.sin(state.seconds * (0.7 + hash(212, i)) + i));
    if (open < 0.3) continue;
    ctx.fillStyle = emissive ? `rgba(0, 200, 0, ${fade * open})` : `rgba(180, 225, 210, ${fade * open})`;
    ctx.beginPath();
    ctx.ellipse(cx + u * 260, back(u) - 0.5 - hash(213, i) * 2.5, 0.12 * pore, (0.05 + open * 0.05) * pore, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// Pale lights deep down. Drawn in ship coordinates in both the colour and emissive mask.
export function drawLightsBelow(ctx, state, emissive = false) {
  const glimpse = state.story?.glimpse;
  if (!glimpse || glimpse.kind !== "lights") return;
  const p = (state.seconds - glimpse.from) / (glimpse.until - glimpse.from);
  const fade = Math.min(1, p * 4, (1 - p) * 4);
  if (fade <= 0) return;
  for (let i = 0; i < 90; i += 1) {
    const x = -15 + hash(201, i) * 130 + Math.sin(state.seconds * 0.12 + i) * 2;
    const y = KEEL_Y - 0.6 - hash(202, i) ** 0.8 * 7;
    const pulse = 0.5 + 0.5 * Math.sin(state.seconds * (0.4 + hash(203, i)) + i * 2.1);
    const r = 0.04 + hash(204, i) * 0.09;
    if (emissive) {
      const halo = ctx.createRadialGradient(x, y, 0, x, y, r * 9);
      halo.addColorStop(0, `rgba(0,255,0,${fade * pulse * 0.6})`);
      halo.addColorStop(1, "rgba(0,255,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgb(0,${Math.round(255 * fade * pulse)},0)`;
    } else {
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 9);
      glow.addColorStop(0, `rgba(150, 230, 215, ${fade * pulse * 0.28})`);
      glow.addColorStop(1, "rgba(150, 230, 215, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, r * 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(190, 245, 230, ${fade * (0.45 + pulse * 0.55)})`;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

// ───────────── it goes by: something longer than the ship slides past her ─────────────
const PASS_LENGTH = 340;

// Where the passing body is. u runs 0 at its blunt head to 1 at the tail.
export function passBody(state) {
  const g = state.story?.glimpse;
  if (!g || g.kind !== "pass") return null;
  const p = (state.seconds - g.from) / (g.until - g.from);
  if (p <= 0 || p >= 1) return null;
  const t = state.seconds;
  const fade = Math.min(1, p * 6, (1 - p) * 5);
  const dir = g.dir || 1;
  const head = 48 + dir * (-200 + p * 600);
  const xAt = (u) => head - dir * u * PASS_LENGTH;
  const uAt = (x) => ((head - x) * dir) / PASS_LENGTH;
  const girth = (u) => (u < 0 || u > 1 ? 0 : Math.sin((Math.min(1, u * 7) * Math.PI) / 2) * Math.pow(1 - u, 0.55));
  const back = (u) => -1.4 - (1 - girth(u)) * 9 + Math.sin(u * 37 - t * 2.2) * 0.35 + rough(u * 3) * 4;
  const belly = (u) => back(u) - 3 - girth(u) * 22;
  const backAt = (x) => {
    const u = uAt(x);
    return u < 0 || u > 1 ? -Infinity : back(u);
  };
  return { p, t, fade, dir, head, xAt, uAt, girth, back, belly, backAt, near: Math.max(0, 1 - Math.abs(head - 48) / 140) };
}

// Its ridge breaking the surface behind her. Background layer, world coordinates.
export function drawPasserRidge(ctx, view, state, conditions) {
  const body = passBody(state);
  if (!body) return;
  const { fade, xAt, girth, t } = body;
  const flash = conditions.weather.lightning;
  ctx.save();
  ctx.setTransform(view.bgWorldMatrix);
  ctx.filter = "blur(1.5px)";
  const rise = (u) => Math.max(0, girth(u) * 3.6 - 1.1) * (1 + rough(u * 5 + 2) * 2);
  ctx.beginPath();
  ctx.moveTo(xAt(0), 0.2);
  for (let i = 0; i <= 200; i += 1) {
    const u = i / 200;
    let y = 0.3 + rise(u);
    // Spines, or the broken stumps of them, standing out of its back
    const s = (u * 46) % 1;
    const spine = hash(400, Math.floor(u * 46));
    if (spine > 0.45 && rise(u) > 0.2) y += Math.max(0, 1 - Math.abs(s - 0.5) * 3) * spine * 3.4;
    ctx.lineTo(xAt(u), y);
  }
  ctx.lineTo(xAt(1), 0.2);
  ctx.closePath();
  ctx.fillStyle = `rgba(3, 5, 7, ${0.97 * fade})`;
  ctx.fill();
  // Wet sheen along the top, and in a flash the whole hideous length of it
  ctx.strokeStyle = `rgba(${Math.round(70 + flash * 120)}, ${Math.round(85 + flash * 120)}, ${Math.round(90 + flash * 120)}, ${(0.18 + flash * 0.6) * fade})`;
  ctx.lineWidth = 0.12;
  ctx.stroke();
  ctx.filter = "none";
  // Seas sheeting off it, and foam boiling along where it breaks the surface
  ctx.lineCap = "round";
  ctx.setLineDash([0.6, 0.9]);
  for (let i = 0; i < 70; i += 1) {
    const u = hash(401, i);
    const h = rise(u);
    if (h < 0.2) continue;
    ctx.lineDashOffset = -t * (4 + hash(402, i) * 3);
    ctx.strokeStyle = `rgba(190, 205, 210, ${(0.15 + hash(403, i) * 0.2) * fade})`;
    ctx.lineWidth = 0.05 + hash(404, i) * 0.08;
    ctx.beginPath();
    ctx.moveTo(xAt(u), 0.3 + h);
    ctx.lineTo(xAt(u) + (hash(405, i) - 0.5) * 0.6, 0.2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let i = 0; i < 90; i += 1) {
    const u = hash(406, i) * 0.9;
    if (girth(u) < 0.35) continue;
    ctx.fillStyle = `rgba(215, 225, 228, ${(0.2 + hash(407, i) * 0.35) * fade})`;
    ctx.beginPath();
    ctx.ellipse(xAt(u) + Math.sin(t * 3 + i) * 0.4, 0.35 + hash(408, i) * 0.3, 0.6 + hash(409, i) * 2.2, 0.12 + hash(410, i) * 0.15, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// The bulk of it under the water, sliding along her: a blurred dark mass, a ragged fringe
// trailing from it, pale pores, and an eye that opens as it draws level with her.
// Foreground sea, world coordinates; emissive draws only the lights.
export function drawPasserBelow(ctx, state, emissive = false) {
  const body = passBody(state);
  if (!body) return;
  const { fade, dir, xAt, girth, back, belly, t, near } = body;
  const steps = 120;
  ctx.save();
  if (!emissive) {
    ctx.filter = "blur(10px)";
    ctx.fillStyle = `rgba(0, 0, 0, ${0.82 * fade})`;
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      if (i) ctx.lineTo(xAt(u), back(u));
      else ctx.moveTo(xAt(u), back(u));
    }
    for (let i = steps; i >= 0; i -= 1) ctx.lineTo(xAt(i / steps), belly(i / steps));
    ctx.closePath();
    ctx.fill();
    ctx.filter = "blur(3px)";
    ctx.fillStyle = `rgba(0, 0, 0, ${0.55 * fade})`;
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const mid = (back(u) + belly(u)) / 2;
      const half = (back(u) - belly(u)) * 0.3;
      if (i) ctx.lineTo(xAt(u), mid + half);
      else ctx.moveTo(xAt(u), mid + half);
    }
    for (let i = steps; i >= 0; i -= 1) {
      const u = i / steps;
      ctx.lineTo(xAt(u), (back(u) + belly(u)) / 2 - (back(u) - belly(u)) * 0.3);
    }
    ctx.closePath();
    ctx.fill();
    // A fringe of long limbs or weed trailing back from its underside, writhing
    ctx.filter = "blur(2px)";
    ctx.strokeStyle = `rgba(0, 0, 0, ${0.6 * fade})`;
    ctx.lineCap = "round";
    for (let k = 0; k < 16; k += 1) {
      const u0 = 0.08 + hash(420, k) * 0.7;
      let x = xAt(u0);
      let y = belly(u0) + 2;
      ctx.lineWidth = 1.6 - k * 0.05;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const len = 30 + hash(421, k) * 60;
      for (let s = 1; s <= 24; s += 1) {
        const f = s / 24;
        x -= dir * (len / 24);
        y += -0.8 + Math.sin(t * 1.4 + k * 2 + f * 7) * 1.4 * f;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.filter = "none";
  }
  // Its hide carries its own cold light: pale blotches in rows down its length, and a
  // slow pulse of brightness that runs from its head to the end of it, over and over.
  const pulseAt = ((t * 0.32) % 1.5) - 0.25;
  const band = (u) => Math.exp(-(((u - pulseAt) * 9) ** 2));
  for (let i = 0; i < 260; i += 1) {
    const u = hash(440, i) * 0.97;
    const g = girth(u);
    if (g < 0.12) continue;
    const depth = hash(441, i);
    const y = back(u) - 0.6 - depth * (back(u) - belly(u)) * 0.85;
    const size = (0.5 + hash(442, i) * 1.8) * (0.5 + g);
    const glow = (0.35 + band(u) * 0.9) * (1 - depth * 0.5);
    ctx.fillStyle = emissive ? `rgba(0, ${Math.round(95 * glow * fade)}, 0, 1)` : `rgba(${150 + Math.round(depth * 30)}, ${185 + Math.round(depth * 20)}, 175, ${0.55 * fade})`;
    ctx.beginPath();
    ctx.ellipse(xAt(u), y, size * 1.6, size * 0.55, (hash(443, i) - 0.5) * 0.5, 0, TAU);
    ctx.fill();
  }
  // Long lines of light down its flank, like the lateral line of a fish the size of a town
  ctx.lineCap = "round";
  for (let row = 0; row < 3; row += 1) {
    ctx.beginPath();
    for (let i = 0; i <= 90; i += 1) {
      const u = 0.02 + (i / 90) * 0.9;
      const y = back(u) - 1.2 - (back(u) - belly(u)) * (0.2 + row * 0.22);
      if (i) ctx.lineTo(xAt(u), y);
      else ctx.moveTo(xAt(u), y);
    }
    ctx.strokeStyle = emissive ? `rgba(0, ${Math.round(70 * fade)}, 0, 1)` : `rgba(190, 225, 210, ${0.5 * fade})`;
    ctx.lineWidth = 0.35 - row * 0.08;
    ctx.stroke();
  }
  // Pores along its flank, opening and closing
  for (let i = 0; i < 110; i += 1) {
    const u = hash(430, i) * 0.95;
    if (girth(u) < 0.15) continue;
    const open = Math.max(0, Math.sin(t * (0.9 + hash(431, i)) + i));
    if (open < 0.35) continue;
    const y = back(u) - 1 - hash(432, i) * (back(u) - belly(u)) * 0.7;
    ctx.fillStyle = emissive ? `rgba(0, 170, 0, ${fade * open})` : `rgba(170, 215, 200, ${0.6 * fade * open})`;
    ctx.beginPath();
    ctx.ellipse(xAt(u), y, 0.18, 0.06 + open * 0.06, 0, 0, TAU);
    ctx.fill();
  }
  // The eye, the size of a lifeboat. It opens as it comes level with her and it is looking up.
  const open = Math.max(0, Math.min(1, near * 2.2 - 0.6));
  if (open > 0.02) {
    const ex = xAt(0.035);
    const ey = back(0.035) - 4.2;
    const rx = 2.4;
    const ry = 1.1 * open;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, ry, dir * 0.12, 0, TAU);
    ctx.clip();
    if (emissive) {
      ctx.fillStyle = `rgba(0, ${Math.round(150 * fade * open)}, 0, 1)`;
      ctx.fillRect(ex - rx, ey - rx, rx * 2, rx * 2);
    } else {
      const iris = ctx.createRadialGradient(ex, ey + 0.2, 0.1, ex, ey, rx);
      iris.addColorStop(0, `rgba(210, 200, 120, ${fade})`);
      iris.addColorStop(0.5, `rgba(120, 110, 50, ${fade})`);
      iris.addColorStop(1, `rgba(20, 18, 8, ${fade})`);
      ctx.fillStyle = iris;
      ctx.fillRect(ex - rx, ey - rx, rx * 2, rx * 2);
    }
    // A slot of a pupil, turned up towards her keel
    ctx.fillStyle = emissive ? "rgb(0,0,0)" : `rgba(2, 2, 1, ${fade})`;
    ctx.beginPath();
    ctx.ellipse(ex + dir * 0.3, ey + 0.25, rx * 0.65, 0.12 + 0.1 * open, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

// ───────────── the great sea and things that pass the hull ─────────────
const ROGUE_SPEED = 7.5;

// The great sea a rogue event sends: where its crest is (world x) and how tall it stands.
export function rogueWave(state) {
  const ev = state.story?.active?.find((entry) => entry.type === "rogue" && entry.hitAt);
  if (!ev) return null;
  const toGo = ev.hitAt - state.seconds;
  // It rises out of the dark far ahead, rolls down on her, and runs on astern
  const x = 98 + toGo * ROGUE_SPEED;
  const grow = toGo > 0 ? Math.min(1, (18 - toGo) / 10) : Math.max(0, 1 + toGo / 5);
  return { x, height: 2.5 + 7.5 * grow, grow, toGo };
}

// Extra height the great sea adds to the surface at world x (steep face towards the ship)
export function rogueHump(wave, x) {
  if (!wave) return 0;
  const d = x - wave.x;
  const width = d < 0 ? 8 : 26;
  return wave.height * Math.exp(-((d / width) ** 2));
}

// Spray torn off the crest of the great sea
export function drawRogueCrest(ctx, wave, seaAt, time, emissive = false) {
  if (!wave || wave.grow <= 0) return;
  ctx.save();
  // A pale line of breaking water along its face: it glows a little so it reads at night
  ctx.lineCap = "round";
  for (let i = 0; i < 60; i += 1) {
    const x = wave.x - 14 + i * 0.8;
    const k = Math.exp(-(((x - wave.x) / 9) ** 2)) * wave.grow;
    ctx.strokeStyle = emissive ? `rgba(0,255,0,${0.55 * k})` : `rgba(230,240,240,${0.8 * k})`;
    ctx.lineWidth = 0.15 + 0.5 * k;
    ctx.beginPath();
    ctx.moveTo(x, seaAt(x));
    ctx.lineTo(x + 0.8, seaAt(x + 0.8));
    ctx.stroke();
  }
  for (let i = 0; i < 60; i += 1) {
    const along = (hash(301, i) - 0.5) * 18;
    const x = wave.x + along - ((time * 3 + hash(302, i) * 9) % 9);
    const y = seaAt(x) + hash(303, i) * 1.4 * wave.grow;
    ctx.fillStyle = emissive ? `rgba(0,255,0,${0.3 * wave.grow})` : `rgba(225,235,238,${(0.15 + hash(304, i) * 0.35) * wave.grow})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 0.5 + hash(305, i), 0.12 + hash(306, i) * 0.2, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

// When the sea breaks in, something long and dark slides past outside. Ship coordinates.
export function drawLeakPassers(ctx, state) {
  for (const breach of state.systems.breaches) {
    if (breach.at === undefined) continue;
    const p = (state.seconds - breach.at) / 5;
    if (p < 0 || p > 1) continue;
    const fade = Math.min(1, p * 6, (1 - p) * 5);
    const dir = breach.id % 2 ? 1 : -1;
    const head = breach.x - dir * (30 - p * 60);
    const depth = Math.min(breach.y - 1.2, KEEL_Y - 1.4);
    const length = 22;
    // A body that tapers to nothing behind it and ripples as it swims
    const at = (u) => depth + Math.sin(u * 9 - state.seconds * 5) * 0.35 * u;
    const half = (u) => 1.3 * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.95)) * (1 - u * 0.6);
    ctx.save();
    ctx.fillStyle = `rgba(2, 4, 6, ${0.85 * fade})`;
    ctx.beginPath();
    for (let i = 0; i <= 40; i += 1) {
      const u = i / 40;
      const x = head + dir * -u * length;
      if (i) ctx.lineTo(x, at(u) + half(u));
      else ctx.moveTo(x, at(u) + half(u));
    }
    for (let i = 40; i >= 0; i -= 1) {
      const u = i / 40;
      ctx.lineTo(head + dir * -u * length, at(u) - half(u));
    }
    ctx.closePath();
    ctx.fill();
    // A ragged fin along its back, and one pale eye that does not look at you
    ctx.beginPath();
    for (let i = 0; i <= 12; i += 1) {
      const u = 0.25 + i * 0.04;
      const x = head + dir * -u * length;
      ctx.lineTo(x, at(u) + half(u) + (i % 2 ? 0.9 : 0.1));
    }
    ctx.lineTo(head + dir * -0.73 * length, at(0.73) + half(0.73));
    ctx.fill();
    ctx.fillStyle = `rgba(200, 215, 190, ${0.7 * fade})`;
    ctx.beginPath();
    ctx.ellipse(head - dir * 1.2, at(0.05) + 0.25, 0.18, 0.08, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}
