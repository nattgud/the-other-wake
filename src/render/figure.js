// The people aboard: jointed figures with shaded cloth, boots, hands and faces.
// Drawn in ship metres, y up, feet at the origin, facing +x (the caller mirrors them).
// Light is suggested from ahead and above; the real lamps are added by the compositor.

const TAU = Math.PI * 2;
const THIGH = 0.45;
const SHIN = 0.41;
const UPPER_ARM = 0.29;
const FOREARM = 0.27;

// ───────────────────────────── colour ─────────────────────────────
const parsed = new Map();

function parse(hex) {
  let c = parsed.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [n >> 16, (n >> 8) & 255, n & 255];
    parsed.set(hex, c);
  }
  return c;
}

const mixed = new Map();

// k < 0 towards night blue-black, k > 0 towards warm light
function tone(hex, k) {
  const key = hex + k;
  let out = mixed.get(key);
  if (!out) {
    const to = k < 0 ? [8, 9, 14] : [255, 240, 208];
    const a = Math.abs(k);
    out = `rgb(${parse(hex).map((v, i) => Math.round(v + (to[i] - v) * a)).join(",")})`;
    mixed.set(key, out);
  }
  return out;
}

// ───────────────────────────── shapes ─────────────────────────────
function capsule(ctx, a, b, ra, rb, dx = 0, dy = 0) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.beginPath();
  ctx.arc(a[0] + dx, a[1] + dy, ra, angle + Math.PI / 2, angle - Math.PI / 2);
  ctx.arc(b[0] + dx, b[1] + dy, rb, angle - Math.PI / 2, angle + Math.PI / 2);
  ctx.closePath();
  ctx.fill();
}

// A sleeve or trouser leg through a joint: dark body, lit front, a thin line of light
function sleeve(ctx, points, radii, colour, dim = 0) {
  for (const [shade, scale, shift] of [[-0.42 - dim, 1, 0], [-0.08 - dim, 0.78, 0.2], [0.14 - dim, 0.3, 0.55]]) {
    ctx.fillStyle = tone(colour, Math.round(shade * 100) / 100);
    for (let i = 0; i < points.length - 1; i += 1) {
      capsule(ctx, points[i], points[i + 1], radii[i] * scale, radii[i + 1] * scale, radii[i] * shift, radii[i] * shift * 0.35);
    }
  }
}

function stroke(ctx, points, colour, width) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function curve(ctx, x0, y0, cx, cy, x1, y1, colour, width) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.stroke();
}

// Two bones to a target; `side` picks which way the elbow goes
function reach(from, to, side = -1) {
  let dx = to[0] - from[0];
  let dy = to[1] - from[1];
  let d = Math.hypot(dx, dy) || 0.001;
  const max = UPPER_ARM + FOREARM - 0.005;
  if (d > max) {
    dx *= max / d;
    dy *= max / d;
    d = max;
  }
  const along = (UPPER_ARM ** 2 - FOREARM ** 2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, UPPER_ARM ** 2 - along ** 2)) * side;
  const elbow = [from[0] + (dx / d) * along - (dy / d) * off, from[1] + (dy / d) * along + (dx / d) * off];
  return { elbow, hand: [from[0] + dx, from[1] + dy] };
}

function swingArm(from, angle, bend) {
  const elbow = [from[0] + Math.sin(angle) * UPPER_ARM, from[1] - Math.cos(angle) * UPPER_ARM];
  return { elbow, hand: [elbow[0] + Math.sin(angle + bend) * FOREARM, elbow[1] - Math.cos(angle + bend) * FOREARM] };
}

// ───────────────────────────── the pose ─────────────────────────────
function legPose(angle, flex) {
  const thigh = angle + flex * 0.35;
  const shin = thigh - flex;
  const knee = [Math.sin(thigh) * THIGH, -Math.cos(thigh) * THIGH];
  return { knee, foot: [knee[0] + Math.sin(shin) * SHIN, knee[1] - Math.cos(shin) * SHIN], pitch: shin * 0.7 };
}

function drawLeg(ctx, hip, pose, look, dim) {
  const at = ([x, y]) => [hip[0] + x, hip[1] + y];
  const knee = at(pose.knee);
  const foot = at(pose.foot);
  sleeve(ctx, [hip, knee, foot], [0.092, 0.07, 0.06], look.trousers, dim);
  stroke(ctx, [[knee[0] - 0.05, knee[1] - 0.02], [knee[0] + 0.03, knee[1] + 0.01]], "rgba(0,0,0,0.3)", 0.012);
  // Boot: a shaft up the shin, a heel, a toe
  const ux = knee[0] - foot[0];
  const uy = knee[1] - foot[1];
  const h = look.boot ?? 0.62;
  const top = [foot[0] + ux * h, foot[1] + uy * h];
  sleeve(ctx, [top, foot], [0.076, 0.062], "#23211f", dim);
  stroke(ctx, [[top[0] - 0.066, top[1]], [top[0] + 0.07, top[1] + 0.01]], "rgba(190,180,160,0.35)", 0.012);
  ctx.save();
  ctx.translate(foot[0], foot[1]);
  ctx.rotate(pose.pitch);
  ctx.fillStyle = tone("#23211f", -0.3);
  ctx.beginPath();
  ctx.moveTo(-0.075, 0.02);
  ctx.lineTo(-0.075, -0.045);
  ctx.lineTo(0.185, -0.045);
  ctx.quadraticCurveTo(0.205, 0.005, 0.13, 0.025);
  ctx.quadraticCurveTo(0.07, 0.035, 0.055, 0.08);
  ctx.closePath();
  ctx.fill();
  curve(ctx, 0.07, 0.03, 0.15, 0.03, 0.175, -0.005, "rgba(215,205,185,0.3)", 0.014);
  ctx.fillStyle = "#0b0a0a";
  ctx.fillRect(-0.08, -0.06, 0.27, 0.018);
  ctx.restore();
}

function drawArm(ctx, shoulder, pose, look, dim) {
  const bare = look.bareArms;
  const r = bare ? [0.062, 0.05, 0.036] : [0.076, 0.06, 0.05];
  sleeve(ctx, [shoulder, pose.elbow, pose.hand], r, bare ? look.skin : look.sleeve ?? look.coat, dim);
  if (!bare) {
    const [ex, ey] = pose.elbow;
    stroke(ctx, [[ex - 0.045, ey + 0.03], [ex + 0.02, ey + 0.012]], "rgba(0,0,0,0.28)", 0.011);
    stroke(ctx, [[ex - 0.045, ey - 0.02], [ex + 0.03, ey - 0.012]], "rgba(0,0,0,0.22)", 0.01);
  }
  // Cuff and hand
  const [hx, hy] = pose.hand;
  const dx = hx - pose.elbow[0];
  const dy = hy - pose.elbow[1];
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  if (!bare) stroke(ctx, [[hx - uy * 0.045, hy + ux * 0.045], [hx + uy * 0.045, hy - ux * 0.045]], tone(look.sleeve ?? look.coat, -0.5), 0.022);
  ctx.fillStyle = tone(look.skin, -0.25 - dim);
  capsule(ctx, [hx + ux * 0.02, hy + uy * 0.02], [hx + ux * 0.07, hy + uy * 0.07], 0.036, 0.03);
  ctx.fillStyle = tone(look.skin, 0.04 - dim);
  capsule(ctx, [hx + ux * 0.02, hy + uy * 0.02], [hx + ux * 0.06, hy + uy * 0.06], 0.026, 0.02, 0.008, 0.006);
}

// ───────────────────────────── the body ─────────────────────────────
function drawTorso(ctx, look, hipY, lean, knees) {
  const sh = hipY + 0.56;
  const long = look.length ?? 0.42;
  const hem = hipY - long;
  const reachF = long > 0.2 ? Math.max(0.2, ...knees.map((k) => k + 0.1)) : 0.165;
  const reachB = long > 0.2 ? Math.min(-0.2, ...knees.map((k) => k - 0.1)) : -0.16;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(-0.07 + lean, sh + 0.07);
    ctx.quadraticCurveTo(-0.18 + lean, sh + 0.05, -0.185 + lean, sh - 0.08);
    ctx.quadraticCurveTo(-0.19 + lean * 0.6, hipY + 0.25, -0.155, hipY + 0.08);
    ctx.quadraticCurveTo(-0.19, hipY - long * 0.4, reachB, hem);
    ctx.quadraticCurveTo((reachF + reachB) / 2, hem - 0.045, reachF, hem + 0.015);
    ctx.quadraticCurveTo(0.19, hipY - long * 0.35, 0.16, hipY + 0.08);
    ctx.quadraticCurveTo(0.215 + lean * 0.6, hipY + 0.32, 0.175 + lean, sh - 0.06);
    ctx.quadraticCurveTo(0.15 + lean, sh + 0.05, 0.07 + lean, sh + 0.07);
    ctx.closePath();
  };
  ctx.save();
  path();
  ctx.fillStyle = look.coat;
  ctx.fill();
  ctx.clip();
  // Round the barrel of the body
  const g = ctx.createLinearGradient(-0.2 + lean * 0.5, 0, 0.21 + lean * 0.5, 0);
  g.addColorStop(0, "rgba(5,6,12,0.62)");
  g.addColorStop(0.35, "rgba(5,6,12,0.2)");
  g.addColorStop(0.72, "rgba(255,240,205,0.16)");
  g.addColorStop(1, "rgba(5,6,12,0.22)");
  ctx.fillStyle = g;
  ctx.fillRect(-0.7, hem - 0.1, 1.4, sh - hem + 0.3);
  const fall = ctx.createLinearGradient(0, hem, 0, sh);
  fall.addColorStop(0, "rgba(5,6,12,0.4)");
  fall.addColorStop(0.5, "rgba(5,6,12,0)");
  ctx.fillStyle = fall;
  ctx.fillRect(-0.7, hem - 0.1, 1.4, sh - hem + 0.3);
  // Folds: down the skirt, across the waist, under the arm
  const dark = "rgba(4,5,10,0.34)";
  const lit = "rgba(255,242,212,0.15)";
  if (long > 0.2) {
    for (const [u, w] of [[0.18, 0.02], [0.42, 0.014], [0.8, 0.018]]) {
      const x = reachB + (reachF - reachB) * u;
      const top = -0.12 + 0.24 * u;
      curve(ctx, top, hipY + 0.02, top * 1.1, hipY - long * 0.5, x, hem, dark, w);
      curve(ctx, top + 0.022, hipY - 0.03, top * 1.1 + 0.022, hipY - long * 0.5, x + 0.026, hem, lit, 0.01);
    }
  }
  curve(ctx, -0.17 + lean, sh - 0.2, -0.05 + lean, sh - 0.27, 0.05 + lean, sh - 0.24, dark, 0.014);
  curve(ctx, -0.16, hipY + 0.14, -0.02, hipY + 0.08, 0.1, hipY + 0.13, dark, 0.012);
  look.details?.(ctx, { sh, hipY, hem, lean, reachF });
  ctx.restore();
  path();
  ctx.strokeStyle = "rgba(6,6,10,0.45)";
  ctx.lineWidth = 0.012;
  ctx.stroke();
}

// ───────────────────────────── the head ─────────────────────────────
function facePath(ctx) {
  ctx.beginPath();
  ctx.moveTo(0.02, 0.125);
  ctx.quadraticCurveTo(0.085, 0.115, 0.09, 0.05);
  ctx.quadraticCurveTo(0.098, 0.03, 0.09, 0.012);
  ctx.quadraticCurveTo(0.112, -0.004, 0.126, -0.026);
  ctx.quadraticCurveTo(0.122, -0.038, 0.098, -0.038);
  ctx.quadraticCurveTo(0.108, -0.052, 0.1, -0.062);
  ctx.quadraticCurveTo(0.106, -0.072, 0.098, -0.082);
  ctx.quadraticCurveTo(0.1, -0.118, 0.062, -0.122);
  ctx.quadraticCurveTo(0.005, -0.118, -0.035, -0.07);
  ctx.quadraticCurveTo(-0.1, -0.06, -0.108, 0.03);
  ctx.quadraticCurveTo(-0.1, 0.13, 0.02, 0.125);
  ctx.closePath();
}

function drawHead(ctx, look, x, y, tilt, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // Neck
  sleeve(ctx, [[-0.03, -0.18], [-0.02, -0.04]], [0.06, 0.056], look.skin, 0.12);
  facePath(ctx);
  ctx.fillStyle = look.skin;
  ctx.fill();
  ctx.save();
  facePath(ctx);
  ctx.clip();
  const g = ctx.createLinearGradient(-0.09, -0.03, 0.1, 0.03);
  g.addColorStop(0, "rgba(40,18,14,0.6)");
  g.addColorStop(0.5, "rgba(60,26,18,0.16)");
  g.addColorStop(1, "rgba(255,232,200,0.2)");
  ctx.fillStyle = g;
  ctx.fillRect(-0.15, -0.15, 0.3, 0.3);
  // Eye socket, hollow of the cheek, under the jaw
  ctx.fillStyle = "rgba(50,22,18,0.34)";
  ctx.beginPath();
  ctx.ellipse(0.062, 0.012, 0.028, 0.02, 0, 0, TAU);
  ctx.fill();
  curve(ctx, 0.05, -0.03, 0.028, -0.058, 0.05, -0.085, "rgba(60,26,20,0.3)", 0.018);
  curve(ctx, -0.04, -0.075, 0.02, -0.125, 0.09, -0.118, "rgba(40,16,12,0.45)", 0.022);
  if (look.soot) {
    ctx.fillStyle = `rgba(16,14,14,${look.soot})`;
    for (const [sx, sy, rx, ry] of [[0.03, -0.05, 0.05, 0.03], [0.04, 0.07, 0.07, 0.022], [-0.03, 0, 0.05, 0.05]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0.4, 0, TAU);
      ctx.fill();
    }
  }
  if (look.beard) {
    ctx.fillStyle = look.beard;
    ctx.beginPath();
    ctx.moveTo(-0.03, 0);
    ctx.quadraticCurveTo(0.0, -0.05, 0.06, -0.048);
    ctx.lineTo(0.13, -0.045);
    ctx.lineTo(0.13, -0.15);
    ctx.lineTo(-0.05, -0.15);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  if (look.beard) {
    ctx.fillStyle = look.beard;
    ctx.beginPath();
    ctx.moveTo(-0.02, -0.08);
    ctx.quadraticCurveTo(0.02, -0.175, 0.085, -0.165);
    ctx.quadraticCurveTo(0.115, -0.12, 0.098, -0.075);
    ctx.closePath();
    ctx.fill();
    for (const bx of [0.02, 0.05, 0.08]) stroke(ctx, [[bx, -0.09], [bx + 0.008, -0.145]], "rgba(255,245,225,0.16)", 0.007);
  }
  // The mouth, the moustache over it, the eye under its brow
  stroke(ctx, [[0.07, -0.061], [0.098, -0.059]], "rgba(70,24,20,0.7)", 0.008);
  if (look.moustache) stroke(ctx, [[0.052, -0.052], [0.08, -0.042], [0.108, -0.046]], look.moustache, 0.022);
  const blink = look.dead || (time * 0.29 + x * 7) % 1 < 0.025;
  if (blink) stroke(ctx, [[0.053, 0.01], [0.078, 0.01]], "rgba(50,24,20,0.8)", 0.008);
  else {
    ctx.fillStyle = "#e9e2d4";
    ctx.beginPath();
    ctx.ellipse(0.067, 0.012, 0.0135, 0.0085, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#1c1614";
    ctx.beginPath();
    ctx.arc(0.072, 0.012, 0.0075, 0, TAU);
    ctx.fill();
  }
  stroke(ctx, [[0.045, 0.034], [0.085, 0.032]], look.brow ?? look.hair, 0.011);
  // Hair and ear
  ctx.fillStyle = look.hair;
  ctx.beginPath();
  ctx.moveTo(0.075, 0.09);
  ctx.quadraticCurveTo(0.03, 0.075, 0.0, 0.05);
  ctx.lineTo(-0.012, 0.0);
  ctx.lineTo(-0.04, -0.01);
  ctx.quadraticCurveTo(-0.055, -0.055, -0.075, -0.075);
  ctx.quadraticCurveTo(-0.13, -0.02, -0.118, 0.05);
  ctx.quadraticCurveTo(-0.1, 0.145, 0.0, 0.145);
  ctx.quadraticCurveTo(0.07, 0.145, 0.075, 0.09);
  ctx.fill();
  curve(ctx, -0.09, 0.06, -0.05, 0.125, 0.03, 0.125, "rgba(255,240,215,0.16)", 0.012);
  ctx.fillStyle = tone(look.skin, -0.16);
  ctx.beginPath();
  ctx.ellipse(-0.028, -0.004, 0.019, 0.029, 0.15, 0, TAU);
  ctx.fill();
  curve(ctx, -0.036, 0.014, -0.014, 0.012, -0.024, -0.016, "rgba(70,30,24,0.55)", 0.007);
  HATS[look.hatKind]?.(ctx, look);
  ctx.restore();
}

function felt(ctx, colour, path) {
  path();
  ctx.fillStyle = colour;
  ctx.fill();
  const g = ctx.createLinearGradient(-0.12, 0.05, 0.1, 0.2);
  g.addColorStop(0, "rgba(4,5,10,0.5)");
  g.addColorStop(0.6, "rgba(4,5,10,0.05)");
  g.addColorStop(1, "rgba(255,242,212,0.25)");
  ctx.fillStyle = g;
  ctx.fill();
}

const HATS = {
  // Oilskin sou'wester: long flap over the neck, brim turned up in front
  souwester(ctx, look) {
    felt(ctx, look.hat, () => {
      ctx.beginPath();
      ctx.moveTo(-0.12, 0.05);
      ctx.quadraticCurveTo(-0.115, 0.2, 0.0, 0.205);
      ctx.quadraticCurveTo(0.095, 0.2, 0.105, 0.07);
      ctx.closePath();
    });
    curve(ctx, -0.02, 0.2, -0.05, 0.14, -0.05, 0.07, "rgba(4,5,10,0.35)", 0.009);
    curve(ctx, 0.02, 0.2, 0.055, 0.15, 0.06, 0.08, "rgba(4,5,10,0.25)", 0.008);
    felt(ctx, look.hat, () => {
      ctx.beginPath();
      ctx.moveTo(0.17, 0.085);
      ctx.quadraticCurveTo(0.09, 0.045, -0.02, 0.05);
      ctx.quadraticCurveTo(-0.13, 0.04, -0.235, -0.065);
      ctx.quadraticCurveTo(-0.21, 0.055, -0.115, 0.095);
      ctx.quadraticCurveTo(0.03, 0.12, 0.17, 0.085);
      ctx.closePath();
    });
    curve(ctx, -0.215, -0.04, -0.12, 0.055, 0.165, 0.082, "rgba(255,242,212,0.32)", 0.008);
    // Chin strap
    curve(ctx, 0.0, 0.045, 0.012, -0.04, 0.045, -0.12, "rgba(20,16,12,0.65)", 0.009);
  },
  // The mate's cap: white-topped, black peak, brass badge
  officer(ctx) {
    felt(ctx, "#c9c4b4", () => {
      ctx.beginPath();
      ctx.moveTo(-0.12, 0.09);
      ctx.quadraticCurveTo(-0.17, 0.16, -0.12, 0.185);
      ctx.quadraticCurveTo(0.02, 0.215, 0.125, 0.18);
      ctx.quadraticCurveTo(0.14, 0.14, 0.1, 0.09);
      ctx.closePath();
    });
    ctx.fillStyle = "#10121a";
    ctx.beginPath();
    ctx.moveTo(-0.122, 0.055);
    ctx.lineTo(-0.122, 0.105);
    ctx.lineTo(0.102, 0.105);
    ctx.lineTo(0.1, 0.055);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.05, 0.062);
    ctx.quadraticCurveTo(0.13, 0.062, 0.168, 0.028);
    ctx.quadraticCurveTo(0.12, 0.032, 0.05, 0.045);
    ctx.fill();
    curve(ctx, 0.08, 0.058, 0.13, 0.056, 0.16, 0.034, "rgba(230,230,240,0.5)", 0.007);
    ctx.fillStyle = "#c9a24f";
    ctx.beginPath();
    ctx.arc(0.08, 0.105, 0.018, 0, TAU);
    ctx.fill();
  },
  flatcap(ctx, look) {
    felt(ctx, look.hat, () => {
      ctx.beginPath();
      ctx.moveTo(-0.13, 0.055);
      ctx.quadraticCurveTo(-0.15, 0.15, -0.04, 0.17);
      ctx.quadraticCurveTo(0.08, 0.175, 0.15, 0.075);
      ctx.quadraticCurveTo(0.17, 0.05, 0.14, 0.045);
      ctx.quadraticCurveTo(0.03, 0.075, -0.13, 0.055);
      ctx.closePath();
    });
    curve(ctx, -0.04, 0.165, 0.0, 0.12, 0.09, 0.09, "rgba(4,5,10,0.3)", 0.008);
  },
  headphones(ctx) {
    curve(ctx, -0.028, 0.02, -0.06, 0.235, 0.05, 0.14, "#1a1a1c", 0.018);
    ctx.fillStyle = "#18181a";
    ctx.beginPath();
    ctx.ellipse(-0.026, -0.004, 0.034, 0.042, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#8f7136";
    ctx.lineWidth = 0.008;
    ctx.stroke();
    curve(ctx, -0.03, -0.045, -0.02, -0.16, 0.05, -0.24, "#18181a", 0.01);
  },
  tousled(ctx, look) {
    ctx.fillStyle = look.hair;
    // A mop that wants cutting, falling over the brow
    for (const [a, b, c, d] of [[-0.08, 0.09, -0.115, 0.115], [-0.05, 0.12, -0.07, 0.15], [0.0, 0.13, 0.03, 0.15], [0.04, 0.115, 0.085, 0.105], [0.06, 0.1, 0.095, 0.06], [-0.1, -0.02, -0.12, -0.06]]) capsule(ctx, [a, b], [c, d], 0.036, 0.014);
    curve(ctx, -0.07, 0.12, 0.0, 0.17, 0.07, 0.11, "rgba(255,240,205,0.2)", 0.01);
  },
};

// ───────────────────────────── the clothes ─────────────────────────────
const SKIN = "#c79a7c";

function oilskin(ctx, { sh, hipY, hem, lean, reachF }) {
  // Storm flap down the front, with its toggles; pocket; wet shine off the shoulder
  curve(ctx, 0.075 + lean, sh + 0.05, 0.1 + lean * 0.5, hipY + 0.2, reachF * 0.55, hem, "rgba(4,5,10,0.5)", 0.013);
  curve(ctx, 0.092 + lean, sh + 0.05, 0.117 + lean * 0.5, hipY + 0.2, reachF * 0.55 + 0.018, hem, "rgba(255,242,212,0.2)", 0.008);
  for (let i = 0; i < 4; i += 1) {
    const y = sh - 0.08 - i * 0.16;
    stroke(ctx, [[0.07 + lean * (1 - i * 0.25), y], [0.115 + lean * (1 - i * 0.25), y + 0.008]], "#2a2016", 0.018);
  }
  ctx.fillStyle = "rgba(4,5,10,0.2)";
  ctx.beginPath();
  ctx.roundRect(-0.1, hipY - 0.09, 0.13, 0.06, 0.012);
  ctx.fill();
  stroke(ctx, [[-0.1, hipY - 0.03], [0.03, hipY - 0.03]], "rgba(255,242,212,0.22)", 0.008);
  curve(ctx, -0.15 + lean, sh - 0.03, -0.05 + lean, sh + 0.045, 0.06 + lean, sh + 0.045, "rgba(255,248,225,0.32)", 0.014);
}

function collar(ctx, look, x, y) {
  ctx.fillStyle = tone(look.collar ?? look.coat, -0.3);
  ctx.beginPath();
  ctx.moveTo(x - 0.105, y + 0.035);
  ctx.quadraticCurveTo(x - 0.09, y + 0.12, x - 0.06, y + 0.12);
  ctx.quadraticCurveTo(x + 0.01, y + 0.06, x + 0.075, y + 0.085);
  ctx.quadraticCurveTo(x + 0.1, y + 0.05, x + 0.085, y + 0.02);
  ctx.quadraticCurveTo(x, y - 0.01, x - 0.105, y + 0.035);
  ctx.fill();
  curve(ctx, x - 0.06, y + 0.115, x + 0.01, y + 0.055, x + 0.075, y + 0.08, "rgba(255,242,212,0.25)", 0.009);
}

export const LOOKS = {
  sparks: {
    coat: "#3a4354", trousers: "#2b2e38", skin: "#d2ab90", hair: "#2a1c14", hatKind: "headphones", length: 0.1, boot: 0.22, collar: "#3a4354",
    details(ctx, { sh, hipY, lean }) {
      // Uniform jacket open on a white shirt and a loosened tie
      ctx.fillStyle = "#cfc8b8";
      ctx.beginPath();
      ctx.moveTo(0.02 + lean, sh + 0.08);
      ctx.lineTo(0.19 + lean, sh + 0.02);
      ctx.lineTo(0.1, hipY + 0.2);
      ctx.fill();
      stroke(ctx, [[0.1 + lean, sh + 0.02], [0.125 + lean, sh - 0.1], [0.11, hipY + 0.25]], "#5a1f22", 0.026);
      for (const y of [0.1, 0.02]) {
        ctx.fillStyle = "#b8934a";
        ctx.beginPath();
        ctx.arc(0.085, hipY + y, 0.012, 0, TAU);
        ctx.fill();
      }
    },
  },
  boy: {
    coat: "#7b6a4e", sleeve: "#7b6a4e", trousers: "#3f3a34", skin: "#dcb397", hair: "#8a5a2c", hatKind: "tousled", length: 0.06, boot: 0.35, scale: 0.9, collar: "#7b6a4e",
    details(ctx, { sh, hipY, lean }) {
      // A guernsey a size too large: rib and cable
      for (let i = 0; i < 6; i += 1) curve(ctx, -0.12 + i * 0.05 + lean, sh, -0.13 + i * 0.052, hipY + 0.28, -0.12 + i * 0.05, hipY, i % 2 ? "rgba(255,240,205,0.13)" : "rgba(4,5,10,0.2)", 0.012);
      stroke(ctx, [[-0.2, hipY + 0.0], [0.2, hipY + 0.0]], "rgba(4,5,10,0.4)", 0.016);
    },
  },
  trimmer: {
    coat: "#2f2b28", sleeve: "#7d7568", trousers: "#292724", skin: "#a87f66", hair: "#1b1613", moustache: "#1b1613", hat: "#3a332c", hatKind: "flatcap", length: 0.04, boot: 0.4, soot: 0.45, collar: "#7d7568",
    details(ctx, { sh, hipY, lean }) {
      ctx.fillStyle = "#7d7568";
      ctx.beginPath();
      ctx.moveTo(0.03 + lean, sh + 0.08);
      ctx.lineTo(0.18 + lean, sh + 0.02);
      ctx.lineTo(0.11, hipY + 0.3);
      ctx.fill();
      for (let i = 0; i < 4; i += 1) {
        ctx.fillStyle = "rgba(200,185,150,0.5)";
        ctx.beginPath();
        ctx.arc(0.1, hipY + 0.05 + i * 0.075, 0.009, 0, TAU);
        ctx.fill();
      }
      curve(ctx, 0.095, hipY + 0.13, 0.04, hipY + 0.06, 0.0, hipY + 0.12, "#a88a4a", 0.008);
    },
  },
  mate: {
    coat: "#1f2a44", trousers: "#171c2a", skin: "#c08f72", hair: "#8d8a84", beard: "#8d8a84", brow: "#a5a199", hatKind: "officer", length: 0.36, boot: 0.25, collar: "#1a2338",
    details(ctx, { sh, hipY, hem, lean, reachF }) {
      // Double-breasted bridge coat, eight brass buttons
      curve(ctx, 0.1 + lean, sh + 0.05, 0.13 + lean * 0.5, hipY + 0.2, reachF * 0.6, hem, "rgba(4,5,10,0.6)", 0.013);
      for (let i = 0; i < 4; i += 1) for (const x of [0.02, 0.105]) {
        ctx.fillStyle = "#c9a24f";
        ctx.beginPath();
        ctx.arc(x + lean * (1 - i * 0.25), sh - 0.13 - i * 0.12, 0.0145, 0, TAU);
        ctx.fill();
      }
      // Lapel
      ctx.fillStyle = "rgba(4,5,10,0.35)";
      ctx.beginPath();
      ctx.moveTo(0.0 + lean, sh + 0.06);
      ctx.lineTo(0.1 + lean, sh - 0.07);
      ctx.lineTo(0.12 + lean, sh + 0.05);
      ctx.fill();
    },
    cuff: "#c9a24f",
  },
  stoker: {
    coat: "#8e8576", trousers: "#35312e", skin: "#b5826a", hair: "#30221a", moustache: "#3c2a1e", hatKind: "none", length: 0.03, boot: 0.45, bareArms: true, soot: 0.38, collar: "#7a2f28",
    details(ctx, { sh, hipY, lean }) {
      // Singlet black with sweat and coal, and braces
      ctx.fillStyle = "rgba(20,16,14,0.32)";
      ctx.beginPath();
      ctx.ellipse(0.06, hipY + 0.3, 0.11, 0.16, 0.2, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-0.05, hipY + 0.12, 0.09, 0.08, 0, 0, TAU);
      ctx.fill();
      curve(ctx, -0.02 + lean, sh + 0.07, 0.07 + lean * 0.5, hipY + 0.35, 0.05, hipY, "#3a2418", 0.03);
      stroke(ctx, [[-0.2, hipY + 0.02], [0.2, hipY + 0.02]], "#241812", 0.04);
    },
  },
};

export function oilskins(colours) {
  colours.look ??= { coat: colours.coat, sleeve: colours.arm, trousers: "#262c38", skin: SKIN, hair: "#33241b", hat: colours.hat, hatKind: "souwester", details: oilskin, collar: colours.dark };
  return colours.look;
}

// One of the crew brought back by the sea: the same clothes, soaked black, the blood gone out of him
const soakedLooks = new Map();

export function soaked(look) {
  let wet = soakedLooks.get(look);
  if (!wet) {
    const dip = (hex, k) => {
      const c = parse(hex).map((v, i) => Math.round(v * (1 - k) + [14, 34, 42][i] * k));
      return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
    };
    wet = { ...look, coat: dip(look.coat, 0.5), sleeve: dip(look.sleeve ?? look.coat, 0.5), trousers: dip(look.trousers, 0.5), hat: look.hat && dip(look.hat, 0.5), hair: dip(look.hair, 0.6), collar: dip(look.collar, 0.5), skin: "#93a09c" };
    soakedLooks.set(look, wet);
  }
  return wet;
}

// ───────────────────────────── standing, walking, working ─────────────────────────────
// p: { stride, moving, running, carrying, item, work: -1..1, task }. Returns the front hand.
export function drawFigure(ctx, look, p, time, held) {
  ctx.save();
  if (look.scale) ctx.scale(look.scale, look.scale);
  const phase = (p.stride / 0.72) * Math.PI;
  const s = Math.sin(phase);
  const k = Math.cos(phase);
  const amp = p.running ? 0.62 : 0.4;
  const bend = p.running ? 1.35 : 0.8;
  const front = p.moving ? legPose(s * amp, 0.06 + Math.max(0, k) * bend) : legPose(p.task === "shovel" ? 0.26 : 0.07, 0.08);
  const back = p.moving ? legPose(-s * amp, 0.06 + Math.max(0, -k) * bend) : legPose(p.task === "shovel" ? -0.24 : -0.1, 0.05);
  // Whichever foot is lower carries the weight, and the body rides on it
  const hipY = Math.max(-front.foot[1], -back.foot[1]) + 0.06;
  const breath = p.moving ? 0 : Math.sin(time * 1.6 + (p.seed ?? 0)) * 0.005;
  const work = p.work ?? 0;
  const lean = (p.running ? 0.11 : p.moving ? 0.035 : 0) + (p.task === "shovel" ? 0.05 + work * 0.07 : 0);
  const sh = hipY + 0.56 + breath;
  const shoulderF = [0.02 + lean, sh - 0.045];
  const shoulderB = [-0.03 + lean, sh - 0.04];

  let armF = p.moving ? swingArm(shoulderF, -s * amp * 0.85, p.running ? 1.25 : 0.3 + Math.max(0, -s) * 0.25) : swingArm(shoulderF, 0.05, 0.16);
  let armB = p.moving ? swingArm(shoulderB, s * amp * 0.85, p.running ? 1.25 : 0.3 + Math.max(0, s) * 0.25) : swingArm(shoulderB, -0.06, 0.18);
  let shovel = null;
  if (p.task === "shovel") {
    const low = [0.34 + work * 0.09, hipY - 0.12 + work * 0.14];
    const high = [0.1 - work * 0.05, hipY + 0.2 - work * 0.03];
    armF = reach(shoulderF, low);
    armB = reach(shoulderB, high);
    shovel = [high, low];
  } else if (p.task === "wheel") {
    armF = reach(shoulderF, [0.47, hipY + 0.33 + work * 0.13]);
    armB = reach(shoulderB, [0.45, hipY + 0.24 - work * 0.13]);
  } else if (p.task === "key") {
    armF = reach(shoulderF, [0.36, hipY + 0.14 + (work > 0.4 ? -0.012 : 0)]);
    armB = reach(shoulderB, [0.3, hipY + 0.1]);
  } else if (p.item) {
    armF = reach(shoulderF, [0.2, hipY + 0.12]);
    armB = reach(shoulderB, [0.21, hipY + 0.32]);
  }
  if (p.carrying) armF = swingArm(shoulderF, 0.12 + (p.moving ? s * 0.06 : 0), 0.5);

  drawArm(ctx, shoulderB, armB, look, 0.2);
  drawLeg(ctx, [-0.025, hipY], back, look, 0.2);
  if (shovel) drawShovel(ctx, shovel);
  drawLeg(ctx, [0.025, hipY], front, look, 0);
  drawTorso(ctx, look, hipY + breath, lean, [front.knee[0], back.knee[0]]);
  drawHead(ctx, look, 0.02 + lean * 1.35, sh + 0.215, -lean * 0.8 + (p.task === "shovel" ? -0.18 : p.task === "key" ? -0.1 : 0), time + (p.seed ?? 0));
  collar(ctx, look, lean, sh);
  if (held) held(ctx, armF.hand);
  drawArm(ctx, shoulderF, armF, look, 0);
  if (look.cuff) {
    const [hx, hy] = armF.hand;
    const [ex, ey] = armF.elbow;
    const d = Math.hypot(hx - ex, hy - ey) || 1;
    const ux = (hx - ex) / d;
    const uy = (hy - ey) / d;
    for (const back of [0.03, 0.055]) stroke(ctx, [[hx - ux * back - uy * 0.045, hy - uy * back + ux * 0.045], [hx - ux * back + uy * 0.045, hy - uy * back - ux * 0.045]], look.cuff, 0.009);
  }
  ctx.restore();
  return armF.hand;
}

function drawShovel(ctx, [high, low]) {
  const dx = low[0] - high[0];
  const dy = low[1] - high[1];
  const d = Math.hypot(dx, dy) || 1;
  const ux = dx / d;
  const uy = dy / d;
  const at = (t) => [high[0] + ux * t, high[1] + uy * t];
  stroke(ctx, [at(-0.14), at(0.78)], "#3e2c1a", 0.042);
  stroke(ctx, [at(-0.14), at(0.78)], "#8a673f", 0.022);
  // T-grip and blade
  const g = at(-0.14);
  stroke(ctx, [[g[0] - uy * 0.06, g[1] + ux * 0.06], [g[0] + uy * 0.06, g[1] - ux * 0.06]], "#6a4c2c", 0.036);
  ctx.save();
  ctx.translate(...at(0.74));
  ctx.rotate(Math.atan2(uy, ux));
  ctx.fillStyle = "#3c3f42";
  ctx.beginPath();
  ctx.moveTo(0, -0.035);
  ctx.lineTo(0.06, -0.12);
  ctx.lineTo(0.28, -0.115);
  ctx.quadraticCurveTo(0.33, 0, 0.28, 0.115);
  ctx.lineTo(0.06, 0.12);
  ctx.lineTo(0, 0.035);
  ctx.fill();
  curve(ctx, 0.07, 0.09, 0.17, 0.05, 0.28, 0.09, "rgba(225,228,232,0.45)", 0.014);
  ctx.restore();
}

// ───────────────────────────── on a ladder, from behind ─────────────────────────────
export function drawClimbing(ctx, look, stride, time) {
  const a = Math.sin((stride / 0.72) * Math.PI * 1.4);
  const hipY = 0.92;
  for (const [side, o] of [[-1, a], [1, -a]]) {
    const lift = Math.max(0, o) * 0.26;
    const foot = [side * 0.11, 0.09 + lift];
    const knee = [side * (0.15 + lift * 0.3), 0.5 + lift * 0.75];
    sleeve(ctx, [[side * 0.08, hipY], knee, foot], [0.09, 0.072, 0.062], look.trousers);
    sleeve(ctx, [[(knee[0] + foot[0]) / 2, (knee[1] + foot[1]) / 2 + 0.03], foot], [0.074, 0.064], "#23211f");
    ctx.fillStyle = "#0f0e0e";
    ctx.beginPath();
    ctx.roundRect(foot[0] - 0.06, foot[1] - 0.09, 0.12, 0.07, 0.025);
    ctx.fill();
  }
  for (const [side, o] of [[-1, -a], [1, a]]) {
    const pose = { elbow: [side * 0.27, 1.5 + o * 0.08], hand: [side * 0.2, 1.74 + o * 0.15] };
    drawArm(ctx, [side * 0.15, 1.42], pose, look, 0.05);
  }
  ctx.beginPath();
  ctx.moveTo(-0.08, 1.54);
  ctx.quadraticCurveTo(-0.2, 1.52, -0.2, 1.36);
  ctx.quadraticCurveTo(-0.15, 1.02, -0.225, 0.54);
  ctx.quadraticCurveTo(0, 0.49, 0.225, 0.54);
  ctx.quadraticCurveTo(0.15, 1.02, 0.2, 1.36);
  ctx.quadraticCurveTo(0.2, 1.52, 0.08, 1.54);
  ctx.closePath();
  ctx.fillStyle = look.coat;
  ctx.fill();
  const g = ctx.createLinearGradient(-0.22, 0, 0.22, 0);
  g.addColorStop(0, "rgba(5,6,12,0.55)");
  g.addColorStop(0.45, "rgba(255,240,205,0.12)");
  g.addColorStop(1, "rgba(5,6,12,0.5)");
  ctx.fillStyle = g;
  ctx.fill();
  stroke(ctx, [[0, 1.5], [0.005, 0.52]], "rgba(4,5,10,0.4)", 0.012);
  curve(ctx, -0.13, 1.0, -0.12, 0.8, -0.15, 0.55, "rgba(4,5,10,0.32)", 0.016);
  curve(ctx, 0.12, 1.0, 0.1, 0.8, 0.14, 0.55, "rgba(4,5,10,0.32)", 0.016);
  stroke(ctx, [[-0.16, 1.02], [0.16, 1.02]], "rgba(4,5,10,0.4)", 0.03);
  // The back of the sou'wester, its flap down over the collar
  ctx.beginPath();
  ctx.moveTo(-0.19, 1.6);
  ctx.quadraticCurveTo(-0.14, 1.68, -0.12, 1.72);
  ctx.quadraticCurveTo(-0.1, 1.86, 0, 1.86);
  ctx.quadraticCurveTo(0.1, 1.86, 0.12, 1.72);
  ctx.quadraticCurveTo(0.14, 1.68, 0.19, 1.6);
  ctx.quadraticCurveTo(0, 1.48, -0.19, 1.6);
  ctx.closePath();
  ctx.fillStyle = look.hat ?? look.hair;
  ctx.fill();
  ctx.fillStyle = g;
  ctx.fill();
  curve(ctx, -0.12, 1.715, 0, 1.66, 0.12, 1.715, "rgba(4,5,10,0.35)", 0.01);
  curve(ctx, -0.18, 1.6, 0, 1.49, 0.18, 1.6, "rgba(255,242,212,0.25)", 0.01);
}
