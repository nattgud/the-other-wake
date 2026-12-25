// Ship systems: steam, speed, steering, electricity, flooding, fire and buoyancy.
// Everything that can go wrong is modelled here with plain numbers, so the HUD can say
// exactly what is wrong, how bad it is, what caused it and how to put it right.
import { FIXTURES, FLOORS, HATCHES, LAMPS, PORTHOLE_XS, ROOMS, getRoom, roomAt } from "./ship.js";
import { clamp } from "./world.js";
import { loopRecord } from "./loop.js";

export const TELEGRAPH = [
  { id: "stop", label: "STOP", knots: 0 },
  { id: "slow", label: "SLOW AHEAD", knots: 4 },
  { id: "half", label: "HALF AHEAD", knots: 7 },
  { id: "full", label: "FULL AHEAD", knots: 10 },
];

// Watertight compartments. Water fills each from `bottom`; `width × perm` is the floodable
// area per metre of length (cargo and machinery take up the rest).
export const COMPARTMENTS = [
  { id: "tunnel", name: "Shaft Tunnel", x0: 6, x1: 34, bottom: -5.4, top: -3.0, width: 2.4, perm: 0.9 },
  { id: "hold4", name: "Stern Hold", x0: 6, x1: 20, bottom: -3.0, top: FLOORS.main, width: 10.5, perm: 0.55 },
  { id: "hold3", name: "Aft Hold", x0: 20, x1: 34, bottom: -3.0, top: FLOORS.main, width: 11.5, perm: 0.55 },
  { id: "machinery", name: "Engine & Boiler Rooms", x0: 34, x1: 60, bottom: -6.4, top: FLOORS.main, width: 12, perm: 0.8 },
  { id: "hold2", name: "Fore Hold", x0: 60, x1: 72, bottom: -6.4, top: FLOORS.main, width: 12, perm: 0.6 },
  { id: "hold1", name: "Bow Hold", x0: 72, x1: 84, bottom: -6.4, top: FLOORS.main, width: 10.5, perm: 0.6 },
  { id: "forepeak", name: "Forepeak & Bosun's Store", x0: 84, x1: 93, bottom: -6.4, top: FLOORS.main, width: 5.5, perm: 0.8 },
];
const COMPARTMENT_BY_ID = new Map(COMPARTMENTS.map((c) => [c.id, c]));
const HATCH_HOLD = { hatch4: "hold4", hatch3: "hold3", hatch2: "hold2", hatch1: "hold1" };
export const HOLD_HATCH = { hold4: "hatch4", hold3: "hatch3", hold2: "hatch2", hold1: "hatch1" };
// Named by position, stern to bow, so a player can tell where each one is.
export const HATCH_NAME = { hatch4: "Stern hatch", hatch3: "Aft hatch", hatch2: "Fore hatch", hatch1: "Bow hatch" };

// Later modules (the night's story) add their own actions and alerts here.
export const storyHooks = { actions: [], alerts: [] };

// Where the work is done. y is the floor you stand on.
export const STATIONS = {
  wheel: { x: 57.2, y: FLOORS.bridge, where: "Wheelhouse" },
  telegraph: { x: 58.8, y: FLOORS.bridge, where: "Wheelhouse" },
  furnaces: [46.6, 49.0, 51.4].map((x) => ({ x, y: FLOORS.tank, where: "Stokehold" })),
  bunker: { x: 57, y: FLOORS.tank, where: "Cross Bunker · Lower" },
  switchboard: { x: 42.8, y: FLOORS.tween, where: "Engine Room · Upper Grating" },
  suction: { x: 43.2, y: FLOORS.tank, where: "Engine Room" },
  wtdoor: { x: 34, y: FLOORS.tank, where: "Engine Room / Shaft Tunnel" },
  steering: { x: 6.5, y: FLOORS.main, where: "Steering Gear Room" },
  carpenter: { x: 10.8, y: FLOORS.main, where: "Steering Gear Room (carpenter's bench)" },
  bosun: { x: 91.4, y: FLOORS.tween, where: "Bosun's Store" },
  handpump: { x: 64.2, y: FLOORS.main, where: "Fore Well Deck" },
  safety: { x: 53.1, y: FLOORS.tank, where: "Stokehold (safety valve lever)" },
  bearing: { x: 18, y: FLOORS.tank, where: "Shaft Tunnel" },
};

const TPM = 950; // tonnes to sink her one metre
const TRIM_STIFFNESS = 1.1e6; // tonne-metres per radian of trim
const MAIN_PUMP = 1.4; // t/s at full steam
const HAND_PUMP = 0.25;
const COAL_PER_FURNACE = 8; // shovels to fill a furnace from empty
const MAX_COAL_PILE = 40;
const FURNACE_BURN = 1 / 540; // a full furnace lasts nine minutes
const DEEP_WATER = 1.5; // too deep to work a leak
const BRACED = 0.55; // a leak's shore is set; the rest is wedging

// ───────────────────────────── random ─────────────────────────────
export function random(state) {
  // mulberry32 on a saved seed, so a voyage replays the same on every client
  let t = (state.systems.rng = (state.systems.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ───────────────────────────── timing gauges ─────────────────────────────
// A needle that swings to and fro; a timed job is done by striking while it is in the
// marked zone. The ship's clock drives it, so every screen shows the same needle.
export function needleAt(seconds, period = 1.8, offset = 0) {
  const t = ((seconds + offset) / period) % 1;
  return t < 0.5 ? t * 2 : 2 - t * 2;
}

// Struck in time if the needle was in the zone at any moment in the last third of a
// second: forgiving to a guest whose press reaches the host a little late.
export function inZone(seconds, gauge) {
  for (let back = 0; back <= 0.34; back += 0.04) {
    const v = needleAt(seconds - back, gauge.period, gauge.offset);
    if (v >= gauge.zone[0] && v <= gauge.zone[1]) return true;
  }
  return false;
}

export function strike(state, player, gauge, onHit, onMiss) {
  const hit = inZone(state.seconds, gauge);
  state.events.push({ type: "sound", name: hit ? "strike" : "miss", x: player.x, y: player.y });
  state.events.push({ type: "timing", player: player.id, hit });
  if (hit) onHit();
  else onMiss?.();
}

export function createSystems(seed = 1) {
  return {
    rng: seed | 0,
    nextId: 1,
    telegraph: "half",
    speed: 7,
    heading: 0, // degrees off the sea; + to starboard
    headingBias: 0,
    steeringJammed: false,
    steeringRepair: 0,
    furnaces: [0.82, 0.76, 0.88],
    coalPile: 26,
    pressure: 176,
    safetyLifting: false,
    power: true,
    breakerTripped: false,
    breakerReset: 0,
    valves: { tunnel: false, hold4: false, hold3: false, machinery: true, hold2: false, hold1: false, forepeak: false },
    wtDoorOpen: true,
    water: Object.fromEntries(COMPARTMENTS.map((c) => [c.id, 0])),
    rates: Object.fromEntries(COMPARTMENTS.map((c) => [c.id, 0])),
    breaches: [],
    sealed: {},
    hatches: Object.fromEntries(HATCHES.map((h) => [h.id, 1])),
    bowStress: 0,
    fires: {},
    bearing: { state: "ok", timer: 0, repair: 0 },
    timber: { carpenter: 4, bosun: 6 },
    dunnage: 54, // spare cargo timber the carpenter can saw into shores: enough for a whole four-hour night
    sawing: 0,
    sinkage: 0,
    trim: 0,
    freeboard: FLOORS.main,
    sinkTimer: 0,
    fireTimer: 0,
    hoseUse: 0,
    seaClock: 0,
    lastSea: null,
    lastWhistle: -999,
    choked: null,
    compassSpin: false,
    blackout: false,
    lampsOut: {}, // bulbs that have burnt out, by lamp id: value is how far the new one is in (0-1)
    nextBulb: 200,
    screwFouled: false,
    valveStuck: false,
    overload: null,
  };
}

// ───────────────────────────── geometry helpers ─────────────────────────────
export function getCompartment(id) {
  return COMPARTMENT_BY_ID.get(id) ?? null;
}

function areaOf(c) {
  return (c.x1 - c.x0) * c.width * c.perm;
}

export function capacityOf(c) {
  return areaOf(c) * (c.top - c.bottom);
}

export function waterLevel(systems, c) {
  return c.bottom + systems.water[c.id] / areaOf(c);
}

export function compartmentAt(x, y) {
  return COMPARTMENTS.find((c) => x >= c.x0 && x < c.x1 && y >= c.bottom - 0.01 && y < c.top - 0.01) ?? null;
}

export function waterDepthAt(systems, x, y) {
  const c = compartmentAt(x, y);
  return c ? Math.max(0, waterLevel(systems, c) - y) : 0;
}

// The sea surface outside, in ship coordinates, after she has settled and trimmed.
export function seaLevelAt(systems, x) {
  return systems.sinkage + systems.trim * (x - 48);
}

export function telegraphSetting(systems) {
  return TELEGRAPH.find((t) => t.id === systems.telegraph) ?? TELEGRAPH[2];
}

function roomName(id) {
  return getRoom(id)?.name ?? id;
}

export function log(state, text, severity = 1) {
  state.log.push({ clock: state.clock, text, severity });
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
  state.events.push({ type: "incident", text, severity });
}

// More hands, more trouble: hazards scale with the crew so co-op is not a walkover.
// Two or three can split up and cover the ship far better than one, so the curve is
// steep at first; a big crew already gets in each other's way over timber and pumps.
const CREW_LOAD = [1, 1, 3.05, 4.0, 4.05, 4.1, 4.2, 4.4, 4.6];

export function crewSize(state) {
  return Object.values(state.players).filter((player) => !player.away).length;
}

export function crewLoad(state) {
  const n = crewSize(state);
  return CREW_LOAD[Math.min(n, CREW_LOAD.length - 1)] ?? 1;
}

export function beamFactor(heading) {
  return clamp((Math.abs(heading) - 15) / 40, 0, 1);
}

// ───────────────────────────── step ─────────────────────────────
export function stepSystems(state, dt, weather) {
  const s = state.systems;
  if (state.outcome) return;
  // The plating eases when she is not driven hard: from the brink to nothing in
  // about two minutes stopped, slower at half speed, not at all at full
  s.bowStress = Math.max(0, s.bowStress - dt * 0.009 * Math.max(0, 1 - s.speed / 6));
  const machinery = getCompartment("machinery");
  const machineryLevel = waterLevel(s, machinery);
  const engineDrowned = machineryLevel > FLOORS.tank + 1.8;
  const furnacesDrowned = machineryLevel > FLOORS.tank + 0.8;

  // Steam ------------------------------------------------------------
  for (let i = 0; i < 3; i += 1) {
    s.furnaces[i] = Math.max(0, s.furnaces[i] - dt * FURNACE_BURN * (furnacesDrowned ? 40 : 1));
  }
  // A furnace gives full heat until its bed of coal burns thin (below about 40%),
  // so the stokers only need to come by every few minutes, not every one
  const generated = s.furnaces.reduce((sum, fuel) => sum + 1 - (1 - Math.min(1, fuel / 0.4)) ** 2, 0);
  const pumpFactor = engineDrowned ? 0 : clamp((s.pressure - 30) / 90, 0, 1);
  const anyValve = Object.values(s.valves).some(Boolean);
  const used = (s.speed / 10) * 2.4 + (s.power ? 0.35 : 0) + (anyValve ? 0.4 * pumpFactor : 0) + 0.1 + s.hoseUse;
  s.hoseUse = 0;
  if (s.valveStuck) {
    // Nothing lets the steam go: pressure climbs past the red line
    s.pressure = clamp(s.pressure + (Math.max(0, generated - used) * 4 + 2.2) * dt, 0, 270);
    s.safetyLifting = false;
    if (s.pressure >= 255) burstBoiler(state);
  } else s.pressure = clamp(s.pressure + (generated - used) * 4 * dt, 0, 205);
  if (s.valveStuck) {
    // no relief while it is stuck
  } else if (s.pressure >= 200) {
    if (!s.safetyLifting) state.events.push({ type: "sound", name: "whistle", x: 46, y: FLOORS.upper });
    s.safetyLifting = true;
    s.pressure = 200;
  } else if (s.pressure < 194) {
    s.safetyLifting = false;
  }

  // Speed ------------------------------------------------------------
  const engineFactor = engineDrowned ? 0 : clamp((s.pressure - 50) / 110, 0, 1);
  let maxKnots = telegraphSetting(s).knots;
  if (s.bearing.state === "seized") maxKnots = Math.min(maxKnots, 4);
  if (s.screwFouled) maxKnots = Math.min(maxKnots, 3);
  const targetSpeed = maxKnots * engineFactor;
  s.speed += (targetSpeed - s.speed) * Math.min(1, dt / 20);

  // Electricity ------------------------------------------------------
  if (s.overload) {
    s.overload.timer -= dt;
    if (s.overload.timer <= 0) {
      s.overload = null;
      tripBreaker(state, "The dynamo overloaded");
    }
  }
  const switchboardFire = (s.fires["engine-upper"] ?? 0) > 0.5;
  s.power = !s.breakerTripped && s.pressure > 70 && machineryLevel < FLOORS.tank + 1.2 && !switchboardFire && !s.blackout;

  // Light bulbs -------------------------------------------------------
  // Now and then a bulb burns out (a hard jolt or a surge can do it), leaving its room dark
  s.lampsOut ??= {};
  s.nextBulb = (s.nextBulb ?? 200) - dt * (s.power ? 1 : 0);
  if (s.nextBulb <= 0) {
    s.nextBulb = 140 + random(state) * 160;
    const lit = BULBS.filter((lamp) => s.lampsOut[lamp.id] === undefined);
    if (lit.length && Object.keys(s.lampsOut).length < 3) {
      const lamp = lit[Math.floor(random(state) * lit.length)];
      s.lampsOut[lamp.id] = 0;
      state.events.push({ type: "sound", name: "bulb-pop", x: lamp.x, y: lamp.y });
      log(state, `A bulb has burnt out in the ${getRoom(lamp.room).name}.`, 0);
    }
  }

  // Steering ---------------------------------------------------------
  s.headingBias += (random(state) - 0.5) * 1.6 * Math.sqrt(dt) - s.headingBias * 0.12 * dt;
  const steerage = 0.3 + s.speed / 7;
  let drift = (s.headingBias * weather.waves * 0.05) / steerage;
  if (s.steeringJammed) drift *= 2;
  if (s.compassSpin) drift *= 1.6;
  drift += Math.sign(s.heading) * Math.max(0, Math.abs(s.heading) - 30) * 0.01 * (weather.waves / 5);
  s.heading = clamp(s.heading + drift * dt, -90, 90);

  // Heavy seas -------------------------------------------------------
  const seaHazard = Math.max(0, weather.waves - 1.6) * 0.012;
  if (random(state) < seaHazard * dt) heavySea(state, weather);

  // Things that simply go wrong in a storm ---------------------------
  randomIncidents(state, dt, weather);

  // Bearing ----------------------------------------------------------
  if (s.bearing.state === "hot") {
    s.bearing.timer -= dt;
    if (s.bearing.timer <= 0) {
      s.bearing.state = "seized";
      s.bearing.repair = 0;
      log(state, "The tunnel bearing has seized. The engine can only turn SLOW until it is freed.", 3);
    }
  }

  // Flooding ---------------------------------------------------------
  stepFlooding(state, dt, weather, pumpFactor);

  // Fire -------------------------------------------------------------
  stepFires(state, dt);

  // Buoyancy ---------------------------------------------------------
  let weight = 0;
  let moment = 0;
  for (const c of COMPARTMENTS) {
    weight += s.water[c.id];
    moment += s.water[c.id] * ((c.x0 + c.x1) / 2 - 48);
  }
  s.sinkage = weight / TPM;
  s.trim = moment / TRIM_STIFFNESS;
  s.freeboard = Math.min(FLOORS.main - seaLevelAt(s, 12), FLOORS.main - seaLevelAt(s, 84));

  if (s.freeboard < 0) s.sinkTimer += dt;
  else s.sinkTimer = Math.max(0, s.sinkTimer - dt * 0.5);
  if (s.freeboard < -0.6 || s.sinkTimer > 25) {
    state.outcome = { type: "sunk", clock: state.clock, reason: sinkingReason(state) };
    log(state, "She is going down. Abandon ship.", 3);
    return;
  }
  const totalFire = Object.values(s.fires).reduce((sum, v) => sum + v, 0);
  if (totalFire > 4.5) s.fireTimer += dt;
  else s.fireTimer = Math.max(0, s.fireTimer - dt);
  if (s.fireTimer > 30) {
    state.outcome = { type: "burnt", clock: state.clock, reason: "The fire spread beyond any hope of putting it out." };
    log(state, "The fire is out of control. Abandon ship.", 3);
  }
}

function sinkingReason(state) {
  const s = state.systems;
  const worst = COMPARTMENTS.map((c) => [c, s.water[c.id]]).sort((a, b) => b[1] - a[1]).filter(([, w]) => w > 50);
  const names = worst.slice(0, 3).map(([c, w]) => `${c.name} (${Math.round(w)} t)`);
  return names.length ? `Flooded: ${names.join(", ")}.` : "She took on more water than she could carry.";
}

export function heavySea(state, weather, forced = null) {
  const s = state.systems;
  const severity = forced ?? weather.waves * (0.6 + random(state) * 0.8);
  const beam = beamFactor(s.heading);
  const speedRatio = s.speed / 7;
  s.lastSea = { at: state.seconds, severity, beam };
  state.events.push({ type: "sea", severity, beam });

  // The sea knocks her head off
  const steerage = 0.4 + speedRatio;
  s.heading = clamp(s.heading + (random(state) - 0.5) * 2 * severity * (s.steeringJammed ? 1.6 : 0.9) / steerage, -90, 90);

  // Pounding: driving into a head sea strains the bow plating
  const headOn = Math.cos((s.heading * Math.PI) / 180);
  s.bowStress += 0.0026 * severity * severity * speedRatio ** 3 * Math.max(0, headOn);
  if (s.bowStress >= 1) {
    s.bowStress = 0;
    const where = random(state) < 0.5 ? "hold1" : "forepeak";
    const breach = addBreach(state, where, 0.6 + random(state) * 0.6, "plating");
    if (breach) log(state, `Pounding at ${telegraphSetting(s).label} has sprung plates in the ${getCompartment(where).name}. Water is pouring in.`, 3);
  }

  // Green seas: over the bow when driving hard, over the side when beam-on
  const bowWater = Math.max(0, severity - 4) * speedRatio * 0.5;
  const awash = s.freeboard < 0.8 ? 1 + (0.8 - s.freeboard) * 3 : 1;
  const loosened = [];
  const torn = [];
  for (const hatch of HATCHES) {
    const forward = hatch.id === "hatch1" || hatch.id === "hatch2";
    const exposure = beam + (forward ? bowWater * 0.4 : 0);
    if (exposure <= 0) continue;
    const before = s.hatches[hatch.id];
    s.hatches[hatch.id] = Math.max(0, before - severity * 0.035 * exposure * awash * (0.5 + random(state)));
    const after = s.hatches[hatch.id];
    if (before >= 0.75 && after < 0.75) loosened.push(HATCH_NAME[hatch.id]);
    if (before >= 0.4 && after < 0.4) torn.push(HATCH_NAME[hatch.id]);
    // Water through a damaged hatch with every sea that comes aboard
    s.water[HATCH_HOLD[hatch.id]] += (1 - after) * severity * 4 * exposure * awash;
  }

  if (loosened.length || torn.length) {
    const cause = beam > 0.2 ? `She was ${Math.round(Math.abs(s.heading))}° off the sea and took it over the side` : `Driving at ${telegraphSetting(s).label}, she buried her bow`;
    if (torn.length) log(state, `${cause}. ${listNames(torn)} ${torn.length > 1 ? "tarpaulins have" : "tarpaulin has"} torn — seas are getting into the hold${torn.length > 1 ? "s" : ""}.`, 3);
    else log(state, `${cause}. ${listNames(loosened)} covers are working loose.`, 1);
  }

  // People on the open deck are thrown about
  for (const player of Object.values(state.players)) {
    const room = getRoom(player.room);
    if (!room?.open || room.sheltered || player.mode !== "walk") continue;
    player.vx += (random(state) - 0.5) * severity * (0.6 + beam * 1.4);
  }

  // Hung lanterns can be thrown down
  for (const lantern of state.lanterns) {
    if (lantern.fallen) continue;
    if (random(state) > severity * 0.008 * (0.3 + beam)) continue;
    lantern.fallen = true;
    const room = getRoom(lantern.room);
    const flammable = room && ["hold", "bunker", "store", "focsle", "cabins", "mess", "saloon", "captain", "chartroom"].includes(room.kind);
    if (flammable && random(state) < 0.6) {
      startFire(state, lantern.room, 0.15);
      log(state, `A hung lantern was thrown down in the ${room.name}. The spilled oil caught.`, 3);
    } else {
      log(state, `A hung lantern was thrown down${room ? ` in the ${room.name}` : ""} and went out.`, 1);
    }
  }

  // The dynamo breaker trips when she is shaken hard
  if (!s.breakerTripped && random(state) < 0.02 * severity / 3) tripBreaker(state, "A heavy sea shook the switchboard");
  // A pan on the galley range goes over
  if (random(state) < 0.004 * (beam + 0.2) * severity) {
    startFire(state, "galley", 0.15);
    log(state, "She lurched and the galley range spilled hot fat. The galley is on fire.", 3);
  }
}

function listNames(names) {
  const capital = names.map((n, i) => (i === 0 ? n[0].toUpperCase() + n.slice(1) : n));
  return capital.length > 1 ? `${capital.slice(0, -1).join(", ")} and ${capital.at(-1)}` : `The ${capital[0]}`;
}

function randomIncidents(state, dt, weather) {
  const s = state.systems;
  const load = crewLoad(state) * dt;
  const storm = weather.waves / 5;
  if (random(state) < 0.0007 * storm * load) {
    const candidates = ["hold1", "hold2", "hold3", "hold4", "machinery", "forepeak", "tunnel"];
    const where = candidates[Math.floor(random(state) * candidates.length)];
    const breach = addBreach(state, where, 0.12 + random(state) * 0.18, "rivets");
    if (breach) log(state, `Rivets have started weeping in the ${getCompartment(where).name}. A slow leak.`, 2);
  }
  if (state.clock > 120 && random(state) < 0.00012 * load) {
    const room = random(state) < 0.5 ? "bunker-lower" : "bunker-upper";
    if (!s.fires[room]) {
      startFire(state, room, 0.12);
      log(state, `The coal in the ${roomName(room)} has heated and caught. Bunker fire.`, 3);
    }
  }
  if (!s.steeringJammed && random(state) < 0.00035 * storm * load) {
    s.steeringJammed = true;
    s.steeringRepair = 0;
    log(state, "The steering gear has jammed. The helm will not answer until it is freed aft.", 3);
  }
  if (s.bearing.state === "ok" && random(state) < 0.0004 * (s.speed / 7) ** 2 * load) {
    s.bearing.state = "hot";
    s.bearing.timer = 150;
    s.bearing.repair = 0;
    log(state, "A shaft bearing in the tunnel is running hot. Oil it before it seizes.", 2);
  }
  if (!s.breakerTripped && random(state) < 0.00015 * load) tripBreaker(state, "Damp got into the switchboard");
  if (!s.valveStuck && state.clock > 60 && s.pressure > 150 && random(state) < 0.00016 * load) {
    s.valveStuck = { strikes: 0 };
    log(state, "The boiler safety valve has stuck shut. Pressure is climbing past the red line — free it before the boiler bursts!", 3);
    state.events.push({ type: "sound", name: "alarm", x: 53, y: FLOORS.tank });
  }
  if (!s.overload && s.power && state.clock > 40 && random(state) < 0.00016 * load) startOverload(state);
}

const SWITCHES = ["I", "II", "III", "IV"];
const CIRCUITS = { I: "deck lights", II: "pump motor", III: "wireless", IV: "galley" };
export function startOverload(state) {
  const s = state.systems;
  const order = [...SWITCHES];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random(state) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  s.overload = { order: order.slice(0, 3), done: 0, timer: 45 };
  log(state, `The dynamo is overloading. Shed the load at the switchboard in the order on the card: ${s.overload.order.join(" → ")}.`, 2);
}

function burstBoiler(state) {
  const s = state.systems;
  s.valveStuck = false;
  s.pressure = 20;
  s.furnaces = s.furnaces.map((f) => f * 0.2);
  startFire(state, "stokehold", 0.35);
  addBreach(state, "machinery", 0.5, "stove");
  state.events.push({ type: "sea", severity: 9, beam: 0.4 });
  state.events.push({ type: "sound", name: "rise", x: 49, y: FLOORS.tank });
  log(state, "The boiler has burst a seam! Scalding steam, fire in the stokehold, and the sea coming in below.", 3);
}

export function tripBreaker(state, cause) {
  const s = state.systems;
  s.breakerTripped = true;
  s.breakerReset = 0;
  log(state, `${cause} and the dynamo breaker tripped. The lights are out.`, 2);
  if (random(state) < 0.2) {
    startFire(state, "engine-upper", 0.12);
    log(state, "Sparks at the switchboard — there is a fire on the engine room grating.", 3);
  }
}

export function addBreach(state, compartmentId, rate, kind) {
  const s = state.systems;
  const c = getCompartment(compartmentId);
  // Somewhere a person can stand, below the waterline
  const rooms = ROOMS.filter((room) => compartmentAt((room.x0 + room.x1) / 2, room.y)?.id === c.id && room.y < seaLevelAt(s, (room.x0 + room.x1) / 2) - 0.3);
  if (!rooms.length) return null;
  const room = rooms[Math.floor(random(state) * rooms.length)];
  const x0 = Math.max(room.x0, c.x0) + 0.8;
  const x1 = Math.min(room.x1, c.x1) - 0.8;
  // A bigger crew can shore faster, so the sea comes in harder
  rate *= crewLoad(state) ** 0.25;
  const breach = { id: s.nextId++, comp: c.id, room: room.id, x: x0 + random(state) * Math.max(0, x1 - x0), y: room.y, rate, patch: 0, kind, at: state.seconds };
  s.breaches.push(breach);
  loopRecord(state, "breaches", { comp: c.id, room: room.id, x: breach.x, y: breach.y, rate, kind });
  return breach;
}

export function startFire(state, roomId, intensity) {
  const s = state.systems;
  const room = getRoom(roomId);
  if (!room) return;
  s.fires[roomId] = Math.max(s.fires[roomId] ?? 0, intensity);
  loopRecord(state, "fires", { room: roomId, intensity, x: (room.x0 + room.x1) / 2, y: room.y });
}

function stepFlooding(state, dt, weather, pumpFactor) {
  const s = state.systems;
  const before = { ...s.water };
  // Leaks: driven by the head of sea outside, so a hold stops filling at the waterline
  for (const breach of s.breaches) {
    const c = getCompartment(breach.comp);
    const head = clamp((seaLevelAt(s, breach.x) - waterLevel(s, c)) / 1.5, 0, 1);
    s.water[c.id] += breach.rate * head * dt;
  }
  // A hold torn open and not sealed off springs the bulkheads either side: once it is
  // up to the 'tween deck the sea goes straight on through into the next compartments.
  for (const breach of s.breaches) {
    if (!breach.torn || s.sealed?.[breach.comp]) continue;
    const c = getCompartment(breach.comp);
    const level = waterLevel(s, c);
    if (level < FLOORS.tween) continue;
    for (const n of COMPARTMENTS) {
      if (n === c || n.id === "tunnel" || (n.x1 !== c.x0 && n.x0 !== c.x1)) continue;
      const moved = Math.min(clamp((level - waterLevel(s, n)) * 0.45, 0, 0.8) * dt, s.water[c.id]);
      s.water[c.id] -= moved;
      s.water[n.id] += moved;
    }
  }
  // Damaged hatches let rain and spray in all the time
  const awash = s.freeboard < 0.8 ? 1 + (0.8 - s.freeboard) * 3 : 1;
  for (const [id, integrity] of Object.entries(s.hatches)) {
    if (integrity < 0.7) s.water[HATCH_HOLD[id]] += (1 - integrity) * 0.12 * (weather.waves / 3) * awash * dt;
    // Once the well decks are awash the sea simply pours down an open hatch
    if (s.freeboard < 0.5) s.water[HATCH_HOLD[id]] += (1 - integrity) * (0.5 - s.freeboard) * 3 * dt;
  }
  // Main bilge pump, shared among the open suctions
  const open = COMPARTMENTS.filter((c) => s.valves[c.id] && s.water[c.id] > 0.5 && s.choked !== c.id);
  if (open.length && pumpFactor > 0) {
    const each = (MAIN_PUMP * pumpFactor * dt) / open.length;
    for (const c of open) s.water[c.id] = Math.max(0, s.water[c.id] - each);
  }
  // Watertight door between engine room and tunnel
  if (s.wtDoorOpen) {
    const tunnel = getCompartment("tunnel");
    const machinery = getCompartment("machinery");
    const lt = waterLevel(s, tunnel);
    const lm = waterLevel(s, machinery);
    const sill = FLOORS.tank;
    if (Math.max(lt, lm) > sill) {
      const flow = clamp((lm - lt) * 3, -4, 4) * dt;
      const moved = flow > 0 ? Math.min(flow, s.water.machinery) : Math.max(flow, -s.water.tunnel);
      s.water.machinery -= moved;
      s.water.tunnel += moved;
    }
  }
  for (const c of COMPARTMENTS) {
    s.water[c.id] = clamp(s.water[c.id], 0, capacityOf(c));
    const rate = (s.water[c.id] - before[c.id]) / Math.max(dt, 1e-6);
    s.rates[c.id] += (rate - s.rates[c.id]) * Math.min(1, dt * 0.5);
  }
}

// Rooms a fire can spread to: through doors on the same floor, and the room above.
const NEIGHBOURS = (() => {
  const map = {};
  for (const room of ROOMS) {
    map[room.id] = ROOMS.filter((other) => {
      if (other === room || other.open) return false;
      if (other.floor === room.floor) return Math.abs(other.x0 - room.x1) < 0.01 || Math.abs(other.x1 - room.x0) < 0.01;
      return Math.abs(other.y - room.ceil) < 0.05 && other.x0 < room.x1 && other.x1 > room.x0;
    }).map((other) => other.id);
  }
  return map;
})();

function stepFires(state, dt) {
  const s = state.systems;
  for (const [roomId, intensity] of Object.entries(s.fires)) {
    const room = getRoom(roomId);
    const depth = waterDepthAt(s, (room.x0 + room.x1) / 2, room.y);
    let next = intensity + dt * 0.008 * (0.5 + intensity);
    if (depth > 0.3) next -= dt * 0.2;
    next = Math.min(1, next);
    if (next <= 0) {
      delete s.fires[roomId];
      log(state, `The fire in the ${room.name} is out.`, 0);
      continue;
    }
    s.fires[roomId] = next;
    if (next > 0.7) {
      for (const neighbour of NEIGHBOURS[roomId] ?? []) {
        if (s.fires[neighbour]) continue;
        if (random(state) < 0.004 * next * next * dt) {
          s.fires[neighbour] = 0.15;
          log(state, `The fire has spread from the ${room.name} to the ${roomName(neighbour)}.`, 3);
        }
      }
    }
  }
}

// ───────────────────────────── actions ─────────────────────────────
// What a watchkeeper can do where they stand. Each action is either a tap or a hold;
// holds do their work a little every step, so partial work is never lost.
export function actionsFor(state, player) {
  const s = state.systems;
  const list = [];
  if (!s || player.mode !== "walk" || state.outcome || player.down > state.seconds) return list;
  // Whatever is trying to kill you comes first; seized, it is all you can do
  for (const hook of storyHooks.urgent ?? []) list.push(...hook(state, player));
  if (player.seized) return list;
  const at = (station, range = 0.8) => Math.abs(player.y - station.y) < 0.01 && Math.abs(player.x - station.x) <= range;
  const depth = waterDepthAt(s, player.x, player.y);

  // Emergencies first
  const fire = s.fires[player.room];
  if (fire) {
    const hose = s.pressure > 60;
    list.push({
      id: "fight-fire", kind: "hold", enabled: true, progress: 1 - fire,
      label: hose ? "Fight the fire (hose)" : "Fight the fire (sand)",
      hint: hose ? "Fire main has pressure" : "No steam for the fire main: slow going",
      run(dt) {
        const now = s.fires[player.room];
        if (!now) return;
        s.fires[player.room] = Math.max(0, now - dt * (hose ? 0.09 : 0.035));
        if (hose) {
          s.hoseUse = 0.35;
          const c = compartmentAt(player.x, player.y);
          if (c) s.water[c.id] += 0.1 * dt;
        }
        if (s.fires[player.room] <= 0) {
          delete s.fires[player.room];
          log(state, `The fire in the ${roomName(player.room)} is out.`, 0);
        }
      },
    });
  }
  for (const breach of s.breaches) {
    if (Math.abs(breach.y - player.y) > 0.01 || Math.abs(breach.x - player.x) > 1.3) continue;
    if (breach.torn) {
      list.push({
        id: `torn-${breach.id}`, kind: "tap", enabled: false,
        label: "No prop will hold this",
        hint: "Get out and seal the hold from the main deck",
        run() {},
      });
      continue;
    }
    const tooDeep = depth > DEEP_WATER;
    const hasTimber = player.item === "timber";
    if (breach.patch >= BRACED) {
      // The shore is in: drive the wedges home, one good blow at a time
      const gauge = { period: 1.6, offset: breach.id * 0.37, zone: [0.62, 0.86] };
      list.push({
        id: `wedge-${breach.id}`, kind: "timing", gauge, progress: breach.patch,
        enabled: !tooDeep,
        label: "Hammer in the wedges",
        hint: tooDeep ? "Too deep to work here: pump this compartment down first" : "Strike when the needle is in the marked zone",
        run() {
          strike(state, player, gauge, () => {
            breach.patch = Math.min(1, breach.patch + 0.151);
            if (breach.patch >= 1) {
              s.breaches.splice(s.breaches.indexOf(breach), 1);
              log(state, `The leak in the ${getCompartment(breach.comp).name} is shored up.`, 0);
            }
          }, () => {
            breach.patch = Math.max(BRACED, breach.patch - 0.04);
          });
        },
      });
      continue;
    }
    list.push({
      id: `breach-${breach.id}`, kind: "hold", progress: breach.patch / BRACED,
      enabled: hasTimber && !tooDeep,
      label: "Brace a timber prop against the leak",
      hint: tooDeep ? "Too deep to work here: pump this section out first" : hasTimber ? "Hold to jam the timber against the hole" : "You need a timber prop (Bosun's Store forward, or the carpenter's bench aft)",
      run(dt) {
        breach.patch = Math.min(BRACED, breach.patch + dt / 4);
        if (breach.patch >= BRACED) {
          player.item = null;
          log(state, "The shore is braced. Now drive the wedges home.", 0);
        }
      },
    });
  }
  if (player.y === FLOORS.main) {
    for (const hatch of HATCHES) {
      if (player.x < hatch.x0 - 0.4 || player.x > hatch.x1 + 0.4 || s.hatches[hatch.id] > 0.97) continue;
      list.push({
        id: `hatch-${hatch.id}`, kind: "hold", enabled: true, progress: s.hatches[hatch.id],
        label: `Fasten the ${HATCH_NAME[hatch.id].toLowerCase()} cover`,
        hint: "Hold to wedge the boards down and tie the canvas over them",
        run(dt) {
          const before = s.hatches[hatch.id];
          s.hatches[hatch.id] = Math.min(1, before + dt / 8);
          if (before < 1 && s.hatches[hatch.id] >= 1) log(state, `The ${HATCH_NAME[hatch.id].toLowerCase()} is battened down again.`, 0);
        },
      });
    }
  }

  // A burnt-out bulb overhead: unscrew it and put in a spare
  for (const lamp of BULBS) {
    const done = s.lampsOut?.[lamp.id];
    if (done === undefined || lamp.room !== player.room || Math.abs(lamp.x - player.x) > 1.3) continue;
    list.push({
      id: `bulb-${lamp.id}`, kind: "hold", enabled: true, progress: done,
      label: "Change the bulb", hint: "Hold to twist out the dead bulb and screw in a spare",
      run(dt) {
        s.lampsOut[lamp.id] = Math.min(1, s.lampsOut[lamp.id] + dt / 2.5);
        if (s.lampsOut[lamp.id] >= 1) {
          delete s.lampsOut[lamp.id];
          state.events.push({ type: "sound", name: "lantern-hang", x: lamp.x, y: player.y });
          log(state, `New bulb in, in the ${getRoom(lamp.room).name}.`, 0);
        }
      },
    });
  }

  // The night's own trouble
  for (const hook of storyHooks.actions) list.push(...hook(state, player));
  for (const hook of storyHooks.combat ?? []) list.push(...hook(state, player));
  for (const hook of storyHooks.endings ?? []) list.push(...hook(state, player));

  // Stations
  if (at(STATIONS.wheel)) {
    list.push({
      id: "steer", kind: "hold", progress: 1 - Math.min(1, Math.abs(s.heading) / 45),
      // steer her bow back into the waves
      enabled: !s.steeringJammed && s.pressure > 40,
      label: "Steer · bow into the waves",
      hint: s.steeringJammed ? "The helm won't answer: the steering gear aft is jammed" : s.pressure <= 40 ? "No steam for the steering engine" : `${Math.round(Math.abs(s.heading))}° off the sea`,
      run(dt) {
        const step = 6 * dt * (s.compassSpin ? 0.55 : 1);
        s.heading = Math.abs(s.heading) <= step ? 0 : s.heading - Math.sign(s.heading) * step;
      },
    });
  }
  if (at(STATIONS.telegraph, 0.7)) {
    for (const setting of TELEGRAPH) {
      list.push({
        id: `telegraph-${setting.id}`, kind: "tap", enabled: s.telegraph !== setting.id,
        label: `Engine ${setting.label}`,
        hint: s.telegraph === setting.id ? "Set now" : { stop: "Engine off · she drifts", slow: "4 knots · safe in big waves", half: "7 knots · normal", full: "10 knots · hard on the bow, uses more steam" }[setting.id],
        run() {
          s.telegraph = setting.id;
          state.events.push({ type: "sound", name: "telegraph", x: player.x, y: player.y });
          log(state, `Telegraph rung to ${setting.label}.`, 0);
        },
      });
    }
  }
  STATIONS.furnaces.forEach((furnace, index) => {
    if (!at(furnace, 0.7)) return;
    const drowned = waterLevel(s, getCompartment("machinery")) > FLOORS.tank + 0.8;
    list.push({
      id: `stoke-${index}`, kind: "hold", progress: s.furnaces[index],
      enabled: !drowned && s.coalPile > 0.2 && s.furnaces[index] < 0.99,
      label: `Shovel coal into furnace ${index + 1}`,
      hint: drowned ? "The stokehold is flooded: the fires are out" : s.coalPile <= 0.2 ? "No coal on the plates: trim some from the bunker" : `${Math.round(s.furnaces[index] * 100)}% · coal on the plates ${Math.floor(s.coalPile)}`,
      run(dt) {
        const add = Math.min(dt * 0.4, 1 - s.furnaces[index], s.coalPile / COAL_PER_FURNACE);
        s.furnaces[index] += add;
        s.coalPile -= add * COAL_PER_FURNACE;
      },
    });
  });
  if (player.room === "bunker-lower") {
    list.push({
      id: "trim-coal", kind: "hold", progress: s.coalPile / MAX_COAL_PILE, enabled: s.coalPile < MAX_COAL_PILE - 0.5,
      label: "Shovel coal through to the furnaces",
      hint: `${Math.floor(s.coalPile)} of ${MAX_COAL_PILE} shovels on the stokehold plates`,
      run(dt) {
        s.coalPile = Math.min(MAX_COAL_PILE, s.coalPile + dt * 3);
      },
    });
  }
  if (at(STATIONS.switchboard, 0.9) && s.breakerTripped) {
    list.push({
      id: "reset-breaker", kind: "hold", progress: s.breakerReset, enabled: !(s.fires["engine-upper"] > 0.2),
      label: "Reset the main fuse",
      hint: s.fires["engine-upper"] > 0.2 ? "Put the fire out first" : "Hold to reset",
      run(dt) {
        s.breakerReset += dt / 2.5;
        if (s.breakerReset >= 1) {
          s.breakerTripped = false;
          s.breakerReset = 0;
          log(state, "Dynamo breaker reset. Lights are back.", 0);
        }
      },
    });
  }
  if (at(STATIONS.suction, 1.0)) {
    for (const c of COMPARTMENTS) {
      const open = s.valves[c.id];
      list.push({
        id: `valve-${c.id}`, kind: "tap", enabled: true,
        label: `${open ? "Close" : "Open"} pump valve · ${c.name}`,
        hint: `${Math.round(s.water[c.id])} t of water inside · ${open ? "being pumped out" : "not being pumped"}`,
        run() {
          s.valves[c.id] = !open;
          state.events.push({ type: "sound", name: "valve", x: player.x, y: player.y });
        },
      });
    }
  }
  if (at(STATIONS.wtdoor, 0.9)) {
    list.push({
      id: "wtdoor", kind: "tap", enabled: true,
      label: s.wtDoorOpen ? "Close the watertight door" : "Open the watertight door",
      hint: s.wtDoorOpen ? "Seals the shaft tunnel from the engine room" : "Lets you into the shaft tunnel",
      run() {
        s.wtDoorOpen = !s.wtDoorOpen;
        state.events.push({ type: "sound", name: "door", x: player.x, y: player.y });
      },
    });
  }
  if (at(STATIONS.steering, 1.0) && s.steeringJammed) {
    list.push({
      id: "steering", kind: "hold", progress: s.steeringRepair, enabled: !(s.fires.steering > 0.2),
      label: "Free the steering gear",
      hint: "Hold to clear the jammed quadrant",
      run(dt) {
        s.steeringRepair += dt / 9;
        if (s.steeringRepair >= 1) {
          s.steeringJammed = false;
          s.steeringRepair = 0;
          log(state, "The steering gear is free. The helm answers again.", 0);
        }
      },
    });
  }
  if (at(STATIONS.carpenter, 1.0) && player.item !== "timber") {
    // More hands bring more leaks, so the same stack of wood goes further for them
    const perCut = 2 / crewLoad(state);
    list.push({
      id: "saw-timber", kind: "hold", progress: s.sawing, enabled: s.dunnage >= perCut && s.timber.carpenter < 6,
      label: "Saw timber props from spare wood",
      hint: s.dunnage < perCut ? "No spare wood left to cut" : s.timber.carpenter >= 6 ? "The rack is full" : `Makes 2 props · wood for ${Math.floor(s.dunnage / perCut) * 2} more`,
      run(dt) {
        s.sawing += dt / 10;
        if (s.sawing >= 1) {
          s.sawing = 0;
          s.dunnage -= perCut;
          s.timber.carpenter += 2;
          state.events.push({ type: "sound", name: "timber", x: player.x, y: player.y });
        }
      },
    });
  }
  for (const key of ["carpenter", "bosun"]) {
    if (!at(STATIONS[key], 1.0)) continue;
    if (player.item === "timber") {
      list.push({
        id: `timber-return-${key}`, kind: "tap", enabled: true, label: "Put the timber back", hint: "",
        run() {
          player.item = null;
          s.timber[key] += 1;
        },
      });
    } else {
      list.push({
        id: `timber-${key}`, kind: "tap", enabled: s.timber[key] > 0,
        label: "Take a timber prop",
        hint: s.timber[key] > 0 ? `${s.timber[key]} left here` : "None left here",
        run() {
          s.timber[key] -= 1;
          player.item = "timber";
          state.events.push({ type: "sound", name: "timber", x: player.x, y: player.y });
        },
      });
    }
  }
  if (at(STATIONS.safety, 0.55) && s.valveStuck) {
    const gauge = { period: 1.3, offset: 0.2, zone: [0.7, 0.9] };
    list.push({
      id: "safety-valve", kind: "timing", gauge, progress: s.valveStuck.strikes / 4, enabled: !(s.fires.stokehold > 0.5),
      label: "Strike the valve lever free",
      hint: s.fires.stokehold > 0.5 ? "Too much fire here" : `${Math.round(s.pressure)} psi · strike in the marked zone (${4 - s.valveStuck.strikes} more)`,
      run() {
        strike(state, player, gauge, () => {
          s.valveStuck.strikes += 1;
          if (s.valveStuck.strikes >= 4) {
            s.valveStuck = false;
            state.events.push({ type: "sound", name: "whistle", x: 46, y: FLOORS.upper });
            log(state, "The safety valve lifts with a scream of steam. The pressure falls.", 0);
          }
        });
      },
    });
  }
  if (at(STATIONS.switchboard, 0.9) && s.overload) {
    const next = s.overload.order[s.overload.done];
    for (const id of SWITCHES) {
      const thrown = s.overload.order.indexOf(id) >= 0 && s.overload.order.indexOf(id) < s.overload.done;
      list.push({
        id: `switch-${id}`, kind: "tap", enabled: !thrown,
        label: `Throw switch ${id} · ${CIRCUITS[id]}`,
        hint: thrown ? "Off" : `Card: ${s.overload.order.join(" → ")} · ${Math.ceil(s.overload.timer)} s`,
        run() {
          state.events.push({ type: "sound", name: "valve", x: player.x, y: player.y });
          if (id === next) {
            s.overload.done += 1;
            if (s.overload.done >= s.overload.order.length) {
              s.overload = null;
              log(state, "The load is off and the dynamo settles. Switch the circuits back in one by one.", 0);
            }
          } else {
            s.overload.done = 0;
            s.overload.timer = Math.max(4, s.overload.timer - 8);
            log(state, `Wrong switch! The dynamo lurches. Start again: ${s.overload.order.join(" → ")}.`, 1);
          }
        },
      });
    }
  }
  if (at(STATIONS.handpump, 0.8)) {
    const forward = ["hold2", "hold1", "forepeak"];
    const total = forward.reduce((sum, id) => sum + s.water[id], 0);
    list.push({
      id: "handpump", kind: "hold", enabled: total > 0.5, progress: null,
      label: "Work the hand pump",
      hint: `Draws from the forward holds · ${Math.round(total)} t below`,
      run(dt) {
        const id = forward.reduce((best, c) => (s.water[c] > s.water[best] ? c : best), forward[0]);
        s.water[id] = Math.max(0, s.water[id] - HAND_PUMP * dt);
      },
    });
  }
  if (at(STATIONS.bearing, 1.2) && s.bearing.state !== "ok") {
    const seized = s.bearing.state === "seized";
    list.push({
      id: "bearing", kind: "hold", progress: s.bearing.repair, enabled: depth < DEEP_WATER,
      label: seized ? "Free the seized shaft" : "Oil the overheating shaft",
      hint: depth >= DEEP_WATER ? "The tunnel is too deep in water" : seized ? "Long, hot work" : `${Math.ceil(s.bearing.timer)} s before it seizes`,
      run(dt) {
        s.bearing.repair += dt / (seized ? 16 : 5);
        if (s.bearing.repair >= 1) {
          s.bearing = { state: "ok", timer: 0, repair: 0 };
          log(state, "The tunnel bearing is cool and running true.", 0);
        }
      },
    });
  }

  // Portholes: press your face to the glass and look out at the sea
  const porthole = PORTHOLES.find((entry) => Math.abs(entry.y - player.y) < 0.01 && Math.abs(entry.x - player.x) <= 0.6);
  if (porthole) {
    list.push({
      id: "peer", kind: "tap", enabled: true,
      label: player.peering ? "Step back from the porthole" : "Look out the porthole",
      hint: "Your eyes get used to the dark. Watch the water under her",
      run() {
        player.peering = player.peering ? null : { x: porthole.x, y: porthole.y };
      },
    });
  }

  // Examine whatever is here
  let fixture = null;
  for (const entry of FIXTURES) {
    const room = getRoom(entry.room);
    if (!room || Math.abs(room.y - player.y) > 0.01 || Math.abs(entry.x - player.x) > 1.1) continue;
    if (!fixture || Math.abs(entry.x - player.x) < Math.abs(fixture.x - player.x)) fixture = entry;
  }
  if (fixture) {
    list.push({
      id: `look-${fixture.id}`, kind: "tap", enabled: true, label: fixture.sound ? fixture.label : `Examine ${fixture.label.toLowerCase()}`, hint: "",
      run() {
        if (fixture.id === "whistle") s.lastWhistle = state.seconds;
        player.looking = { id: fixture.id, x: fixture.x };
        if (fixture.id === "sounder") {
          const depth = soundingDepth(state);
          state.events.push({ type: "sound", name: "ping", x: fixture.x, y: player.y });
          // Reading something under her gives warning of the next time it rises
          if (depth !== null && depth < 40 && state.story) state.story.forewarned = true;
        }
        state.events.push({ type: "look", player: player.id, text: describeFixture(state, fixture), fixture: fixture.id });
        if (fixture.sound) state.events.push({ type: "sound", name: fixture.sound, x: fixture.x, y: player.y });
      },
    });
  }
  return list;
}

function describeFixture(state, fixture) {
  const s = state.systems;
  switch (fixture.id) {
    case "binnacle":
      return `The card swings and settles. She is ${Math.round(Math.abs(s.heading))}° ${s.heading >= 0 ? "to starboard" : "to port"} of the sea.`;
    case "telegraph":
      return `The telegraph stands at ${telegraphSetting(s).label}. She is making ${s.speed.toFixed(1)} knots.`;
    case "boilers":
      return `The gauge reads ${Math.round(s.pressure)} pounds. Furnaces ${s.furnaces.map((f) => `${Math.round(f * 100)}%`).join(" · ")}. ${Math.floor(s.coalPile)} shovels of coal on the plates.`;
    case "sounder": {
      const depth = soundingDepth(state);
      // In the calm it finds a real bottom: the bank
      const bank = depth === null ? storyHooks.sounder?.(state) : null;
      if (bank) return bank;
      if (depth === null) return "The neon lamp spins round the dial and never flashes: no bottom. Two miles of open water under her keel.";
      if (depth > 40) return `A flash at ${Math.round(depth)} fathoms. The chart gives two thousand. Whatever it is, it is coming up from very deep.`;
      if (depth > 8) return `The lamp flashes at ${Math.round(depth)} fathoms, again and again. Something wide is under her, keeping pace. You will know when it rises.`;
      return `The lamp flashes at ${Math.max(1, Math.round(depth))} fathom${Math.round(depth) > 1 ? "s" : ""}, right under the keel. It is touching her.`;
    }
    case "engine":
      return s.speed < 0.3 ? "The engine is stopped." : `The cranks turn over at ${Math.round(s.speed * 10.3)} revolutions.`;
    default:
      return fixture.look;
  }
}

// Room bulbs that can burn out (not the masthead deck lamps).
const BULBS = LAMPS.filter((lamp) => !lamp.deck);

// Every porthole aboard, by where you stand to look out of it.
export const PORTHOLES = Object.entries(PORTHOLE_XS).flatMap(([roomId, xs]) => xs.map((x) => ({ x, y: getRoom(roomId).y, room: roomId })));

// What the echo sounder in the chart room reads, in fathoms; null is "no bottom".
// Mid-Atlantic there is no bottom it can reach, so anything it finds is not the sea floor.
// The things that only lurk under her (not a strike on its way, not one going by) take
// fright when someone looks out at them: they are gone, and the sounder goes quiet.
export const SHY = new Set(["scrape", "soundings", "knock", "blackout"]);

export function soundingDepth(state, { shyOnly = false } = {}) {
  const story = state.story;
  if (!story) return null;
  const t = state.seconds;
  const fled = story.fled && t < story.fled.until;
  let depth = null;
  for (const ev of story.active) {
    if (SHY.has(ev.type) ? fled && !shyOnly : shyOnly) continue;
    let d = null;
    if (ev.type === "scrape") d = 1.2 + Math.sin(t * 0.7) * 0.4;
    else if (ev.type === "pass") d = Math.max(0.8, Math.abs(ev.hitAt - t) * 1.1);
    else if (ev.type === "strike" && !ev.hit) d = Math.max(1, (ev.hitAt - t) * 1.4);
    else if (ev.type === "soundings") d = 12 + Math.sin(t * 0.35) * 3;
    else if (ev.type === "knock") d = 3;
    else if (ev.type === "blackout") d = 6 + Math.sin(t * 0.5) * 2;
    else if (ev.type === "lights") d = 160 + Math.sin(t * 0.2) * 30;
    if (d !== null && (depth === null || d < depth)) depth = d;
  }
  if (shyOnly) return depth;
  // And whatever can be seen going by under her, the sounder finds too
  const g = story.glimpse;
  if (g && (g.kind === "shadow" || g.kind === "pass") && t >= g.from && t <= g.until) depth = Math.min(depth ?? Infinity, g.close ? 2 : 5);
  return depth;
}

export function pickAction(player, actions) {
  return actions.find((a) => a.id === player.selected) ?? actions.find((a) => a.enabled) ?? actions[0] ?? null;
}

// ───────────────────────────── report ─────────────────────────────
// Everything wrong with the ship, worst first, with where it is and how to fix it.
export function shipReport(state) {
  const s = state.systems;
  const alerts = [];
  const add = (severity, id, title, detail, fix, where = null, waiting = false) => alerts.push({ severity, id, title, detail, fix, where, waiting });

  if (s.freeboard < 1.6) {
    add(s.freeboard < 0.6 ? 3 : 2, "freeboard", `Sinking lower · deck ${s.freeboard.toFixed(1)} m above the sea`,
      s.freeboard < 0.3 ? "Waves are washing over the deck. At 0 m she goes down." : "Every tonne of water inside pushes her lower.",
      "Pump out and stop the leaks", null);
  }
  for (const [roomId, intensity] of Object.entries(s.fires)) {
    const room = getRoom(roomId);
    add(3, `fire-${roomId}`, `Fire · ${room.name} · ${Math.round(intensity * 100)}%`,
      intensity > 0.7 ? "Spreading to neighbouring rooms" : "Growing",
      "Stand in the room and hold the action button", { x: (room.x0 + room.x1) / 2, y: room.y });
  }
  for (const breach of s.breaches) {
    if (breach.torn) continue; // the story's own alert speaks for it
    const c = getCompartment(breach.comp);
    const head = clamp((seaLevelAt(s, breach.x) - waterLevel(s, c)) / 1.5, 0, 1);
    add(breach.rate > 0.5 ? 3 : 2, `breach-${breach.id}`, `Leak · ${c.name} · ${(breach.rate * head * 60).toFixed(0)} t/min`,
      { plating: "Sprung plating", rivets: "Weeping rivets", gland: "Stern gland torn", stove: "Plates stove in" }[breach.kind] ?? "Leaking",
      "Bring a timber prop (Bosun's Store forward, or the carpenter's bench aft) and brace it", { x: breach.x, y: breach.y });
  }
  for (const c of COMPARTMENTS) {
    const tonnes = s.water[c.id];
    if (tonnes < 8) continue;
    const level = waterLevel(s, c);
    const rate = s.rates[c.id] * 60;
    const trend = Math.abs(rate) < 0.5 ? "steady" : rate > 0 ? `rising ${rate.toFixed(0)} t/min` : `falling ${(-rate).toFixed(0)} t/min`;
    const pumping = s.valves[c.id] ? "Pumping" : "Not pumped";
    add(tonnes > 300 ? 3 : tonnes > 80 ? 2 : 1, `water-${c.id}`, `Water · ${c.name} · ${Math.round(tonnes)} t`,
      `${(level - c.bottom).toFixed(1)} m deep, ${trend}. ${pumping}.`,
      s.valves[c.id] ? "Keep the pump going and stop the leak" : "Open its pump valve (Engine Room, bottom)", null);
  }
  for (const [id, integrity] of Object.entries(s.hatches)) {
    if (integrity > 0.8) continue;
    const hatch = HATCHES.find((h) => h.id === id);
    add(integrity < 0.4 ? 3 : 1, `hatch-${id}`, `${HATCH_NAME[id]} cover · ${integrity < 0.4 ? "torn open" : "working loose"} · ${Math.round(integrity * 100)}%`,
      integrity < 0.7 ? "Waves and rain are getting into the cargo hold below" : "The next big waves will tear it",
      "Fasten the cover on deck (hold E)", { x: (hatch.x0 + hatch.x1) / 2, y: FLOORS.main, span: (hatch.x1 - hatch.x0) / 2 });
  }
  if (s.steeringJammed) add(3, "steering", "Steering jammed", "Turning the wheel does nothing", "Free it in the Steering Gear Room, at the back of the ship", STATIONS.steering);
  const off = Math.abs(s.heading);
  if (off > 12) {
    add(off > 35 ? 3 : 2, "heading", `Turned side-on to the waves · ${Math.round(off)}°`,
      off > 25 ? "Waves break over the side: hatch covers and lanterns at risk" : "She is starting to roll",
      "Steer at the wheel (Wheelhouse)", STATIONS.wheel);
  }
  const speedRatio = s.speed / 7;
  if (s.bowStress > 0.3) {
    add(s.bowStress > 0.65 ? 3 : 2, "bow", `Bow taking a beating · ${Math.round(s.bowStress * 100)}%`,
      `Slamming into waves at ${telegraphSetting(s).label}. At 100% the front of the hull cracks open.`,
      s.telegraph === "slow" || s.telegraph === "stop" ? "Keep her slow until it eases" : "Slow down: set the engine to SLOW (Wheelhouse)", STATIONS.telegraph,
      s.telegraph === "slow" || s.telegraph === "stop");
  }
  if (s.pressure < 115) {
    add(s.pressure < 80 ? 3 : 2, "steam", `Steam falling · ${Math.round(s.pressure)} psi`,
      s.pressure < 70 ? "Too low for the dynamo; pumps and engine weakening" : "Engine and pumps losing power",
      s.furnaces.every((f) => f > 0.85) ? "Fires are full: give the steam time to build" : "Shovel coal into the furnaces (Stokehold, bottom middle)", STATIONS.furnaces[1],
      s.furnaces.every((f) => f > 0.85));
  }
  s.furnaces.forEach((fuel, index) => {
    if (fuel < 0.3) add(fuel < 0.1 ? 2 : 1, `furnace-${index}`, `No. ${index + 1} furnace low · ${Math.round(fuel * 100)}%`, "", "Stoke it (Stokehold)", STATIONS.furnaces[index]);
  });
  if (s.coalPile < 8) add(s.coalPile < 2 ? 2 : 1, "coal", `Coal pile by the furnaces low · ${Math.floor(s.coalPile)}`, "", "Fetch more from the coal store next door (Cross Bunker, hold E)", STATIONS.bunker);
  if (s.valveStuck) add(3, "safety", `Safety valve stuck · ${Math.round(s.pressure)} psi`, "At 255 psi the boiler bursts", "Strike the valve lever free (Stokehold, aft of the boilers)", STATIONS.safety);
  if (s.overload) add(3, "overload", `Dynamo overloading · ${Math.ceil(s.overload.timer)} s`, `Card order: ${s.overload.order.join(" → ")}`, "Flip the switches in order (Engine Room, upper walkway)", STATIONS.switchboard);
  if (s.breakerTripped) add(2, "breaker", "Lights out · main fuse tripped", "No electric light anywhere", "Reset it at the switchboard (Engine Room, upper walkway)", STATIONS.switchboard);
  else if (!s.power && !s.blackout) add(2, "power", "Lights out · dynamo stopped", "Not enough steam", "Raise steam", STATIONS.furnaces[1], s.furnaces.every((f) => f > 0.85));
  for (const [id, progress] of Object.entries(s.lampsOut ?? {})) {
    const lamp = BULBS.find((entry) => entry.id === id);
    const room = lamp && getRoom(lamp.room);
    if (room) add(1, `bulb-${id}`, `Bulb burnt out · ${room.name}`, progress > 0 ? "Half screwed in" : "The room is dark", "Change it (hold E under the lamp)", { x: lamp.x, y: room.y });
  }
  if (s.bearing.state === "hot") {
    // Tom minds the bearing while he lives (crew.js)
    if (state.crew?.boy?.alive) add(1, "bearing", `Propeller shaft overheating · ${Math.ceil(s.bearing.timer)} s`, "Tom is oiling it", "Nothing to do: Tom has it", STATIONS.bearing, true);
    else add(2, "bearing", `Propeller shaft overheating · ${Math.ceil(s.bearing.timer)} s`, "It will seize and cripple the engine", "Oil it in the Shaft Tunnel (hold E)", STATIONS.bearing);
  }
  if (s.bearing.state === "seized") add(3, "bearing", "Propeller shaft seized · engine limited to SLOW", "", "Free it in the Shaft Tunnel (hold E)", STATIONS.bearing);
  if (waterLevel(s, getCompartment("machinery")) > FLOORS.tank + 1.8) add(3, "engine-drowned", "Engine room flooded", "Engine and pumps have stopped", "Use the hand pump on the front deck and plug the leaks", null);
  for (const lantern of state.lanterns) {
    if (lantern.fallen) add(0, `lantern-${lantern.x}`, `Lantern down · ${roomName(lantern.room)}`, "", "Pick it up (F)", { x: lantern.x, y: lantern.y });
  }
  for (const hook of storyHooks.alerts) alerts.push(...hook(state));
  for (const hook of storyHooks.combatAlerts ?? []) alerts.push(...hook(state));
  for (const hook of storyHooks.endingAlerts ?? []) alerts.push(...hook(state));
  alerts.sort((a, b) => b.severity - a.severity);
  return alerts;
}
