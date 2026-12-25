import {
  CONNECTORS,
  FLOORS,
  PLAYER_RADIUS,
  connectorLength,
  connectorPoint,
  floorNameAt,
  roomAt,
  roomContaining,
  walkableSpan,
} from "./ship.js";
import { NIGHT_END, clamp, getSky, getWeather, lightningFlash, lightningStrikesBetween, seaHeight } from "./world.js";
import { actionsFor, beamFactor, createSystems, pickAction, stepSystems, waterDepthAt } from "./systems.js";
import { applyStoryWeather, createStory, stepStory } from "./story.js";
import { FINALE_SECONDS, stepCombat } from "./combat.js";
import { REVEAL_AT } from "./world.js";

export const SAVE_VERSION = 13;
export const MAX_HUNG_LANTERNS = 12;

// Real minutes the whole night takes, by setting. The ship's clock runs 18:00 → 06:40.
// The game is one whole night, played in about four hours. The shorter lengths exist only
// for tests and quick checks during development.
export const VOYAGE_LENGTHS = { night: 240, short: 45, standard: 90, long: 120 };
const NIGHT_MINUTES = 760;

const WALK_SPEED = 1.9;
const RUN_SPEED = 4.8;
const LADDER_SPEED = 1.5;
const STAIR_SPEED = 2.1;
const GRAB_RANGE = 0.75;
const INTERACT_RANGE = 1.1;

export function createVoyage({ seed = (Math.random() * 2 ** 31) | 0, length = "night", startMinutes = 0 } = {}) {
  return {
    version: SAVE_VERSION,
    seed,
    length,
    seconds: 0,
    clock: startMinutes,
    ship: { pitch: 0, pitchVel: 0, heave: 0, heaveVel: 0, roll: 0, rollVel: 0 },
    players: {},
    lanterns: [],
    systems: createSystems(seed),
    story: createStory(),
    boarders: [],
    outcome: null,
    log: [{ clock: startMinutes, text: "The evening watch begins. The glass is falling.", severity: 0 }],
    events: [],
  };
}

export const MAX_CREW = 8;

export function addWatchkeeper(state, id, name = "Watchkeeper") {
  const existing = state.players[id];
  if (existing) {
    // Back aboard after a dropped connection: same oilskin, same place
    existing.away = false;
    existing.name = name || existing.name;
    return existing;
  }
  const index = Object.keys(state.players).length;
  const used = new Set(Object.values(state.players).map((player) => player.colour));
  const player = {
    id,
    name,
    colour: [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !used.has(c)) ?? index % 8,
    away: false,
    x: 57.6 - index * 0.9,
    y: FLOORS.bridge,
    vx: 0,
    facing: 1,
    mode: "walk",
    connector: null,
    t: 0,
    carrying: true,
    stride: 0,
    room: "wheelhouse",
    looking: null,
    peering: null,
    item: null,
    rifle: false,
    rounds: 0,
    down: 0,
    seized: null,
    selected: null,
    working: null,
  };
  state.players[id] = player;
  if (index > 0) state.log.push({ clock: state.clock, text: `${name} comes up on deck to join the watch.`, severity: 0 });
  return player;
}

// A watchkeeper whose connection dropped stays aboard, standing still, but no longer
// counts towards the crew; after a while they are gone for good. Their lantern is
// left hanging where they stood so nobody is robbed of light.
export function setAway(state, id, away = true) {
  const player = state.players[id];
  if (!player || player.away === away) return;
  player.away = away;
  player.working = null;
  if (away) {
    if (player.carrying && player.mode === "walk" && state.lanterns.length < MAX_HUNG_LANTERNS) {
      handleLantern(state, player);
    }
    player.awaySince = state.seconds;
    state.log.push({ clock: state.clock, text: `${player.name} has gone below and does not answer.`, severity: 0 });
  }
}

export function removeWatchkeeper(state, id) {
  const player = state.players[id];
  if (!player) return;
  setAway(state, id, true);
  delete state.players[id];
}

export function timeScale(state) {
  return NIGHT_MINUTES / (VOYAGE_LENGTHS[state.length] ?? VOYAGE_LENGTHS.night);
}

export function getConditions(state) {
  const weather = applyStoryWeather(state, getWeather(state.clock, state.seed));
  weather.lightning = Math.max(weather.lightning ?? 0, lightningFlash(state.seconds, state.seed, weather.rain));
  return { weather, sky: getSky(state.clock, weather) };
}

// One fixed simulation step. inputs: { [playerId]: { moveX, moveY, run, interact, lantern } }
// Edge-triggered inputs (interact, lantern) are consumed here.
// predict: a co-op guest between snapshots from the host. Only the sea, the ship's
// motion and the guest's own walking move; everything else waits for the host.
export function stepVoyage(state, dt, inputs = {}, { timeWarp = 1, predict = false } = {}) {
  dt = clamp(dt, 0, 0.1);
  if (dt === 0) return state;
  const previousSeconds = state.seconds;
  state.seconds += dt;
  if (state.outcome) {
    state.outcome.age = (state.outcome.age ?? 0) + dt;
  } else {
    // Time warp only hurries the clock; the ship's own troubles run in real seconds.
    // The dawn runs on its own short, fixed clock, however long the night was
    const rate = state.clock >= REVEAL_AT ? ((NIGHT_END - REVEAL_AT) / FINALE_SECONDS) * 60 : timeScale(state);
    state.clock = Math.min(NIGHT_MINUTES, state.clock + (dt * rate * timeWarp) / 60);
  }

  const weather = applyStoryWeather(state, getWeather(state.clock, state.seed));
  if (predict) {
    stepShipMotion(state, dt, weather);
    for (const [id, input] of Object.entries(inputs)) {
      const player = state.players[id];
      if (player && !player.away) stepPlayer(state, player, input, dt);
    }
    return state;
  }
  stepSystems(state, dt, weather);
  stepStory(state, dt, weather);
  stepCombat(state, dt, weather);
  if (!state.outcome && state.clock >= NIGHT_END) {
    // Burn the twenty-third man away and the count comes out right, for once
    const burnt = state.story?.man?.state === "burnt";
    state.outcome = burnt
      ? { type: "twentytwo", clock: state.clock, reason: "The sun came up and it sank back into the deep, and the Merrow is still afloat. In Halifax the harbour master counts the hands down the gangway: twenty-two. Everyone you lost in the night is among them, dry and tired and remembering nothing. He counts again, and it is still twenty-two." }
      : { type: "survived", clock: state.clock, reason: "The sun came up and it sank back into the deep, and the Merrow is still afloat. In Halifax the harbour master counts the hands down the gangway: twenty-three. Everyone you lost in the night is among them, soaked through, and none of them will look at you. Nobody can say who the last one was, and by noon he is gone." };
    state.log.push({ clock: state.clock, text: "Full daylight. An empty sea, and she is still afloat.", severity: 0 });
  }
  stepShipMotion(state, dt, weather);
  for (const strike of lightningStrikesBetween(previousSeconds, state.seconds, state.seed, weather.rain)) {
    state.events.push({ type: "lightning", distance: strike.distance });
  }

  for (const player of Object.values(state.players)) {
    const input = inputs[player.id] ?? {};
    if (player.away) continue;
    // A guest walks on their own screen and tells us where they are.
    if (player.seized || player.down > state.seconds || !(input.pose && applyPose(player, input.pose))) stepPlayer(state, player, input, dt);
    stepActions(state, player, input, dt);
    if (input.lantern) {
      input.lantern = false;
      handleLantern(state, player);
    }
  }
  return state;
}

// Taps fire once on a press (or a choice from the list); holds work while the button is down.
function stepActions(state, player, input, dt) {
  const actions = actionsFor(state, player);
  if (input.choose) {
    player.selected = input.choose;
    const chosen = actions.find((action) => action.id === input.choose);
    input.choose = null;
    if ((chosen?.kind === "tap" || chosen?.kind === "timing") && chosen.enabled) chosen.run(dt);
  }
  const current = pickAction(player, actions);
  if (input.interact) {
    input.interact = false;
    if ((current?.kind === "tap" || current?.kind === "timing") && current.enabled) current.run(dt);
  }
  if (input.act && current?.kind === "hold" && current.enabled) {
    current.run(dt);
    player.working = current.id;
  } else {
    player.working = null;
  }
  if (player.selected && !actions.some((action) => action.id === player.selected)) player.selected = null;
}

function stepShipMotion(state, dt, weather) {
  const ship = state.ship;
  const t = state.seconds;
  const stern = seaHeight(10, t, weather.waves);
  const mid = seaHeight(48, t, weather.waves);
  const bow = seaHeight(86, t, weather.waves);
  const systems = state.systems;
  // Water aboard settles her lower and trims her by the head or stern.
  let sink = systems.sinkage;
  if (state.outcome?.type === "sunk") sink += (state.outcome.age ?? 0) ** 1.6 * 0.05;
  const targetPitch = Math.atan2(bow - stern, 76) - systems.trim * (state.outcome?.type === "sunk" ? 1 + (state.outcome.age ?? 0) * 0.04 : 1);
  const targetHeave = (stern + mid * 2 + bow) / 4 - sink + (state.story?.lift ?? 0);
  // A heavy ship answers the sea late: damped springs with ~6 s and ~4 s periods.
  const wPitch = (2 * Math.PI) / 6.2;
  const wHeave = (2 * Math.PI) / 4.2;
  ship.pitchVel += (wPitch * wPitch * (targetPitch - ship.pitch) - 2 * 0.32 * wPitch * ship.pitchVel) * dt;
  ship.pitch += ship.pitchVel * dt;
  ship.heaveVel += (wHeave * wHeave * (targetHeave - ship.heave) - 2 * 0.4 * wHeave * ship.heaveVel) * dt;
  ship.heave += ship.heaveVel * dt;
  // Rolling is out of the plane of view; it is felt through stagger, creaks and swinging lamps.
  const rollTarget = (1 + beamFactor(systems.heading) * 2.5) * weather.waves * 0.045 * Math.sin(t * 0.57 + 0.8) * (0.7 + 0.3 * Math.sin(t * 0.13));
  const wRoll = (2 * Math.PI) / 11;
  ship.rollVel += (wRoll * wRoll * (rollTarget - ship.roll) - 2 * 0.12 * wRoll * ship.rollVel) * dt;
  ship.roll += ship.rollVel * dt;
}

function stepPlayer(state, player, input, dt) {
  // Seized by something, or knocked flat: no walking anywhere
  if (player.seized || player.down > state.seconds) {
    player.vx = 0;
    return;
  }
  const moveX = clamp(Number(input.moveX) || 0, -1, 1);
  const moveY = clamp(Number(input.moveY) || 0, -1, 1);
  if (player.mode === "climb") {
    stepClimb(player, moveX, moveY, dt);
  } else {
    stepWalk(state, player, moveX, moveY, Boolean(input.run), dt);
  }
  const room = player.mode === "climb" ? roomContaining(player.x, player.y + 0.3) : roomAt(player.x, player.y);
  if (room) player.room = room.id;
  if (player.looking && Math.abs(player.looking.x - player.x) > INTERACT_RANGE * 1.6) player.looking = null;
  if (player.peering && (player.mode !== "walk" || Math.abs(player.peering.x - player.x) > 0.7 || Math.abs(player.peering.y - player.y) > 0.01)) player.peering = null;
}

const POSE_KEYS = ["x", "y", "vx", "facing", "mode", "connector", "t", "stride", "room"];

export function poseOf(player) {
  return Object.fromEntries(POSE_KEYS.map((key) => [key, player[key]]));
}

function applyPose(player, pose) {
  if (!pose || !Number.isFinite(pose.x) || !Number.isFinite(pose.y)) return false;
  if (pose.mode !== "walk" && pose.mode !== "climb") return false;
  if (pose.mode === "walk" && !floorNameAt(pose.y)) return false;
  if (pose.mode === "climb" && !CONNECTORS.some((entry) => entry.id === pose.connector)) return false;
  // Ignore anything that is not a plausible step from where they were
  if (Math.abs(pose.x - player.x) > 8 || Math.abs(pose.y - player.y) > 8) return false;
  player.x = clamp(pose.x, -2, 98);
  player.y = pose.y;
  player.vx = clamp(Number(pose.vx) || 0, -4, 4);
  player.facing = pose.facing === -1 ? -1 : 1;
  player.mode = pose.mode;
  player.connector = pose.mode === "climb" ? pose.connector : null;
  player.t = clamp(Number(pose.t) || 0, 0, 1);
  player.stride = Number(pose.stride) || 0;
  const room = player.mode === "climb" ? roomContaining(player.x, player.y + 0.3) : roomAt(player.x, player.y);
  if (room) player.room = room.id;
  return true;
}

function stepWalk(state, player, moveX, moveY, run, dt) {
  const floor = floorNameAt(player.y);
  if (!floor) {
    // Should not happen; recover by dropping to the nearest floor below.
    const below = Object.values(FLOORS).filter((y) => y <= player.y).sort((a, b) => b - a)[0] ?? FLOORS.tank;
    player.y = below;
    return;
  }

  if (Math.abs(moveY) > 0.45) {
    const connector = findConnector(player, moveY > 0 ? 1 : -1);
    if (connector) {
      player.mode = "climb";
      player.connector = connector.id;
      player.t = moveY > 0 ? 0 : 1;
      player.vx = 0;
      const point = connectorPoint(connector, player.t);
      player.x = point.x;
      return;
    }
  }

  const pitch = state.ship.pitch;
  const roll = state.ship.roll;
  // Wading is slow; deep water slower still.
  const depth = waterDepthAt(state.systems, player.x, player.y);
  const speed = (run ? RUN_SPEED : WALK_SPEED) * (1 - Math.min(0.75, depth / 1.6));
  const slope = -Math.sin(pitch);
  const moving = Math.abs(moveX) > 0.08;
  // Uphill is slower, downhill a little faster; standing still you brace but still creep.
  const uphill = moving && Math.sign(moveX) !== Math.sign(slope) ? 1 - Math.min(0.45, Math.abs(slope) * 4) : 1;
  const target = moveX * speed * uphill + slope * (moving ? 2.4 : 1.4) + roll * (moving ? 0.6 : 0.25);
  player.vx += (target - player.vx) * Math.min(1, dt * (moving ? 7 : 10));
  const span = walkableSpan(floor, player.x);
  if (span && floor === "tank" && !state.systems.wtDoorOpen) {
    // A closed watertight door is a solid bulkhead.
    if (player.x < 34) span.x1 = Math.min(span.x1, 34 - PLAYER_RADIUS);
    else span.x0 = Math.max(span.x0, 34 + PLAYER_RADIUS);
  }
  const nextX = player.x + player.vx * dt;
  if (span) {
    player.x = clamp(nextX, span.x0, span.x1);
    if (player.x !== nextX) player.vx = 0;
  } else {
    player.x = nextX;
  }
  if (moving) player.facing = Math.sign(moveX);
  player.stride += Math.abs(player.vx) * dt;
}

function findConnector(player, direction) {
  let best = null;
  let bestDistance = GRAB_RANGE;
  for (const connector of CONNECTORS) {
    const end = direction > 0 ? connector.bottom : connector.top;
    if (Math.abs(end.y - player.y) > 0.01) continue;
    const distance = Math.abs(end.x - player.x);
    if (distance < bestDistance) {
      best = connector;
      bestDistance = distance;
    }
  }
  return best;
}

function stepClimb(player, moveX, moveY, dt) {
  const connector = CONNECTORS.find((entry) => entry.id === player.connector);
  if (!connector) {
    player.mode = "walk";
    return;
  }
  const length = connectorLength(connector);
  const speed = connector.kind === "stairs" ? STAIR_SPEED : LADDER_SPEED;
  const direction = Math.abs(moveY) > 0.3 ? Math.sign(moveY) : 0;

  // Stepping off sideways near either end.
  if (direction === 0 && Math.abs(moveX) > 0.5) {
    if (player.t * length < 0.35) return leaveConnector(player, connector, 0);
    if ((1 - player.t) * length < 0.35) return leaveConnector(player, connector, 1);
  }

  player.t += (direction * speed * dt) / length;
  player.stride += Math.abs(direction * speed * dt);
  if (player.t >= 1) {
    const next = CONNECTORS.find((entry) => entry !== connector && samePoint(entry.bottom, connector.top));
    if (next && direction > 0) {
      player.connector = next.id;
      player.t = 0;
    } else {
      return leaveConnector(player, connector, 1);
    }
  } else if (player.t <= 0) {
    const previous = CONNECTORS.find((entry) => entry !== connector && samePoint(entry.top, connector.bottom));
    if (previous && direction < 0) {
      player.connector = previous.id;
      player.t = 1;
    } else {
      return leaveConnector(player, connector, 0);
    }
  }
  const active = CONNECTORS.find((entry) => entry.id === player.connector);
  const point = connectorPoint(active, player.t);
  player.x = point.x;
  player.y = point.y;
  if (active.kind === "stairs" && direction !== 0) {
    player.facing = Math.sign(active.top.x - active.bottom.x) * direction || player.facing;
  }
}

function leaveConnector(player, connector, end) {
  const point = end === 1 ? connector.top : connector.bottom;
  player.mode = "walk";
  player.connector = null;
  player.x = point.x;
  player.y = point.y;
  player.vx = 0;
}

function samePoint(a, b) {
  return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
}

export function nearbyLantern(state, player) {
  if (player.mode !== "walk") return -1;
  let bestIndex = -1;
  let bestDistance = INTERACT_RANGE;
  state.lanterns.forEach((lantern, index) => {
    if (Math.abs(lantern.y - player.y) > 0.01) return;
    const distance = Math.abs(lantern.x - player.x);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });
  return bestIndex;
}

function handleLantern(state, player) {
  if (player.mode !== "walk") return;
  if (player.carrying) {
    if (state.lanterns.length >= MAX_HUNG_LANTERNS) return;
    const room = roomAt(player.x, player.y);
    state.lanterns.push({ x: player.x, y: player.y, room: room?.id ?? null, hungAt: state.seconds, fallen: false });
    player.carrying = false;
    state.events.push({ type: "sound", name: "lantern-hang", x: player.x, y: player.y });
    return;
  }
  const index = nearbyLantern(state, player);
  if (index >= 0) {
    state.lanterns.splice(index, 1);
    player.carrying = true;
    state.events.push({ type: "sound", name: "lantern-take", x: player.x, y: player.y });
  } else {
    state.events.push({ type: "look", player: player.id, text: "Your lantern is hanging elsewhere. Go back for it, or find another." });
  }
}

export function drainEvents(state) {
  const events = state.events;
  state.events = [];
  return events;
}

export function isValidVoyage(value) {
  return value && value.version === SAVE_VERSION && Number.isFinite(value.seconds) && Number.isFinite(value.clock) &&
    value.ship && Number.isFinite(value.ship.pitch) && value.players && typeof value.players === "object" &&
    Array.isArray(value.lanterns) && Array.isArray(value.log) && value.systems && typeof value.systems.water === "object" && value.story && Array.isArray(value.story.active);
}

export { PLAYER_RADIUS };
