import { LAMPS, ROOMS, DOORS, FLOORS, getRoom, roomContaining, CONNECTORS } from "../game/ship.js";
import { hash, lightningStrikesBetween, seaHeight } from "../game/world.js";
import { STATIONS } from "../game/systems.js";
import { REVEAL_AT } from "../game/world.js";
import { beastX, rogueWave } from "./leviathan.js";
import { finaleTime } from "../game/combat.js";
import { drawWorld } from "./scene.js";
import { LightingCompositor, MAX_LIGHTS } from "./lighting.js";

const FLOORS_TANK = -5.2;
const LANTERN_COLOUR = [1.0, 0.72, 0.4];
const WARM_BULB = [1.0, 0.84, 0.6];
const COOL_BULB = [0.82, 0.88, 0.84];

function layer(width, height, options) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d", options) };
}

// The nearest thing aboard close enough to pull at a light, and how hard it pulls
function drinker(state, x, y, range = 6.5) {
  let best = null;
  for (const b of state.boarders ?? []) {
    if (b.kind === "wet" || Math.abs(b.y + 1 - y) > 2.6) continue;
    const d = Math.hypot(b.x - x, b.y + 1.05 - y);
    if (d < range && (!best || d < best.d)) best = { d, x: b.x, y: b.y + 1.05, k: (1 - d / range) * Math.min(1, (state.seconds - b.born) / 2) };
  }
  return best;
}
const index = (lamp) => LAMPS.indexOf(lamp);

// The hour comes back: seconds of guttering before every light in her goes out at once
export const REWIND_CUT = 3;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.quality = matchMedia("(pointer: coarse)").matches ? 0.75 : 1;
    try {
      this.compositor = new LightingCompositor(canvas);
    } catch (error) {
      console.warn("WebGL2 unavailable, using the simple renderer.", error);
      this.compositor = null;
      this.fallbackCtx = canvas.getContext("2d");
    }
    this.zoom = 1;
    this.focus = null;
    this.display = new Map();
    this.spray = [];
    this.bolt = null;
    this.whistleUntil = 0;
    this.lastSeconds = 0;
    this.crank = 0;
    this.shake = 0;
    this.shots = [];
    this.gunAt = -9;
    this.gunHitAt = -9;
    this.colossusFrames = 0;
    this.faceAt = -99;
    // The hour that comes back: real seconds since the bell struck (see REWIND_* below)
    this.rewindAt = -99;
    this.faceKind = 0;
    this.pull = 0;
    this.peer = 0;
    this.deep = 0;
    this.tint = layer(2048, 420);
    this.size = { width: 0, height: 0 };
  }

  setZoom(zoom) {
    this.zoom = Math.min(1.9, Math.max(0.22, zoom));
  }

  resize() {
    const cssW = this.canvas.clientWidth || innerWidth;
    const cssH = this.canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.quality;
    const width = Math.max(320, Math.round(cssW * dpr));
    const height = Math.max(200, Math.round(cssH * dpr));
    if (width === this.size.width && height === this.size.height) return;
    this.size = { width, height, cssW, cssH, dpr };
    this.canvas.width = width;
    this.canvas.height = height;
    this.layers = {
      fg: layer(width, height),
      bg: layer(Math.round(width / 2), Math.round(height / 2), { alpha: false }),
      mask: layer(Math.round(width / 2), Math.round(height / 2), { alpha: false }),
    };
  }

  // Ship-local → world placement for the current ship motion
  shipToWorld(state) {
    const ship = state.ship;
    return new DOMMatrix().translateSelf(48, ship.heave).rotateSelf((ship.pitch * 180) / Math.PI).translateSelf(-48, 0);
  }

  render(state, conditions, viewerId, realDt) {
    this.resize();
    const { width, height, cssH, cssW, dpr } = this.size;
    const shipToWorld = this.shipToWorld(state);

    // Camera follows the watchkeeper, leading a little in the direction they face.
    const me = state.players[viewerId] ?? Object.values(state.players)[0];
    const target = me ? shipToWorld.transformPoint(new DOMPoint(me.x + (me.facing || 1) * 1.4, me.y + 1.15)) : new DOMPoint(48, 4);
    // A heavy sea shudders through the whole ship
    this.shake = Math.max(0, this.shake - realDt * 0.6);
    if (this.shake > 0) {
      target.x += (Math.random() - 0.5) * this.shake * 0.5;
      target.y += (Math.random() - 0.5) * this.shake * 0.5;
    }
    // The engine turns at the ship's speed: 72 rpm at seven knots
    this.crank += realDt * (state.systems.speed / 7) * (72 / 60) * Math.PI * 2;
    // At dawn the camera draws back until the ship is a speck before the thing that has risen
    // ...for a few seconds only, then back to the deck where the fight is
    const ft = state.clock >= REVEAL_AT ? finaleTime(state.clock) : -1;
    const cine = ft >= 0 ? 0.92 * smoothstep(ft / 3) * (1 - smoothstep((ft - 9) / 3)) : 0;
    if (cine > 0) {
      target.x += (beastX(state) * 0.62 - target.x) * cine;
      target.y += (150 - target.y) * cine;
    }
    // Big moments pull the camera back so you can see them coming: the great sea
    // rolling down on her, or something passing the hull when the sea breaks in.
    const wave = rogueWave(state);
    // Something passing under her: for a few seconds the camera sinks to the keel to show it.
    const glimpse = state.story?.glimpse;
    // It goes by: the camera draws right back to show the whole length of it along her side
    const goingBy = glimpse?.kind === "pass" && state.seconds - glimpse.from > 0.5 && state.seconds < glimpse.until - 1.5;
    // Before the flash, the camera rises to give the sky to the storm
    const skyward = glimpse?.kind === "colossus" && state.seconds > glimpse.from && state.seconds < glimpse.until;
    // The hour comes back: the camera draws back to show the whole ship go dark and light again
    const rewinding = this.rewindAge() < 11;
    const passing = glimpse?.kind === "shadow" && state.seconds - glimpse.from > 1.5 && state.seconds - glimpse.from < (glimpse.close ? 10 : 8);
    // At a porthole, look out and down into the sea
    const peering = me?.peering && me.mode === "walk";
    this.peer += ((peering ? 1 : 0) - this.peer) * (1 - Math.exp(-realDt * (peering ? 1.2 : 2.5)));
    let pullTo = 0;
    let deep = 0;
    // When it charges her bow, draw back so the crew can see it coming
    const charging = state.story?.finale?.surge;
    if (wave && wave.toGo < 16 && wave.toGo > -4) pullTo = 1;
    else if (goingBy || skyward || rewinding) pullTo = 1;
    else if (charging && cine === 0) pullTo = 0.75;
    else if (peering) {
      pullTo = 0.8;
      deep = 1;
    } else if (passing) {
      pullTo = 0.6;
      deep = 0.85;
    }
    else if (state.systems.breaches.some((b) => b.at !== undefined && state.seconds - b.at < 5 && state.seconds >= b.at)) pullTo = 0.45;
    else if (state.systems.lastSea && state.seconds - state.systems.lastSea.at < 2.5 && state.systems.lastSea.severity > 7) pullTo = 0.35;
    this.pull += (pullTo - this.pull) * (1 - Math.exp(-realDt * (pullTo > this.pull ? 1.4 : 0.8)));
    if (this.pull > 0.01 && cine === 0) {
      const p = smoothstep(this.pull);
      const middle = wave ? (shipToWorld.transformPoint(new DOMPoint(48, 0)).x + Math.min(wave.x, 175)) / 2 : target.x;
      target.x += (middle - target.x) * p * (wave ? 1 : 0);
      if (goingBy) {
        target.x += (shipToWorld.transformPoint(new DOMPoint(48, 0)).x - target.x) * p;
        target.y += (-5 - target.y) * p;
      } else if (rewinding) {
        target.x += (shipToWorld.transformPoint(new DOMPoint(48, 0)).x - target.x) * p;
        target.y += (4 - target.y) * p;
      } else if (skyward) {
        target.x += (shipToWorld.transformPoint(new DOMPoint(48, 0)).x - target.x) * p;
        target.y += (16 - target.y) * p;
      } else target.y += ((wave ? 3 : -2) - target.y) * p * (wave ? 1 : 0.5);
    }
    this.deep += (deep - this.deep) * (1 - Math.exp(-realDt * 1.2));
    if (this.deep > 0.01 && cine === 0) {
      // Down past the keel, into the dark water under her
      target.y += (-11 - target.y) * smoothstep(this.deep);
    }
    if (!this.focus || Math.hypot(this.focus.x - target.x, this.focus.y - target.y) > 30) this.focus = { x: target.x, y: target.y };
    const follow = 1 - Math.exp(-realDt * 4.5);
    this.focus.x += (target.x - this.focus.x) * follow;
    this.focus.y += (target.y - this.focus.y) * (1 - Math.exp(-realDt * 6));

    const pulled = Math.exp(Math.log(this.zoom) * (1 - smoothstep(this.pull)) + Math.log(Math.min(this.zoom, 0.085)) * smoothstep(this.pull));
    const zoom = Math.exp(Math.log(pulled) * (1 - cine) + Math.log(0.016) * cine);
    const ppm = Math.min(cssH / 8.5, cssW / 13) * dpr * zoom;
    const camRot = state.ship.pitch * 0.5;
    const cos = Math.cos(camRot);
    const sin = Math.sin(camRot);
    const a = ppm * cos;
    const b = ppm * sin;
    const c = ppm * sin;
    const d = -ppm * cos;
    // and the picture itself jolts, however far back the camera stands
    const jolt = this.shake > 0 ? this.shake * height * 0.012 : 0;
    const jx = (Math.random() - 0.5) * jolt;
    const jy = (Math.random() - 0.5) * jolt;
    const worldMatrix = new DOMMatrix([a, b, c, d, width / 2 - (a * this.focus.x + c * this.focus.y) + jx, height / 2 - (b * this.focus.x + d * this.focus.y) + jy]);
    const shipMatrix = worldMatrix.multiply(shipToWorld);
    this.shipMatrix = shipMatrix;
    const bgScale = this.layers.bg.canvas.width / width;
    const maskScale = this.layers.mask.canvas.width / width;
    const view = {
      width,
      height,
      ppm,
      focus: this.focus,
      worldMatrix,
      shipMatrix,
      bgWorldMatrix: new DOMMatrix().scaleSelf(bgScale, bgScale).multiply(worldMatrix),
      maskShipMatrix: new DOMMatrix().scaleSelf(maskScale, maskScale).multiply(shipMatrix),
      worldBounds: bounds(worldMatrix.inverse(), width, height),
      shipBounds: bounds(shipMatrix.inverse(), width, height),
    };
    view.worldWidth = view.worldBounds.x1 - view.worldBounds.x0;
    view.horizonScreenY = worldMatrix.transformPoint(new DOMPoint(this.focus.x, 0.9)).y;

    this.updateEffects(state, conditions, shipToWorld, realDt);
    const players = this.displayPlayers(state, realDt, me?.id);
    const fx = {
      players,
      spray: this.spray,
      bolt: this.bolt,
      whistleUntil: this.whistleUntil,
      cloudTint: this.tint,
      lampOn: (lamp) => this.lampOn(lamp, state, conditions),
      crank: this.crank,
      shots: this.shots,
      gunAt: this.gunAt,
      gunHitAt: this.gunHitAt,
      colossus: this.colossusFrames > 0,
      face: performance.now() / 1000 - this.faceAt < 1.6 ? { age: performance.now() / 1000 - this.faceAt, kind: this.faceKind, peer: smoothstep(this.peer) } : null,
    };
    if (this.colossusFrames > 0) this.colossusFrames -= 1;
    drawWorld(this.layers, view, state, conditions, fx);

    if (!this.compositor) return this.renderFallback(conditions);

    const lights = this.collectLights(state, conditions, shipMatrix, ppm, players, view, me);
    const inverse = shipMatrix.inverse();
    const { sky, weather } = conditions;
    // At night the deck is near black: you see the ship against the sky, and only
    // what a light falls on. Indoors there is no light at all but what you bring.
    const night = sky.darkness;
    // Never wholly black: a faint grey glimmer off the sea and sky lets you just make out shapes
    const floor = [0.022, 0.028, 0.04];
    const ambient = sky.ambient.map((v, i) => Math.max(v * (1 - night * 0.55), floor[i]));
    const indoor = sky.ambient.map((v, i) => (0.004 + v * 0.05) * (1 - night * 0.6) + (i === 2 ? 0.002 : 0));
    this.compositor.render({
      background: this.layers.bg.canvas,
      foreground: this.layers.fg.canvas,
      mask: this.layers.mask.canvas,
      width,
      height,
      skyAmbient: ambient,
      indoorAmbient: indoor,
      flash: weather.lightning,
      fog: Math.min(1, weather.fog * 0.9 + weather.rain * 0.25),
      fogColour: sky.horizon.map((v) => (v / 255) * 0.6 + 0.25),
      time: state.seconds,
      grain: 0.035 + sky.darkness * 0.02,
      vignette: 0.75 + sky.darkness * 0.5,
      peer: smoothstep(this.peer),
      dread: state.story?.dread ?? 0,
      screenToShip: new Float32Array([inverse.a, inverse.b, 0, inverse.c, inverse.d, 0, inverse.e, inverse.f, 1]),
      lights,
    });
  }

  // Where a point on the ship is on screen, in CSS pixels (for name tags)
  screenOf(x, y) {
    if (!this.shipMatrix) return null;
    const point = this.shipMatrix.transformPoint(new DOMPoint(x, y));
    const dpr = this.size.dpr;
    return { x: point.x / dpr, y: point.y / dpr };
  }

  // Smoothed position of a watchkeeper as last drawn
  displayed(id) {
    return this.display.get(id)?.view ?? null;
  }

  renderFallback(conditions) {
    const ctx = this.fallbackCtx;
    const { width, height } = this.size;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.layers.bg.canvas, 0, 0, width, height);
    ctx.drawImage(this.layers.fg.canvas, 0, 0);
    ctx.fillStyle = `rgba(0,0,0,${conditions.sky.darkness * 0.75})`;
    ctx.fillRect(0, 0, width, height);
  }

  displayPlayers(state, dt, viewerId) {
    const result = [];
    for (const id of this.display.keys()) if (!state.players[id]) this.display.delete(id);
    for (const player of Object.values(state.players)) {
      let display = this.display.get(player.id);
      if (!display) {
        display = { x: player.x, y: player.y, stride: player.stride };
        this.display.set(player.id, display);
      }
      const jump = Math.hypot(player.x - display.x, player.y - display.y);
      // Others arrive over the network in steps; ease them along more softly
      const blend = jump > 3 ? 1 : 1 - Math.exp(-dt * (player.id === viewerId ? 25 : 11));
      const prevX = display.x;
      const prevY = display.y;
      display.x += (player.x - display.x) * blend;
      display.y += (player.y - display.y) * blend;
      const speed = dt > 0 ? Math.hypot(display.x - prevX, display.y - prevY) / dt : 0;
      const connector = player.mode === "climb" ? CONNECTORS.find((entry) => entry.id === player.connector) : null;
      display.view = {
        id: player.id,
        x: display.x,
        y: display.y,
        facing: player.facing,
        mode: player.mode,
        climbKind: connector?.kind,
        stride: player.stride,
        carrying: player.carrying,
        moving: speed > 0.15,
        running: speed > 3.2,
        lanternWorld: display.view?.lanternWorld,
        colour: player.colour ?? 0,
        name: player.name,
        away: Boolean(player.away),
        rifle: Boolean(player.rifle),
        item: player.item,
        down: player.down > state.seconds,
        drown: player.drown ?? 0,
      };
      result.push(display.view);
    }
    return result;
  }

  updateEffects(state, conditions, shipToWorld, dt) {
    const { weather } = conditions;
    // Lightning bolts for the sky layer
    for (const strike of lightningStrikesBetween(this.lastSeconds, state.seconds, state.seed, weather.rain)) {
      this.bolt = { at: strike.at, x: strike.x, distance: strike.distance, seed: Math.floor(strike.at * 13) };
    }
    if (state.seconds < this.lastSeconds) this.bolt = null;
    this.lastSeconds = state.seconds;

    // Spray when the bow buries itself in a sea
    const bow = shipToWorld.transformPoint(new DOMPoint(93, 0.6));
    const sea = seaHeight(bow.x, state.seconds, weather.waves);
    if (sea > bow.y && state.ship.pitchVel < -0.01 && weather.waves > 1.5) {
      const count = Math.min(14, Math.round((sea - bow.y) * 20 * dt * 60));
      for (let i = 0; i < count; i += 1) {
        this.spray.push({
          x: bow.x + Math.random() * 4 - 1,
          y: sea,
          vx: -2 - Math.random() * 5 - weather.wind * 0.15,
          vy: 3 + Math.random() * 5 + weather.waves,
          r: 0.08 + Math.random() * 0.22,
          life: 1,
        });
      }
    }
    for (const drop of this.spray) {
      drop.vy -= 9.81 * dt;
      drop.vx -= weather.wind * 0.05 * dt;
      drop.x += drop.vx * dt;
      drop.y += drop.vy * dt;
      drop.life -= dt * 0.7;
    }
    this.spray = this.spray.filter((drop) => drop.life > 0).slice(-400);
  }

  rewindAge() {
    return performance.now() / 1000 - this.rewindAt;
  }

  lampOn(lamp, state, conditions) {
    const systems = state.systems;
    if (!systems.power || systems.lampsOut?.[lamp.id]) return false;
    // The hour comes back: the lights gutter faster and faster, every one in her goes out
    // at once, and then they come back on one by one from the stern to the bow
    const rewind = this.rewindAge();
    if (rewind >= 0 && rewind < 10) {
      if (rewind < REWIND_CUT) {
        if (hash(LAMPS.indexOf(lamp) * 13 + 5, Math.floor(rewind * 18)) < (rewind / REWIND_CUT) ** 2 * 0.9) return false;
      } else if (rewind < REWIND_CUT + 1.4 + (lamp.x / 96) * 4.5) return false;
    }
    // Electric lights stutter in heavy weather and brown out as steam falls.
    const storm = conditions.weather.rain * 0.6 + conditions.weather.waves * 0.06;
    const brownout = Math.max(0, (100 - systems.pressure) / 30);
    const index = LAMPS.indexOf(lamp);
    // When it goes by, the dynamo stutters and every light in her gutters
    const g = state.story?.glimpse;
    const dread = g?.kind === "pass" && state.seconds > g.from + 5 && state.seconds < g.until - 4 ? 0.4 : 0;
    return hash(index * 31 + 7, Math.floor(state.seconds * 9)) > storm * 0.012 + brownout * 0.35 + dread;
  }

  collectLights(state, conditions, shipMatrix, ppm, players, view, me) {
    const candidates = [];
    const t = state.seconds;
    const push = (x, y, radius, intensity, colour, clip, halo, priority = 0) => {
      const point = shipMatrix.transformPoint(new DOMPoint(x, y));
      const r = radius * ppm;
      if (point.x < -r || point.y < -r || point.x > view.width + r || point.y > view.height + r) return;
      const distance = Math.hypot(point.x - view.width / 2, point.y - view.height / 2) - priority * 100000;
      candidates.push({ sx: point.x, sy: point.y, radius: r, intensity, colour, clip, halo, distance });
    };
    const flicker = (seed) => 0.9 + Math.sin(t * 11 + seed) * 0.04 + Math.sin(t * 23.7 + seed * 3) * 0.03 + (hash(seed, Math.floor(t * 14)) - 0.5) * 0.06;

    // Muzzle flashes light everything around them for a frame or two
    for (const shot of this.shots) {
      const age = t - shot.at;
      if (age >= 0 && age < 0.1) push(shot.x0, shot.y0, 9, 2.4 * (1 - age / 0.1), [1, 0.85, 0.55], clipAt(shot.x0, shot.y0 - 1.35), 0.8, 1);
    }
    if (t - this.gunAt < 0.15) push(95.5, FLOORS.upper + 1.2, 30, 3 * (1 - (t - this.gunAt) / 0.15), [1, 0.8, 0.5], clipAt(94, FLOORS.upper), 1, 3);
    // Your own eyes, adjusted to the dark: a little way around you, never further
    if (me) {
      const x = me.x;
      const y = me.y + 1.1;
      push(x, y, 3.2, 0.6, [0.78, 0.76, 0.72], clipAt(x, me.y + 0.3), 0.05, 2);
    }
    for (const player of players) {
      if (!player.carrying || !player.lanternWorld) continue;
      const { x, y } = player.lanternWorld;
      push(x, y, 7.5, 1.7 * flicker(player.x), LANTERN_COLOUR, clipAt(x, y), 0.65, 1);
    }
    state.lanterns.forEach((lantern, index) => {
      if (lantern.fallen) return;
      const x = lantern.x + 0.18;
      const y = lantern.y + 1.37;
      const sink = drinker(state, x, y);
      const k = sink ? sink.k : 0;
      push(sink ? x + (sink.x - x) * 0.5 * k : x, sink ? y + (sink.y - y) * 0.5 * k : y, 7.5 * (1 - 0.45 * k), 1.6 * flicker(index + 3) * (1 - 0.5 * k), LANTERN_COLOUR, clipAt(x, lantern.y + 0.5), 0.6, 0.5);
    });
    for (const lamp of LAMPS) {
      if (!this.lampOn(lamp, state, conditions)) continue;
      const room = getRoom(lamp.room);
      const x = lamp.drawX ?? lamp.x;
      const y = lamp.drawY ?? lamp.y;
      // While the power holds, each bulb lights its own stretch of the room
      if (lamp.deck) push(lamp.x + 0.45, lamp.y + 0.15, 2.4, 0.45, WARM_BULB, [room.x0 - 3, room.y - 0.25, room.x1 + 3, room.y + 30], 0.45, 0.3);
      else {
        // Something aboard drinks the light: the pool slides towards it and shrinks
        const sink = drinker(state, x, y);
        const k = sink ? sink.k * (0.85 + Math.sin(t * 13 + index(lamp)) * 0.15) : 0;
        const lx = sink ? x + (sink.x - x) * 0.6 * k : x;
        const ly = sink ? y + (sink.y - y) * 0.6 * k : y;
        push(lx, ly, lamp.reach * (1 - 0.5 * k), 0.62 * lamp.strength * (1 - 0.55 * k), lamp.warm ? WARM_BULB : COOL_BULB, roomClip(room), 0.2);
      }
    }
    const fuel = state.systems.furnaces.reduce((sum, f) => sum + Math.min(1, f * 1.6), 0) / 3;
    const furnace = (0.85 + Math.sin(t * 9) * 0.08 + Math.sin(t * 15.3) * 0.06) * fuel;
    // Each furnace throws its own pool of light, as strong as its own fire
    state.systems.furnaces.forEach((f, i) => {
      const burn = Math.min(1, f * 1.6) * (0.85 + Math.sin(t * 9 + i * 2) * 0.08 + Math.sin(t * 15.3 + i) * 0.06);
      if (burn > 0.02) push(46.6 + i * 2.4, -4.2, 4, 0.5 * burn, [1.0, 0.5, 0.2], [44, -5.45, 54, 2.6], 0.5);
    });
    for (const [roomId, intensity] of Object.entries(state.systems.fires)) {
      const room = getRoom(roomId);
      if (!room) continue;
      const blaze = intensity * (0.85 + Math.sin(t * 11 + room.x0) * 0.1 + (hash(room.x0, Math.floor(t * 12)) - 0.5) * 0.15);
      push((room.x0 + room.x1) / 2, room.y + 0.8, 4 + intensity * 6, 1.1 + blaze * 1.4, [1.0, 0.48, 0.16], roomClip(room), 0.8, 0.6);
    }
    if (state.systems.bearing.state !== "ok") push(STATIONS.bearing.x, FLOORS_TANK + 0.75, 1.6, 0.6, [1.0, 0.4, 0.15], [6, -5.4, 34, -3], 0.3);
    push(41.2, 2.95, 1.8, 0.5 * furnace, [1.0, 0.55, 0.25], roomClip(getRoom("galley")), 0.2);
    push(42.1, 7.4, 1.3, 0.35, [1.0, 0.7, 0.35], roomClip(getRoom("radio")), 0.2);
    push(60.25, 9.1, 3.2, 0.7, [0.25, 1.0, 0.45], [60.1, 4, 80, 40], 0.9);
    push(1.07, 6.6, 3.5, 0.6, [1.0, 0.95, 0.85], [-10, 5.0, 13, 40], 0.9);

    candidates.sort((first, second) => first.distance - second.distance);
    return candidates.slice(0, MAX_LIGHTS);
  }
}

function bounds(inverse, width, height) {
  const corners = [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => inverse.transformPoint(new DOMPoint(x, y)));
  return {
    x0: Math.min(...corners.map((p) => p.x)),
    x1: Math.max(...corners.map((p) => p.x)),
    y0: Math.min(...corners.map((p) => p.y)),
    y1: Math.max(...corners.map((p) => p.y)),
  };
}

// Rooms whose lights reach through gratings into the space below/above.
const OPEN_TO = { "engine-upper": "engine", engine: "engine-upper", "boiler-top": "stokehold", stokehold: "boiler-top" };

function roomClip(room) {
  if (!room) return [-1000, -1000, 1000, 1000];
  if (room.open && !room.sheltered) return [room.x0 - 2, room.y - 0.25, room.x1 + 2, room.y + 30];
  let x0 = room.x0;
  let x1 = room.x1;
  let y0 = room.y - 0.25;
  let y1 = room.ceil + 0.1;
  const leftDoor = DOORS.some((door) => door.floor === room.floor && Math.abs(door.x - room.x0) < 0.01);
  const rightDoor = DOORS.some((door) => door.floor === room.floor && Math.abs(door.x - room.x1) < 0.01);
  x0 -= leftDoor ? 1.1 : 0.12;
  x1 += rightDoor ? 1.1 : 0.12;
  const linked = OPEN_TO[room.id] ? getRoom(OPEN_TO[room.id]) : null;
  if (linked) {
    y0 = Math.min(y0, linked.y - 0.25);
    y1 = Math.max(y1, linked.ceil + 0.1);
  }
  return [x0, y0, x1, y1];
}

function clipAt(x, y) {
  return roomClip(roomContaining(x, y + 0.05) ?? ROOMS.find((room) => x >= room.x0 && x <= room.x1 && y >= room.y - 0.3 && y <= room.ceil));
}

function smoothstep(t) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}
