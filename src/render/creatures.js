// What comes aboard, what reaches over her side at dawn, and the crew's guns.
// Ship-local coordinates (metres, y up) unless noted.
import { soaked } from "./figure.js";
import { lookOf } from "./people.js";
import { FLOORS, roomAt } from "../game/ship.js";
import { hash } from "../game/world.js";

const TAU = Math.PI * 2;

// What comes aboard cannot be seen. It drinks light: lamplight bends and runs into it like
// water down a drain, and where it stands is a hole darker than the dark around it. Only a
// light too sudden to swallow (a muzzle flash, lightning) shows it, for a frame.
export function boarderReveal(state, b, flash = 0, shots = []) {
  let reveal = flash > 0.5 ? 1 : 0;
  if (state.seconds - b.hitAt < 0.07) reveal = 1;
  for (const shot of shots) {
    const age = state.seconds - shot.at;
    if (age >= 0 && age < 0.06 && Math.hypot(shot.x0 - b.x, shot.y0 - b.y) < 14) reveal = 1;
  }
  return reveal;
}

export function drawBoarders(ctx, state, time, emissive = false, fx = {}) {
  for (const b of state.boarders ?? []) {
    if (b.kind === "wet") {
      if (!emissive) drawWetOne(ctx, b, time);
      continue;
    }
    const age = state.seconds - b.born;
    const grown = Math.min(1, age / 2);
    const cx = b.x;
    const cy = b.y + 1.05;
    const pulse = 0.85 + Math.sin(time * 2.3 + b.id) * 0.1 + Math.sin(time * 7.1 + b.id * 3) * 0.05;
    // Threads of light pulled out of every lamp near it, running into the hole
    for (const src of fx.lamps ?? []) {
      const d = Math.hypot(src.x - cx, src.y - cy);
      if (d > 6.5 || d < 0.3 || Math.abs(src.y - cy) > 2.6) continue;
      const k = (1 - d / 6.5) * grown;
      for (let i = 0; i < 5; i += 1) {
        const phase = (time * (0.55 + hash(b.id, i) * 0.5) + hash(i, b.id + 7)) % 1;
        const bend = (hash(b.id + i, 3) - 0.5) * 1.4;
        const t0 = phase;
        const t1 = Math.min(1, phase + 0.22);
        const mx = (src.x + cx) / 2 + bend * 0.6;
        const my = (src.y + cy) / 2 - 0.4 + bend * 0.3;
        const at = (t) => {
          const u = t * t; // speeding up as it nears the hole
          const v = 1 - u;
          return [v * v * src.x + 2 * u * v * mx + u * u * cx, v * v * src.y + 2 * u * v * my + u * u * cy];
        };
        const [x0, y0] = at(t0);
        const [x1, y1] = at(t1);
        ctx.strokeStyle = emissive ? `rgba(0, ${Math.round(150 * k)}, 0, 1)` : `rgba(255, 226, 160, ${0.5 * k})`;
        ctx.lineWidth = 0.025 + 0.03 * (1 - phase);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }
    if (emissive) continue;
    // The hole it makes in the light
    const r = (1.15 + (b.seize ? 0.35 : 0)) * pulse * grown;
    const hole = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    hole.addColorStop(0, "rgba(0, 0, 0, 0.92)");
    hole.addColorStop(0.45, "rgba(0, 0, 0, 0.7)");
    hole.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = hole;
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.8, r * 1.15, 0, 0, TAU);
    ctx.fill();
    // A faint lensing rim, the dark bending the room behind it
    ctx.strokeStyle = `rgba(160, 175, 190, ${0.08 * grown})`;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      const a = (i / 24) * TAU;
      const wob = 1 + Math.sin(a * 5 + time * 3 + b.id) * 0.06;
      ctx.lineTo(cx + Math.cos(a) * r * 0.78 * wob, cy + Math.sin(a) * r * 1.1 * wob);
    }
    ctx.stroke();
    if (boarderReveal(state, b, fx.flash ?? 0, fx.shots) > 0) drawBoarderTrue(ctx, b, time);
  }
}

// ───────────── the wet ones: only where they have been ─────────────
// Marks are kept here, on this screen only: each wet one leaves a mark every half metre,
// in runs along the floor, up the wall behind, across the ceiling.
const trails = new Map();
const TRAIL_LIFE = 50;
const STEP = 0.55;

function surfaceOf(b, n) {
  if (b.mode === "climb" || b.floorOnly) return "floor";
  const r = hash(b.id, Math.floor(n / 4));
  return r < 0.42 ? "floor" : r < 0.66 ? "wall" : "ceiling";
}

function markAt(b, surface) {
  const room = roomAt(b.x, b.y);
  if (surface === "ceiling" && room && !room.open) return { x: b.x, y: room.ceil - 0.03, surface };
  if (surface === "wall") return { x: b.x, y: b.y + 0.7 + hash(b.id, Math.floor(b.stride * 3)) * 0.9, surface };
  return { x: b.x, y: b.y + 0.02, surface: "floor" };
}

// Lay down new marks and forget old ones. Call once a frame.
const MAN_ID = -23;
const manSeen = { stride: 0, at: -9 };

// The man from the wet bunk walks like one of the crew, so his prints only go on the floor
function walkers(state) {
  const list = (state.boarders ?? []).filter((b) => b.kind === "wet");
  const man = state.story?.man;
  if (man && (man.state === "follow" || man.state === "wait")) list.push({ id: MAN_ID, x: man.x, y: man.y, stride: man.stride, mode: "walk", floorOnly: true });
  return list;
}

function updateTrails(state, time) {
  const alive = walkers(state);
  for (const b of alive) {
    let t = trails.get(b.id);
    if (!t) trails.set(b.id, (t = { n: Math.floor(b.stride / STEP), marks: [] }));
    const n = Math.floor(b.stride / STEP);
    if (n !== t.n) {
      t.n = n;
      const mark = markAt(b, surfaceOf(b, n));
      t.marks.push({ ...mark, at: time, seed: b.id * 131 + n });
      if (t.marks.length > 160) t.marks.shift();
    }
    t.current = markAt(b, surfaceOf(b, n));
  }
  for (const [id, t] of trails) {
    t.marks = t.marks.filter((m) => time - m.at < TRAIL_LIFE && m.at <= time + 1);
    if (!t.marks.length && !alive.some((b) => b.id === id)) trails.delete(id);
  }
}

// A splayed wet print: a blot and too many long fingers
function drawPrint(ctx, m, time) {
  const age = time - m.at;
  const fade = Math.min(1, (TRAIL_LIFE - age) / 15);
  const flat = m.surface === "wall" ? 1 : 0.28;
  ctx.save();
  ctx.translate(m.x, m.y);
  ctx.rotate((hash(m.seed, 1) - 0.5) * (m.surface === "wall" ? 1.2 : 0.3));
  ctx.scale(1, flat);
  ctx.fillStyle = `rgba(6, 14, 18, ${0.55 * fade})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, 0.13, 0.11, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `rgba(6, 14, 18, ${0.5 * fade})`;
  ctx.lineCap = "round";
  const fingers = 5 + Math.floor(hash(m.seed, 2) * 3);
  for (let f = 0; f < fingers; f += 1) {
    const a = -Math.PI * 0.95 + (f / (fingers - 1)) * Math.PI * 0.9 + (hash(m.seed, f + 3) - 0.5) * 0.3;
    const len = 0.22 + hash(m.seed, f + 9) * 0.22;
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 0.08, -Math.sin(a) * 0.08);
    ctx.quadraticCurveTo(Math.cos(a) * len * 0.6, -Math.sin(a) * len * 0.6 + 0.03, Math.cos(a + 0.2) * len, -Math.sin(a + 0.2) * len);
    ctx.stroke();
  }
  // Wet sheen: catches whatever light there is
  ctx.fillStyle = `rgba(190, 220, 230, ${0.35 * fade})`;
  ctx.beginPath();
  ctx.ellipse(-0.03, 0.03, 0.05, 0.025, 0.4, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Fresh marks run: down the wall, and off the ceiling in drops
  if (m.surface === "wall" && age < 20) {
    ctx.strokeStyle = `rgba(6, 14, 18, ${0.4 * fade})`;
    ctx.lineWidth = 0.02;
    for (let k = 0; k < 3; k += 1) {
      const run = Math.min(0.7, age * 0.05) * (0.5 + hash(m.seed, k + 20));
      const rx = m.x + (hash(m.seed, k + 21) - 0.5) * 0.2;
      ctx.beginPath();
      ctx.moveTo(rx, m.y - 0.05);
      ctx.lineTo(rx, m.y - 0.05 - run);
      ctx.stroke();
    }
  }
  if (m.surface === "ceiling" && age < 25) drawDrips(ctx, m.x, m.y, m.seed, time, 0.6 * fade, 2);
}

function drawDrips(ctx, x, top, seed, time, alpha, count) {
  const floor = FLOORS_BELOW(x, top);
  for (let k = 0; k < count; k += 1) {
    const period = 0.9 + hash(seed, k + 30) * 1.1;
    const phase = ((time + hash(seed, k + 31) * period) % period) / period;
    const dx = x + (hash(seed, k + 32) - 0.5) * 0.3;
    const fall = phase * phase;
    const y = top - fall * (top - floor);
    ctx.fillStyle = `rgba(180, 210, 220, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(dx, y, 0.018, 0.035, 0, 0, TAU);
    ctx.fill();
    if (phase > 0.92) {
      ctx.strokeStyle = `rgba(180, 210, 220, ${alpha * 0.6})`;
      ctx.lineWidth = 0.01;
      ctx.beginPath();
      ctx.ellipse(dx, floor + 0.01, 0.06 + (phase - 0.92) * 2, 0.012, 0, 0, TAU);
      ctx.stroke();
    }
  }
}

function FLOORS_BELOW(x, y) {
  const room = roomAt(x, y - 0.1);
  return room ? room.y : y - 2;
}

// The man from the wet bunk: one of the crew to look at, with your face, soaked to the bone
export function drawMan(ctx, state, time, drawWatchkeeper) {
  const man = state.story?.man;
  if (!man || (man.state !== "follow" && man.state !== "wait")) return;
  if (manSeen.stride !== man.stride) Object.assign(manSeen, { stride: man.stride, at: time });
  const moving = man.state === "follow" && time - manSeen.at < 0.25;
  ctx.save();
  ctx.globalAlpha = 0.92;
  drawWatchkeeper(ctx, { x: man.x, y: man.y, facing: man.facing, mode: "walk", stride: man.stride, moving, running: false, look: soaked(lookOf(man)), carrying: false }, time);
  ctx.restore();
  // Sea water still runs off him
  drawDrips(ctx, man.x, man.y + 1.2, 23, time, 0.55, 3);
}

export function drawWetTrails(ctx, state, time) {
  updateTrails(state, time);
  for (const t of trails.values()) for (const m of t.marks) drawPrint(ctx, m, time);
}

// Where it is now: water dripping from nothing, and in lantern light, steam, and in the
// steam the shape of it: a long, thin, stooped thing, hanging head down where it clings.
function drawWetOne(ctx, b, time) {
  const t = trails.get(b.id);
  const here = t?.current ?? { x: b.x, y: b.y, surface: "floor" };
  if (here.surface === "ceiling") drawDrips(ctx, b.x, here.y, b.id * 7 + Math.floor(time), time, 0.75, 4);
  else drawDrips(ctx, b.x, b.y + 2.1, b.id * 7, time, 0.5, 2);
  const steam = b.steam ?? 0;
  if (steam <= 0.02) return;
  const hanging = here.surface === "ceiling";
  const baseY = hanging ? here.y : b.y;
  const dirY = hanging ? -1 : 1;
  // Steam pouring off it
  for (let i = 0; i < 18; i += 1) {
    const life = (time * (0.6 + hash(b.id, i) * 0.5) + hash(i, b.id)) % 1;
    const px = b.x + (hash(b.id, i + 40) - 0.5) * 0.7 + Math.sin(time * 2 + i) * 0.1;
    const py = baseY + dirY * (0.2 + hash(b.id, i + 41) * 1.9) + life * 0.8;
    ctx.fillStyle = `rgba(225, 230, 232, ${0.22 * steam * (1 - life)})`;
    ctx.beginPath();
    ctx.arc(px, py, 0.12 + life * 0.25, 0, TAU);
    ctx.fill();
  }
  // Its outline, in the steam
  ctx.save();
  ctx.translate(b.x, baseY);
  ctx.scale(b.facing || 1, dirY);
  ctx.strokeStyle = `rgba(215, 228, 230, ${0.55 * steam})`;
  ctx.fillStyle = `rgba(150, 170, 175, ${0.18 * steam})`;
  ctx.lineWidth = 0.025;
  ctx.lineCap = "round";
  const sway = Math.sin(time * 1.3 + b.id) * 0.05;
  ctx.beginPath();
  ctx.moveTo(-0.12, 0.05);
  ctx.quadraticCurveTo(-0.22, 1.1, 0.05 + sway, 1.75);
  ctx.quadraticCurveTo(0.35 + sway, 2.15, 0.6 + sway, 2.0); // the head, bent far over and down
  ctx.quadraticCurveTo(0.45, 1.6, 0.18, 1.5);
  ctx.quadraticCurveTo(0.1, 0.8, 0.14, 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Arms too long, the hands trailing on the floor
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.05, 1.6);
    ctx.quadraticCurveTo(0.3 * side + sway, 0.9, 0.45 * side, 0.02);
    ctx.stroke();
    for (let f = 0; f < 6; f += 1) {
      ctx.beginPath();
      ctx.moveTo(0.45 * side, 0.02);
      ctx.lineTo(0.45 * side + (f - 2.5) * 0.07, -0.01);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// What the flash shows: a hanging knot of translucent folds taller than a man, held up on
// dozens of hair-thin stalks, opening down the middle on rings of inward teeth.
function drawBoarderTrue(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.scale(b.facing || 1, 1);
  ctx.strokeStyle = "rgba(235, 240, 230, 0.85)";
  ctx.lineWidth = 0.012;
  for (let i = 0; i < 26; i += 1) {
    const top = -0.4 + hash(b.id, i) * 0.8;
    const foot = -0.9 + hash(i, b.id) * 1.8;
    ctx.beginPath();
    ctx.moveTo(top, 1.1);
    ctx.quadraticCurveTo((top + foot) / 2 + (hash(i, 9) - 0.5) * 0.6, 0.7, foot, 0);
    ctx.stroke();
  }
  for (let f = 0; f < 7; f += 1) {
    const w = 0.55 - f * 0.05;
    const y0 = 0.9 + f * 0.17;
    ctx.fillStyle = `rgba(${200 + f * 6}, ${215 + f * 4}, 205, ${0.22 + f * 0.04})`;
    ctx.beginPath();
    ctx.moveTo(-w, y0);
    ctx.bezierCurveTo(-w * 1.3, y0 + 0.5, -w * 0.2, y0 + 0.35 + Math.sin(f + time) * 0.05, 0, y0 + 0.55);
    ctx.bezierCurveTo(w * 0.2, y0 + 0.35, w * 1.3, y0 + 0.5, w, y0);
    ctx.quadraticCurveTo(0, y0 - 0.25, -w, y0);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 250, 0.7)";
    ctx.lineWidth = 0.015;
    ctx.stroke();
  }
  // The opening, and the teeth inside it, ring within ring
  ctx.fillStyle = "#0a0405";
  ctx.beginPath();
  ctx.ellipse(0, 1.55, 0.13, 0.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#f2eee0";
  ctx.lineWidth = 0.014;
  for (let ring = 0; ring < 3; ring += 1) {
    const rw = 0.12 - ring * 0.035;
    const rh = 0.46 - ring * 0.13;
    for (let t = 0; t < 12; t += 1) {
      const a = (t / 12) * TAU;
      const x = Math.cos(a) * rw;
      const y = 1.55 + Math.sin(a) * rh;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x * 0.55, 1.55 + (y - 1.55) * 0.55);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// A limb of the thing at dawn, risen out of the sea beside her and arched over the deck,
// ready to come down. Its tip lifts and trembles as the blow gathers.
export function drawLimbs(ctx, state, time) {
  const f = state.story?.finale;
  if (!f) return;
  for (const limb of f.limbs) {
    const age = state.seconds - limb.born;
    const windup = Math.min(1, age / 2.5);
    const toSlam = limb.slamAt - state.seconds;
    let tipY = FLOORS.main + 4 + windup * 6 + Math.max(0, 1 - toSlam / 3) * 3;
    let reach = windup;
    if (limb.state === "slam") {
      const p = Math.min(1, (1.4 - (limb.until - state.seconds)) / 0.25);
      tipY = FLOORS.main + 13 - p * 12.6;
    } else if (limb.state === "recoil") {
      const p = 1 - (limb.until - state.seconds) / 1.6;
      reach = Math.max(0, 1 - p * 1.3);
      tipY = FLOORS.main + 10 - p * 12;
    }
    const hurt = state.seconds - (limb.hitAt ?? -9) < 0.12;
    const baseX = limb.x - limb.side * 7;
    const base = { x: baseX, y: -3 };
    const crest = { x: limb.x - limb.side * 2.5, y: FLOORS.main + 14 * reach + 2 };
    const tip = { x: limb.x + limb.side * 0.5 + Math.sin(time * 5 + limb.id) * 0.3 * (limb.state === "rise" ? 1 : 0), y: tipY };
    // Centre line as a quadratic: base → crest (control) → tip
    const point = (u) => ({
      x: (1 - u) ** 2 * base.x + 2 * (1 - u) * u * crest.x + u * u * tip.x,
      y: (1 - u) ** 2 * base.y + 2 * (1 - u) * u * crest.y + u * u * tip.y,
    });
    const width = (u) => 1.5 * (1 - u) ** 0.8 + 0.12;
    const left = [];
    const right = [];
    for (let i = 0; i <= 40; i += 1) {
      const u = i / 40;
      const p = point(u);
      const q = point(Math.min(1, u + 0.01));
      const r = point(Math.max(0, u - 0.01));
      const dx = q.x - r.x;
      const dy = q.y - r.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const writhe = Math.sin(time * 3 + u * 9 + limb.id) * 0.25 * u;
      left.push([p.x + nx * (width(u) + writhe), p.y + ny * (width(u) + writhe)]);
      right.push([p.x - nx * (width(u) - writhe), p.y - ny * (width(u) - writhe)]);
    }
    ctx.beginPath();
    ctx.moveTo(left[0][0], left[0][1]);
    for (const [x, y] of left) ctx.lineTo(x, y);
    for (let i = right.length - 1; i >= 0; i -= 1) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    const skin = ctx.createLinearGradient(base.x, base.y, crest.x, crest.y);
    skin.addColorStop(0, hurt ? "#f4e6e0" : "#1a201e");
    skin.addColorStop(1, hurt ? "#ffffff" : "#38403b");
    ctx.fillStyle = skin;
    ctx.fill();
    ctx.strokeStyle = "rgba(160, 175, 170, 0.35)";
    ctx.lineWidth = 0.08;
    ctx.stroke();
    // Pale suckers along its underside, each the size of a hatch cover
    ctx.fillStyle = "rgba(205, 190, 175, 0.75)";
    for (let i = 4; i < 38; i += 3) {
      const [x, y] = right[i];
      const r = width(i / 40) * 0.35;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.6, 0, 0, TAU);
      ctx.fill();
    }
    // Water streaming off it
    ctx.strokeStyle = "rgba(200, 215, 220, 0.35)";
    ctx.lineWidth = 0.05;
    ctx.setLineDash([0.4, 0.6]);
    ctx.lineDashOffset = -time * 5;
    for (let i = 6; i < 34; i += 4) {
      const [x, y] = right[i];
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (hash(500, i) - 0.5) * 0.3, Math.max(-1, y - 3 - hash(501, i) * 3));
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
}

// Muzzle flashes and the streak of a round, a few frames each.
export function drawShots(ctx, shots, now) {
  for (const shot of shots) {
    const age = now - shot.at;
    if (age > 0.12) continue;
    const a = 1 - age / 0.12;
    ctx.strokeStyle = `rgba(255, 240, 190, ${0.7 * a})`;
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(shot.x0, shot.y0);
    ctx.lineTo(shot.x1, shot.y1);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 220, 140, ${a})`;
    ctx.beginPath();
    ctx.arc(shot.x0, shot.y0, 0.18 + 0.12 * a, 0, TAU);
    ctx.fill();
    if (shot.hit) {
      ctx.fillStyle = `rgba(200, 220, 180, ${a})`;
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath();
        ctx.arc(shot.x1 + (hash(510, i) - 0.5) * 0.5, shot.y1 + (hash(511, i) - 0.5) * 0.5, 0.05, 0, TAU);
        ctx.fill();
      }
    }
  }
}

// A rifle slung on the back, or a shell in the arms.
export function drawCarried(ctx, player) {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(player.facing || 1, 1);
  if (player.rifle) {
    ctx.strokeStyle = "#3a2a1a";
    ctx.lineWidth = 0.06;
    ctx.beginPath();
    ctx.moveTo(-0.22, 0.85);
    ctx.lineTo(0.05, 1.75);
    ctx.stroke();
    ctx.strokeStyle = "#20242a";
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    ctx.moveTo(-0.05, 1.4);
    ctx.lineTo(0.1, 1.95);
    ctx.stroke();
  }
  if (player.item === "timber") {
    ctx.fillStyle = "#6b4d2c";
    ctx.fillRect(0.15, 0.45, 0.11, 1.35);
    ctx.fillStyle = "rgba(255,235,200,0.2)";
    ctx.fillRect(0.23, 0.45, 0.02, 1.35);
  }
  if (player.item === "shell") {
    ctx.fillStyle = "#8a7a3a";
    ctx.fillRect(0.12, 0.95, 0.12, 0.48);
    ctx.fillStyle = "#5a5f62";
    ctx.beginPath();
    ctx.moveTo(0.12, 1.43);
    ctx.lineTo(0.18, 1.58);
    ctx.lineTo(0.24, 1.43);
    ctx.fill();
  }
  ctx.restore();
}

// The forecastle gun itself: a 4-inch on a pedestal, trained forward.
export function drawDeckGun(ctx, x, y, recoil) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#30353a";
  ctx.fillRect(-0.35, 0, 0.7, 0.9);
  ctx.fillStyle = "#3d444a";
  ctx.fillRect(-0.9, 0.9, 1.6, 0.55);
  ctx.fillStyle = "#2a2f33";
  ctx.fillRect(0.5 - recoil * 0.4, 1.05, 2.6, 0.22);
  // shield
  ctx.fillStyle = "#454c52";
  ctx.beginPath();
  ctx.moveTo(0.4, 0.7);
  ctx.lineTo(0.55, 1.9);
  ctx.lineTo(0.75, 1.9);
  ctx.lineTo(0.7, 0.7);
  ctx.fill();
  ctx.restore();
}
