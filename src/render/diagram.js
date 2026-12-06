// The damage-control diagram: a cutaway of the ship showing water, leaks, fires,
// hatches and where everyone is. Small in the HUD, large in the ship's report.
import { FLOORS, HATCHES, HULL_OUTLINE, KEEL_Y, ROOMS, getRoom } from "../game/ship.js";
import { COMPARTMENTS, STATIONS, seaLevelAt, waterLevel } from "../game/systems.js";
import { CREW_COLOURS } from "./people.js";

const TOP = 11.2;

export function drawDiagram(canvas, state, viewerId, { detailed = false } = {}) {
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
  for (const c of COMPARTMENTS) {
    ctx.moveTo(c.x0, c.bottom);
    ctx.lineTo(c.x0, c.top);
  }
  ctx.moveTo(93, KEEL_Y + 0.4);
  ctx.lineTo(93, FLOORS.main);
  ctx.stroke();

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

const STATION_LABELS = [
  ["wheel", "Wheel & telegraph"],
  ["suction", "Bilge valves"],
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
