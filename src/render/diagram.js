// The damage-control diagram: a cutaway of the ship showing water, leaks, fires,
// hatches and where everyone is. Small in the HUD, large in the ship's report.
import { CONNECTORS, DOORS, FLOORS, HATCHES, HULL_OUTLINE, KEEL_Y, LAMPS, ROOMS, getRoom } from "../game/ship.js";
import { COMPARTMENTS, STATIONS, seaLevelAt, waterLevel } from "../game/systems.js";
import { CREW_COLOURS } from "./people.js";

const TOP = 11.2;

export function drawDiagram(canvas, state, viewerId, { detailed = false, alerts = [], target = null } = {}) {
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const s = state.systems;
  const t = performance.now() / 1000;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const pad = detailed ? 16 : 4;
  const scale = Math.min((w - pad * 2) / 97, (h - pad * 2) / (TOP - KEEL_Y + 1.2));
  const ox = (w - 97 * scale) / 2;
  const oy = pad + (TOP + 0.6) * scale;
  ctx.setTransform(dpr * scale, 0, 0, -dpr * scale, dpr * ox, dpr * oy);
  const px = 1 / scale; // one CSS pixel in metres

  // Sea outside, at her current trim
  ctx.fillStyle = "rgba(40, 70, 90, 0.35)";
  ctx.beginPath();
  ctx.moveTo(-2, seaLevelAt(s, -2));
  ctx.lineTo(99, seaLevelAt(s, 99));
  ctx.lineTo(99, KEEL_Y - 1);
  ctx.lineTo(-2, KEEL_Y - 1);
  ctx.fill();

  // Hull
  ctx.beginPath();
  HULL_OUTLINE.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = "rgba(14, 18, 22, 0.92)";
  ctx.fill();
  // Superstructure blocks
  ctx.fillStyle = "rgba(30, 34, 38, 0.95)";
  for (const room of ROOMS) {
    if (room.floor === "main" || room.floor === "upper" || room.floor === "bridge") {
      if (room.open && !room.sheltered) continue;
      ctx.fillRect(room.x0, room.y, room.x1 - room.x0, room.ceil - room.y);
    }
  }

  // Rooms with their electric light on glow faintly; a dark one stays black
  const dark = new Set(Object.keys(s.lampsOut ?? {}).map((id) => LAMPS.find((lamp) => lamp.id === id)?.room));
  for (const room of ROOMS) {
    if (room.open) continue;
    const lit = s.power && !s.blackout && !dark.has(room.id);
    ctx.fillStyle = lit ? "rgba(255, 214, 140, 0.13)" : "rgba(0, 0, 0, 0.45)";
    ctx.fillRect(room.x0, room.y, room.x1 - room.x0, room.ceil - room.y);
  }

  // Water in each compartment
  for (const c of COMPARTMENTS) {
    const level = Math.min(c.top, waterLevel(s, c));
    if (level <= c.bottom + 0.02) continue;
    const rising = s.rates[c.id] > 0.05;
    ctx.fillStyle = rising ? "rgba(70, 150, 230, 0.85)" : "rgba(60, 120, 190, 0.75)";
    ctx.fillRect(c.x0, c.bottom, c.x1 - c.x0, level - c.bottom);
  }

  // Fires
  for (const [roomId, intensity] of Object.entries(s.fires)) {
    const room = getRoom(roomId);
    const pulse = 0.55 + 0.45 * Math.sin(t * 6 + room.x0);
    ctx.fillStyle = `rgba(255, ${110 + pulse * 60}, 40, ${0.35 + intensity * 0.55 * pulse})`;
    ctx.fillRect(room.x0, room.y, room.x1 - room.x0, (room.ceil - room.y) * (0.35 + intensity * 0.65));
  }

  // Deck and bulkhead lines
  ctx.strokeStyle = "rgba(200, 190, 160, 0.35)";
  ctx.lineWidth = px;
  ctx.beginPath();
  for (const floor of ["tween", "main", "upper"]) {
    const y = FLOORS[floor];
    const spans = ROOMS.filter((room) => room.floor === floor);
    for (const room of spans) {
      ctx.moveTo(room.x0, y);
      ctx.lineTo(room.x1, y);
    }
  }
  ctx.moveTo(93, KEEL_Y + 0.4);
  ctx.lineTo(93, FLOORS.main);
  ctx.stroke();

  drawRoutes(ctx, px);

  // Hull outline, reddening at the bow as the plating strains
  ctx.beginPath();
  HULL_OUTLINE.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = "rgba(220, 210, 180, 0.7)";
  ctx.lineWidth = px * 1.2;
  ctx.stroke();
  if (s.bowStress > 0.3) {
    ctx.beginPath();
    HULL_OUTLINE.slice(8).forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = `rgba(255, 120, 60, ${0.4 + s.bowStress * 0.6})`;
    ctx.lineWidth = px * 3;
    ctx.stroke();
  }

  // Hatches
  for (const hatch of HATCHES) {
    const integrity = s.hatches[hatch.id];
    ctx.fillStyle = integrity > 0.8 ? "rgba(200, 190, 160, 0.6)" : integrity > 0.4 ? "rgba(255, 190, 70, 0.95)" : `rgba(255, 80, 50, ${0.6 + 0.4 * Math.sin(t * 8)})`;
    ctx.fillRect(hatch.x0, FLOORS.main, hatch.x1 - hatch.x0, 0.7);
  }

  // Leaks
  for (const breach of s.breaches) {
    const blink = 0.5 + 0.5 * Math.sin(t * 7 + breach.id);
    const r = (detailed ? 6 : 4) * px * (breach.rate > 0.5 ? 1.25 : 1);
    ctx.beginPath();
    ctx.arc(breach.x, breach.y + r, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(140, 220, 255, ${0.5 + blink * 0.5})`;
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.6)";
    ctx.lineWidth = px;
    ctx.stroke();
  }

  if (detailed) drawStations(ctx, state, px);
  drawAlerts(ctx, alerts, target, px, t, detailed);

  // Watchkeepers
  for (const player of Object.values(state.players)) {
    const me = player.id === viewerId;
    const r = (me ? (detailed ? 5 : 3.2) : 2.6) * px;
    ctx.beginPath();
    ctx.arc(player.x, player.y + r * 1.4, r, 0, Math.PI * 2);
    ctx.fillStyle = me ? "#fff6dc" : (CREW_COLOURS[player.colour ?? 0]?.tag ?? "#c9a24f");
    if (player.away) ctx.globalAlpha = 0.4;
    ctx.fill();
    if (me) {
      ctx.strokeStyle = "#000";
      ctx.lineWidth = px;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

// Walls between rooms with the doorways left open, then the ladders and stairs,
// so the map shows which way to go to reach any room.
const WALL = "rgba(225, 215, 185, 0.8)";
const CLIMB = "rgba(240, 200, 110, 0.95)";
const DOOR_HEIGHT = 1.9;

function drawRoutes(ctx, px) {
  ctx.strokeStyle = WALL;
  ctx.lineWidth = px * 1.4;
  ctx.beginPath();
  for (const room of ROOMS) {
    const next = ROOMS.find((other) => other !== room && other.floor === room.floor && Math.abs(other.x0 - room.x1) < 0.05);
    if (!next || (room.open && next.open)) continue;
    const top = Math.min(room.open ? Infinity : room.ceil, next.open ? Infinity : next.ceil);
    const door = DOORS.some((d) => d.floor === room.floor && Math.abs(d.x - room.x1) < 0.3);
    const from = door ? room.y + DOOR_HEIGHT : room.y;
    if (top <= from) continue;
    ctx.moveTo(room.x1, from);
    ctx.lineTo(room.x1, top);
  }
  ctx.stroke();

  ctx.strokeStyle = CLIMB;
  ctx.lineWidth = px * 1.6;
  ctx.beginPath();
  for (const c of CONNECTORS) {
    ctx.moveTo(c.bottom.x, c.bottom.y);
    ctx.lineTo(c.top.x, c.top.y);
    if (c.kind === "ladder") {
      const half = Math.max(0.35, px * 2.5);
      for (let y = c.bottom.y + 0.8; y < c.top.y - 0.2; y += 0.9) {
        ctx.moveTo(c.bottom.x - half, y);
        ctx.lineTo(c.bottom.x + half, y);
      }
    } else {
      // Treads on the stairs
      const steps = Math.max(3, Math.round((c.top.y - c.bottom.y) / 0.9));
      const dx = (c.top.x - c.bottom.x) / steps;
      const dy = (c.top.y - c.bottom.y) / steps;
      for (let i = 0; i < steps; i += 1) {
        const x = c.bottom.x + dx * i;
        const y = c.bottom.y + dy * i;
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + dy);
        ctx.lineTo(x + dx, y + dy);
      }
    }
  }
  ctx.stroke();
}

// A blinking ring on every trouble spot, the arrow's target marked brightest.
const SEVERITY_COLOUR = { 1: "255, 205, 80", 2: "255, 140, 50", 3: "255, 70, 50" };

function drawAlerts(ctx, alerts, target, px, t, detailed) {
  for (const alert of alerts) {
    const where = alert.where;
    if (!where) continue;
    const colour = SEVERITY_COLOUR[Math.min(3, alert.severity)] ?? SEVERITY_COLOUR[1];
    const main = alert === target;
    const pulse = 0.5 + 0.5 * Math.sin(t * (main ? 7 : 4) + where.x);
    const y = where.y + 1;
    if (where.span) {
      ctx.fillStyle = `rgba(${colour}, ${0.45 + 0.45 * pulse})`;
      ctx.fillRect(where.x - where.span, where.y, where.span * 2, px * 2.5);
    }
    const size = main ? (detailed ? 10 : 7.5) : detailed ? 8 : 6;
    const r = size * px * (1 + 0.15 * pulse);
    ctx.beginPath();
    ctx.arc(where.x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(8, 10, 12, 0.85)";
    ctx.fill();
    ctx.strokeStyle = `rgba(${colour}, ${alert.waiting ? 0.35 : 0.55 + 0.45 * pulse})`;
    ctx.lineWidth = px * (main ? 2.2 : 1.5);
    ctx.stroke();
    ctx.save();
    ctx.translate(where.x, y);
    ctx.scale(px, -px);
    drawGlyph(ctx, glyphOf(alert), size * 0.62, `rgb(${colour})`);
    ctx.restore();
  }
}

// What kind of trouble, at a glance: a bulb, a flame, a drop of water, a hatch, a wheel...
function glyphOf(alert) {
  const kind = alert.guide ?? alert.id.split("-")[0];
  if (kind === "bulb" || kind === "breaker" || kind === "power" || kind === "overload") return "bulb";
  if (kind === "fire") return "fire";
  if (kind === "breach" || kind === "water" || kind === "choked" || kind === "leak") return "drop";
  if (kind === "hatch" || kind === "cargo" || kind === "vent") return "hatch";
  if (kind === "heading" || kind === "squall" || kind === "compass" || kind === "swell" || kind === "rogue" || kind === "steering") return "wheel";
  if (kind === "steam" || kind === "furnace" || kind === "coal" || kind === "safety") return "steam";
  if (kind === "lantern") return "lantern";
  return "bang";
}

// Drawn in CSS pixels, y down, centred on the ring. s is about the glyph's half-height.
function drawGlyph(ctx, glyph, s, colour) {
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(1, s * 0.22);
  ctx.lineCap = "round";
  ctx.beginPath();
  if (glyph === "bulb") {
    ctx.arc(0, -s * 0.25, s * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-s * 0.28, s * 0.3, s * 0.56, s * 0.55);
  } else if (glyph === "fire") {
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.9, -s * 0.1, s * 0.55, s * 0.55);
    ctx.quadraticCurveTo(0, s * 1.05, -s * 0.55, s * 0.55);
    ctx.quadraticCurveTo(-s * 0.9, -s * 0.1, 0, -s);
    ctx.fill();
  } else if (glyph === "drop") {
    ctx.moveTo(0, -s);
    ctx.quadraticCurveTo(s * 0.75, 0, s * 0.6, s * 0.35);
    ctx.arc(0, s * 0.35, s * 0.6, 0, Math.PI);
    ctx.quadraticCurveTo(-s * 0.75, 0, 0, -s);
    ctx.fill();
  } else if (glyph === "hatch") {
    ctx.strokeRect(-s * 0.75, -s * 0.45, s * 1.5, s * 0.9);
    ctx.moveTo(-s * 0.25, -s * 0.45);
    ctx.lineTo(-s * 0.25, s * 0.45);
    ctx.moveTo(s * 0.25, -s * 0.45);
    ctx.lineTo(s * 0.25, s * 0.45);
    ctx.stroke();
  } else if (glyph === "wheel") {
    ctx.arc(0, 0, s * 0.6, 0, Math.PI * 2);
    for (let k = 0; k < 4; k += 1) {
      const a = (k * Math.PI) / 4;
      ctx.moveTo(Math.cos(a) * s, Math.sin(a) * s);
      ctx.lineTo(-Math.cos(a) * s, -Math.sin(a) * s);
    }
    ctx.stroke();
  } else if (glyph === "steam") {
    for (const dx of [-0.45, 0.1]) {
      ctx.moveTo(s * dx, s * 0.9);
      ctx.bezierCurveTo(s * (dx - 0.4), s * 0.3, s * (dx + 0.4), -s * 0.2, s * dx, -s * 0.9);
    }
    ctx.stroke();
  } else if (glyph === "lantern") {
    ctx.strokeRect(-s * 0.4, -s * 0.5, s * 0.8, s * 1.1);
    ctx.moveTo(0, -s * 0.5);
    ctx.lineTo(0, -s);
    ctx.stroke();
  } else {
    ctx.font = `bold ${Math.round(s * 2)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("!", 0, s * 0.1);
  }
}

const STATION_LABELS = [
  ["wheel", "Wheel & telegraph"],
  ["suction", "Pump valves"],
  ["switchboard", "Switchboard"],
  ["bunker", "Coal"],
  ["steering", "Steering gear"],
  ["carpenter", "Timber"],
  ["bosun", "Timber"],
  ["handpump", "Hand pump"],
  ["bearing", "Shaft bearing"],
];

const BELOW = new Set(["bunker", "carpenter", "suction"]);

function drawStations(ctx, state, px) {
  const draw = (x, y, label, below = false) => {
    ctx.save();
    ctx.translate(x, y + 0.1);
    ctx.scale(px, -px);
    ctx.fillStyle = "#c9a24f";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-4, -7);
    ctx.lineTo(4, -7);
    ctx.closePath();
    ctx.fill();
    ctx.font = "11px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(233, 226, 207, 0.85)";
    ctx.fillText(label, 0, below ? 14 : -10);
    ctx.restore();
  };
  for (const [key, label] of STATION_LABELS) {
    const station = STATIONS[key];
    draw(station.x, station.y, label, BELOW.has(key));
  }
  draw(STATIONS.furnaces[1].x, STATIONS.furnaces[1].y, "Furnaces");
}
