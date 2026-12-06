// The watchkeeper and the hurricane lantern, drawn in ship-local metres (y up).
import { customImage } from "../assets/assets.js";

const TAU = Math.PI * 2;

// Oilskins, one colour per watchkeeper so the crew can tell each other apart:
// the classic yellow first, then colours that still read in lantern light.
export const CREW_COLOURS = [
  { name: "Yellow", coat: "#8c7c2c", dark: "#6d6224", arm: "#7a6c28", hat: "#7a6a22", tag: "#e0c860" },
  { name: "Red", coat: "#8a3a2a", dark: "#682a1e", arm: "#783224", hat: "#702e22", tag: "#e88a70" },
  { name: "Blue", coat: "#34507a", dark: "#263c5c", arm: "#2e466a", hat: "#2a4062", tag: "#8ab0e8" },
  { name: "Green", coat: "#3f6a3a", dark: "#2e502a", arm: "#375c32", hat: "#33562e", tag: "#94d08a" },
  { name: "White", coat: "#a8a496", dark: "#827e72", arm: "#969284", hat: "#8e8a7c", tag: "#f2eee0" },
  { name: "Orange", coat: "#a0581e", dark: "#7a4216", arm: "#8c4c1a", hat: "#844818", tag: "#f0a860" },
  { name: "Black", coat: "#2c2c30", dark: "#1c1c20", arm: "#26262a", hat: "#222226", tag: "#b8b8c4" },
  { name: "Purple", coat: "#5e3a6e", dark: "#462a54", arm: "#523262", hat: "#4c2e5a", tag: "#c89ae0" },
];
const coatOf = (player) => CREW_COLOURS[player.colour ?? 0] ?? CREW_COLOURS[0];

export function drawLantern(ctx, x, y, time, lit, swing = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(swing);
  const custom = customImage("lantern");
  if (custom) {
    ctx.scale(1, -1);
    const h = 0.4;
    const w = (custom.image.width / custom.image.height) * h;
    ctx.drawImage(custom.image, -w / 2, 0, w, h);
    ctx.restore();
    return;
  }
  // Bail handle
  ctx.beginPath();
  ctx.arc(0, -0.08, 0.08, 0, Math.PI);
  ctx.strokeStyle = "#3a3a36";
  ctx.lineWidth = 0.015;
  ctx.stroke();
  // Cap
  ctx.fillStyle = "#5a1e18";
  ctx.beginPath();
  ctx.moveTo(-0.07, -0.08);
  ctx.lineTo(0.07, -0.08);
  ctx.lineTo(0.09, -0.12);
  ctx.lineTo(-0.09, -0.12);
  ctx.closePath();
  ctx.fill();
  // Globe
  ctx.beginPath();
  ctx.ellipse(0, -0.19, 0.075, 0.075, 0, 0, TAU);
  ctx.fillStyle = lit ? "#ffe2a0" : "#4a4a44";
  ctx.fill();
  if (lit) {
    const flame = 0.03 + Math.sin(time * 17) * 0.004 + Math.sin(time * 5.3) * 0.003;
    ctx.beginPath();
    ctx.ellipse(0, -0.2, 0.017, flame, 0, 0, TAU);
    ctx.fillStyle = "#fff8e0";
    ctx.fill();
  }
  // Guards
  ctx.strokeStyle = "#5a1e18";
  ctx.lineWidth = 0.012;
  for (const gx of [-0.08, 0, 0.08]) {
    ctx.beginPath();
    ctx.moveTo(gx * 0.9, -0.12);
    ctx.lineTo(gx, -0.27);
    ctx.stroke();
  }
  // Fount
  ctx.fillStyle = "#5a1e18";
  ctx.fillRect(-0.09, -0.33, 0.18, 0.06);
  ctx.restore();
}

// player: { x, y, facing, mode, stride, carrying, climbKind, moving, running, id }
export function drawWatchkeeper(ctx, player, time) {
  const c = coatOf(player);
  const custom = customImage("player");
  if (custom) return drawSprite(ctx, player, custom, time);

  const { x, y } = player;
  const f = player.facing || 1;
  const climbing = player.mode === "climb" && player.climbKind === "ladder";
  const phase = (player.stride / 0.72) * Math.PI;
  const moving = player.moving;

  ctx.save();
  ctx.translate(x, y);
  if (climbing) {
    drawClimber(ctx, phase, player, time);
    ctx.restore();
    return;
  }
  ctx.scale(f, 1);
  const bob = moving ? Math.abs(Math.sin(phase)) * 0.035 : Math.sin(time * 1.6) * 0.006;
  const legSwing = moving ? Math.sin(phase) * (player.running ? 0.6 : 0.42) : 0;
  const hipY = 0.9 + bob;
  const shoulderY = 1.46 + bob;
  const lean = player.running ? 0.08 : moving ? 0.03 : 0;

  // Back arm (no lantern)
  drawLimb(ctx, -0.02 + lean, shoulderY - 0.04, -legSwing * 0.8, 0.58, 0.075, c.dark, "#c9a888");
  // Back leg
  drawLeg(ctx, 0, hipY, -legSwing, moving ? Math.max(0, -Math.cos(phase)) * 0.25 : 0, "#1e2430");
  // Coat body
  ctx.beginPath();
  ctx.moveTo(-0.16 + lean, shoulderY);
  ctx.lineTo(0.15 + lean, shoulderY);
  ctx.lineTo(0.2, hipY - 0.32);
  ctx.lineTo(-0.2, hipY - 0.3);
  ctx.closePath();
  ctx.fillStyle = c.coat;
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(-0.2, hipY - 0.3, 0.4, 0.05);
  ctx.fillRect(-0.02 + lean * 0.5, hipY - 0.3, 0.025, shoulderY - hipY + 0.28);
  // Front leg
  drawLeg(ctx, 0.02, hipY, legSwing, moving ? Math.max(0, Math.cos(phase)) * 0.25 : 0, "#262d3a");
  // Head, sou'wester
  const headX = 0.03 + lean * 1.3;
  const headY = shoulderY + 0.2;
  ctx.fillStyle = "#c9a888";
  ctx.beginPath();
  ctx.ellipse(headX, headY, 0.1, 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#6e5a48";
  ctx.fillRect(headX - 0.1, headY - 0.03, 0.06, 0.08); // ear/hair shadow
  ctx.fillStyle = "#3a2a22";
  ctx.fillRect(headX + 0.05, headY + 0.02, 0.02, 0.02); // eye
  ctx.fillStyle = c.hat;
  ctx.beginPath();
  ctx.moveTo(headX - 0.26, headY + 0.02);
  ctx.quadraticCurveTo(headX - 0.1, headY + 0.1, headX + 0.16, headY + 0.08);
  ctx.lineTo(headX + 0.12, headY + 0.13);
  ctx.quadraticCurveTo(headX, headY + 0.24, headX - 0.12, headY + 0.13);
  ctx.closePath();
  ctx.fill();
  // Collar
  ctx.fillStyle = c.dark;
  ctx.fillRect(-0.1 + lean, shoulderY - 0.03, 0.2, 0.07);

  // Front arm, carrying the lantern forward and low
  const armAngle = player.carrying ? 0.35 + (moving ? Math.sin(phase) * 0.08 : 0) : legSwing * 0.8;
  const hand = drawLimb(ctx, 0.03 + lean, shoulderY - 0.05, armAngle, 0.58, 0.08, c.arm, "#c9a888");
  if (player.carrying) {
    const swing = -armAngle * 0.4 + Math.sin(time * 2.3) * 0.05 + (moving ? Math.sin(phase * 2) * 0.12 : 0);
    drawLantern(ctx, hand.x, hand.y, time, true, swing);
    player.lanternWorld = { x: x + hand.x * f, y: y + hand.y - 0.19 };
  } else {
    player.lanternWorld = undefined;
  }
  ctx.restore();
}

function drawLimb(ctx, x, y, angle, length, width, colour, handColour) {
  const ex = x + Math.sin(angle) * length;
  const ey = y - Math.cos(angle) * length;
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(ex, ey);
  ctx.stroke();
  ctx.fillStyle = handColour;
  ctx.beginPath();
  ctx.arc(ex, ey, width * 0.6, 0, TAU);
  ctx.fill();
  return { x: ex, y: ey - width * 0.4 };
}

function drawLeg(ctx, x, hipY, angle, lift, colour) {
  const kneeX = x + Math.sin(angle) * 0.46;
  const kneeY = hipY - Math.cos(angle) * 0.46 + lift * 0.4;
  const footX = kneeX + Math.sin(angle - lift * 1.4) * 0.44;
  const footY = Math.max(0.04, kneeY - Math.cos(angle - lift * 1.4) * 0.44);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 0.12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();
  // Sea boot
  ctx.fillStyle = "#121314";
  ctx.beginPath();
  ctx.roundRect(footX - 0.08, footY - 0.05, 0.24, 0.1, 0.03);
  ctx.fill();
  ctx.fillRect(footX - 0.07, footY, 0.13, 0.2);
}

function drawClimber(ctx, phase, player, time) {
  // Seen from behind, on the rungs
  const c = coatOf(player);
  const a = Math.sin(phase * 1.4);
  const hipY = 0.92;
  ctx.strokeStyle = "#262d3a";
  ctx.lineWidth = 0.12;
  ctx.lineCap = "round";
  for (const [side, offset] of [[-1, a], [1, -a]]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.08, hipY);
    ctx.lineTo(side * 0.13, hipY - 0.42 + offset * 0.12);
    ctx.lineTo(side * 0.1, 0.06 + Math.max(0, offset) * 0.25);
    ctx.stroke();
  }
  ctx.fillStyle = c.coat;
  ctx.beginPath();
  ctx.moveTo(-0.18, 1.48);
  ctx.lineTo(0.18, 1.48);
  ctx.lineTo(0.2, 0.62);
  ctx.lineTo(-0.2, 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c.arm;
  ctx.lineWidth = 0.08;
  for (const [side, offset] of [[-1, -a], [1, a]]) {
    ctx.beginPath();
    ctx.moveTo(side * 0.15, 1.42);
    ctx.lineTo(side * 0.22, 1.75 + offset * 0.15);
    ctx.stroke();
  }
  // Back of the sou'wester
  ctx.fillStyle = c.hat;
  ctx.beginPath();
  ctx.ellipse(0, 1.68, 0.17, 0.13, 0, 0, TAU);
  ctx.fill();
  // Lantern hooked to the coat
  if (player.carrying) {
    drawLantern(ctx, 0.2, 1.05, time, true, Math.sin(time * 2) * 0.1);
    player.lanternWorld = { x: player.x + 0.2, y: player.y + 0.86 };
  } else {
    player.lanternWorld = undefined;
  }
}

function drawSprite(ctx, player, custom, time) {
  const animations = custom.animations ?? {};
  const name = player.mode === "climb" && player.climbKind === "ladder" ? "climb" : player.running ? "run" : player.moving ? "walk" : "idle";
  const animation = animations[name] ?? animations.walk ?? animations.idle ?? { row: 0, frames: 1, fps: 1 };
  const frameWidth = custom.frameWidth ?? custom.image.width;
  const frameHeight = custom.frameHeight ?? custom.image.height;
  const frame = Math.floor((name === "idle" ? time : player.stride * 1.6) * (animation.fps ?? 8) / (name === "idle" ? 1 : 8)) % (animation.frames ?? 1);
  const height = custom.heightMeters ?? 2.0;
  const width = (frameWidth / frameHeight) * height;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(player.facing || 1, -1);
  ctx.drawImage(custom.image, frame * frameWidth, (animation.row ?? 0) * frameHeight, frameWidth, frameHeight, -width / 2, -height, width, height);
  ctx.restore();
  player.lanternWorld = player.carrying ? { x: player.x + 0.35 * (player.facing || 1), y: player.y + 0.85 } : undefined;
  if (player.carrying) drawLantern(ctx, player.x + 0.35 * (player.facing || 1), player.y + 1.05, time, true, 0);
}
