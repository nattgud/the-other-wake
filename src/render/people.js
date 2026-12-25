// The watchkeeper and the hurricane lantern, drawn in ship-local metres (y up).
import { customImage } from "../assets/assets.js";
import { paintedLantern } from "./trouble.js";
import { drawClimbing, drawFigure, oilskins } from "./figure.js";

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
export const lookOf = (player) => player.look ?? oilskins(CREW_COLOURS[player.colour ?? 0] ?? CREW_COLOURS[0]);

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
  if (paintedLantern(ctx, time, lit)) {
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

// player: { x, y, facing, mode, stride, carrying, item, climbKind, moving, running, colour }
// The crew also bring their own look, task and work (see render/crew.js).
export function drawWatchkeeper(ctx, player, time) {
  const custom = customImage("player");
  if (custom) return drawSprite(ctx, player, custom, time);
  const look = lookOf(player);
  const { x, y } = player;
  const f = player.facing || 1;
  player.lanternWorld = undefined;
  ctx.save();
  ctx.translate(x, y);
  if (player.mode === "climb" && player.climbKind === "ladder") {
    drawClimbing(ctx, look, player.stride, time);
    if (player.carrying) {
      // Lantern hooked to the belt
      drawLantern(ctx, 0.24, 1.02, time, true, Math.sin(time * 2) * 0.1);
      player.lanternWorld = { x: x + 0.24, y: y + 0.83 };
    }
  } else {
    ctx.scale(f, 1);
    drawFigure(ctx, look, player, time, player.carrying && ((held, hand) => {
      const swing = Math.sin(time * 2.3) * 0.05 + (player.moving ? Math.sin((player.stride / 0.72) * TAU) * 0.12 : 0);
      drawLantern(held, hand[0] + 0.03, hand[1] - 0.035, time, true, swing);
      player.lanternWorld = { x: x + (hand[0] + 0.03) * f, y: y + hand[1] - 0.225 };
    }));
  }
  ctx.restore();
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
