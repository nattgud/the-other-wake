// The birds: at 19:30 thousands of them come down on every rail and roof and sit there
// without a sound, all facing the sea. Then all of them lift at once and go east.
import { ROOMS } from "../game/ship.js";
import { hash } from "../game/world.js";

const TAU = Math.PI * 2;
const SPACING = 0.2;
const ARRIVE = 14; // seconds over which they land
const FLY = 5; // seconds each one is in the air on the way in
const DARK = "#15171b";

let perches = null;

function buildPerches() {
  const list = [];
  let n = 0;
  const row = (x0, x1, y) => {
    for (let x = x0 + 0.12; x < x1 - 0.1; x += SPACING) {
      n += 1;
      if (hash(n, 1) < 0.12) continue; // gaps, so it does not read as a pattern
      list.push({ x: x + (hash(n, 2) - 0.5) * 0.09, y, a: hash(n, 3), b: hash(n, 4), size: 0.85 + hash(n, 5) * 0.35 });
    }
  };
  for (const room of ROOMS) {
    if (room.open) row(room.x0, room.x1, room.y + (room.kind === "welldeck" ? 1.12 : 1.02));
    else if (room.floor === "bridge" || room.id === "radio") row(room.x0, room.x1, room.ceil + 0.2);
  }
  return list;
}

export function drawBirds(ctx, state, time, visible) {
  const birds = state.story?.birds;
  if (!birds || time < birds.from || time > birds.gone) return;
  perches ??= buildPerches();
  ctx.save();
  ctx.lineCap = "round";
  for (const p of perches) {
    const land = birds.from + FLY + p.a * (ARRIVE - FLY);
    const lift = birds.leave + p.b * 0.5;
    if (time < land) {
      const t = (land - time) / FLY; // 1 far off, 0 landed
      if (t > 1) continue;
      flying(ctx, p.x + (10 + p.b * 14) * t, p.y + (5 + p.a * 9) * t + Math.sin(t * Math.PI) * 1.5, p, time, visible);
    } else if (time > lift) {
      const t = time - lift;
      flying(ctx, p.x - t * t * (0.9 + p.a * 0.5), p.y + t * (2.4 + p.b * 1.6), p, time, visible);
    } else if (p.x > visible.x0 - 1 && p.x < visible.x1 + 1) sitting(ctx, p, time);
  }
  ctx.restore();
}

// Seen from the front: it is looking straight out at the sea, and at you
function sitting(ctx, p, time) {
  const s = p.size;
  // Now and then one of them blinks. Nothing else about them moves.
  const open = (time * 0.23 + p.b * 9) % 1 > 0.03;
  ctx.fillStyle = DARK;
  // Hunched, wings folded to points that cross below the rail, no neck to speak of
  ctx.beginPath();
  ctx.moveTo(p.x, p.y + 0.23 * s);
  ctx.quadraticCurveTo(p.x + 0.13 * s, p.y + 0.2 * s, p.x + 0.085 * s, p.y + 0.03 * s);
  ctx.lineTo(p.x + 0.03 * s, p.y - 0.1 * s);
  ctx.lineTo(p.x - 0.03 * s, p.y - 0.1 * s);
  ctx.lineTo(p.x - 0.085 * s, p.y + 0.03 * s);
  ctx.quadraticCurveTo(p.x - 0.13 * s, p.y + 0.2 * s, p.x, p.y + 0.23 * s);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(p.x, p.y + 0.23 * s, 0.052 * s, 0, TAU);
  ctx.fill();
  // The hooked bill, pointing straight at you
  ctx.fillStyle = "#5d5644";
  ctx.beginPath();
  ctx.moveTo(p.x - 0.014 * s, p.y + 0.232 * s);
  ctx.lineTo(p.x + 0.014 * s, p.y + 0.232 * s);
  ctx.lineTo(p.x, p.y + 0.185 * s);
  ctx.fill();
  if (!open) return;
  ctx.fillStyle = "#f2ecd0";
  ctx.fillRect(p.x - 0.036 * s, p.y + 0.236 * s, 0.018, 0.018);
  ctx.fillRect(p.x + 0.018 * s, p.y + 0.236 * s, 0.018, 0.018);
}

function flying(ctx, x, y, p, time, visible) {
  if (x < visible.x0 - 1 || x > visible.x1 + 1) return;
  const flap = Math.sin(time * (17 + p.a * 5) + p.b * TAU) * 0.16;
  const w = 0.26 * p.size;
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 0.06;
  ctx.beginPath();
  ctx.moveTo(x - w, y + flap);
  ctx.quadraticCurveTo(x - w * 0.4, y + 0.06, x, y);
  ctx.quadraticCurveTo(x + w * 0.4, y + 0.06, x + w, y + flap);
  ctx.stroke();
}
