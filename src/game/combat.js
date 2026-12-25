// Fighting back. The Merrow carries what a 1920s collier might: three old service rifles
// and a box of cartridges in the captain's arms locker, the engineers' bench where spent
// brass can be reloaded, and a 4-inch gun on the forecastle head left over from the war,
// with a handful of shells in the bosun's store.
//
// What comes aboard in the night can be killed. What rises at dawn cannot: the most the
// crew can do is drive its limbs back and keep it from breaking her until the sun is up.
import { CONNECTORS, FLOORS, HATCHES, LAMPS, ROOMS, connectorLength, connectorPoint, floorNameAt, getRoom, roomAt, roomContaining, walkableSpan } from "./ship.js";
import { STATIONS, addBreach, compartmentAt, crewLoad, getCompartment, heavySea, log, random, seaLevelAt, storyHooks, strike } from "./systems.js";
import { NIGHT_END, REVEAL_AT, clamp } from "./world.js";
import { echoAt } from "./loop.js";

export const ARMS = {
  locker: { x: 55.3, y: FLOORS.upper, where: "Captain's Quarters (arms locker)" },
  bench: { x: 36.4, y: FLOORS.tank, where: "Engine Room (engineers' bench)" },
  gun: { x: 94.0, y: FLOORS.upper, where: "Forecastle Head (deck gun)" },
  shells: { x: 85.8, y: FLOORS.tween, where: "Bosun's Store (shell locker)" },
};

const POUCH = 15; // cartridges one watchkeeper can carry
const RIFLE_RANGE = 16;
const RIFLE_COOLDOWN = 1.1; // a bolt to work between shots
const BOARDER_SPEED = 2.05; // a little faster than walking, much slower than running
const BOARDER_CLIMB = 1.4;
const SEIZE_RANGE = 0.65;
const ECHO_GRACE = 25; // real seconds after the hour comes back before its echo can take anyone
const DRAG_AFTER = 7;

// How long the dawn takes, in real seconds, whatever the length of the night
export const FINALE_SECONDS = 200;

export function createArms() {
  return { rifles: 3, cartridges: 30, powder: 45, shells: 7, gunLoaded: false, gunCool: 0 };
}

// ───────────────────────────── helpers ─────────────────────────────
function at(player, station, range = 0.8) {
  return player.mode === "walk" && Math.abs(player.y - station.y) < 0.01 && Math.abs(player.x - station.x) <= range;
}

function sound(state, name, x = 48, y = 0) {
  state.events.push({ type: "sound", name, x, y });
}

function alive(player, state) {
  return !player.away && !(player.down > state.seconds);
}

function sameSpan(ax, bx, y) {
  const floor = floorNameAt(y);
  if (!floor) return false;
  const span = walkableSpan(floor, ax);
  return span && bx >= span.x0 - 0.5 && bx <= span.x1 + 0.5;
}

function roomName(x, y) {
  return (roomAt(x, y) ?? roomContaining(x, y + 0.3))?.name ?? "deck";
}

// ───────────────────────────── the dawn ─────────────────────────────
// Seconds since the dawn began, on the real-time clock the dawn runs on.
export function finaleTime(clock) {
  return ((clock - REVEAL_AT) / (NIGHT_END - REVEAL_AT)) * FINALE_SECONDS;
}

export function inFinale(state) {
  return state.clock >= REVEAL_AT && !!state.story?.finale;
}

function startFinale(state) {
  const story = state.story;
  story.finale = { harm: 0, nextLimb: 13, nextSurge: 38, surge: null, limbs: [], recoil: 0, stage: 0, nextBoard: 26 };
}

// The beast's limbs and charges, its retreat at sunrise. Called every step during the dawn.
export function stepFinale(state, dt, weather) {
  const story = state.story;
  if (!story.finale) startFinale(state);
  const f = story.finale;
  const ft = finaleTime(state.clock);
  const load = crewLoad(state) ** 0.5;
  f.recoil = Math.max(0, f.recoil - dt * 0.25);

  if (f.stage === 0 && ft >= 1) {
    f.stage = 1;
    sound(state, "rise", 400, 0);
    state.events.push({ type: "shake", amount: 2 });
    log(state, "Grey dawn. Ahead of her the sea heaves up into a hill, and the hill keeps rising.", 3);
  } else if (f.stage === 1 && ft >= 7) {
    f.stage = 2;
    sound(state, "roar", 400, 100);
    state.events.push({ type: "shake", amount: 2.6 });
    state.events.push({ type: "beat", title: "It has risen", text: "It is not a wave. An eye larger than the ship opens and finds her, and the whole mountain begins to move towards her." });
    log(state, "An eye opens in it, larger than the ship. It has seen her. It is coming.", 3);
  } else if (f.stage === 2 && ft >= 11) {
    f.stage = 3;
    log(state, "Arm the crew: rifles in the captain's arms locker, shells for the forecastle gun in the bosun's store. Hold it off until the sun is up.", 2);
  } else if (f.stage === 3 && ft >= FINALE_SECONDS - 12) {
    f.stage = 4;
    f.limbs = [];
    f.surge = null;
    sound(state, "roar", 400, 100);
    log(state, "The sun clears the sea. It shrieks, a sound that goes on and on, and begins to sink back into the deep.", 2);
  }
  if (f.stage < 3 || f.stage >= 4) return;

  // Its limbs come over her side, one after another, faster as the dawn goes on
  if (ft >= f.nextLimb && f.limbs.length < 3) {
    const x = 8 + random(state) * 82;
    f.limbs.push({ id: state.systems.nextId++, x, born: state.seconds, slamAt: state.seconds + 8.5, hp: Math.round(3 * load), max: Math.round(3 * load), side: random(state) < 0.5 ? -1 : 1, state: "rise", until: null });
    sound(state, "limb", x, 4);
    f.nextLimb = ft + (17 - Math.min(7, ft / 25)) * (0.75 + random(state) * 0.5) / load;
  }
  for (const limb of [...f.limbs]) {
    if (limb.state === "rise" && limb.hp <= 0) {
      limb.state = "recoil";
      limb.until = state.seconds + 1.6;
      sound(state, "creature-hit", limb.x, 4);
      log(state, `The limb over the ${roomName(limb.x, FLOORS.main)} whips back into the sea.`, 0);
    } else if (limb.state === "rise" && state.seconds >= limb.slamAt) {
      limb.state = "slam";
      limb.until = state.seconds + 1.4;
      slam(state, limb);
    }
    if (limb.until !== null && state.seconds >= limb.until) f.limbs.splice(f.limbs.indexOf(limb), 1);
  }

  // Now and then the whole bulk of it comes at her bow
  if (!f.surge && ft >= f.nextSurge) {
    f.surge = { at: state.seconds + 15, warned: state.seconds };
    sound(state, "leviathan-near", 90, 0);
    log(state, "It is coming straight at her bow. Fire the gun!", 3);
  }
  if (f.surge && state.seconds >= f.surge.at) {
    f.surge = null;
    f.nextSurge = ft + 36 + random(state) * 14;
    ram(state, weather);
  }

  // Lesser things drop off it onto her decks
  if (ft >= f.nextBoard) {
    f.nextBoard = ft + 45 + random(state) * 25;
    spawnBoarders(state, Math.max(1, Math.round(1.5 * load)), "rail");
  }

  if (f.harm >= 1 && !state.outcome) {
    state.outcome = { type: "taken", clock: state.clock, reason: "It closed on her and broke her back across its own, and took her down into the dark." };
    log(state, "Her back breaks with a sound like a gun. It takes her down.", 3);
  }
}

function slam(state, limb) {
  const f = state.story.finale;
  const s = state.systems;
  // A bigger crew faces more limbs, so each blow takes less out of her
  f.harm += 0.075 / crewLoad(state) ** 0.5;
  sound(state, "limb-slam", limb.x, FLOORS.main);
  state.events.push({ type: "shake", amount: 3 });
  state.ship.heaveVel -= 0.8;
  state.ship.rollVel += 0.12 * limb.side;
  const c = compartmentAt(limb.x, FLOORS.tween);
  if (c && c.id !== "tunnel") addBreach(state, c.id, 0.35 + random(state) * 0.25, "crushed");
  for (const hatch of HATCHES) if (limb.x > hatch.x0 - 3 && limb.x < hatch.x1 + 3) s.hatches[hatch.id] = Math.max(0.1, s.hatches[hatch.id] - 0.5);
  for (const lamp of LAMPS) if (!lamp.deck && Math.abs(lamp.x - limb.x) < 4 && random(state) < 0.6) s.lampsOut[lamp.id] = 0;
  // Anyone on deck under it is thrown flat
  for (const player of Object.values(state.players)) {
    if (player.away || player.y < FLOORS.main - 0.01 || Math.abs(player.x - limb.x) > 3) continue;
    knockDown(state, player, 4, "The limb comes down beside you and the deck leaps. You are flat on the plates, ears ringing.");
  }
  log(state, `A limb as thick as the funnel comes down across her at the ${roomName(limb.x, FLOORS.main)}. Plates split.`, 3);
}

function ram(state, weather) {
  const f = state.story.finale;
  const s = state.systems;
  f.harm += 0.26;
  sound(state, "leviathan-pass", 90, 0);
  state.events.push({ type: "shake", amount: 4 });
  state.ship.heaveVel -= 1.8;
  state.ship.pitchVel -= 0.12;
  s.bowStress = Math.min(1, s.bowStress + 0.45);
  addBreach(state, random(state) < 0.5 ? "hold1" : "forepeak", 0.8 + random(state) * 0.4, "stove");
  heavySea(state, weather, 8);
  for (const player of Object.values(state.players)) {
    if (!player.away && player.x > 70 && player.y >= FLOORS.main - 0.01) knockDown(state, player, 4, "Her bow is flung up and you are thrown down the deck.");
  }
  log(state, "It strikes her bow head-on. She stops dead; everything aboard is thrown forward and the forepart of her is stove in.", 3);
}

export function knockDown(state, player, seconds, text) {
  player.down = state.seconds + seconds;
  player.working = null;
  player.peering = null;
  if (player.item) player.item = null;
  if (text) state.events.push({ type: "look", player: player.id, text });
}

// ───────────────────────────── boarders ─────────────────────────────
// Pale, many-legged things the size of a dog, come up over the rail or out of a flooded hold.
export function spawnBoarders(state, count, from = "rail") {
  const list = (state.boarders ??= []);
  const s = state.systems;
  let where = null;
  for (let i = 0; i < count; i += 1) {
    let x;
    let y;
    if (from === "hold") {
      const flooded = ROOMS.filter((room) => room.kind === "hold" && (s.water[compartmentAt((room.x0 + room.x1) / 2, room.y)?.id] ?? 0) > 20);
      const room = flooded.length ? flooded[Math.floor(random(state) * flooded.length)] : getRoom("hold2-tween");
      x = room.x0 + 1 + random(state) * (room.x1 - room.x0 - 2);
      y = room.y;
    } else {
      const deck = random(state) < 0.5 ? getRoom("aft-well") : getRoom("fore-well");
      x = deck.x0 + 2 + random(state) * (deck.x1 - deck.x0 - 4);
      y = deck.y;
    }
    list.push({ id: s.nextId++, x, y, mode: "walk", connector: null, t: 0, dir: 0, hp: 3, born: state.seconds, hitAt: -9, stun: 0, seize: null, seizeT: 0, chew: 6 + random(state) * 4, facing: 1, stride: 0 });
    where ??= { x, y };
  }
  if (where) {
    sound(state, "boarders", where.x, where.y);
    log(state, from === "hold" ? `The lamps in the ${roomName(where.x, where.y)} are dimming, and their light is running sideways, into something nobody can see.` : `Something came over the rail onto the ${roomName(where.x, where.y)}. Nobody saw it. The lamps there are bending towards it.`, 3);
  }
}

// ───────────────────────────── the wet ones ─────────────────────────────
// They come up out of flooded water and through the seams of sealed hatches. Nobody sees
// them; you see where they have been. Floors, walls and ceilings run wet in a trail, and
// the trail always leads to someone. Lantern light makes them steam, and steaming they can
// be seen, and shot, and they back away from it. They will not go near a lit furnace.
const WET_SPEED = 1.15;
const WET_STEAM_RANGE = 3.2;
const DROWN_AFTER = 6;

export function spawnWet(state, count = 1) {
  const list = (state.boarders ??= []);
  const s = state.systems;
  const sealed = Object.keys(s.sealed ?? {}).filter((id) => s.sealed[id]);
  let where = null;
  let how = "";
  for (let i = 0; i < count; i += 1) {
    let x;
    let y;
    const flooded = ROOMS.filter((room) => {
      const c = compartmentAt((room.x0 + room.x1) / 2, room.y);
      return c && c.id !== "machinery" && !room.open && (s.water[c.id] ?? 0) > 40 && !s.sealed?.[c.id];
    });
    if (sealed.length && (random(state) < 0.6 || !flooded.length)) {
      // Through the seams of a sealed hatch, onto the deck above it
      const hatch = HATCHES.find((h) => h.id === HOLD_HATCH_OF[sealed[Math.floor(random(state) * sealed.length)]]);
      x = hatch.x0 + random(state) * (hatch.x1 - hatch.x0);
      y = FLOORS.main;
      how = "seam";
    } else {
      const room = flooded.length ? flooded[Math.floor(random(state) * flooded.length)] : getRoom("hold2");
      x = room.x0 + 1 + random(state) * (room.x1 - room.x0 - 2);
      y = room.y;
      how = "water";
    }
    list.push({ id: s.nextId++, kind: "wet", x, y, mode: "walk", connector: null, t: 0, dir: 0, hp: 4, born: state.seconds, hitAt: -9, stun: 0, seize: null, seizeT: 0, chew: 0, facing: 1, stride: 0, steam: 0 });
    where ??= { x, y };
  }
  if (where) {
    sound(state, "wet", where.x, where.y);
    log(state, how === "seam"
      ? `Water is running out from under the sealed hatch onto the ${roomName(where.x, where.y)}, and it does not run downhill. It runs towards the crew.`
      : `In the ${roomName(where.x, where.y)} the water stirs, and wet marks start up out of it, across the floor and up the wall.`, 3);
  }
}

const HOLD_HATCH_OF = { hold4: "hatch4", hold3: "hatch3", hold2: "hatch2", hold1: "hatch1" };

// The engine and boiler rooms are a refuge while the furnaces burn
function hot(state, x, y) {
  return x > 41 && x < 57 && y < FLOORS.main && state.systems.furnaces.some((f) => f > 0.1);
}

// Lantern light on it: it steams, and shrinks away from whoever carries it
function lanternOn(state, b) {
  for (const p of Object.values(state.players)) {
    if (!p.carrying || p.away || p.mode !== "walk" || Math.abs(p.y - b.y) > 0.01) continue;
    if (Math.abs(p.x - b.x) < WET_STEAM_RANGE) return p;
  }
  for (const l of state.lanterns) {
    if (!l.fallen && Math.abs(l.y - b.y) < 0.01 && Math.abs(l.x - b.x) < WET_STEAM_RANGE * 0.8) return l;
  }
  return null;
}

function stepWet(state, b, dt) {
  const light = lanternOn(state, b);
  b.steam = light ? Math.min(1, b.steam + dt * 3) : Math.max(0, b.steam - dt * 0.8);
  if (b.seize) {
    const victim = state.players[b.seize];
    if (!victim || victim.away) {
      b.seize = null;
      return;
    }
    b.seizeT += dt;
    victim.drown = Math.min(1, b.seizeT / DROWN_AFTER);
    victim.x += (b.x - victim.x) * Math.min(1, dt * 3);
    if (b.seizeT >= DROWN_AFTER) {
      victim.seized = null;
      victim.struggle = 0;
      victim.drown = 0;
      knockDown(state, victim, 10, "Your lungs fill with sea water, standing on dry plates. Then it lets you go, and you are on your knees, coughing up the North Atlantic.");
      log(state, `${victim.name} is found half drowned in the ${roomName(victim.x, victim.y)}. The floor around them is soaked; the ceiling above them is soaked.`, 3);
      sound(state, "seize", b.x, b.y);
      state.boarders.splice(state.boarders.indexOf(b), 1);
    }
    return;
  }
  if (b.echo) return stepEcho(state, b);
  if (light && b.mode === "walk") {
    // It shrinks back from the light
    const floor = floorNameAt(b.y);
    const span = floor ? walkableSpan(floor, b.x) : null;
    if (span) {
      const away = Math.sign(b.x - light.x) || 1;
      b.x = clamp(b.x + away * WET_SPEED * 1.2 * dt, span.x0, span.x1);
      b.stride += WET_SPEED * dt;
      b.facing = away;
    }
    return;
  }
  const before = b.x;
  stepHunter(state, b, dt, WET_SPEED);
  if (hot(state, b.x, b.y)) {
    b.x = before;
    b.wander = b.x < 49 ? b.x - 6 : b.x + 6;
  }
}

// The hour that comes back: it walks where you walked an hour ago, to the minute,
// and the light does not turn it aside. Be somewhere else.
function stepEcho(state, b) {
  const at = echoAt(state.loop, b.echo, state.clock);
  if (!at) return;
  const dx = at.x - b.x;
  b.stride += Math.hypot(dx, at.y - b.y);
  if (Math.abs(dx) > 0.005) b.facing = Math.sign(dx);
  b.x = at.x;
  b.y = at.y;
  // While the ship is still coming back to itself, it only walks
  if (state.seconds - b.born < ECHO_GRACE) return;
  for (const player of Object.values(state.players)) {
    if (!alive(player, state) || player.seized || player.mode !== "walk") continue;
    if (Math.abs(player.x - b.x) < SEIZE_RANGE && Math.abs(player.y - b.y) < 0.6) {
      seize(state, b, player);
      state.events.push({ type: "look", player: player.id, text: "It is standing exactly where you stood an hour ago, and so are you. Cold water closes over your face. Hold E to tear free." });
      return;
    }
  }
}

function seize(state, b, target) {
  b.seize = target.id;
  b.seizeT = 0;
  target.seized = b.id;
  target.struggle = 0;
  target.working = null;
  target.peering = null;
  sound(state, "seize", b.x, b.y);
}

function targetOf(state, b) {
  let best = null;
  let bestCost = Infinity;
  for (const player of Object.values(state.players)) {
    if (!alive(player, state) || (player.seized && player.seized !== b.id)) continue;
    const cost = Math.abs(player.x - b.x) + Math.abs(player.y - b.y) * 5;
    if (cost < bestCost && cost < 70) {
      best = player;
      bestCost = cost;
    }
  }
  return best;
}

function stepBoarder(state, b, dt) {
  if (state.seconds - b.born < 1.4) return; // still dragging itself over the rail
  if (b.stun > 0) {
    b.stun -= dt;
    return;
  }
  if (b.kind === "wet") return stepWet(state, b, dt);
  if (b.seize) {
    const victim = state.players[b.seize];
    if (!victim || victim.away) {
      b.seize = null;
      return;
    }
    b.seizeT += dt;
    victim.x += (b.x - victim.x) * Math.min(1, dt * 3);
    if (b.seizeT >= DRAG_AFTER) {
      // It drags them off into the dark. They come to later, somewhere else, half drowned.
      victim.seized = null;
      victim.struggle = 0;
      victim.x = 89;
      victim.y = FLOORS.main;
      victim.mode = "walk";
      victim.connector = null;
      victim.room = "focsle";
      knockDown(state, victim, 7, "It drags you down into the dark water in the bilges. Somehow you come to, coughing, on the fo'c'sle floor.");
      log(state, `${victim.name} is dragged away into the dark below.`, 3);
      sound(state, "seize", b.x, b.y);
      state.boarders.splice(state.boarders.indexOf(b), 1);
    }
    return;
  }
  stepHunter(state, b, dt, BOARDER_SPEED);
}

// Hunting: along its own deck to whoever is nearest, by the stairs to another
function stepHunter(state, b, dt, speed) {
  const s = state.systems;
  const target = targetOf(state, b);
  if (b.mode === "climb") return climb(state, b, dt);
  const floor = floorNameAt(b.y);
  const span = floor ? walkableSpan(floor, b.x) : null;
  if (!span) return;
  let goal = null;
  if (target && target.mode === "walk" && Math.abs(target.y - b.y) < 0.01 && target.x >= span.x0 - 0.5 && target.x <= span.x1 + 0.5) {
    goal = target.x;
    if (Math.abs(target.x - b.x) < SEIZE_RANGE && !target.seized) {
      seize(state, b, target);
      state.events.push({ type: "look", player: target.id, text: b.kind === "wet" ? "Cold water closes over your face, out of nowhere. You are drowning. Hold E to tear free." : "It has you. Hold E to tear free, or shout for a rifle." });
      return;
    }
  } else if (target) {
    // Find stairs that lead towards whoever it is after
    const up = target.y > b.y;
    let best = null;
    let bestCost = Infinity;
    for (const c of CONNECTORS) {
      const end = up ? c.bottom : c.top;
      const other = up ? c.top : c.bottom;
      if (Math.abs(end.y - b.y) > 0.01 || end.x < span.x0 - 0.6 || end.x > span.x1 + 0.6) continue;
      const cost = Math.abs(end.x - b.x) + Math.abs(other.x - target.x) * 0.4;
      if (cost < bestCost) {
        best = c;
        bestCost = cost;
      }
    }
    if (best) {
      const end = up ? best.bottom : best.top;
      goal = end.x;
      if (Math.abs(end.x - b.x) < 0.2) {
        b.mode = "climb";
        b.connector = best.id;
        b.t = up ? 0 : 1;
        b.dir = up ? 1 : -1;
        return;
      }
    }
  }
  if (goal === null) {
    // Nobody it can reach: it goes about the ship tearing at whatever it finds
    b.wander ??= b.x;
    if (Math.abs(b.wander - b.x) < 0.3) b.wander = span.x0 + random(state) * (span.x1 - span.x0);
    goal = b.wander;
    b.chew -= dt;
    if (b.chew <= 0 && b.kind !== "wet") {
      b.chew = 7 + random(state) * 5;
      const room = roomAt(b.x, b.y);
      const lamp = LAMPS.find((l) => !l.deck && l.room === room?.id && s.lampsOut[l.id] === undefined);
      if (lamp) {
        s.lampsOut[lamp.id] = 0;
        sound(state, "bulb-pop", lamp.x, lamp.y);
      } else if (b.y < seaLevelAt(s, b.x) - 0.5 && random(state) < 0.35) {
        const c = compartmentAt(b.x, b.y);
        if (c && c.id !== "tunnel") addBreach(state, c.id, 0.12, "bitten");
      }
    }
  }
  const dx = goal - b.x;
  const step = Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
  b.x = clamp(b.x + step, span.x0, span.x1);
  if (Math.abs(step) > 1e-4) b.facing = Math.sign(step);
  b.stride += Math.abs(step);
}

function climb(state, b, dt) {
  const c = CONNECTORS.find((entry) => entry.id === b.connector);
  if (!c) {
    b.mode = "walk";
    return;
  }
  b.t += (b.dir * BOARDER_CLIMB * dt) / connectorLength(c);
  if (b.t >= 1 || b.t <= 0) {
    const end = b.t >= 1 ? c.top : c.bottom;
    const next = CONNECTORS.find((entry) => entry !== c && (b.dir > 0 ? near(entry.bottom, end) : near(entry.top, end)));
    // Whoever it is after may be on the landing, half way down a long flight: step off there
    const target = targetOf(state, b);
    if (next && !(target && Math.abs(target.y - end.y) < 0.01)) {
      b.connector = next.id;
      b.t = b.dir > 0 ? 0 : 1;
    } else {
      b.mode = "walk";
      b.connector = null;
      b.x = end.x;
      b.y = end.y;
      return;
    }
  }
  const active = CONNECTORS.find((entry) => entry.id === b.connector);
  const point = connectorPoint(active, b.t);
  b.x = point.x;
  b.y = point.y;
  b.stride += BOARDER_CLIMB * dt;
}

function near(a, b) {
  return Math.abs(a.x - b.x) < 0.01 && Math.abs(a.y - b.y) < 0.01;
}

function hurtBoarder(state, b, damage) {
  b.hp -= damage;
  b.hitAt = state.seconds;
  b.stun = Math.max(b.stun, 0.5);
  if (b.hp > 0) return sound(state, "creature-hit", b.x, b.y);
  const victim = b.seize && state.players[b.seize];
  if (victim) {
    victim.seized = null;
    victim.struggle = 0;
    victim.drown = 0;
  }
  state.boarders.splice(state.boarders.indexOf(b), 1);
  sound(state, "creature-die", b.x, b.y);
  state.events.push({ type: "corpse", x: b.x, y: b.y, facing: b.facing });
  if (b.kind === "wet") log(state, `Something in the ${roomName(b.x, b.y)} bursts like a wave against a wall. Gallons of sea water slap down onto the floor, and the wet marks stop.`, 0);
  else log(state, `The dark in the ${roomName(b.x, b.y)} comes apart. All the light it drank spills out at once, and then the lamps burn steady.`, 0);
}

// ───────────────────────────── each step ─────────────────────────────
export function stepCombat(state, dt, weather) {
  if (state.outcome) {
    if (state.outcome.type === "survived") state.boarders = [];
    return;
  }
  const arms = (state.systems.arms ??= createArms());
  arms.gunCool = Math.max(0, arms.gunCool - dt);
  for (const player of Object.values(state.players)) {
    player.cool = Math.max(0, (player.cool ?? 0) - dt);
    if (player.down && player.down <= state.seconds) player.down = 0;
    if (player.seized && !state.boarders?.some((b) => b.id === player.seized)) player.seized = null;
    if (!player.seized && player.drown) player.drown = Math.max(0, player.drown - dt * 0.5);
  }
  for (const b of [...(state.boarders ?? [])]) stepBoarder(state, b, dt);
  if (state.clock >= REVEAL_AT) stepFinale(state, dt, weather);
}

// ───────────────────────────── actions ─────────────────────────────
// Whatever is trying to kill you comes before any other work.
function urgentActions(state, player) {
  const list = [];
  if (player.seized) {
    list.push({
      id: "struggle", kind: "hold", enabled: true, progress: player.struggle ?? 0,
      label: "Tear yourself free", hint: "Hold to wrench out of its grip before it drags you off",
      run(dt) {
        player.struggle = (player.struggle ?? 0) + dt / 2.4;
        if (player.struggle >= 1) {
          const b = state.boarders?.find((entry) => entry.id === player.seized);
          player.seized = null;
          player.struggle = 0;
          player.drown = 0;
          if (b) {
            b.seize = null;
            b.stun = 2;
            // Thrown back, but never past a bulkhead or off the edge of the deck
            const floor = floorNameAt(b.y);
            const span = (floor && (walkableSpan(floor, b.x) ?? walkableSpan(floor, player.x))) || { x0: 0.5, x1: 95.5 };
            b.x = clamp(b.x + (b.x >= player.x ? 1.6 : -1.6), span.x0, span.x1);
          }
          sound(state, "creature-hit", player.x, player.y);
        }
      },
    });
    return list;
  }
  const arms = state.systems.arms;
  // A rifle: the nearest thing you can see down your own deck
  if (player.rifle) {
    const target = rifleTarget(state, player);
    if (target) {
      list.push({
        id: "shoot", kind: "tap", enabled: player.rounds > 0 && !(player.cool > 0),
        label: target.kind === "limb" ? "Shoot the limb" : "Shoot it",
        hint: player.rounds > 0 ? `${player.rounds} rounds · ${player.cool > 0 ? "working the bolt" : "fire"}` : "Out of cartridges: arms locker, or reload brass at the engineers' bench",
        run() {
          player.rounds -= 1;
          player.cool = RIFLE_COOLDOWN;
          player.facing = Math.sign(target.x - player.x) || player.facing;
          // The wet ones can hardly be hit unless lantern light has them steaming
          const chance = target.kind === "limb" ? 0.85 : target.ref.kind === "wet" ? (target.ref.steam > 0.3 ? 0.9 : 0.25) : 0.78;
          const hit = random(state) < chance;
          state.events.push({ type: "shot", x0: player.x + player.facing * 0.5, y0: player.y + 1.35, x1: target.x, y1: target.y, hit, player: player.id });
          sound(state, "rifle", player.x, player.y);
          if (!hit) return;
          if (target.kind === "limb") {
            target.ref.hp -= 1;
            target.ref.hitAt = state.seconds;
            sound(state, "creature-hit", target.x, target.y);
          } else hurtBoarder(state, target.ref, 1);
        },
      });
    }
  }
  // Or whatever is in your hands: a shovel, a prop, a boot
  const close = state.boarders?.find((b) => b.mode === "walk" && Math.abs(b.y - player.y) < 0.01 && Math.abs(b.x - player.x) < 1.6);
  if (close) {
    const gauge = { period: 1.2, offset: close.id * 0.31, zone: [0.6, 0.85] };
    list.push({
      id: `beat-${close.id}`, kind: "timing", gauge, enabled: true, progress: 1 - close.hp / 3,
      label: player.rifle ? "Club it with the rifle butt" : "Beat it off",
      hint: "Strike when the needle is in the marked zone",
      run() {
        strike(state, player, gauge, () => hurtBoarder(state, close, 1), () => {});
      },
    });
  }
  return list;
}

function rifleTarget(state, player) {
  if (player.mode !== "walk") return null;
  let best = null;
  let bestDistance = RIFLE_RANGE;
  for (const b of state.boarders ?? []) {
    if (b.mode !== "walk" || Math.abs(b.y - player.y) > 0.01 || !sameSpan(player.x, b.x, player.y)) continue;
    const distance = Math.abs(b.x - player.x);
    if (distance < bestDistance) {
      best = { kind: "boarder", ref: b, x: b.x, y: b.y + 0.4 };
      bestDistance = distance;
    }
  }
  const room = roomAt(player.x, player.y);
  if (!best && room?.open) {
    for (const limb of state.story?.finale?.limbs ?? []) {
      if (limb.state !== "rise") continue;
      const distance = Math.abs(limb.x - player.x);
      if (distance < RIFLE_RANGE + 6 && distance < bestDistance + 6) {
        best = { kind: "limb", ref: limb, x: limb.x, y: FLOORS.main + 6 };
        bestDistance = distance;
      }
    }
  }
  return best;
}

function stationActions(state, player) {
  const list = [];
  const arms = (state.systems.arms ??= createArms());
  if (at(player, ARMS.locker, 0.9)) {
    if (!player.rifle) {
      list.push({
        id: "arms-rifle", kind: "tap", enabled: arms.rifles > 0, label: "Take a rifle",
        hint: arms.rifles > 0 ? `${arms.rifles} left in the locker · comes with 5 rounds` : "The locker is empty",
        run() {
          arms.rifles -= 1;
          player.rifle = true;
          const take = Math.min(5, arms.cartridges);
          arms.cartridges -= take;
          player.rounds = (player.rounds ?? 0) + take;
          sound(state, "rifle-bolt", player.x, player.y);
        },
      });
    }
    list.push({
      id: "arms-rounds", kind: "tap", enabled: arms.cartridges > 0 && (player.rounds ?? 0) < POUCH,
      label: "Take cartridges",
      hint: arms.cartridges > 0 ? `${arms.cartridges} in the box · you carry ${player.rounds ?? 0}/${POUCH}` : "The box is empty: reload brass at the engineers' bench",
      run() {
        const take = Math.min(POUCH - (player.rounds ?? 0), arms.cartridges, 10);
        arms.cartridges -= take;
        player.rounds = (player.rounds ?? 0) + take;
        sound(state, "rifle-bolt", player.x, player.y);
      },
    });
    if (player.rifle) {
      list.push({
        id: "arms-return", kind: "tap", enabled: true, label: "Put the rifle back", hint: "Someone else may need it",
        run() {
          player.rifle = false;
          arms.rifles += 1;
        },
      });
    }
  }
  if (at(player, ARMS.bench, 1)) {
    // More hands bring more of them aboard, so the same powder goes further for a bigger crew
    const left = Math.floor(arms.powder * crewLoad(state) + 1e-6);
    list.push({
      id: "bench-load", kind: "hold", enabled: left > 0 && (player.rounds ?? 0) < POUCH, progress: player.loading ?? 0,
      label: "Reload cartridges",
      hint: left <= 0 ? "No powder left" : (player.rounds ?? 0) >= POUCH ? "Your pouch is full" : `Melt lead, press bullets, fill the brass · powder for ${left} more`,
      run(dt) {
        player.loading = (player.loading ?? 0) + dt / 6;
        if (player.loading >= 1) {
          player.loading = 0;
          const made = Math.min(5, left, POUCH - (player.rounds ?? 0));
          arms.powder = Math.max(0, arms.powder - made / crewLoad(state));
          player.rounds = (player.rounds ?? 0) + made;
          sound(state, "rifle-bolt", player.x, player.y);
        }
      },
    });
  }
  if (at(player, ARMS.shells, 1)) {
    if (player.item === "shell") {
      list.push({ id: "shell-return", kind: "tap", enabled: true, label: "Put the shell back", hint: "", run() { player.item = null; arms.shells += 1; } });
    } else if (!player.item) {
      list.push({
        id: "shell-take", kind: "tap", enabled: arms.shells > 0, label: "Take a 4-inch shell",
        hint: arms.shells > 0 ? `${arms.shells} left · carry it up to the gun on the forecastle head` : "No shells left",
        run() {
          arms.shells -= 1;
          player.item = "shell";
          sound(state, "timber", player.x, player.y);
        },
      });
    }
  }
  if (at(player, ARMS.gun, 1.2)) {
    if (!arms.gunLoaded) {
      list.push({
        id: "gun-load", kind: "hold", enabled: player.item === "shell", progress: player.ramming ?? 0,
        label: "Load the gun", hint: player.item === "shell" ? "Hold to ram the shell home and close the breech" : "Fetch a shell from the bosun's store below",
        run(dt) {
          player.ramming = (player.ramming ?? 0) + dt / 2;
          if (player.ramming >= 1) {
            player.ramming = 0;
            player.item = null;
            arms.gunLoaded = true;
            sound(state, "rifle-bolt", player.x, player.y);
          }
        },
      });
    } else {
      const f = state.story?.finale;
      const target = f?.surge ? "surge" : f?.limbs?.find((limb) => limb.state === "rise") ? "limb" : null;
      const gauge = { period: 2.0, offset: 0.4, zone: [0.44, 0.6] };
      list.push({
        id: "gun-fire", kind: "timing", gauge, enabled: !!target && arms.gunCool <= 0,
        label: target === "surge" ? "Fire at it!" : "Fire at the limb",
        hint: target ? "Lay the gun: fire when the needle is in the marked zone" : "Loaded. Nothing to fire at yet",
        run() {
          const hit = inGauge(state, gauge);
          arms.gunLoaded = false;
          arms.gunCool = 1.5;
          sound(state, "gun", player.x, player.y);
          state.events.push({ type: "shake", amount: 1.2 });
          state.events.push({ type: "gunfire", hit, target });
          state.events.push({ type: "timing", player: player.id, hit });
          if (!hit) {
            log(state, "The shell goes wide and bursts in the sea.", 1);
            return;
          }
          if (target === "surge") {
            f.surge = null;
            f.nextSurge = finaleTime(state.clock) + 34 + random(state) * 12;
            f.recoil = 1;
            f.harm = Math.max(0, f.harm - 0.04);
            sound(state, "roar", 400, 100);
            log(state, "The shell bursts against it. It bellows and draws back, and the sea boils where it was.", 0);
          } else {
            const limb = f.limbs.find((entry) => entry.state === "rise");
            if (limb) limb.hp = 0;
          }
        },
      });
    }
  }
  return list;
}

function inGauge(state, gauge) {
  // Mirrors systems.inZone without its sound, so the gun has its own report
  for (let back = 0; back <= 0.34; back += 0.04) {
    const t = ((state.seconds - back + gauge.offset) / gauge.period) % 1;
    const v = t < 0.5 ? t * 2 : 2 - t * 2;
    if (v >= gauge.zone[0] && v <= gauge.zone[1]) return true;
  }
  return false;
}

// ───────────────────────────── alerts ─────────────────────────────
function combatAlerts(state) {
  const list = [];
  for (const player of Object.values(state.players)) {
    if (!player.seized) continue;
    const wet = state.boarders?.find((b) => b.id === player.seized)?.kind === "wet";
    list.push({ severity: 3, id: `seized-${player.id}`, title: wet ? `${player.name} is drowning!` : `${player.name} is seized!`, detail: wet ? "Drowning on a dry floor" : "It will drag them off", fix: wet ? "Tear free, or bring a lantern and shoot" : "Shoot it or beat it off", where: { x: player.x, y: player.y }, guide: wet ? "wet" : "boarders" });
  }
  for (const b of state.boarders ?? []) {
    if (b.seize) continue;
    if (b.kind === "wet") {
      list.push({ severity: 3, id: `boarder-${b.id}`, title: `Wet marks · ${roomName(b.x, b.y)}`, detail: "Something unseen, leaving water wherever it goes. It is coming for the crew", fix: "Light it with a lantern so it steams, then shoot. It will not go near the furnaces", where: { x: b.x, y: Math.round(b.y * 100) / 100 }, guide: "wet" });
      continue;
    }
    list.push({ severity: 3, id: `boarder-${b.id}`, title: `The light is bending · ${roomName(b.x, b.y)}`, detail: "Something unseen drinks the lamps and hunts the crew", fix: "Shoot into the dark where the light runs: rifles in the captain's arms locker", where: { x: b.x, y: Math.round(b.y * 100) / 100 }, guide: "boarders" });
  }
  const f = state.story?.finale;
  if (f && f.stage >= 3 && f.stage < 4) {
    list.push({ severity: f.harm > 0.6 ? 3 : 2, id: "beast-harm", title: `It is breaking her · ${Math.round(f.harm * 100)}%`, detail: `Hold it off until the sun is up · ${Math.max(0, Math.ceil(FINALE_SECONDS - 12 - finaleTime(state.clock)))} s`, fix: "Shoot the limbs, fire the gun when it charges", where: null, guide: "dawn" });
    if (f.surge) list.push({ severity: 3, id: "beast-surge", title: `It is coming at her bow · ${Math.max(0, Math.ceil(f.surge.at - state.seconds))} s`, detail: "Rammed, her bow is stove in", fix: "Fire the 4-inch gun on the forecastle head (shells in the bosun's store)", where: ARMS.gun, guide: "surge" });
    for (const limb of f.limbs) {
      if (limb.state !== "rise") continue;
      list.push({ severity: 3, id: `limb-${limb.id}`, title: `A limb over the ${roomName(limb.x, FLOORS.main)} · ${Math.max(0, Math.ceil(limb.slamAt - state.seconds))} s`, detail: `${limb.hp} more hits drive it off`, fix: "Shoot it from the open deck, or fire the gun", where: { x: limb.x, y: FLOORS.main }, guide: "limb" });
    }
  }
  return list;
}

// Registered by assignment, so reloading this module never registers twice
storyHooks.urgent = [urgentActions];
storyHooks.combat = [stationActions];
storyHooks.combatAlerts = [combatAlerts];
