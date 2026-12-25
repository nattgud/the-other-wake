// Draws the world into the three layers the lighting compositor combines.
// Ship drawing happens in ship-local metres with y up (the canvas transform handles it).

import { CONNECTORS, DOORS, FLOORS, HATCHES, HULL_OUTLINE, KEEL_Y, ROOMS, BRIDGE_ROOF, LAMPS, PORTHOLE_XS } from "../game/ship.js";
import { seaHeight, SHIP_SPEED, hash } from "../game/world.js";
import { customImage } from "../assets/assets.js";
import { COMPARTMENTS, STATIONS, soundingDepth, waterLevel } from "../game/systems.js";
import { getTextures } from "./textures.js";
import { drawWatchkeeper, drawLantern } from "./people.js";
import { STORY_SPOTS } from "../game/story.js";
import { drawBoarders, drawCarried, drawLimbs, drawMan, drawShots, drawWetTrails } from "./creatures.js";
import { drawCrew } from "./crew.js";
import { drawBirds } from "./birds.js";
import { drawJet, drawTarpaulin, paintedBatten, paintedDrum, paintedHole, paintedMastLamp, paintedShade, paintedShoring, paintedTimber, paintedTornHatch, paintedVentStump } from "./trouble.js";
import { drawBridgeRoom } from "./bridge.js";
import { drawDeckGun, drawMast, drawScrew, drawShipsBell, paintedAnchor, paintedBollards, paintedBridgeTop, paintedForecastle, paintedFunnel, paintedHandPump, paintedHatch, paintedLifeboat, paintedLights, paintedRudder, paintedVentilator, paintedWinch } from "./deckgear.js";
import { drawPaintedShaft } from "./lowerdecks.js";
import { drawQuarters } from "./quarters.js";
import { drawBulkheadPainted, drawBulwark, drawCabinDoor, drawDeck, drawRailing, drawRoof, drawStairs } from "./fittings.js";
import { drawEngineRoom, drawEngineRoomFloor, drawEngineRoomWall, steamLine } from "./engineroom.js";
import { drawBoilerFittings, drawBoilerFront, drawCoalPile, drawSparks, drawStokeholdFloor, drawStokeholdMask, drawStokeholdWall } from "./stokehold.js";
import { ARMS } from "../game/combat.js";
import { drawHorizonGlimpse, drawLeakPassers, drawLeviathan, drawLightsBelow, drawPasserBelow, drawPasserRidge, drawPlankton, drawRogueCrest, drawShadowBelow, rogueHump, rogueWave } from "./leviathan.js";

const TAU = Math.PI * 2;
const BRASS = "#b48c3c";
const IRON = "#26282b";
const DARKWOOD = "#43261a";

// ───────────────────────────── helpers ─────────────────────────────
function rect(ctx, x0, y0, x1, y1, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
}

function poly(ctx, points, fill, stroke, width) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width ?? 0.05;
    ctx.stroke();
  }
}

function circle(ctx, x, y, r, fill, stroke, width) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width ?? 0.04;
    ctx.stroke();
  }
}

function line(ctx, x0, y0, x1, y1, stroke, width) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function roundRect(ctx, x0, y0, x1, y1, r, fill, stroke, width) {
  ctx.beginPath();
  ctx.roundRect(x0, y0, x1 - x0, y1 - y0, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width ?? 0.04;
    ctx.stroke();
  }
}

function rgb(c, scale = 1) {
  return `rgb(${Math.round(c[0] * scale)},${Math.round(c[1] * scale)},${Math.round(c[2] * scale)})`;
}

function drawImageUpright(ctx, image, x0, y0, x1, y1, sx, sy, sw, sh) {
  ctx.save();
  ctx.translate(x0, y1);
  ctx.scale(1, -1);
  if (sw) ctx.drawImage(image, sx, sy, sw, sh, 0, 0, x1 - x0, y1 - y0);
  else ctx.drawImage(image, 0, 0, x1 - x0, y1 - y0);
  ctx.restore();
}

const WALL_TEXTURE = {
  chartroom: "wood", wheelhouse: "wood", captain: "wood", saloon: "wood",
  radio: "cream", mess: "cream", galley: "white", cabins: "white", focsle: "cream",
  steering: "machinery", casing: "machinery", "engine-upper": "machinery", engine: "machinery",
  "boiler-top": "machinery", stokehold: "machinery", tunnel: "machinery",
  hold: "hold", bunker: "bunker", store: "hold", forepeak: "hold",
};

const PORTHOLES = PORTHOLE_XS;
const WINDOWS = { wheelhouse: [55.6, 56.9, 58.2, 59.4], chartroom: [53.6] };

// ───────────────────────────── entry ─────────────────────────────
export function drawWorld(layers, view, state, conditions, fx) {
  const { fg, bg, mask } = layers;
  drawBackground(bg, view, state, conditions, fx);

  fg.ctx.setTransform(1, 0, 0, 1, 0, 0);
  fg.ctx.clearRect(0, 0, fg.canvas.width, fg.canvas.height);
  mask.ctx.setTransform(1, 0, 0, 1, 0, 0);
  mask.ctx.globalCompositeOperation = "source-over";
  mask.ctx.fillStyle = "rgb(255,0,0)";
  mask.ctx.fillRect(0, 0, mask.canvas.width, mask.canvas.height);

  const ctx = fg.ctx;
  const textures = getTextures(ctx);
  ctx.setTransform(view.shipMatrix);
  const visible = view.shipBounds;
  const time = state.seconds;

  drawRigging(ctx, conditions, time);
  drawFunnel(ctx, conditions, time, fx);
  drawHullBody(ctx, textures);
  drawRudderAndScrew(ctx, fx.crank);
  for (const room of ROOMS) {
    if (room.x1 < visible.x0 - 2 || room.x0 > visible.x1 + 2) continue;
    if (!room.open) drawRoomInterior(ctx, room, textures, conditions, time, state);
  }
  drawBreaches(ctx, state, time, visible);
  drawMachinery(ctx, textures, time, visible, fx.crank, state);
  drawStructure(ctx, state, visible);
  if (visible.x1 > 43 && visible.x0 < 55) drawStokeholdFloor(ctx);
  if (visible.x1 > 33 && visible.x0 < 45) drawEngineRoomFloor(ctx);
  drawDeckFittings(ctx, textures, conditions, time, visible, state);
  drawHatchDamage(ctx, state, conditions, time);
  drawStoryProps(ctx, state, time);
  drawBirds(ctx, state, time, visible);
  for (const connector of CONNECTORS) {
    const { bottom, top } = connector;
    if (Math.max(bottom.x, top.x) < visible.x0 - 2 || Math.min(bottom.x, top.x) > visible.x1 + 2) continue;
    if (connector.kind === "ladder" || !drawStairs(ctx, connector)) drawConnector(ctx, connector);
  }
  drawLamps(ctx, state, conditions, time, visible);
  for (const lantern of state.lanterns) {
    if (lantern.fallen) {
      ctx.save();
      ctx.translate(lantern.x + 0.1, lantern.y + 0.12);
      ctx.rotate(Math.PI / 2);
      drawLantern(ctx, 0, 0.15, time, false, 0);
      ctx.restore();
    } else {
      drawLantern(ctx, lantern.x + 0.18, lantern.y + 1.55, time, true, 0);
    }
  }
  drawFires(ctx, state, time, visible, false);
  drawWetTrails(ctx, state, time);
  drawDeckGun(ctx, ARMS.gun.x + 0.6, ARMS.gun.y, Math.max(0, 1 - (time - (fx.gunAt ?? -9)) * 3));
  drawWaterline(ctx, view, state, conditions);
  drawPeople(ctx, state, time, fx);
  drawBoarders(ctx, state, time, false, boarderFx(state, conditions, fx));
  drawShots(ctx, fx.shots ?? [], time);
  drawWater(ctx, state, time, visible);
  drawLimbs(ctx, state, time);

  drawSea(ctx, view, state, conditions, fx);
  drawRain(ctx, view, conditions, time);

  drawMask(mask, view, state, conditions, fx);
  if (fx.face) {
    drawFace(ctx, fg.canvas.width, fg.canvas.height, fx.face, false);
    mask.ctx.globalCompositeOperation = "lighter";
    drawFace(mask.ctx, mask.canvas.width, mask.canvas.height, fx.face, true);
    mask.ctx.globalCompositeOperation = "source-over";
  }
}

// Everyone aboard: the crew at their posts, the watchkeepers, the man from the sea
function drawPeople(ctx, state, time, fx) {
  drawCrew(ctx, state, time);
  for (const player of fx.players) {
    if (player.down) {
      // Thrown flat on the plates
      ctx.save();
      ctx.translate(player.x, player.y + 0.2);
      ctx.rotate((player.facing || 1) * -Math.PI / 2);
      ctx.translate(-player.x, -player.y);
      drawWatchkeeper(ctx, player, time);
      ctx.restore();
      continue;
    }
    drawWatchkeeper(ctx, player, time);
    drawCarried(ctx, player);
  }
  drawMan(ctx, state, time, drawWatchkeeper);
}

// People standing in front of a fire, a lamp or a window hide its light. Without this the
// glow shines straight through their coats. Only the emissive channel is blotted out.
let shade = null;
function shadePeople(mask, state, time, fx) {
  const { width, height } = mask.canvas;
  shade ??= document.createElement("canvas").getContext("2d");
  if (shade.canvas.width !== width || shade.canvas.height !== height) Object.assign(shade.canvas, { width, height });
  shade.setTransform(1, 0, 0, 1, 0, 0);
  shade.globalCompositeOperation = "source-over";
  shade.clearRect(0, 0, width, height);
  shade.setTransform(mask.ctx.getTransform());
  drawPeople(shade, state, time, fx);
  shade.setTransform(1, 0, 0, 1, 0, 0);
  shade.globalCompositeOperation = "source-in";
  shade.fillStyle = "rgb(255,0,255)";
  shade.fillRect(0, 0, width, height);
  mask.ctx.save();
  mask.ctx.setTransform(1, 0, 0, 1, 0, 0);
  mask.ctx.globalCompositeOperation = "multiply";
  mask.ctx.drawImage(shade.canvas, 0, 0);
  mask.ctx.restore();
}

// Something presses its face to the porthole glass from outside, for a second.
// Screen space: it fills the round of glass the porthole view frames.
function drawFace(ctx, W, H, face, emissive) {
  const { age, kind } = face;
  const appear = Math.min(1, age / 0.06);
  const leave = age > 0.9 ? Math.max(0, 1 - (age - 0.9) / 0.5) : 1;
  const a = appear * leave;
  if (a <= 0) return;
  const r = Math.min(W, H) * 0.4 * (0.75 + 0.25 * face.peer) * (age > 0.9 ? 1 - (age - 0.9) * 0.5 : 1);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, W / 2, H / 2);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.clip();
  const twitch = Math.sin(age * 40) * r * 0.01;
  // Pale, wet, pressed flat against the glass; blanched where it touches
  const skin = ctx.createRadialGradient(0, -r * 0.05, r * 0.1, 0, 0, r * 1.05);
  if (emissive) {
    skin.addColorStop(0, `rgba(0, ${Math.round(90 * a)}, 0, 1)`);
    skin.addColorStop(1, "rgba(0, 0, 0, 1)");
  } else {
    skin.addColorStop(0, `rgba(205, 212, 200, ${a})`);
    skin.addColorStop(0.6, `rgba(120, 132, 125, ${a})`);
    skin.addColorStop(1, `rgba(20, 26, 26, ${a})`);
  }
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(twitch, 0, r * 0.95, r * 1.1, 0, 0, TAU);
  ctx.fill();
  if (emissive) {
    ctx.restore();
    return;
  }
  ctx.fillStyle = `rgba(5, 4, 4, ${a})`;
  if (kind === 0) {
    // Nearly a man's face, but the eyes run down the middle of it in a column, seven of
    // them, all open, and below them the mouth is a vertical slit, opening.
    for (let e = 0; e < 7; e += 1) {
      const ey = -r * 0.62 + e * r * 0.16;
      const ew = r * (0.07 + Math.sin((e / 6) * Math.PI) * 0.05);
      ctx.fillStyle = `rgba(232, 226, 196, ${a})`;
      ctx.beginPath();
      ctx.ellipse(twitch * e * 0.3, ey, ew, r * 0.045, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(5, 4, 4, ${a})`;
      ctx.beginPath();
      ctx.arc(twitch * e * 0.3 + Math.sin(age * 7 + e) * ew * 0.4, ey, r * 0.03, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, r * 0.62, r * (0.04 + Math.min(1, age * 2) * 0.08), r * 0.28, 0, 0, TAU);
    ctx.fill();
  } else {
    // A drowned face, its own, the watchkeeper's, with the eyes gone and the mouth full of
    // something that moves.
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * r * 0.3, -r * 0.18, r * 0.13, r * 0.09, 0, 0, TAU);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(0, r * 0.45, r * 0.3, r * (0.08 + Math.min(1, age * 2.5) * 0.12), 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(150, 170, 150, ${a})`;
    ctx.lineWidth = r * 0.025;
    ctx.lineCap = "round";
    for (let k = 0; k < 7; k += 1) {
      ctx.beginPath();
      ctx.moveTo((k - 3) * r * 0.07, r * 0.45);
      ctx.quadraticCurveTo((k - 3) * r * 0.1 + Math.sin(age * 12 + k) * r * 0.08, r * 0.62, (k - 3) * r * 0.12, r * 0.75 + Math.sin(age * 9 + k) * r * 0.05);
      ctx.stroke();
    }
  }
  // Its breath fogs the glass
  ctx.fillStyle = `rgba(200, 210, 210, ${0.18 * a})`;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.6, r * 0.5, r * 0.25, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

// Lights a thing aboard can drink from: lamps that are on, and the crew's lanterns
function boarderFx(state, conditions, fx) {
  if (!state.boarders?.length) return {};
  const lamps = [];
  for (const lamp of LAMPS) {
    if (lamp.deck || !state.systems.power || state.systems.lampsOut?.[lamp.id] !== undefined) continue;
    lamps.push({ x: lamp.drawX ?? lamp.x, y: lamp.drawY ?? lamp.y });
  }
  for (const lantern of state.lanterns) if (!lantern.fallen) lamps.push({ x: lantern.x + 0.18, y: lantern.y + 1.37 });
  for (const player of fx.players ?? []) if (player.carrying) lamps.push({ x: player.x + (player.facing || 1) * 0.3, y: player.y + 1.1 });
  return { lamps, flash: conditions.weather.lightning ?? 0, shots: fx.shots ?? [] };
}

// ───────────────────────────── background ─────────────────────────────
function drawBackground(layer, view, state, conditions, fx) {
  const ctx = layer.ctx;
  const { sky, weather } = conditions;
  const W = layer.canvas.width;
  const H = layer.canvas.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = rgb(sky.top);
  ctx.fillRect(0, 0, W, H);

  // Sky gradient in world space so the horizon tilts with the camera.
  ctx.setTransform(view.bgWorldMatrix);
  const left = view.worldBounds.x0 - 120;
  const right = view.worldBounds.x1 + 120;
  const gradient = ctx.createLinearGradient(0, 0.5, 0, 45);
  gradient.addColorStop(0, rgb(sky.horizon));
  gradient.addColorStop(0.35, rgb(sky.horizon.map((v, i) => v * 0.5 + sky.top[i] * 0.5)));
  gradient.addColorStop(1, rgb(sky.top));
  ctx.fillStyle = gradient;
  ctx.fillRect(left, 0.5, right - left, 200);

  drawCustomSky(ctx, view, state, layer);
  drawCelestial(ctx, view, state, conditions);
  drawClouds(ctx, view, state, conditions, fx);
  if (fx.bolt) drawBolt(ctx, view, fx.bolt, state.seconds);
  if (fx.colossus) drawColossus(ctx, view);
  drawHorizonGlimpse(ctx, view, state, conditions);
  drawLeviathan(ctx, view, state, conditions, fx);

  // Far sea
  ctx.setTransform(view.bgWorldMatrix);
  const horizonY = 0.9;
  const seaGradient = ctx.createLinearGradient(0, horizonY, 0, -30);
  const dark = sky.darkness;
  const seaTop = sky.horizon.map((v, i) => v * 0.42 + [8, 18, 24][i] * (1 - dark));
  seaGradient.addColorStop(0, rgb(seaTop));
  seaGradient.addColorStop(1, rgb([3, 8, 12]));
  ctx.fillStyle = seaGradient;
  ctx.fillRect(left, -200, right - left, horizonY + 200);
  // Distant swell lines
  ctx.strokeStyle = `rgba(${sky.horizon.map((v) => Math.round(Math.min(255, v * 0.9 + 20))).join(",")},${0.16 + weather.waves * 0.02})`;
  ctx.lineWidth = 0.06;
  for (let row = 0; row < 7; row += 1) {
    const y = horizonY - 0.25 - row * row * 0.22;
    const speed = (SHIP_SPEED + 3) * (0.25 + row * 0.12);
    const spacing = 9 + row * 4;
    const offset = (state.seconds * speed) % spacing;
    ctx.beginPath();
    for (let x = left - spacing; x < right; x += spacing) {
      const sx = x - offset + hash(row, Math.floor(x / spacing)) * 3;
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + 2 + row * 0.6, y + 0.02);
    }
    ctx.stroke();
  }
  drawPasserRidge(ctx, view, state, conditions);
}

function drawCustomSky(ctx, view, state, layer) {
  const keys = [["sky:day", 0, 40], ["sky:dusk", 40, 110], ["sky:night", 110, 690], ["sky:dawn", 690, 760]];
  const images = keys.map(([key]) => customImage(key));
  if (!images.some(Boolean)) return;
  const minutes = state.clock;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const W = layer.canvas.width;
  const H = layer.canvas.height;
  keys.forEach(([, from, to], index) => {
    const entry = images[index];
    if (!entry) return;
    const fadeIn = Math.min(1, Math.max(0, (minutes - from + 15) / 30));
    const fadeOut = Math.min(1, Math.max(0, (to + 15 - minutes) / 30));
    const alpha = Math.min(fadeIn, fadeOut);
    if (alpha <= 0) return;
    const image = entry.image;
    const scale = Math.max(W / image.width, (H * 0.75) / image.height) * 1.15;
    const drift = (view.focus.x * 0.6) % (image.width * scale);
    ctx.globalAlpha = alpha;
    ctx.drawImage(image, -drift - W * 0.05, view.horizonScreenY * (layer.canvas.width / view.width) - image.height * scale, image.width * scale, image.height * scale);
    ctx.globalAlpha = 1;
  });
}

function drawCelestial(ctx, view, state, conditions) {
  // Sun, moon and stars are infinitely far away: drawn in screen space against the horizon.
  const { sky, weather } = conditions;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const horizon = view.horizonScreenY * (W / view.width);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (sky.sunHeight > -0.25) {
    // She steams west-sou'west, so the sun goes down ahead of the bow (to the right).
    const x = W * 0.8;
    const y = horizon - sky.sunHeight * H * 1.5;
    const strength = Math.max(0, Math.min(1, (sky.sunHeight + 0.25) * 3)) * (1 - weather.cloud * 0.5);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, H * 0.55);
    glow.addColorStop(0, `rgba(255,214,160,${0.5 * strength})`);
    glow.addColorStop(0.25, `rgba(255,150,90,${0.18 * strength})`);
    glow.addColorStop(1, "rgba(255,120,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    ctx.arc(x, y, H * 0.022, 0, TAU);
    ctx.fillStyle = `rgba(255,240,210,${0.85 * strength})`;
    ctx.fill();
  }
  const night = sky.darkness;
  const clear = 1 - weather.cloud;
  if (night > 0.5 && clear > 0.05) {
    ctx.fillStyle = `rgba(220,228,255,${(night - 0.5) * 2 * clear * 0.8})`;
    const drift = (state.seconds * 0.4 + view.focus.x * 0.3) % W;
    for (let i = 0; i < 220; i += 1) {
      const x = (hash(77, i) * W * 1.2 - drift + W * 1.2) % (W * 1.2) - W * 0.1;
      const y = hash(78, i) * (horizon - 10);
      const size = 0.6 + hash(79, i) * 1.4 * (W / 1200);
      ctx.fillRect(x, y, size, size);
    }
    const progress = (state.clock - 150) / 500;
    if (progress > 0 && progress < 1) {
      const x = W * (0.12 + progress * 0.62);
      const y = horizon - (0.2 + Math.sin(progress * Math.PI) * 0.45) * H;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, H * 0.2);
      glow.addColorStop(0, `rgba(200,210,235,${0.22 * clear})`);
      glow.addColorStop(1, "rgba(200,210,235,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - H * 0.2, y - H * 0.2, H * 0.4, H * 0.4);
      ctx.beginPath();
      ctx.arc(x, y, H * 0.014, 0, TAU);
      ctx.fillStyle = `rgba(232,234,242,${0.9 * clear})`;
      ctx.fill();
    }
  }
}

let cloudSheets = null;
function getCloudSheets() {
  if (cloudSheets) return cloudSheets;
  cloudSheets = [0, 1, 2].map((layer) => {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 420;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < 260; i += 1) {
      const x = hash(layer * 100 + 1, i) * 2048;
      const y = 210 + (hash(layer * 100 + 2, i) - 0.5) * 220 * (1 - layer * 0.25);
      const r = 30 + hash(layer * 100 + 3, i) * (90 - layer * 20);
      for (const dx of [-2048, 0, 2048]) {
        const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r);
        const a = 0.12 + hash(layer * 100 + 4, i) * 0.14;
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(x + dx - r, y - r, r * 2, r * 2);
      }
    }
    return canvas;
  });
  return cloudSheets;
}

function drawClouds(ctx, view, state, conditions, fx) {
  const { sky, weather } = conditions;
  const sheets = getCloudSheets();
  const tint = fx.cloudTint;
  ctx.setTransform(view.bgWorldMatrix);
  sheets.forEach((sheet, layer) => {
    const coverage = Math.min(1, weather.cloud * (1.25 - layer * 0.15));
    if (coverage <= 0.02) return;
    const metresWide = 260 - layer * 60;
    const height = 18 - layer * 4;
    const baseY = 9 + layer * 6;
    const scroll = (state.seconds * (SHIP_SPEED * 0.12 + weather.wind * (0.05 + layer * 0.03)) + view.focus.x * (0.85 - layer * 0.2)) % metresWide;
    // Tint the sheet for the time of day (dark undersides, lit by the sky)
    const shade = sky.horizon.map((v, i) => v * (0.55 - layer * 0.08) + sky.top[i] * 0.4);
    tint.ctx.globalCompositeOperation = "copy";
    tint.ctx.drawImage(sheet, 0, 0);
    tint.ctx.globalCompositeOperation = "source-in";
    tint.ctx.fillStyle = rgb(shade);
    tint.ctx.fillRect(0, 0, 2048, 420);
    ctx.globalAlpha = Math.min(1, coverage * 1.4);
    const startX = view.worldBounds.x0 - 40 - (scroll + metresWide);
    for (let x = startX; x < view.worldBounds.x1 + 60; x += metresWide) {
      drawImageUpright(ctx, tint.canvas, x, baseY - height / 2, x + metresWide, baseY + height / 2);
    }
    ctx.globalAlpha = 1;
  });
}

function drawBolt(ctx, view, bolt, seconds) {
  const age = seconds - bolt.at;
  if (age > 0.5) return;
  ctx.setTransform(view.bgWorldMatrix);
  const x0 = view.focus.x + (bolt.x - 0.5) * view.worldWidth * 1.4;
  ctx.strokeStyle = `rgba(235,240,255,${(1 - age * 2) * (1.1 - bolt.distance)})`;
  ctx.lineWidth = 0.18;
  ctx.beginPath();
  let x = x0;
  let y = 26;
  ctx.moveTo(x, y);
  let n = 0;
  while (y > 0.9) {
    x += (hash(bolt.seed, n) - 0.5) * 3;
    y -= 1 + hash(bolt.seed + 1, n) * 2;
    ctx.lineTo(x, Math.max(0.9, y));
    n += 1;
  }
  ctx.stroke();
}

// Shown for two or three frames in one flash of lightning: something standing out of the
// sea on the horizon, taller than the clouds. A leaning column of a body, a crown of
// branching growths, and arms far too long and too many, reaching down into the sea.
function drawColossus(ctx, view) {
  ctx.setTransform(view.bgWorldMatrix);
  const b = view.worldBounds;
  const W = b.x1 - b.x0;
  const top = b.y1;
  const horizon = 0.9;
  // The sky behind it is white with the flash
  const glow = ctx.createLinearGradient(0, horizon, 0, top);
  glow.addColorStop(0, "rgba(235, 240, 255, 0.95)");
  glow.addColorStop(1, "rgba(190, 200, 235, 0.85)");
  ctx.fillStyle = glow;
  ctx.fillRect(b.x0 - 10, horizon, W + 20, top - horizon + 10);
  const cx = b.x0 + W * 0.74;
  const h = (top - horizon) * 0.88;
  const w = W * 0.045;
  const lean = W * 0.06;
  ctx.fillStyle = "#05060a";
  ctx.strokeStyle = "#05060a";
  // The body
  ctx.beginPath();
  ctx.moveTo(cx - w, horizon - 1);
  for (let i = 0; i <= 20; i += 1) {
    const t = i / 20;
    const bulge = Math.sin(t * Math.PI) * 0.35 + (hash(71, i) - 0.5) * 0.18;
    ctx.lineTo(cx - w * (1 - t * 0.55 + bulge) + lean * t * t, horizon + h * 0.72 * t);
  }
  for (let i = 20; i >= 0; i -= 1) {
    const t = i / 20;
    const bulge = Math.sin(t * Math.PI) * 0.25 + (hash(72, i) - 0.5) * 0.18;
    ctx.lineTo(cx + w * (1 - t * 0.6 + bulge) + lean * t * t, horizon + h * 0.72 * t);
  }
  ctx.closePath();
  ctx.fill();
  // The crown: branching like dead coral, the branches ending in hanging threads
  const crownX = cx + lean;
  const crownY = horizon + h * 0.72;
  ctx.lineCap = "round";
  const branch = (x, y, angle, length, width, depth, seed) => {
    const x1 = x + Math.cos(angle) * length;
    const y1 = y + Math.sin(angle) * length;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo((x + x1) / 2 + (hash(seed, depth) - 0.5) * length * 0.5, (y + y1) / 2, x1, y1);
    ctx.stroke();
    if (depth === 0) {
      ctx.lineWidth = width * 0.4;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + (hash(seed, 5) - 0.5) * 0.5, y1 - length * (0.8 + hash(seed, 6)));
      ctx.stroke();
      return;
    }
    const n = 2 + (hash(seed, depth + 9) > 0.6 ? 1 : 0);
    for (let k = 0; k < n; k += 1) {
      const spread = (k / (n - 1 || 1) - 0.5) * 1.3 + (hash(seed + k, depth) - 0.5) * 0.4;
      branch(x1, y1, angle + spread, length * 0.68, width * 0.62, depth - 1, seed * 3 + k + 1);
    }
  };
  for (let k = 0; k < 5; k += 1) branch(crownX + (k - 2) * w * 0.25, crownY - h * 0.02, Math.PI / 2 + (k - 2) * 0.38, h * 0.13, w * 0.32, 4, 11 + k);
  // Arms, far too long, reaching down into the sea on either side
  for (let k = 0; k < 6; k += 1) {
    const side = k % 2 ? 1 : -1;
    const sx = cx + lean * 0.6 + side * w * 0.6;
    const sy = horizon + h * (0.45 + hash(90, k) * 0.2);
    const ex = cx + side * W * (0.06 + hash(91, k) * 0.16);
    const ey = horizon - 0.3;
    for (let seg = 0; seg < 12; seg += 1) {
      const t0 = seg / 12;
      const t1 = (seg + 1) / 12;
      const at = (t) => [sx + (ex - sx) * t, sy + (ey - sy) * t + Math.sin(t * Math.PI) * h * 0.22];
      const [x0, y0] = at(t0);
      const [x1, y1] = at(t1);
      ctx.lineWidth = w * 0.22 * (1 - t0 * 0.8);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  }
  // Rim of the flash along one flank, and pale pits where eyes might be
  ctx.strokeStyle = "rgba(220, 230, 255, 0.35)";
  ctx.lineWidth = w * 0.05;
  ctx.beginPath();
  ctx.moveTo(cx + w * 0.9, horizon);
  ctx.quadraticCurveTo(cx + w * 1.2 + lean * 0.4, horizon + h * 0.4, cx + w * 0.45 + lean, horizon + h * 0.7);
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 250, 225, 0.85)";
  for (let e = 0; e < 9; e += 1) {
    ctx.beginPath();
    ctx.arc(cx + lean * 0.9 + (hash(80, e) - 0.5) * w * 0.9, horizon + h * (0.55 + hash(81, e) * 0.15), w * 0.03, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ───────────────────────────── exterior ─────────────────────────────
function drawRigging(ctx, conditions, time) {
  const sway = conditions.weather.wind * 0.004;
  ctx.lineCap = "round";
  for (const mx of [24, 74]) drawMast(ctx, mx);
  // Stays and shrouds
  const stays = [
    [74, 23.3, 96.6, 7.2], [74, 15.9, 84, FLOORS.upper + 1], [74, 15.9, 63, FLOORS.upper + 1],
    [24, 23.3, 0.8, 7.2], [24, 15.9, 13, FLOORS.upper + 1], [24, 15.9, 33, FLOORS.upper + 1],
    [47.4, 14.6, 41, FLOORS.upper + 0.2], [47.4, 14.6, 52, BRIDGE_ROOF],
  ];
  for (const [x0, y0, x1, y1] of stays) line(ctx, x0, y0, x1, y1, "rgba(28,26,24,0.85)", 0.03);
  // Wireless aerial strung between the mastheads, with its lead-in to the wireless room
  ctx.beginPath();
  ctx.moveTo(24, 23.2);
  ctx.quadraticCurveTo(49, 21.6 + Math.sin(time * 1.3) * sway * 8, 74, 23.2);
  ctx.strokeStyle = "rgba(40,36,32,0.9)";
  ctx.lineWidth = 0.03;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(42, 22.2);
  ctx.quadraticCurveTo(42.6, 14, 42.6, FLOORS.upper + 2.6);
  ctx.stroke();
  // Ensign and jackstaff
  line(ctx, 0.7, FLOORS.upper, 0.2, 9.2, "#5a4a38", 0.08);
  drawFlag(ctx, 0.3, 9.0, -1, conditions.weather.wind, time, "#7a1c18");
  line(ctx, 96.7, FLOORS.upper + 1, 97.1, 9.4, "#5a4a38", 0.07);
}

function drawFlag(ctx, x, y, dir, wind, time, colour) {
  const length = 1.6;
  const height = 0.9;
  const flutter = Math.min(1, wind / 15);
  ctx.beginPath();
  const top = [];
  const bottom = [];
  for (let i = 0; i <= 10; i += 1) {
    const u = i / 10;
    const wave = Math.sin(time * (4 + wind * 0.4) - u * 6) * 0.12 * u * (0.3 + flutter);
    const droop = (1 - flutter) * u * 0.6;
    top.push([x + dir * u * length * (0.6 + flutter * 0.4), y + wave - droop]);
    bottom.push([x + dir * u * length * (0.6 + flutter * 0.4), y - height + wave - droop * 1.2]);
  }
  ctx.moveTo(top[0][0], top[0][1]);
  top.forEach(([px, py]) => ctx.lineTo(px, py));
  bottom.reverse().forEach(([px, py]) => ctx.lineTo(px, py));
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawFunnel(ctx, conditions, time, fx) {
  const base = FLOORS.upper;
  const top = 15.4;
  const rake = -0.9;
  if (!paintedFunnel(ctx, top, rake)) drawPlainFunnel(ctx, base, top, rake);
  // Smoke: soft puffs carried aft by the wind of the ship's passage, spreading as they go
  const wind = conditions.weather.wind;
  const life = 9;
  const count = 34;
  for (let i = 0; i < count; i += 1) {
    const age = (time * 1.1 + i * (life / count)) % life;
    const seed = Math.floor((time * 1.1 + i * (life / count)) / life) * 97 + i;
    const drift = age * (SHIP_SPEED * 0.8 + wind * 0.35);
    const x = 46.6 + rake - drift + (hash(seed, 1) - 0.5) * age * 0.9;
    const y = top + 0.3 + age * (1.1 - Math.min(0.8, wind * 0.03)) + (hash(seed, 2) - 0.5) * age * 0.6;
    const r = 0.5 + age * 0.62;
    const alpha = 0.32 * Math.min(1, age * 3) * (1 - age / life) ** 1.5;
    const puff = ctx.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, `rgba(34,32,32,${alpha})`);
    puff.addColorStop(0.6, `rgba(34,32,32,${alpha * 0.55})`);
    puff.addColorStop(1, "rgba(34,32,32,0)");
    ctx.fillStyle = puff;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Steam from the whistle (set by the renderer when it blows)
  if (fx.whistleUntil > time) {
    for (let i = 0; i < 10; i += 1) {
      const age = ((time * 2 + i * 0.1) % 1);
      circle(ctx, 48.3 + rake * 0.8 - age * 1.6, 13.9 + age * 1.4, 0.15 + age * 0.4, `rgba(230,230,230,${0.5 * (1 - age)})`);
    }
  }
}

function drawPlainFunnel(ctx, base, top, rake) {
  const shape = [[44.9, base], [48.5, base], [48.5 + rake, top], [44.9 + rake, top]];
  poly(ctx, shape, "#b8955a");
  ctx.save();
  ctx.clip();
  rect(ctx, 40, 13.5, 52, top + 1, "#161616");
  rect(ctx, 40, 12.6, 52, 13.1, "#7a1c18");
  for (let y = base + 1; y < top; y += 1.4) rect(ctx, 40, y, 52, y + 0.04, "rgba(0,0,0,0.25)");
  rect(ctx, 47.6 + rake * 0.4, base, 48.6, top, "rgba(0,0,0,0.18)");
  ctx.restore();
  // Whistle and steam pipe
  line(ctx, 48.3, base + 0.5, 48.3 + rake * 0.8, 13.3, BRASS, 0.08);
  rect(ctx, 48.0 + rake * 0.8, 13.3, 48.6 + rake * 0.8, 13.75, BRASS);
}

function hullPath(ctx) {
  ctx.beginPath();
  HULL_OUTLINE.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function drawHullBody(ctx, textures) {
  // Solid structure where there is no room (double bottom, peaks, tanks). Above the well
  // decks there is only sky: the hull steps down there between the raised ends.
  ctx.save();
  ctx.beginPath();
  ctx.rect(-5, KEEL_Y - 2, 110, 30);
  wellDecks(ctx);
  ctx.clip("evenodd");
  hullPath(ctx);
  ctx.fillStyle = "#202224";
  ctx.fill();
  ctx.save();
  hullPath(ctx);
  ctx.clip();
  ctx.fillStyle = textures.hull.pattern;
  ctx.globalAlpha = 0.55;
  ctx.fillRect(-1, KEEL_Y - 1, 99, 15);
  ctx.globalAlpha = 1;
  // Double-bottom floors and tank top
  rect(ctx, 0, KEEL_Y, 97, FLOORS.tank, "#1a1b1d");
  for (let x = 8.6; x < 86; x += 0.61 * 2) rect(ctx, x, KEEL_Y + 0.12, x + 0.07, FLOORS.tank - 0.05, "#2b2d30");
  ctx.restore();
  ctx.restore();
}

function wellDecks(ctx) {
  for (const room of ROOMS) if (room.kind === "welldeck") ctx.rect(room.x0, room.y, room.x1 - room.x0, 20);
}

function drawHullShell(ctx) {
  // The cut edge of the near side shell: black topsides, white boot-top, red bottom.
  ctx.lineJoin = "round";
  ctx.save();
  ctx.beginPath();
  ctx.rect(-5, -0.15, 110, 30);
  // The deckhouses stand inboard of the sheer line: it must not run through their rooms
  for (const room of ROOMS) if (room.floor === "upper" && !room.open) ctx.rect(room.x0, room.y, room.x1 - room.x0, room.ceil - room.y);
  wellDecks(ctx);
  ctx.clip("evenodd");
  hullPath(ctx);
  ctx.strokeStyle = "#0e0f10";
  ctx.lineWidth = 0.3;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-5, -12, 110, 11.85);
  ctx.clip();
  hullPath(ctx);
  ctx.strokeStyle = "#5f2219";
  ctx.lineWidth = 0.3;
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-5, -0.15, 110, 0.18);
  ctx.clip();
  hullPath(ctx);
  ctx.strokeStyle = "#c9c4b4";
  ctx.lineWidth = 0.34;
  ctx.stroke();
  ctx.restore();
}

function drawRudderAndScrew(ctx, crank) {
  if (!paintedRudder(ctx)) {
    poly(ctx, [[2.6, -1.0], [2.6, -5.9], [1.0, -5.6], [0.9, -1.6]], "#5f2219", "#2a0d08", 0.05);
    line(ctx, 2.7, -0.9, 2.7, FLOORS.main, IRON, 0.14);
  }
  drawScrew(ctx, 3.7, -4.3, crank);
}

// ───────────────────────────── rooms ─────────────────────────────
function drawRoomInterior(ctx, room, textures, conditions, time, state) {
  const custom = customImage(`room:${room.id}`);
  if (custom) {
    drawImageUpright(ctx, custom.image, room.x0, room.y, room.x1, room.ceil);
    return;
  }
  if (drawStokeholdWall(ctx, room) || drawEngineRoomWall(ctx, room)) {
    ROOM_PROPS[room.kind]?.(ctx, room, textures, time, conditions, state);
    return;
  }
  if (drawBridgeRoom(ctx, room, WINDOWS, outsideGlassColour(conditions, 9), time, state)) {
    if (room.id === "chartroom") drawSounder(ctx, state, false);
    return;
  }
  if (drawQuarters(ctx, room, PORTHOLES[room.id] ?? [], (y) => outsideGlassColour(conditions, y), time, state, conditions)) return;
  const texture = textures[WALL_TEXTURE[room.kind] ?? "cream"];
  ctx.fillStyle = texture.pattern;
  ctx.fillRect(room.x0, room.y, room.x1 - room.x0, room.ceil - room.y);
  if (room.kind === "tunnel") drawTunnelArch(ctx, room);

  // Frames and beams in the working spaces
  if (["hold", "bunker", "store", "forepeak", "machinery", "steering", "casing", "engine", "engine-upper", "boiler-top", "stokehold", "tunnel"].includes(room.kind) ||
    WALL_TEXTURE[room.kind] === "machinery") {
    for (let x = Math.ceil(room.x0 / 0.61) * 0.61; x < room.x1; x += 0.61) {
      rect(ctx, x, room.y, x + 0.09, room.ceil, "rgba(0,0,0,0.22)");
      rect(ctx, x + 0.09, room.y, x + 0.12, room.ceil, "rgba(255,255,255,0.05)");
    }
    rect(ctx, room.x0, room.ceil - 0.28, room.x1, room.ceil, "rgba(0,0,0,0.3)");
  } else {
    // Deckhead cornice in the living spaces
    rect(ctx, room.x0, room.ceil - 0.12, room.x1, room.ceil, "rgba(0,0,0,0.25)");
  }
  // Floor shadow
  const shadow = ctx.createLinearGradient(0, room.y, 0, room.y + 0.6);
  shadow.addColorStop(0, "rgba(0,0,0,0.35)");
  shadow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(room.x0, room.y, room.x1 - room.x0, 0.6);

  for (const x of PORTHOLES[room.id] ?? []) drawPorthole(ctx, x, room.y + 1.55, conditions);
  for (const x of WINDOWS[room.id] ?? []) drawWindow(ctx, x, room.y + 1.05, conditions);

  const draw = ROOM_PROPS[room.kind];
  if (draw) draw(ctx, room, textures, time, conditions, state);
}

function outsideGlassColour(conditions, y) {
  const { sky } = conditions;
  const base = y > 0.6 ? sky.horizon.map((v, i) => v * 0.55 + sky.top[i] * 0.2) : [6, 16, 22];
  return rgb(base.map((v) => v * 0.8 + conditions.weather.lightning * 120));
}

function drawPorthole(ctx, x, y, conditions) {
  circle(ctx, x, y, 0.24, BRASS);
  circle(ctx, x, y, 0.18, outsideGlassColour(conditions, y));
  // Rain on the glass / reflection
  ctx.beginPath();
  ctx.arc(x, y, 0.13, 2.2, 3.2);
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 0.025;
  ctx.stroke();
  circle(ctx, x, y, 0.21, null, "#6b5426", 0.03);
}

function drawWindow(ctx, x, y, conditions) {
  roundRect(ctx, x - 0.45, y, x + 0.45, y + 1.1, 0.06, DARKWOOD);
  rect(ctx, x - 0.37, y + 0.08, x + 0.37, y + 1.02, outsideGlassColour(conditions, 9));
  rect(ctx, x - 0.025, y + 0.08, x + 0.025, y + 1.02, DARKWOOD);
  line(ctx, x - 0.3, y + 0.9, x - 0.1, y + 0.2, "rgba(255,255,255,0.12)", 0.03);
}

// The echo sounder: a black dial with a neon lamp on a spinning arm. The lamp flashes
// once at zero as the ping goes out, and again at the depth any echo comes back from.
const SOUNDER = { x: 52.42, y: FLOORS.bridge + 1.32, r: 0.2 };

function sounderFlashes(state) {
  const turn = (state.seconds * 0.8) % 1;
  const arm = Math.PI * 0.5 - turn * TAU;
  const flashes = [{ angle: Math.PI * 0.5, strength: 0.35 }];
  const depth = soundingDepth(state);
  if (depth !== null) {
    const u = Math.min(1, Math.log1p(depth) / Math.log1p(250));
    flashes.push({ angle: Math.PI * 0.5 - u * TAU * 0.85, strength: 1 });
  }
  return flashes.map((flash) => {
    let d = Math.abs(((arm - flash.angle) % TAU + TAU) % TAU);
    d = Math.min(d, TAU - d);
    return { ...flash, on: flash.strength * Math.exp(-d * d * 18) };
  }).concat([{ arm, on: 0 }]);
}

function drawSounder(ctx, state, emissive) {
  const { x, y, r } = SOUNDER;
  const flashes = sounderFlashes(state);
  if (emissive) {
    for (const flash of flashes) {
      if (flash.on < 0.05) continue;
      ctx.fillStyle = `rgb(0,${Math.round(255 * flash.on)},0)`;
      ctx.beginPath();
      ctx.arc(x + Math.cos(flash.angle) * r * 0.78, y + Math.sin(flash.angle) * r * 0.78, 0.045, 0, TAU);
      ctx.fill();
    }
    return;
  }
  rect(ctx, x - 0.26, y - 0.3, x + 0.26, y + 0.26, DARKWOOD);
  circle(ctx, x, y, r + 0.025, BRASS);
  circle(ctx, x, y, r, "#0b0c0d");
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.5 - (i / 10) * TAU * 0.85;
    line(ctx, x + Math.cos(a) * r * 0.88, y + Math.sin(a) * r * 0.88, x + Math.cos(a) * r * 0.97, y + Math.sin(a) * r * 0.97, "#8a8270", 0.012);
  }
  const arm = flashes[flashes.length - 1].arm;
  line(ctx, x, y, x + Math.cos(arm) * r * 0.7, y + Math.sin(arm) * r * 0.7, "#3a3c3e", 0.02);
  for (const flash of flashes) {
    if (flash.on < 0.05) continue;
    const fx = x + Math.cos(flash.angle) * r * 0.78;
    const fy = y + Math.sin(flash.angle) * r * 0.78;
    const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, 0.16);
    glow.addColorStop(0, `rgba(255, 120, 40, ${flash.on})`);
    glow.addColorStop(1, "rgba(255, 90, 20, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fx, fy, 0.16, 0, TAU);
    ctx.fill();
    circle(ctx, fx, fy, 0.04, `rgba(255, 190, 120, ${flash.on})`);
  }
  // Brass label plate
  rect(ctx, x - 0.12, y - 0.28, x + 0.12, y - 0.23, BRASS);
}

function drawTunnelArch(ctx, room) {
  // Arch ribs every few frames give the vaulted look of the shaft tunnel.
  const top = room.ceil;
  for (let x = room.x0 + 0.3; x < room.x1; x += 1.22) rect(ctx, x, top - 0.55, x + 0.12, top, "#2a2c2e");
  rect(ctx, room.x0, top - 0.55, room.x1, top - 0.45, "#232527");
}

// Furniture and fittings per room kind
const ROOM_PROPS = {
  wheelhouse(ctx, room, textures, time) {
    const y = room.y;
    // Wheel
    rect(ctx, 57.05, y, 57.35, y + 0.95, DARKWOOD);
    const wheelAngle = Math.sin(time * 0.31) * 0.25;
    circle(ctx, 57.2, y + 1.2, 0.48, null, "#5b3520", 0.07);
    for (let s = 0; s < 8; s += 1) {
      const a = wheelAngle + (s * TAU) / 8;
      line(ctx, 57.2, y + 1.2, 57.2 + Math.cos(a) * 0.62, y + 1.2 + Math.sin(a) * 0.62, "#5b3520", 0.045);
    }
    circle(ctx, 57.2, y + 1.2, 0.09, BRASS);
    // Binnacle
    poly(ctx, [[55.95, y], [56.45, y], [56.38, y + 1.05], [56.02, y + 1.05]], DARKWOOD);
    ctx.beginPath();
    ctx.ellipse(56.2, y + 1.18, 0.24, 0.17, 0, 0, Math.PI);
    ctx.fillStyle = BRASS;
    ctx.fill();
    circle(ctx, 55.88, y + 1.08, 0.09, "#7a1c18");
    circle(ctx, 56.52, y + 1.08, 0.09, "#1b3a6a");
    // Engine telegraph
    rect(ctx, 58.72, y, 58.88, y + 1.0, BRASS);
    circle(ctx, 58.8, y + 1.18, 0.24, BRASS);
    circle(ctx, 58.8, y + 1.18, 0.19, "#e8e1cf");
    line(ctx, 58.8, y + 1.18, 58.8 + 0.15, y + 1.18 + 0.08, IRON, 0.03);
    // Whistle lanyard and speaking tube
    line(ctx, 59.5, room.ceil, 59.5, y + 1.3, "#c9b48a", 0.025);
    circle(ctx, 59.5, y + 1.28, 0.04, BRASS);
    line(ctx, 55.3, room.ceil, 55.3, y + 1.4, BRASS, 0.08);
    rect(ctx, 55.2, y + 1.35, 55.4, y + 1.5, BRASS);
  },
  chartroom(ctx, room, textures, time, conditions, state) {
    const y = room.y;
    rect(ctx, 52.5, y + 0.95, 54.8, y + 1.05, DARKWOOD);
    rect(ctx, 52.6, y, 54.7, y + 0.95, "#4f2e1d");
    for (let d = 0; d < 3; d += 1) rect(ctx, 52.7, y + 0.15 + d * 0.27, 54.6, y + 0.36 + d * 0.27, "rgba(0,0,0,0.18)");
    rect(ctx, 52.8, y + 1.05, 54.4, y + 1.09, "#d9d0b4");
    line(ctx, 53, y + 1.07, 54.2, y + 1.07, "rgba(40,40,80,0.6)", 0.01);
    // Book shelf and chronometer
    rect(ctx, 52.2, y + 1.6, 53.2, y + 1.65, DARKWOOD);
    for (let b = 0; b < 8; b += 1) rect(ctx, 52.25 + b * 0.115, y + 1.65, 52.33 + b * 0.115, y + 1.9 + (b % 3) * 0.04, ["#5a1e18", "#233a2a", "#2a2c4a", "#6b4a20"][b % 4]);
    rect(ctx, 54.3, y + 1.09, 54.6, y + 1.3, DARKWOOD);
    drawSounder(ctx, state, false);
  },
  radio(ctx, room, textures, time) {
    const y = room.y;
    rect(ctx, 40.6, y + 0.78, 43.6, y + 0.85, DARKWOOD);
    rect(ctx, 40.7, y, 40.8, y + 0.78, DARKWOOD);
    rect(ctx, 43.4, y, 43.5, y + 0.78, DARKWOOD);
    // Wireless set: cabinets with dials and valves
    rect(ctx, 41.6, y + 0.85, 43.3, y + 1.75, "#2b2723");
    rect(ctx, 41.7, y + 1.75, 42.6, y + 2.2, "#2b2723");
    for (let d = 0; d < 3; d += 1) {
      circle(ctx, 41.9 + d * 0.45, y + 1.35, 0.12, "#11100e", "#8c7a5a", 0.02);
      line(ctx, 41.9 + d * 0.45, y + 1.35, 41.9 + d * 0.45 + 0.08, y + 1.42, "#d8d0b8", 0.015);
    }
    for (let v = 0; v < 3; v += 1) {
      roundRect(ctx, 41.85 + v * 0.22, y + 1.85, 41.97 + v * 0.22, y + 2.1, 0.05, "#e8b060");
    }
    // Morse key and headphones
    rect(ctx, 40.9, y + 0.85, 41.3, y + 0.9, BRASS);
    ctx.beginPath();
    ctx.arc(41.1, y + 1.5, 0.15, 0, Math.PI);
    ctx.strokeStyle = IRON;
    ctx.lineWidth = 0.03;
    ctx.stroke();
    // Chair
    rect(ctx, 41.2, y, 41.26, y + 0.45, DARKWOOD);
    rect(ctx, 41.0, y + 0.45, 41.5, y + 0.5, DARKWOOD);
    rect(ctx, 40.98, y + 0.5, 41.04, y + 0.95, DARKWOOD);
  },
  captain(ctx, room) {
    const y = room.y;
    // Bunk with drawers
    rect(ctx, 50.3, y, 52.4, y + 0.55, DARKWOOD);
    rect(ctx, 50.35, y + 0.55, 52.35, y + 0.72, "#d8d2c0");
    rect(ctx, 50.3, y + 0.72, 50.4, y + 1.0, DARKWOOD);
    rect(ctx, 50.45, y + 0.72, 52.3, y + 0.78, "#5a1e18");
    // Desk and chair
    rect(ctx, 53.3, y + 0.75, 55.2, y + 0.82, DARKWOOD);
    rect(ctx, 53.4, y, 53.5, y + 0.75, DARKWOOD);
    rect(ctx, 55.0, y, 55.1, y + 0.75, DARKWOOD);
    rect(ctx, 52.9, y + 0.82, 53.3, y + 0.86, "#2a2c4a");
    // Painting of a ship, and a barometer
    rect(ctx, 53.6, y + 1.3, 54.9, y + 2.1, "#6b4a20");
    rect(ctx, 53.7, y + 1.4, 54.8, y + 2.0, "#334452");
    poly(ctx, [[53.9, y + 1.55], [54.5, y + 1.55], [54.4, y + 1.65], [54.0, y + 1.65]], "#141414");
    circle(ctx, 55.6, y + 1.6, 0.17, BRASS);
    circle(ctx, 55.6, y + 1.6, 0.13, "#e8e1cf");
  },
  saloon(ctx, room) {
    const y = room.y;
    rect(ctx, 50, y + 0.74, 55.4, y + 0.82, "#3a1c10");
    rect(ctx, 50.1, y + 0.82, 55.3, y + 0.86, "#e8e2d2");
    for (const lx of [50.4, 55.0]) rect(ctx, lx, y, lx + 0.12, y + 0.74, "#3a1c10");
    for (let c = 0; c < 5; c += 1) {
      const cx = 50.6 + c * 1.1;
      rect(ctx, cx, y, cx + 0.06, y + 0.48, "#3a1c10");
      rect(ctx, cx - 0.05, y + 0.45, cx + 0.42, y + 0.5, "#5a1e18");
      rect(ctx, cx + 0.36, y, cx + 0.42, y + 1.0, "#3a1c10");
    }
    // Sideboard with fiddles, and the ship's clock
    rect(ctx, 49.3, y, 49.9, y + 0.9, "#3a1c10");
    circle(ctx, 53.6, y + 2.15, 0.2, BRASS);
    circle(ctx, 53.6, y + 2.15, 0.16, "#ece6d6");
  },
  mess(ctx, room) {
    const y = room.y;
    rect(ctx, 34.6, y + 0.72, 38.4, y + 0.8, "#6a4a2a");
    rect(ctx, 34.8, y, 34.9, y + 0.72, "#6a4a2a");
    rect(ctx, 38.1, y, 38.2, y + 0.72, "#6a4a2a");
    rect(ctx, 34.6, y + 0.4, 38.4, y + 0.46, "#4a321c");
    // Shelf with mugs
    rect(ctx, 35, y + 1.95, 38, y + 2.0, "#6a4a2a");
    for (let m = 0; m < 9; m += 1) roundRect(ctx, 35.1 + m * 0.32, y + 2.0, 35.25 + m * 0.32, y + 2.14, 0.02, m % 3 ? "#e0dccf" : "#33506a");
  },
  galley(ctx, room, textures, time) {
    const y = room.y;
    // Coal range with its flue
    rect(ctx, 40.6, y, 42.6, y + 0.9, "#1c1c1d");
    rect(ctx, 40.55, y + 0.9, 42.65, y + 0.96, "#3a3a3c");
    rect(ctx, 40.6, y + 0.96, 42.6, y + 1.04, BRASS);
    roundRect(ctx, 40.8, y + 0.2, 41.5, y + 0.65, 0.04, "#2c2c2e", "#4a4a4c", 0.03);
    rect(ctx, 40.9, y + 0.25, 41.4, y + 0.32, "#d0622a");
    rect(ctx, 41.7, room.ceil - 0.1, 41.95, y + 0.96, "#2a2a2c");
    // Pots on the range, swinging slightly in their fiddles
    const slide = Math.sin(time * 0.6) * 0.04;
    roundRect(ctx, 40.8 + slide, y + 1.04, 41.3 + slide, y + 1.38, 0.04, "#6a6a6c");
    roundRect(ctx, 41.6 - slide, y + 1.04, 42.25 - slide, y + 1.3, 0.04, "#7a5a3a");
    // Bench and hanging utensils
    rect(ctx, 39.2, y + 0.85, 40.4, y + 0.92, "#8a7458");
    rect(ctx, 39.3, y, 40.3, y + 0.85, "#6e5a40");
    for (let u = 0; u < 5; u += 1) {
      const swing = Math.sin(time * 1.1 + u) * 0.03;
      line(ctx, 39.4 + u * 0.22, y + 1.95, 39.4 + u * 0.22 + swing, y + 1.55, "#6a6a6c", 0.03);
      circle(ctx, 39.4 + u * 0.22 + swing, y + 1.5, 0.06, "#8a8a8c");
    }
    rect(ctx, 43.1, y + 0.85, 43.9, y + 0.92, "#8a8a8c");
  },
  casing(ctx, room) {
    const y = room.y;
    // Uptake trunk from the boilers to the funnel
    rect(ctx, 45.4, y, 48.3, room.ceil, "#2e3230");
    for (let ry = y + 0.4; ry < room.ceil; ry += 0.5) rect(ctx, 45.4, ry, 48.3, ry + 0.04, "rgba(0,0,0,0.3)");
    rect(ctx, 45.6, y + 0.1, 48.1, y + 0.2, "rgba(255,140,60,0.12)");
    // Steam pipes along the deckhead
    line(ctx, 44, room.ceil - 0.35, 49, room.ceil - 0.35, "#8a8070", 0.14);
    line(ctx, 44, room.ceil - 0.6, 49, room.ceil - 0.6, "#6a6a60", 0.09);
  },
  cabins(ctx, room) {
    const y = room.y;
    for (const dx of [56.4, 59.4]) {
      if (drawCabinDoor(ctx, dx, y)) continue;
      rect(ctx, dx, y, dx + 0.85, y + 1.95, "#6b4a2a");
      rect(ctx, dx + 0.05, y + 0.05, dx + 0.8, y + 1.9, "#7a5634");
      circle(ctx, dx + 0.7, y + 1.0, 0.04, BRASS);
      rect(ctx, dx + 0.25, y + 1.6, dx + 0.6, y + 1.75, "#efe8d4");
    }
    rect(ctx, 61.0, y, 61.7, y + 0.85, "#d8d4c6");
    roundRect(ctx, 61.05, y + 0.85, 61.65, y + 0.95, 0.03, "#eae6da");
  },
  focsle(ctx, room, textures, time) {
    const y = room.y;
    // Double bunks along the side
    for (let b = 0; b < 3; b += 1) {
      const bx = 85 + b * 2.4;
      rect(ctx, bx, y + 0.35, bx + 1.95, y + 0.45, "#5a4028");
      rect(ctx, bx + 0.05, y + 0.45, bx + 1.9, y + 0.6, "#8a826a");
      rect(ctx, bx, y + 1.45, bx + 1.95, y + 1.55, "#5a4028");
      rect(ctx, bx + 0.05, y + 1.55, bx + 1.9, y + 1.7, "#7a7460");
      rect(ctx, bx, y, bx + 0.07, y + 2.2, "#5a4028");
      rect(ctx, bx + 1.88, y, bx + 1.95, y + 2.2, "#5a4028");
      // Curtains half drawn
      rect(ctx, bx + 0.1, y + 1.7, bx + 0.6, y + 2.15, "#4a3a2c");
    }
    // Sea chests and swinging oilskins
    rect(ctx, 92.6, y, 93.6, y + 0.5, "#4a3020");
    rect(ctx, 93.7, y, 94.6, y + 0.45, "#3a3a30");
    for (let o = 0; o < 3; o += 1) {
      const swing = Math.sin(time * 0.9 + o * 0.7) * 0.08;
      poly(ctx, [[92.9 + o * 0.5, y + 2.1], [93.1 + o * 0.5 + swing, y + 1.1], [92.7 + o * 0.5 + swing, y + 1.1]], "#9a8a3a");
    }
  },
  steering(ctx, room, textures, time, conditions, state) {
    drawTimberStack(ctx, STATIONS.carpenter.x - 0.6, room.y, state?.systems.timber.carpenter ?? 4);
    rect(ctx, 10.0, room.y + 0.85, 11.9, room.y + 0.95, DARKWOOD);
    rect(ctx, 10.1, room.y, 10.2, room.y + 0.85, DARKWOOD);
    rect(ctx, 11.7, room.y, 11.8, room.y + 0.85, DARKWOOD);
    const y = room.y;
    // Steering engine: twin cylinders driving the quadrant via chains
    rect(ctx, 5.2, y, 7.8, y + 0.4, "#2a2c2e");
    rect(ctx, 5.4, y + 0.4, 6.3, y + 1.4, "#4a5a50");
    rect(ctx, 6.6, y + 0.4, 7.5, y + 1.4, "#4a5a50");
    circle(ctx, 6.45, y + 1.0, 0.35, "#30353a", "#20252a", 0.05);
    const tiller = Math.sin(time * 0.31) * 0.25;
    ctx.beginPath();
    ctx.arc(2.8, y + 0.9, 1.4, Math.PI * 0.15 + tiller, Math.PI * 0.85 + tiller);
    ctx.strokeStyle = "#3a3d40";
    ctx.lineWidth = 0.18;
    ctx.stroke();
    line(ctx, 2.8, y + 0.9, 2.8 + Math.cos(Math.PI / 2 + tiller) * 1.4, y + 0.9 + Math.sin(Math.PI / 2 + tiller) * 1.4, "#3a3d40", 0.12);
    // Emergency hand wheel
    circle(ctx, 9.6, y + 1.2, 0.42, null, "#5b3520", 0.06);
    rect(ctx, 9.55, y, 9.65, y + 0.8, IRON);
  },
  hold(ctx, room, textures, time) {
    drawCargo(ctx, room, textures);
  },
  bunker(ctx, room, textures) {
    // Coal heaped against the bulkhead
    ctx.beginPath();
    ctx.moveTo(room.x0, room.y);
    ctx.lineTo(room.x1, room.y);
    ctx.lineTo(room.x1, room.y + (room.floor === "tank" ? 3.2 : 1.6));
    ctx.quadraticCurveTo(room.x0 + 2.5, room.y + 2.8, room.x0 + 0.8, room.y);
    ctx.closePath();
    ctx.fillStyle = textures.coal.pattern;
    ctx.fill();
  },
  store(ctx, room, textures, time, conditions, state) {
    const y = room.y;
    for (let c = 0; c < 4; c += 1) {
      const cx = 85 + c * 1.1;
      ctx.beginPath();
      ctx.ellipse(cx, y + 0.3, 0.45, 0.3, 0, 0, TAU);
      ctx.fillStyle = "#8a7448";
      ctx.fill();
      ctx.strokeStyle = "#5a4a2c";
      ctx.lineWidth = 0.03;
      for (let r = 0.1; r < 0.45; r += 0.09) {
        ctx.beginPath();
        ctx.ellipse(cx, y + 0.3, r, r * 0.66, 0, 0, TAU);
        ctx.stroke();
      }
    }
    drawTimberStack(ctx, STATIONS.bosun.x - 0.9, y, state?.systems.timber.bosun ?? 6);
    rect(ctx, 85, y + 2.0, 92, y + 2.05, "#5a4028");
    for (let b = 0; b < 6; b += 1) circle(ctx, 85.5 + b * 1.1, y + 1.75, 0.16, "#6a5434", "#3a2a18", 0.03);
  },
  forepeak(ctx, room) {
    // Anchor cable heaped in the chain locker
    for (let i = 0; i < 70; i += 1) {
      const x = room.x0 + 0.6 + hash(5, i) * 4.6;
      const y = room.y + hash(6, i) * (1.2 - Math.abs(x - 87) * 0.2);
      ctx.beginPath();
      ctx.ellipse(x, y + 0.1, 0.13, 0.08, hash(7, i) * 3, 0, TAU);
      ctx.strokeStyle = "#3a2a20";
      ctx.lineWidth = 0.045;
      ctx.stroke();
    }
    line(ctx, 86.0, room.ceil, 86.6, room.y + 1.2, "#3a2a20", 0.12);
    line(ctx, 88.5, room.ceil, 88.0, room.y + 1.0, "#3a2a20", 0.12);
  },
  tunnel(ctx, room) {
    // Walkway plates
    rect(ctx, room.x0, room.y, room.x1, room.y + 0.08, "#3a3d40");
  },
  stokehold(ctx, room, textures, time, conditions, state) {
    const y = room.y;
    // Coal on the plates by the bunker door: as big as the pile really is
    const pile = Math.min(1, (state?.systems.coalPile ?? 30) / 40);
    if (!drawCoalPile(ctx, state?.systems.coalPile ?? 30) && pile > 0.01) {
      ctx.beginPath();
      ctx.moveTo(54 - 0.6 - pile * 2.6, y);
      ctx.quadraticCurveTo(53.2, y + 0.2 + pile * 1.1, 54, y + 0.1 + pile * 0.9);
      ctx.lineTo(54, y);
      ctx.closePath();
      ctx.fillStyle = textures.coal.pattern;
      ctx.fill();
    }
    // Shovel and slice bar
    line(ctx, 44.6, y, 45.0, y + 1.5, "#6a5434", 0.05);
    poly(ctx, [[44.5, y], [44.8, y], [44.75, y + 0.3], [44.5, y + 0.3]], "#4a4a4c");
    line(ctx, 53.7, y, 53.3, y + 2.4, "#3a3a3c", 0.05);
  },
};

function drawCargo(ctx, room, textures) {
  const seed = Math.round(room.x0 * 7 + room.y * 13);
  const y = room.y;
  // Dunnage on the deck
  rect(ctx, room.x0, y, room.x1, y + 0.1, "#5a4630");
  let x = room.x0 + 0.3;
  let i = 0;
  while (x < room.x1 - 1) {
    const kind = hash(seed, i);
    const width = 0.9 + hash(seed + 1, i) * 1.4;
    if (x + width > room.x1 - 0.3) break;
    const stack = 1 + Math.floor(hash(seed + 2, i) * 3);
    let top = y + 0.1;
    for (let s = 0; s < stack; s += 1) {
      const h = kind < 0.45 ? 0.7 + hash(seed + 3, i * 7 + s) * 0.4 : kind < 0.75 ? 0.45 : 0.6;
      if (top + h > room.ceil - 0.5) break;
      if (kind < 0.45) {
        ctx.fillStyle = textures.crates.pattern;
        ctx.fillRect(x, top, width, h);
        ctx.strokeStyle = "rgba(25,15,5,0.7)";
        ctx.lineWidth = 0.04;
        ctx.strokeRect(x, top, width, h);
        line(ctx, x, top, x + width, top + h, "rgba(25,15,5,0.5)", 0.05);
      } else if (kind < 0.75) {
        // Sacks of grain
        for (let k = 0; k < Math.floor(width / 0.45); k += 1) {
          roundRect(ctx, x + k * 0.45, top, x + k * 0.45 + 0.43, top + h, 0.15, "#a08a5e", "#6a5a3a", 0.02);
        }
      } else {
        // Casks
        for (let k = 0; k < Math.floor(width / 0.55); k += 1) {
          roundRect(ctx, x + k * 0.55, top, x + k * 0.55 + 0.5, top + h, 0.14, "#6a4626", "#2a1a0e", 0.03);
          rect(ctx, x + k * 0.55, top + h * 0.2, x + k * 0.55 + 0.5, top + h * 0.26, "#3a3a3a");
          rect(ctx, x + k * 0.55, top + h * 0.74, x + k * 0.55 + 0.5, top + h * 0.8, "#3a3a3a");
        }
      }
      top += h;
    }
    // Lashings
    if (stack > 1) line(ctx, x + width / 2, y + 0.1, x + width / 2, top, "rgba(160,140,100,0.6)", 0.03);
    x += width + 0.25 + hash(seed + 4, i) * 0.8;
    i += 1;
  }
}

// ───────────────────────────── machinery ─────────────────────────────
function drawMachinery(ctx, textures, time, visible, crank, state) {
  if (visible.x1 > 33 && visible.x0 < 45 && !drawEngineRoom(ctx, time, crank, state.systems)) drawEngine(ctx, time, crank, state.systems.pressure);
  if (visible.x1 > 43 && visible.x0 < 55) drawBoiler(ctx, time, state.systems);
  if (visible.x1 > 5 && visible.x0 < 35) drawShaft(ctx, crank, state.systems.bearing);
}

function drawEngine(ctx, time, crank, pressure) {
  const floor = FLOORS.tank;
  // Bedplate and condenser
  rect(ctx, 35.4, floor, 43.4, floor + 0.55, "#2a2e2c");
  roundRect(ctx, 43.0, floor + 0.55, 43.8, floor + 2.6, 0.25, "#3c4a42");
  const cylinders = [
    { x: 37.0, w: 1.3, phase: 0 },
    { x: 39.2, w: 1.7, phase: (TAU * 2) / 3 },
    { x: 41.6, w: 2.1, phase: (TAU * 4) / 3 },
  ];
  // A-frame columns
  for (const cx of [35.9, 38.1, 40.3, 42.9]) {
    poly(ctx, [[cx - 0.25, floor + 0.55], [cx + 0.25, floor + 0.55], [cx + 0.12, FLOORS.tween - 0.4], [cx - 0.12, FLOORS.tween - 0.4]], "#3d4a44");
  }
  for (const cylinder of cylinders) {
    const angle = crank + cylinder.phase;
    const cy = floor + 1.15;
    const throwR = 0.45;
    const pinX = cylinder.x + Math.sin(angle) * throwR;
    const pinY = cy + Math.cos(angle) * throwR;
    const crossY = cy + Math.cos(angle) * throwR + 2.1;
    // Crank web, rod, crosshead
    circle(ctx, cylinder.x, cy, 0.55, "#2c302e");
    line(ctx, cylinder.x, cy, pinX, pinY, "#8a9088", 0.22);
    line(ctx, pinX, pinY, cylinder.x, crossY, "#a8aca0", 0.16);
    rect(ctx, cylinder.x - 0.22, crossY - 0.12, cylinder.x + 0.22, crossY + 0.12, "#7a7e76");
    line(ctx, cylinder.x, crossY, cylinder.x, FLOORS.tween - 0.4, "#c8ccc0", 0.1);
    // Cylinder block rising through the grating
    rect(ctx, cylinder.x - cylinder.w / 2, FLOORS.tween - 0.4, cylinder.x + cylinder.w / 2, FLOORS.tween + 2.3, "#46564e");
    rect(ctx, cylinder.x - cylinder.w / 2 - 0.08, FLOORS.tween + 2.2, cylinder.x + cylinder.w / 2 + 0.08, FLOORS.tween + 2.45, "#3a4842");
    for (let b = 0; b < 5; b += 1) circle(ctx, cylinder.x - cylinder.w / 2 + 0.1 + (b * (cylinder.w - 0.2)) / 4, FLOORS.tween + 2.33, 0.04, "#9a9a8a");
    rect(ctx, cylinder.x - cylinder.w / 2, FLOORS.tween + 0.6, cylinder.x + cylinder.w / 2, FLOORS.tween + 0.7, "rgba(0,0,0,0.25)");
  }
  // Valve gear eccentric rods and the gauge board
  line(ctx, 36, FLOORS.tween + 2.45, 43.2, FLOORS.tween + 2.45, "#8a8070", 0.12);
  line(ctx, 43.2, FLOORS.tween + 2.45, 44.6, FLOORS.tween + 2.45, "#8a8070", 0.16);
  rect(ctx, 34.3, FLOORS.tween + 0.9, 35.0, FLOORS.tween + 2.0, "#2a2a28");
  for (let g = 0; g < 3; g += 1) {
    circle(ctx, 34.65, FLOORS.tween + 1.15 + g * 0.32, 0.12, "#e6e0cc", BRASS, 0.03);
    const needle = 2.6 - (pressure / 220) * 2.2 + Math.sin(time * 0.7 + g) * 0.03;
    line(ctx, 34.65, FLOORS.tween + 1.15 + g * 0.32, 34.65 + Math.cos(needle) * 0.09, FLOORS.tween + 1.15 + g * 0.32 + Math.sin(needle) * 0.09, "#111", 0.015);
  }
}

function drawPlainBoilerFront(ctx, time, systems) {
  const floor = FLOORS.tank;
  roundRect(ctx, 45.1, floor + 0.4, 52.9, FLOORS.tween + 1.3, 1.2, "#3a3632", "#24211e", 0.08);
  for (let s = 45.6; s < 52.6; s += 0.9) rect(ctx, s, floor + 0.6, s + 0.05, FLOORS.tween + 1.0, "rgba(0,0,0,0.2)");
  rect(ctx, 45.1, floor + 0.4, 52.9, floor + 0.6, "#24211e");
  [46.6, 49.0, 51.4].forEach((fx, index) => {
    circle(ctx, fx, floor + 1.4, 0.55, "#24211e");
    circle(ctx, fx, floor + 1.4, 0.42, "#2e2a26", "#5a5048", 0.04);
    // Firelight leaking around the furnace door (emissive in the mask)
    const fuel = systems.furnaces[index];
    const flicker = (0.75 + Math.sin(time * 13 + fx) * 0.12 + Math.sin(time * 7.3 + fx * 2) * 0.1) * Math.min(1, fuel * 1.6);
    ctx.beginPath();
    ctx.arc(fx, floor + 1.4, 0.44, Math.PI * 1.1, Math.PI * 1.9);
    ctx.strokeStyle = `rgba(255,${120 + flicker * 50},40,${flicker})`;
    ctx.lineWidth = 0.05;
    ctx.stroke();
    rect(ctx, fx - 0.25, floor + 0.85, fx + 0.25, floor + 0.92, `rgba(255,140,50,${flicker * 0.9})`);
    // Fuel gauge chalked on the boiler front: how full this furnace is
    rect(ctx, fx - 0.3, floor + 2.15, fx + 0.3, floor + 2.27, "rgba(0,0,0,0.5)");
    rect(ctx, fx - 0.3, floor + 2.15, fx - 0.3 + 0.6 * fuel, floor + 2.27, fuel < 0.3 ? "#c8502a" : "#c9a24f");
  });
}

function drawBoiler(ctx, time, systems) {
  const floor = FLOORS.tank;
  // Scotch boiler shell: the stokehold sees its front with three furnaces
  const painted = drawBoilerFront(ctx, time, systems);
  if (!painted) drawPlainBoilerFront(ctx, time, systems);
  // Gauge glass and pressure gauge
  if (!painted) rect(ctx, 52.3, FLOORS.tween - 1.0, 52.42, FLOORS.tween + 0.2, "#9ab0b8");
  circle(ctx, 45.8, FLOORS.tween + 0.4, 0.2, "#e6e0cc", BRASS, 0.04);
  const needle = Math.PI * 1.25 - (systems.pressure / 220) * Math.PI * 1.5;
  line(ctx, 45.8, FLOORS.tween + 0.4, 45.8 + Math.cos(needle) * 0.15, FLOORS.tween + 0.4 + Math.sin(needle) * 0.15, "#7a1c18", 0.025);
  // Main steam pipe to the engine
  if (painted) steamLine(ctx, [[46.0, FLOORS.tween + 1.3], [46.0, FLOORS.tween + 2.45], [44.0, FLOORS.tween + 2.45]]);
  else {
    line(ctx, 46.0, FLOORS.tween + 1.3, 46.0, FLOORS.tween + 2.45, "#8a8070", 0.16);
    line(ctx, 44.6, FLOORS.tween + 2.45, 46.0, FLOORS.tween + 2.45, "#8a8070", 0.16);
  }
  // Safety valve: a pipe down from the steam dome to a lever a man can reach
  const shake = systems.valveStuck ? Math.sin(time * 40) * 0.04 : 0;
  if (painted) drawBoilerFittings(ctx, time, systems, shake);
  else {
    line(ctx, 53.25, FLOORS.tween + 1.1, 53.25, floor + 1.5, "#6a6258", 0.1);
    line(ctx, 53.25, floor + 1.5, 53.75 + shake, floor + 1.15, systems.valveStuck ? "#c8502a" : BRASS, 0.07);
    circle(ctx, 53.25, floor + 1.5, 0.09, "#3a3632");
  }
  // Uptake rising through the boiler tops to the casing
  if (!painted) rect(ctx, 45.6, FLOORS.tween + 1.3, 48.2, FLOORS.main, "#2e3230");
  else drawSparks(ctx, time, systems);
}

function drawShaft(ctx, crank, bearing) {
  if (drawPaintedShaft(ctx, crank, bearing)) return;
  const y = FLOORS.tank + 0.75;
  rect(ctx, 6, y - 0.17, 34.2, y + 0.17, "#6a6e70");
  rect(ctx, 6, y + 0.08, 34.2, y + 0.13, "rgba(255,255,255,0.18)");
  // Turning marks so you can see it spin
  const offset = ((crank * 0.3) % 1.2 + 1.2) % 1.2;
  for (let x = 6 + offset; x < 34; x += 1.2) rect(ctx, x, y - 0.17, x + 0.07, y + 0.17, "rgba(0,0,0,0.3)");
  for (let bx = 9; bx < 34; bx += 4.5) {
    rect(ctx, bx - 0.3, FLOORS.tank, bx + 0.3, y - 0.17, "#3a3d40");
    rect(ctx, bx - 0.38, y - 0.25, bx + 0.38, y + 0.25, "#4a4e52");
    rect(ctx, bx - 0.38, y + 0.2, bx + 0.38, y + 0.27, "#2a2c2e");
  }
  if (bearing.state !== "ok") {
    // The bearing at x≈18 glowing and smoking
    const glow = bearing.state === "seized" ? 0.9 : 0.5 + Math.min(0.4, (150 - bearing.timer) / 300);
    rect(ctx, 17.62, y - 0.25, 18.38, y + 0.25, `rgba(255,${90 + (1 - glow) * 80},40,${glow})`);
  }
}

// ───────────────────────────── structure ─────────────────────────────
function drawStructure(ctx, state, visible) {
  // Deck slabs
  for (const room of ROOMS) {
    if (room.x1 < visible.x0 - 2 || room.x0 > visible.x1 + 2) continue;
    const grating = room.kind === "engine-upper" || room.kind === "boiler-top";
    if (drawDeck(ctx, room)) {
      // Painted in detail
    } else if (grating) {
      rect(ctx, room.x0, room.y - 0.08, room.x1, room.y, "#4a4c4a");
      for (let x = room.x0; x < room.x1; x += 0.18) rect(ctx, x, room.y - 0.2, x + 0.05, room.y - 0.08, "#3a3c3a");
      rect(ctx, room.x0, room.y + 0.95, room.x1, room.y + 1.0, "#8a8a80");
      for (let x = room.x0 + 0.5; x < room.x1; x += 1.6) rect(ctx, x, room.y, x + 0.04, room.y + 1.0, "#8a8a80");
    } else {
      rect(ctx, room.x0, room.y - 0.22, room.x1, room.y, "#2a2b2c");
      rect(ctx, room.x0, room.y - 0.04, room.x1, room.y, room.open ? "#9a7a52" : "#3d3a36");
    }
    // Deckhead/roof over enclosed rooms that are topped by open deck or nothing
    if (!room.open) {
      const over = ROOMS.filter((other) => other.y === room.ceil && other.x0 < room.x1 && other.x1 > room.x0);
      const above = over.length > 0;
      // The captain's cabin reaches out from under the bridge
      const from = Math.min(...over.map((other) => other.x0));
      if (above && from > room.x0) drawRoof(ctx, { ...room, x1: from - 0.18 });
      if (!above && !drawRoof(ctx, room)) {
        rect(ctx, room.x0 - 0.1, room.ceil, room.x1 + 0.1, room.ceil + 0.18, "#2a2b2c");
        rect(ctx, room.x0 - 0.1, room.ceil + 0.14, room.x1 + 0.1, room.ceil + 0.2, "#d8d2c0");
      }
    }
  }
  // Bulkheads: every room end that is not shared through a door
  for (const room of ROOMS) {
    if (room.x1 < visible.x0 - 2 || room.x0 > visible.x1 + 2) continue;
    for (const [x, side] of [[room.x0, -1], [room.x1, 1]]) {
      const neighbour = ROOMS.find((other) => other !== room && other.floor === room.floor && Math.abs((side < 0 ? other.x1 : other.x0) - x) < 0.01);
      const door = DOORS.find((entry) => entry.floor === room.floor && Math.abs(entry.x - x) < 0.01);
      if (room.open && (!neighbour || neighbour.open)) continue;
      if (side > 0 && neighbour && !neighbour.open && !room.open) {
        // Shared bulkhead: draw once from the left room
        drawBulkhead(ctx, x, room.y, Math.max(room.ceil, neighbour.ceil), door, !state.systems.wtDoorOpen);
      } else if (!room.open) {
        drawBulkhead(ctx, x, room.y, room.ceil, door && neighbour ? door : null, !state.systems.wtDoorOpen);
      }
    }
  }
  drawHullShell(ctx);
}

function drawBulkhead(ctx, x, y0, y1, door, shut) {
  if (drawBulkheadPainted(ctx, x, y0, y1, door, shut)) return;
  const w = 0.16;
  if (!door) {
    rect(ctx, x - w / 2, y0 - 0.2, x + w / 2, y1, "#2c2d2f");
    rect(ctx, x - w / 2, y0 - 0.2, x - w / 2 + 0.03, y1, "rgba(255,255,255,0.08)");
    return;
  }
  const top = y0 + (door.watertight ? 1.75 : 1.95);
  rect(ctx, x - w / 2, top, x + w / 2, y1, "#2c2d2f");
  // Door frame and the open door leaf seen edge-on
  rect(ctx, x - 0.13, top - 0.06, x + 0.13, top + 0.04, door.watertight ? "#4a4e52" : "#5a4430");
  rect(ctx, x - 0.13, y0, x - 0.08, top, door.watertight ? "#4a4e52" : "#5a4430");
  rect(ctx, x + 0.08, y0, x + 0.13, top, door.watertight ? "#4a4e52" : "#5a4430");
  if (door.watertight) {
    // Sliding watertight door hangs open above the frame
    rect(ctx, x - 0.12, top + 0.05, x + 0.12, top + 0.6, "#5a5e60");
    for (let d = 0; d < 3; d += 1) circle(ctx, x, top + 0.15 + d * 0.15, 0.03, "#2a2c2e");
  }
  rect(ctx, x - 0.13, y0, x + 0.13, y0 + 0.12, door.watertight ? "#4a4e52" : "#5a4430");
}

function drawConnector(ctx, connector) {
  const { bottom, top } = connector;
  if (connector.kind === "ladder") {
    for (const dx of [-0.22, 0.22]) line(ctx, bottom.x + dx, bottom.y, top.x + dx, top.y + 1.0, "#6a6c6e", 0.05);
    for (let y = bottom.y + 0.28; y < top.y + 0.9; y += 0.3) line(ctx, bottom.x - 0.22, y, bottom.x + 0.22, y, "#7a7c7e", 0.035);
    // Opening in the deck above
    rect(ctx, top.x - 0.35, top.y - 0.22, top.x + 0.35, top.y, "rgba(0,0,0,0.75)");
  } else {
    const dx = top.x - bottom.x;
    const dy = top.y - bottom.y;
    const steps = Math.round(dy / 0.22);
    line(ctx, bottom.x, bottom.y, top.x, top.y, "#4a4038", 0.08);
    for (let s = 1; s <= steps; s += 1) {
      const u = s / steps;
      const x = bottom.x + dx * u;
      const y = bottom.y + dy * u;
      rect(ctx, x - Math.sign(dx) * 0.22, y - 0.04, x + 0.0001, y, "#6a6058");
    }
    // Handrail
    line(ctx, bottom.x, bottom.y + 0.95, top.x, top.y + 0.95, "#8a7a5a", 0.04);
    line(ctx, bottom.x, bottom.y, bottom.x, bottom.y + 0.95, "#8a7a5a", 0.03);
    line(ctx, top.x, top.y, top.x, top.y + 0.95, "#8a7a5a", 0.03);
    rect(ctx, Math.min(top.x, top.x - Math.sign(dx) * 1.2), top.y - 0.22, Math.max(top.x, top.x - Math.sign(dx) * 1.2), top.y, "rgba(0,0,0,0.7)");
  }
}

// ───────────────────────────── deck fittings ─────────────────────────────
function drawDeckFittings(ctx, textures, conditions, time, visible, state) {
  // Far-side bulwarks along the well decks, with freeing ports
  for (const [x0, x1] of [[12, 34], [62, 84]]) {
    if (drawBulwark(ctx, x0, x1)) continue;
    rect(ctx, x0, FLOORS.main, x1, FLOORS.main + 1.05, "#1e2022");
    rect(ctx, x0, FLOORS.main + 1.0, x1, FLOORS.main + 1.12, "#5a4a38");
    for (let x = x0 + 1; x < x1; x += 2.6) rect(ctx, x, FLOORS.main + 0.04, x + 0.8, FLOORS.main + 0.3, "#0e1012");
    for (let x = x0 + 0.6; x < x1; x += 1.2) rect(ctx, x, FLOORS.main + 0.1, x + 0.05, FLOORS.main + 1.0, "rgba(0,0,0,0.3)");
  }
  // Hatches with tarpaulins, battens and wedges
  for (const hatch of HATCHES) {
    if (paintedHatch(ctx, hatch)) continue;
    const y = FLOORS.main;
    rect(ctx, hatch.x0, y, hatch.x1, y + 0.75, "#2a2c2e");
    ctx.fillStyle = textures.tarp.pattern;
    ctx.beginPath();
    ctx.moveTo(hatch.x0 - 0.05, y + 0.6);
    ctx.lineTo(hatch.x0 + 0.2, y + 0.9);
    ctx.lineTo(hatch.x1 - 0.2, y + 0.9);
    ctx.lineTo(hatch.x1 + 0.05, y + 0.6);
    ctx.closePath();
    ctx.fill();
    rect(ctx, hatch.x0, y + 0.5, hatch.x1, y + 0.58, "#4a4a48");
    for (let x = hatch.x0 + 0.3; x < hatch.x1; x += 0.9) rect(ctx, x, y + 0.45, x + 0.12, y + 0.62, "#5a4a32");
  }
  for (const mx of [24, 74]) paintedWinch(ctx, mx);
  paintedHandPump(ctx, STATIONS.handpump.x);
  // Rails on the open decks
  for (const room of ROOMS) {
    if (!room.open || room.x1 < visible.x0 - 2 || room.x0 > visible.x1 + 2) continue;
    if (room.kind === "welldeck") continue;
    const y = room.y;
    if (drawRailing(ctx, room.x0, room.x1, y)) continue;
    line(ctx, room.x0, y + 1.0, room.x1, y + 1.0, "#c9c2b0", 0.05);
    line(ctx, room.x0, y + 0.5, room.x1, y + 0.5, "#8a847a", 0.03);
    for (let x = room.x0 + 0.1; x <= room.x1; x += 1.3) line(ctx, x, y, x, y + 1.02, "#a8a294", 0.05);
  }
  // Boat deck: lifeboats in their davits
  drawLifeboat(ctx, 34.0, 39.6, FLOORS.upper + 0.55, time, conditions);
  drawLifeboat(ctx, 57.2, 62.6, FLOORS.upper + 0.55, time, conditions);
  // Ventilator cowls
  for (const [vx, vy, h] of [[44.4, FLOORS.upper, 1.9], [49.6, FLOORS.upper, 1.6], [22.4, FLOORS.main, 1.6], [72.2, FLOORS.main, 1.6], [86.6, FLOORS.upper, 1.2]]) {
    if (paintedVentilator(ctx, vx, vy, h)) continue;
    rect(ctx, vx - 0.18, vy, vx + 0.18, vy + h, "#c9c2b0");
    ctx.beginPath();
    ctx.ellipse(vx + 0.2, vy + h + 0.1, 0.35, 0.42, -0.3, 0, TAU);
    ctx.fillStyle = "#c9c2b0";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(vx + 0.34, vy + h + 0.12, 0.2, 0.3, -0.3, 0, TAU);
    ctx.fillStyle = "#7a1c18";
    ctx.fill();
  }
  // Forecastle: windlass, bell, bitts, and the anchor in its hawse
  const fy = FLOORS.upper;
  if (!paintedForecastle(ctx)) {
    rect(ctx, 87.6, fy, 89.4, fy + 0.35, "#2a2c2e");
    circle(ctx, 88.5, fy + 0.75, 0.42, "#3a3d40", "#202224", 0.06);
    circle(ctx, 88.5, fy + 0.75, 0.15, "#6a6e70");
    line(ctx, 88.9, fy + 0.6, 94.5, fy + 0.05, "#3a2a20", 0.09);
    line(ctx, 91.7, fy, 91.7, fy + 1.4, "#3a3a38", 0.08);
    line(ctx, 92.3, fy, 92.3, fy + 1.4, "#3a3a38", 0.08);
    rect(ctx, 91.6, fy + 1.4, 92.4, fy + 1.5, "#3a3a38");
  }
  const ringing = state.story?.active.some((ev) => ev.type === "bell");
  const bellSwing = Math.sin(time * 1.4) * 0.05 * conditions.weather.waves + (ringing ? Math.sin(time * 0.9 * Math.PI) * 0.5 : 0);
  drawShipsBell(ctx, bellSwing);
  // Forward of the fo'c'sle bulkhead, so it does not hang in the middle of the room
  if (!paintedAnchor(ctx, 95.62, 3.7)) drawAnchor(ctx, 95.62, 3.7);
  for (const bx of [3.5, 9.5, 85.2, 90.6]) {
    if (paintedBollards(ctx, bx)) continue;
    const by = FLOORS.upper;
    rect(ctx, bx - 0.25, by, bx - 0.05, by + 0.5, "#2a2c2e");
    rect(ctx, bx + 0.05, by, bx + 0.25, by + 0.5, "#2a2c2e");
  }
  // Bridge: monkey island rail, standard compass, sidelight
  const railed = drawRailing(ctx, 52, 60, BRIDGE_ROOF + 0.18);
  if (!railed) line(ctx, 52, BRIDGE_ROOF + 0.9, 60, BRIDGE_ROOF + 0.9, "#c9c2b0", 0.05);
  for (let x = railed ? 61 : 52.1; x <= 60; x += 1.3) line(ctx, x, BRIDGE_ROOF + 0.1, x, BRIDGE_ROOF + 0.92, "#a8a294", 0.05);
  if (!paintedBridgeTop(ctx)) {
    rect(ctx, 56.3, BRIDGE_ROOF + 0.1, 56.6, BRIDGE_ROOF + 1.0, DARKWOOD);
    ctx.beginPath();
    ctx.ellipse(56.45, BRIDGE_ROOF + 1.1, 0.22, 0.14, 0, 0, Math.PI);
    ctx.fillStyle = BRASS;
    ctx.fill();
  }
  if (paintedLights(ctx)) return;
  rect(ctx, 60.0, 8.85, 60.5, 9.35, "#1a1c1e");
  rect(ctx, 60.12, 8.95, 60.38, 9.25, "#2a8a4a");
  // Steaming light box on the poop: stern light
  rect(ctx, 0.9, FLOORS.upper + 1.05, 1.25, FLOORS.upper + 1.35, "#1a1c1e");
  rect(ctx, 0.95, FLOORS.upper + 1.1, 1.2, FLOORS.upper + 1.3, "#efe8cc");
}

function drawLifeboat(ctx, x0, x1, y, time, conditions) {
  if (paintedLifeboat(ctx, x0, x1, y)) return;
  // Davits
  for (const dx of [x0 + 0.3, x1 - 0.3]) {
    ctx.beginPath();
    ctx.moveTo(dx, FLOORS.upper);
    ctx.quadraticCurveTo(dx, y + 2.2, dx + (dx < (x0 + x1) / 2 ? -0.5 : 0.5), y + 2.0);
    ctx.strokeStyle = "#c9c2b0";
    ctx.lineWidth = 0.12;
    ctx.stroke();
    line(ctx, dx + (dx < (x0 + x1) / 2 ? -0.5 : 0.5), y + 2.0, dx + (dx < (x0 + x1) / 2 ? -0.3 : 0.3), y + 0.9, "#6a6050", 0.025);
  }
  rect(ctx, x0 + 0.8, FLOORS.upper, x0 + 1.0, y, "#3a3a38");
  rect(ctx, x1 - 1.0, FLOORS.upper, x1 - 0.8, y, "#3a3a38");
  ctx.beginPath();
  ctx.moveTo(x0, y + 0.95);
  ctx.lineTo(x1, y + 0.95);
  ctx.quadraticCurveTo(x1 - 0.2, y + 0.1, x1 - 1.2, y);
  ctx.lineTo(x0 + 1.2, y);
  ctx.quadraticCurveTo(x0 + 0.2, y + 0.1, x0, y + 0.95);
  ctx.closePath();
  ctx.fillStyle = "#d8d4c8";
  ctx.fill();
  rect(ctx, x0 + 0.1, y + 0.82, x1 - 0.1, y + 0.95, "#8a7a5a");
  // Canvas cover
  ctx.beginPath();
  ctx.moveTo(x0 + 0.2, y + 0.95);
  ctx.quadraticCurveTo((x0 + x1) / 2, y + 1.35, x1 - 0.2, y + 0.95);
  ctx.closePath();
  ctx.fillStyle = "#6a6a52";
  ctx.fill();
}

function drawAnchor(ctx, x, y) {
  line(ctx, x, y, x, y - 1.3, "#4c5054", 0.14);
  ctx.beginPath();
  ctx.arc(x, y - 1.0, 0.5, Math.PI * 0.15, Math.PI * 0.85, true);
  ctx.strokeStyle = "#4c5054";
  ctx.lineWidth = 0.14;
  ctx.stroke();
  line(ctx, x - 0.35, y - 0.15, x + 0.35, y - 0.15, "#4c5054", 0.1);
  circle(ctx, x, y + 0.1, 0.32, "#151617");
}

function drawLamps(ctx, state, conditions, time, visible) {
  const swing = state.ship.pitch * 0.8;
  for (const lamp of LAMPS) {
    if (lamp.x < visible.x0 - 2 || lamp.x > visible.x1 + 2) continue;
    if (lamp.deck) {
      if (paintedMastLamp(ctx, lamp.x + 0.3, lamp.y)) continue;
      rect(ctx, lamp.x + 0.3, lamp.y - 0.05, lamp.x + 0.6, lamp.y + 0.35, "#1a1c1e");
      rect(ctx, lamp.x + 0.36, lamp.y + 0.02, lamp.x + 0.54, lamp.y + 0.28, "#f6ecd0");
      continue;
    }
    const room = ROOMS.find((entry) => entry.id === lamp.room);
    const top = room.ceil;
    const angle = swing + Math.sin(time * 0.9 + lamp.x) * 0.02;
    const bx = lamp.x - Math.sin(angle) * 0.3;
    line(ctx, lamp.x, top, bx, top - 0.3, IRON, 0.025);
    lamp.drawX = bx;
    lamp.drawY = top - 0.42;
    if (paintedShade(ctx, bx, top, lamp.warm, !state.systems.lampsOut?.[lamp.id])) continue;
    // Cage lamp / shade
    ctx.beginPath();
    ctx.moveTo(bx - 0.16, top - 0.38);
    ctx.lineTo(bx + 0.16, top - 0.38);
    ctx.lineTo(bx + 0.06, top - 0.28);
    ctx.lineTo(bx - 0.06, top - 0.28);
    ctx.closePath();
    ctx.fillStyle = lamp.warm ? "#3a5a40" : "#4a4c4a";
    ctx.fill();
    circle(ctx, bx, top - 0.42, 0.07, state.systems.lampsOut?.[lamp.id] ? "#4a4740" : "#fff2d0");
  }
}

// ───────────────────────────── sea ─────────────────────────────
// Waterline inside the cutaway: a faint line so you can read how deep she sits. It lies on
// the plating, behind everybody aboard.
function drawWaterline(ctx, view, state, conditions) {
  const wave = rogueWave(state);
  ctx.save();
  ctx.setTransform(view.shipMatrix);
  hullPath(ctx);
  ctx.clip();
  ctx.setTransform(view.worldMatrix);
  ctx.beginPath();
  const x1 = view.worldBounds.x1 + 1;
  for (let x = view.worldBounds.x0 - 1; x <= x1; x += 0.5) ctx.lineTo(x, seaHeight(x, state.seconds, conditions.weather.waves) + rogueHump(wave, x));
  ctx.strokeStyle = "rgba(160,200,210,0.16)";
  ctx.lineWidth = 0.04;
  ctx.setLineDash([0.4, 0.3]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawSea(ctx, view, state, conditions, fx) {
  const { weather, sky } = conditions;
  const t = state.seconds;
  ctx.setTransform(view.worldMatrix);
  const x0 = view.worldBounds.x0 - 8;
  const x1 = view.worldBounds.x1 + 8;
  const step = Math.max(0.25, (x1 - x0) / 220);
  const wave = rogueWave(state);
  const seaAt = (x) => seaHeight(x, t, weather.waves) + rogueHump(wave, x);
  const surface = [];
  for (let x = x0; x <= x1 + step; x += step) surface.push([x, seaAt(x)]);

  // Everything outside the hull is under water below the surface; the hull's inside stays dry.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x0 - 10, -200, x1 - x0 + 20, 400);
  ctx.setTransform(view.shipMatrix);
  HULL_OUTLINE.forEach(([hx, hy], index) => (index ? ctx.lineTo(hx, hy) : ctx.moveTo(hx, hy)));
  ctx.closePath();
  ctx.setTransform(view.worldMatrix);
  ctx.clip("evenodd");

  ctx.beginPath();
  ctx.moveTo(surface[0][0], surface[0][1]);
  for (const [x, y] of surface) ctx.lineTo(x, y);
  ctx.lineTo(x1 + step, -120);
  ctx.lineTo(x0, -120);
  ctx.closePath();
  const water = ctx.createLinearGradient(0, 1.5, 0, -40);
  const nearTone = sky.horizon.map((v, i) => v * 0.18 + [14, 40, 50][i]);
  water.addColorStop(0, `rgba(${nearTone.map(Math.round).join(",")},0.96)`);
  water.addColorStop(0.18, "rgba(10,30,38,0.97)");
  water.addColorStop(1, "rgba(1,4,7,1)");
  ctx.fillStyle = water;
  ctx.fill();
  drawPlankton(ctx, view, state);
  drawShadowBelow(ctx, state);
  drawPasserBelow(ctx, state);
  ctx.setTransform(view.shipMatrix);
  drawLightsBelow(ctx, state);
  drawLeakPassers(ctx, state);
  ctx.setTransform(view.worldMatrix);
  drawRogueCrest(ctx, wave, seaAt, t);

  // Foam along the crest and streaks blown off it
  ctx.beginPath();
  ctx.moveTo(surface[0][0], surface[0][1]);
  for (const [x, y] of surface) ctx.lineTo(x, y);
  ctx.strokeStyle = `rgba(220,230,235,${0.25 + weather.wind * 0.012})`;
  ctx.lineWidth = 0.07;
  ctx.stroke();
  const foamCount = Math.round(weather.wind * 2.5);
  for (let i = 0; i < foamCount; i += 1) {
    const span = x1 - x0;
    const fxp = x0 + ((hash(91, i) * span + t * (SHIP_SPEED + 2 + hash(92, i) * 3)) % span);
    const fy = seaHeight(fxp, t, weather.waves) - hash(93, i) * 0.35;
    rect(ctx, fxp, fy - 0.03, fxp + 0.3 + hash(94, i) * 1.2, fy, `rgba(220,230,235,${0.12 + hash(95, i) * 0.2})`);
  }
  ctx.restore();

  // Spray
  for (const drop of fx.spray) {
    circle(ctx, drop.x, drop.y, drop.r, `rgba(225,235,240,${Math.max(0, drop.life) * 0.55})`);
  }
}

function drawRain(ctx, view, conditions, time) {
  const rain = conditions.weather.rain;
  if (rain < 0.02) return;
  ctx.save();
  // Clip rain away from enclosed rooms, one deck at a time: the decks overlap a little, and
  // overlapping boxes in one even-odd clip would cancel and let it rain along the floors
  const keepOut = (path) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.beginPath();
    ctx.rect(0, 0, view.width, view.height);
    ctx.setTransform(view.shipMatrix);
    path();
    ctx.clip("evenodd");
  };
  const dry = ROOMS.filter((room) => !(room.open && !room.sheltered) && room.y >= FLOORS.main - 0.1);
  for (const y of new Set(dry.map((room) => room.y))) {
    keepOut(() => {
      for (const room of dry) if (room.y === y) ctx.rect(room.x0, room.y - 0.25, room.x1 - room.x0, room.ceil - room.y + 0.45);
    });
  }
  keepOut(() => hullBelowMainPath(ctx));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const count = Math.round(rain * 520 * (view.width * view.height) / (1280 * 720));
  const slant = Math.min(0.9, conditions.weather.wind * 0.035);
  const length = view.ppm * 0.9;
  ctx.strokeStyle = `rgba(190,205,220,${0.22 + rain * 0.18})`;
  ctx.lineWidth = Math.max(1, view.ppm * 0.02);
  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    const speed = 1.6 + hash(41, i) * 0.6;
    const x = (hash(42, i) * (view.width + 400) - time * view.ppm * slant * 9 * speed) % (view.width + 400);
    const y = (hash(43, i) * (view.height + 200) + time * view.ppm * 9 * speed) % (view.height + 200) - 100;
    const px = x < 0 ? x + view.width + 400 : x;
    ctx.moveTo(px - 200, y);
    ctx.lineTo(px - 200 - slant * length, y + length);
  }
  ctx.stroke();
  ctx.restore();
}

function hullBelowMainPath(ctx) {
  // The hull body below the main deck (holds, machinery) is dry inside
  ctx.moveTo(0.2, FLOORS.main - 0.2);
  HULL_OUTLINE.slice(1, -1).forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(96.4, FLOORS.main - 0.2);
  ctx.closePath();
}

// ───────────────────────────── mask ─────────────────────────────
function drawMask(mask, view, state, conditions, fx) {
  const ctx = mask.ctx;
  ctx.setTransform(view.maskShipMatrix);
  // Indoors: no sky light
  ctx.fillStyle = "rgb(0,0,0)";
  for (const room of ROOMS) {
    if (room.open && !room.sheltered) continue;
    ctx.fillRect(room.x0 - 0.08, room.y - 0.22, room.x1 - room.x0 + 0.16, room.ceil - room.y + 0.22);
  }
  ctx.beginPath();
  hullBelowMainPath(ctx);
  ctx.fill();

  // Emissive: lamp bulbs, firelight, valves, nav lights, porthole glass
  ctx.globalCompositeOperation = "lighter";
  const time = state.seconds;
  drawDamageMask(ctx, state, time, view.shipBounds);
  drawLightsBelow(ctx, state, true);
  ctx.save();
  ctx.setTransform(new DOMMatrix().scaleSelf(mask.canvas.width / view.width, mask.canvas.width / view.width).multiply(view.worldMatrix));
  drawPlankton(ctx, view, state, true);
  drawShadowBelow(ctx, state, true);
  drawPasserBelow(ctx, state, true);
  const wave = rogueWave(state);
  if (wave) drawRogueCrest(ctx, wave, (x) => seaHeight(x, time, conditions.weather.waves) + rogueHump(wave, x), time, true);
  ctx.restore();
  ctx.fillStyle = "rgb(0,255,0)";
  for (const lamp of LAMPS) {
    if (!fx.lampOn(lamp)) continue;
    if (lamp.deck) ctx.fillRect(lamp.x + 0.36, lamp.y + 0.02, 0.18, 0.26);
    else if (lamp.drawX !== undefined) {
      ctx.beginPath();
      ctx.arc(lamp.drawX, lamp.drawY, 0.09, 0, TAU);
      ctx.fill();
    }
  }
  if (!drawStokeholdMask(ctx, time, state.systems)) for (const fxp of [46.6, 49.0, 51.4]) {
    ctx.fillRect(fxp - 0.27, FLOORS.tank + 0.83, 0.54, 0.11);
    ctx.beginPath();
    ctx.arc(fxp, FLOORS.tank + 1.4, 0.47, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineWidth = 0.08;
    ctx.strokeStyle = "rgb(0,255,0)";
    ctx.stroke();
  }
  drawSounder(ctx, state, true);
  ctx.fillStyle = "rgb(0,255,0)";
  ctx.fillRect(40.9, FLOORS.main + 0.25, 0.5, 0.07); // galley fire
  for (let v = 0; v < 3; v += 1) ctx.fillRect(41.85 + v * 0.22, FLOORS.upper + 1.85, 0.12, 0.25); // valves
  ctx.fillRect(60.12, 8.95, 0.26, 0.3); // starboard light
  ctx.fillRect(0.95, FLOORS.upper + 1.1, 0.25, 0.2); // stern light
  // Glass shows the outside; let it read as unlit sky.
  ctx.fillStyle = "rgb(0,180,0)";
  for (const [roomId, xs] of Object.entries(PORTHOLES)) {
    const room = ROOMS.find((entry) => entry.id === roomId);
    for (const x of xs) {
      ctx.beginPath();
      ctx.arc(x, room.y + 1.55, 0.18, 0, TAU);
      ctx.fill();
    }
  }
  for (const [roomId, xs] of Object.entries(WINDOWS)) {
    const room = ROOMS.find((entry) => entry.id === roomId);
    for (const x of xs) ctx.fillRect(x - 0.37, room.y + 1.13, 0.74, 0.94);
  }
  shadePeople(mask, state, time, fx);
  drawBoarders(ctx, state, time, true, boarderFx(state, conditions, fx));
  // Lanterns' globes
  ctx.fillStyle = "rgb(0,255,0)";
  for (const lantern of state.lanterns) if (!lantern.fallen) ctx.fillRect(lantern.x + 0.08, lantern.y + 1.32, 0.2, 0.2);
  for (const player of fx.players) {
    if (!player.carrying || player.lanternWorld === undefined) continue;
    ctx.fillRect(player.lanternWorld.x - 0.09, player.lanternWorld.y - 0.1, 0.18, 0.2);
  }
  ctx.globalCompositeOperation = "source-over";
}

// ───────────────────────────── damage ─────────────────────────────
function drawTimberStack(ctx, x, y, count) {
  // Baulks of shoring timber, one per repair left
  if (paintedTimber(ctx, x, y, count)) return;
  for (let i = 0; i < count; i += 1) {
    const row = Math.floor(i / 3);
    const col = i % 3;
    rect(ctx, x - 0.9 + col * 0.04, y + row * 0.16, x + 0.9 - col * 0.04, y + row * 0.16 + 0.14, i % 2 ? "#8a6a3a" : "#9a7a46");
    rect(ctx, x - 0.9, y + row * 0.16 + 0.12, x + 0.9, y + row * 0.16 + 0.14, "rgba(0,0,0,0.3)");
  }
}

function drawBreaches(ctx, state, time, visible) {
  for (const breach of state.systems.breaches) {
    if (breach.x < visible.x0 - 3 || breach.x > visible.x1 + 3) continue;
    const big = breach.kind !== "rivets";
    const hx = breach.x;
    const hy = breach.y + (big ? 0.55 : 0.4);
    // Torn plating on the far side of the hull
    if (!paintedHole(ctx, breach, hx, hy, big)) {
      ctx.beginPath();
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * TAU;
        const r = (big ? 0.42 : 0.18) * (0.7 + hash(breach.id, i) * 0.6);
        ctx.lineTo(hx + Math.cos(a) * r * 1.3, hy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = "#050809";
      ctx.fill();
      ctx.strokeStyle = "#6a3a24";
      ctx.lineWidth = 0.05;
      ctx.stroke();
    }
    // Jets of sea water, thinner as the shoring goes in
    const flow = (1 - breach.patch * 0.85) * (big ? 1 : 0.45);
    ctx.lineCap = "round";
    for (let j = 0; j < (big ? 7 : 4); j += 1) {
      const dir = j % 2 ? 1 : -1;
      const reach = (0.6 + hash(breach.id + 9, j) * 1.4) * flow;
      const lift = (0.2 + hash(breach.id + 5, j) * 0.5) * flow;
      drawJet(ctx, [[hx, hy], [hx + dir * reach * 0.5, hy + lift], [hx + dir * reach, breach.y]], flow, time, j);
    }
    // Spray at the floor
    for (let k = 0; k < 8 * flow; k += 1) {
      const sx = hx + (hash(breach.id, k + Math.floor(time * 8)) - 0.5) * 2.4 * flow;
      circle(ctx, sx, breach.y + 0.05 + hash(breach.id + 2, k + Math.floor(time * 8)) * 0.3, 0.03, "rgba(220,235,240,0.5)");
    }
    // Shoring: planks over the hole, then a strut down to the deck
    if (breach.patch > 0 && !paintedShoring(ctx, hx, hy, breach.y, breach.patch)) {
      const p = breach.patch;
      if (p > 0.15) rect(ctx, hx - 0.55, hy - 0.08, hx + 0.55, hy + 0.08, "#8a6a3a");
      if (p > 0.4) rect(ctx, hx - 0.08, hy - 0.5, hx + 0.08, hy + 0.5, "#9a7a46");
      if (p > 0.7) line(ctx, hx, hy, hx + 0.9, breach.y, "#7a5a30", 0.12);
    }
  }
}

function drawHatchDamage(ctx, state, conditions, time) {
  const wind = conditions.weather.wind;
  for (const hatch of HATCHES) {
    const integrity = state.systems.hatches[hatch.id];
    if (integrity > 0.8) continue;
    const y = FLOORS.main + 0.9;
    const torn = (1 - integrity) * (hatch.x1 - hatch.x0) * 0.8;
    if (integrity < 0.7) {
      // Open gap where the tarpaulin has gone
      paintedTornHatch(ctx, hatch.x1 - 0.2 - torn, hatch.x1 - 0.2, y + 0.01);
    }
    // The loose end flogging in the wind
    const flap = Math.sin(time * (6 + wind * 0.3)) * 0.4 + Math.sin(time * 13.1) * 0.15;
    const ex = hatch.x1 - 0.2 - torn;
    drawTarpaulin(ctx, ex, y, torn * 0.2, flap);
    // Loose battens
    for (let b = 0; b < 3 * (1 - integrity); b += 1) {
      const bx = hatch.x0 + 0.5 + b * 1.4;
      if (paintedBatten(ctx, bx, FLOORS.main + 0.05, 0.2 + b * 0.4, b)) continue;
      ctx.save();
      ctx.translate(bx, FLOORS.main + 0.05);
      ctx.rotate(0.2 + b * 0.4);
      rect(ctx, -0.35, 0, 0.35, 0.07, "#8a6a42");
      ctx.restore();
    }
  }
}

// Tongues of flame: a deep red skin, an orange body and a yellow heart, each one twisting as
// it climbs, with scraps tearing off the top. The colours are kept dark, because the fire's
// own light falls on them too and would wash anything paler out to white.
const FLAME = [[1, "150,30,5", 0.8], [0.68, "216,84,10", 0.85], [0.36, "250,176,66", 0.9]];
function drawFlames(ctx, { count, seed, seat, spread, intensity, room, height, time, mask }) {
  const y = room.y;
  const tongues = [];
  for (let i = 0; i < count; i += 1) {
    const offset = (hash(seed, i) - 0.5) * spread;
    const x = Math.max(room.x0 + 0.2, Math.min(room.x1 - 0.2, seat + offset)) + Math.sin(time * 2.3 + i * 1.9) * 0.05;
    const near = 1 - Math.abs(offset) / (spread * 0.5 + 0.01);
    const lick = 0.55 + 0.45 * Math.sin(time * (7 + hash(seed, i + 40) * 6) + i * 2.3) * Math.sin(time * 3.1 + i);
    const h = Math.min(height - 0.15, (0.35 + intensity * 1.9 * (0.4 + near * 0.6)) * (0.35 + hash(seed, i + 80) * 0.8) * (0.7 + lick * 0.45));
    tongues.push({ x, h, w: 0.09 + hash(seed, i + 120) * 0.12 + intensity * 0.07, i });
  }
  const tongue = ({ x, h, w, i }, k) => {
    const [H, W] = [h * (0.35 + k * 0.65), w * (0.3 + k * 0.7)];
    const sway = (at) => Math.sin(time * 5.2 + i * 1.7 - at * 3.4) * 0.13 * h * at;
    ctx.beginPath();
    ctx.moveTo(x - W * 0.7, y);
    ctx.bezierCurveTo(x - W * 1.5, y + H * 0.22, x - W * 0.9 + sway(0.4), y + H * 0.42, x - W * 0.35 + sway(0.65), y + H * 0.66);
    ctx.quadraticCurveTo(x - W * 0.1 + sway(0.85), y + H * 0.84, x + sway(1), y + H);
    ctx.quadraticCurveTo(x + W * 0.45 + sway(0.8), y + H * 0.76, x + W * 0.55 + sway(0.6), y + H * 0.56);
    ctx.bezierCurveTo(x + W * 0.7 + sway(0.4), y + H * 0.4, x + W * 1.5, y + H * 0.2, x + W * 0.7, y);
    ctx.closePath();
  };
  if (mask) {
    ctx.fillStyle = "rgb(0,34,0)";
    for (const t of tongues) {
      tongue(t, 0.8);
      ctx.fill();
    }
    return;
  }
  for (const [k, rgb, alpha] of FLAME) {
    for (const t of tongues) {
      const top = t.h * (0.35 + k * 0.65);
      const g = ctx.createLinearGradient(0, y, 0, y + top);
      g.addColorStop(0, `rgba(${rgb},${alpha})`);
      g.addColorStop(0.55, `rgba(${rgb},${alpha * 0.75})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      tongue(t, k);
      ctx.fill();
    }
  }
  for (const { x, h, w, i } of tongues) {
    const life = (time * (0.9 + hash(seed, i + 160) * 0.6) + hash(seed, i + 170)) % 1;
    if (h * (1 + life * 0.5) > height - 0.2) continue;
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(time * 4 + i) * 0.1, y + h * (0.9 + life * 0.55), w * 0.22 * (1 - life), w * 0.6 * (1 - life), Math.sin(time * 3 + i) * 0.4, 0, TAU);
    ctx.fillStyle = `rgba(216,84,10,${0.7 * (1 - life)})`;
    ctx.fill();
  }
}

function drawFires(ctx, state, time, visible, mask) {
  for (const [roomId, intensity] of Object.entries(state.systems.fires)) {
    const room = ROOMS.find((r) => r.id === roomId);
    if (!room || room.x1 < visible.x0 - 2 || room.x0 > visible.x1 + 2) continue;
    const height = room.ceil - room.y;
    if (!mask) {
      // Smoke banking down from the deckhead
      const depth = height * (0.25 + intensity * 0.5);
      const smoke = ctx.createLinearGradient(0, room.ceil, 0, room.ceil - depth);
      smoke.addColorStop(0, `rgba(12,10,9,${0.55 + intensity * 0.4})`);
      smoke.addColorStop(1, "rgba(12,10,9,0)");
      ctx.fillStyle = smoke;
      ctx.fillRect(room.x0, room.ceil - depth, room.x1 - room.x0, depth);
    }
    // The fire starts at one seat and spreads out from it as it grows
    const width = room.x1 - room.x0;
    const seat = room.x0 + width * (0.25 + hash(room.x0 * 7, 3) * 0.5);
    const spread = width * Math.min(1, 0.12 + intensity * 0.9);
    const count = Math.max(4, Math.round(spread * 5));
    const seed = Math.round(room.x0 * 13);
    drawFlames(ctx, { count, seed, seat, spread, intensity, room, height, time, mask });
    if (!mask) {
      // Glowing bed of burning stuff, and sparks lifting off it
      const bed = ctx.createLinearGradient(0, room.y, 0, room.y + 0.25);
      bed.addColorStop(0, "rgba(230,110,24,0.7)");
      bed.addColorStop(1, "rgba(255,90,20,0)");
      ctx.fillStyle = bed;
      ctx.fillRect(seat - spread / 2, room.y, spread, 0.25);
      for (let k = 0; k < 10 * intensity; k += 1) {
        const life = (time * 0.7 + hash(seed, k + 200)) % 1;
        const sx = seat + (hash(seed, k + 300) - 0.5) * spread + Math.sin(time * 3 + k) * 0.2;
        circle(ctx, sx, room.y + life * height * 0.9, 0.025, `rgba(255,190,90,${1 - life})`);
      }
    }
  }
}

// Water standing in the flooded compartments: level in the world, so it slops as she pitches.
function waterSurface(state, c, time) {
  const level = Math.min(c.top, waterLevel(state.systems, c));
  if (level <= c.bottom + 0.01) return null;
  const tilt = -Math.tan(state.ship.pitch);
  const mid = (c.x0 + c.x1) / 2;
  const points = [];
  for (let x = c.x0; x <= c.x1 + 0.01; x += 0.5) {
    const y = level + (x - mid) * tilt + Math.sin(x * 1.7 + time * 2.1) * 0.04 + Math.sin(x * 0.6 - time * 1.3) * 0.05 + state.ship.pitchVel * (x - mid) * 0.4;
    points.push([x, Math.max(c.bottom, Math.min(c.top, y))]);
  }
  return points;
}

function waterPath(ctx, c, points) {
  ctx.beginPath();
  ctx.moveTo(c.x0, c.bottom);
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.lineTo(c.x1, c.bottom);
  ctx.closePath();
}

function drawWater(ctx, state, time, visible) {
  ctx.save();
  ctx.beginPath();
  hullBelowMainPath(ctx);
  ctx.clip();
  for (const c of COMPARTMENTS) {
    if (c.x1 < visible.x0 - 2 || c.x0 > visible.x1 + 2) continue;
    const points = waterSurface(state, c, time);
    if (!points) continue;
    waterPath(ctx, c, points);
    ctx.fillStyle = "rgba(18, 44, 52, 0.6)";
    ctx.fill();
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = "rgba(170, 205, 210, 0.55)";
    ctx.lineWidth = 0.05;
    ctx.stroke();
    // A leak under water boils up at the surface above it
    for (const breach of state.systems.breaches) {
      if (breach.comp !== c.id) continue;
      const surface = points[Math.max(0, Math.min(points.length - 1, Math.round((breach.x - c.x0) / 0.5)))][1];
      if (surface < breach.y + 0.6) continue;
      const strength = (1 - breach.patch * 0.85) * (breach.kind !== "rivets" ? 1 : 0.5);
      for (let k = 0; k < 14 * strength; k += 1) {
        const life = (time * 1.3 + hash(breach.id, k)) % 1;
        const bx = breach.x + (hash(breach.id + 1, k) - 0.5) * 1.6 * strength;
        const by = breach.y + 0.5 + life * (surface - breach.y - 0.5);
        circle(ctx, bx + Math.sin(time * 4 + k) * 0.05, by, 0.03 + life * 0.04, `rgba(200,225,230,${0.25 + life * 0.3})`);
      }
      ctx.beginPath();
      ctx.ellipse(breach.x, surface + 0.03, 0.5 + strength * 0.6, 0.06 + Math.sin(time * 6) * 0.02, 0, 0, TAU);
      ctx.fillStyle = `rgba(210,230,235,${0.35 * strength + 0.1})`;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDamageMask(ctx, state, time, visible) {
  // Underwater tint for the flooded spaces
  ctx.save();
  ctx.beginPath();
  hullBelowMainPath(ctx);
  ctx.clip();
  ctx.fillStyle = "rgb(0,0,255)";
  for (const c of COMPARTMENTS) {
    const points = waterSurface(state, c, time);
    if (!points) continue;
    waterPath(ctx, c, points);
    ctx.fill();
  }
  ctx.restore();
  // Firelight is its own light
  ctx.fillStyle = "rgb(0,255,0)";
  drawFires(ctx, state, time, visible, true);
}

// ───────────────────────────── the night's trouble ─────────────────────────────
function drawStoryProps(ctx, state, time) {
  for (const ev of state.story?.active ?? []) {
    if (ev.type === "cargo") {
      // Oil drums careering about the well deck
      const slide = Math.sin(time * 0.57 + 0.8) * 1.1 + Math.sin(time * 1.3) * 0.2;
      for (let i = 0; i < 4; i += 1) {
        const x = ev.x + slide * (0.8 + i * 0.15) + (i - 1.5) * 0.72;
        const tumble = i === 3 ? Math.sin(time * 2) * 0.4 : 0;
        ctx.save();
        ctx.translate(x, FLOORS.main + (i === 3 ? 0.3 : 0.44));
        ctx.rotate(i === 3 ? Math.PI / 2 + tumble : 0);
        if (!paintedDrum(ctx, i)) {
          rect(ctx, -0.3, -0.44, 0.3, 0.44, i % 2 ? "#4a3a24" : "#3b3f33");
          rect(ctx, -0.3, 0.12, 0.3, 0.17, "rgba(0,0,0,0.35)");
          rect(ctx, -0.3, -0.2, 0.3, -0.15, "rgba(0,0,0,0.35)");
        }
        ctx.restore();
      }
      line(ctx, ev.x - 2.4, FLOORS.main + 0.05, ev.x + 1.6, FLOORS.main + 0.05, "rgba(190,170,120,0.35)", 0.03);
    }
    if (ev.type === "vent") {
      // Seas pouring down the open ventilator shaft
      const x = STORY_SPOTS.vent.x;
      if (!paintedVentStump(ctx, x, FLOORS.upper)) rect(ctx, x - 0.35, FLOORS.upper, x + 0.35, FLOORS.upper + 0.5, "#2a2d2e");
      for (let i = 0; i < 10; i += 1) {
        const fall = (time * 1.6 + hash(301, i)) % 1;
        const px = x + (hash(302, i) - 0.5) * 0.5;
        const py = FLOORS.upper + 0.4 - fall * (FLOORS.upper - FLOORS.tank);
        rect(ctx, px - 0.02, py - 0.5, px + 0.02, py, `rgba(170,200,210,${0.45 * (1 - fall)})`);
      }
    }
  }
}
