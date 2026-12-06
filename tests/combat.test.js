import test from "node:test";
import assert from "node:assert/strict";
import { addWatchkeeper, createVoyage, stepVoyage } from "../src/game/sim.js";
import { actionsFor } from "../src/game/systems.js";
import { FLOORS } from "../src/game/ship.js";
import { ARMS, FINALE_SECONDS, spawnBoarders } from "../src/game/combat.js";

function voyage(seed = 5) {
  const state = createVoyage({ seed });
  const player = addWatchkeeper(state, "local");
  state.story.nextAt = 1e9;
  return { state, player };
}

function step(state, seconds, input = {}) {
  for (let t = 0; t < seconds; t += 0.1) stepVoyage(state, 0.1, { local: { ...input } });
}

function act(state, player, id) {
  const action = actionsFor(state, player).find((a) => a.id === id);
  assert.ok(action, `${id} not offered: ${actionsFor(state, player).map((a) => a.id).join(", ")}`);
  action.run(0.1);
  return action;
}

test("the arms locker gives a rifle and cartridges", () => {
  const { state, player } = voyage();
  Object.assign(player, { x: ARMS.locker.x, y: ARMS.locker.y, mode: "walk" });
  act(state, player, "arms-rifle");
  assert.equal(player.rifle, true);
  assert.equal(player.rounds, 5);
  act(state, player, "arms-rounds");
  assert.equal(player.rounds, 15);
});

test("a thing over the rail hunts the crew, seizes, and dies to rifle fire", () => {
  const { state, player } = voyage();
  Object.assign(player, { x: 20, y: FLOORS.main, mode: "walk", room: "aft-well", rifle: true, rounds: 10 });
  spawnBoarders(state, 1, "rail");
  const b = state.boarders[0];
  b.x = 28;
  b.y = FLOORS.main;
  step(state, 6);
  assert.equal(player.seized, b.id, "it should have reached and seized the watchkeeper");
  // Seized, all you can do is struggle
  assert.deepEqual(actionsFor(state, player).map((a) => a.id), ["struggle"]);
  player.seized = null;
  b.seize = null;
  b.stun = 30;
  b.x = 26;
  for (let shot = 0; shot < 12 && state.boarders.length; shot += 1) {
    player.cool = 0;
    act(state, player, "shoot");
  }
  assert.equal(state.boarders.length, 0);
  assert.ok(player.rounds < 10);
});

test("left alone, a seizing thing drags its victim off", () => {
  const { state, player } = voyage();
  Object.assign(player, { x: 20, y: FLOORS.main, mode: "walk" });
  spawnBoarders(state, 1, "rail");
  Object.assign(state.boarders[0], { x: 20.3, y: FLOORS.main });
  step(state, 10);
  assert.equal(state.boarders.length, 0);
  assert.equal(player.room, "focsle");
});

test("the dawn is short; a crew that does nothing loses her", () => {
  const { state } = voyage();
  state.clock = 705;
  step(state, FINALE_SECONDS + 5);
  assert.equal(state.outcome?.type, "taken");
});

test("the deck gun drives off a charge", () => {
  const { state, player } = voyage();
  state.clock = 705;
  step(state, 12);
  const f = state.story.finale;
  f.surge = { at: state.seconds + 10, warned: state.seconds };
  state.systems.arms.gunLoaded = true;
  Object.assign(player, { x: ARMS.gun.x, y: ARMS.gun.y, mode: "walk" });
  // Wait for the needle to be in the zone, then fire
  const fire = () => actionsFor(state, player).find((a) => a.id === "gun-fire");
  for (let i = 0; i < 60 && f.surge; i += 1) {
    const gauge = fire().gauge;
    const t = ((state.seconds + gauge.offset) / gauge.period) % 1;
    const v = t < 0.5 ? t * 2 : 2 - t * 2;
    if (v > gauge.zone[0] + 0.02 && v < gauge.zone[1] - 0.02) fire().run(0.1);
    else stepVoyage(state, 0.05, {});
  }
  assert.equal(f.surge, null);
  assert.ok(f.recoil > 0);
});

test("a hold torn open cannot be shored, only sealed, and not with anyone inside", async () => {
  const { startEvent } = await import("../src/game/story.js");
  const { state, player } = voyage();
  state.clock = 300;
  const ev = startEvent(state, "torn", { wind: 5, waves: 1, rain: 0 });
  const breach = state.systems.breaches.find((b) => b.torn);
  assert.ok(breach, "a torn breach");
  // Standing at the hole, no prop will do
  Object.assign(player, { x: breach.x, y: breach.y, mode: "walk", item: "timber" });
  assert.equal(actionsFor(state, player).find((a) => a.id === `torn-${breach.id}`)?.enabled, false);
  // From the hatch, sealing waits until they are out
  const hatch = { hold4: 17, hold3: 29, hold2: 68, hold1: 79 }[ev.comp];
  const other = addWatchkeeper(state, "other", "Mate");
  Object.assign(other, { x: breach.x, y: breach.y, mode: "walk" });
  Object.assign(player, { x: hatch, y: FLOORS.main, item: null });
  assert.equal(actionsFor(state, player).find((a) => a.id === `seal-${ev.id}`)?.enabled, false);
  Object.assign(other, { x: hatch + 1, y: FLOORS.main });
  for (let i = 0; i < 100 && !state.systems.sealed[ev.comp]; i += 1) act(state, player, `seal-${ev.id}`);
  assert.equal(state.systems.sealed[ev.comp], true);
});

test("an unsealed torn hold floods its neighbours", async () => {
  const { startEvent } = await import("../src/game/story.js");
  const { state } = voyage();
  state.clock = 300;
  const ev = startEvent(state, "torn", { wind: 5, waves: 1, rain: 0 });
  const others = () => Object.entries(state.systems.water).filter(([id]) => id !== ev.comp).reduce((s, [, w]) => s + w, 0);
  step(state, 240);
  assert.ok(others() > 60, `neighbours took ${others()} t`);
});

test("a wet one cannot be hit in the dark, steams in lantern light, and keeps off the furnaces", async () => {
  const { spawnWet } = await import("../src/game/combat.js");
  const { state, player } = voyage(9);
  Object.assign(player, { x: 20, y: FLOORS.main, mode: "walk", room: "aft-well", rifle: true, rounds: 15, carrying: false });
  spawnWet(state, 1);
  const b = state.boarders[0];
  assert.equal(b.kind, "wet");
  Object.assign(b, { x: 25, y: FLOORS.main, born: -10, stun: 99 });
  let hits = 0;
  for (let i = 0; i < 12; i += 1) {
    player.cool = 0;
    const before = b.hp;
    act(state, player, "shoot");
    if (b.hp < before || !state.boarders.length) hits += 1;
    if (!state.boarders.length) break;
    b.hp = 4;
  }
  assert.ok(hits <= 6, `${hits} of 12 hit in the dark`);
  // With a lantern it steams and backs off
  player.carrying = true;
  b.stun = 0;
  b.x = 22;
  step(state, 1);
  assert.ok(b.steam > 0.5, "steaming");
  assert.ok(b.x > 22, "backing away");
  // Hot stokehold: it will not go in
  player.carrying = false;
  Object.assign(player, { x: 49, y: FLOORS.tank, room: "stokehold" });
  Object.assign(b, { x: 39, y: FLOORS.tank, steam: 0 });
  step(state, 8);
  assert.ok(b.x <= 41.01, `it kept out of the stokehold (x ${b.x.toFixed(1)})`);
});

test("the hull's Morse, taken down, foretells a strike that shoring can take", async () => {
  const { startEvent } = await import("../src/game/story.js");
  const { getCompartment } = await import("../src/game/systems.js");
  const { state, player } = voyage(4);
  state.clock = 300;
  const ev = startEvent(state, "signal", { wind: 5, waves: 1, rain: 0 });
  const c = getCompartment(ev.listen);
  Object.assign(player, { x: (c.x0 + c.x1) / 2, y: c.bottom < FLOORS.tank ? FLOORS.tank : FLOORS.tween, mode: "walk" });
  for (let i = 0; i < 400 && !ev.taken; i += 1) {
    const action = actionsFor(state, player).find((a) => a.id === `listen-${ev.id}`);
    assert.ok(action, "can listen here");
    const t = ((state.seconds + action.gauge.offset) / action.gauge.period) % 1;
    const v = t < 0.5 ? t * 2 : 2 - t * 2;
    if (v > action.gauge.zone[0] + 0.02 && v < action.gauge.zone[1] - 0.02) action.run(0.1);
    stepVoyage(state, 0.05, {});
  }
  const foretold = state.story.active.find((e) => e.type === "foretold");
  assert.ok(foretold, "a strike is foretold");
  state.systems.shored = { [foretold.comp]: true };
  const before = state.systems.breaches.length;
  const end = foretold.until + 5;
  while (state.seconds < end) stepVoyage(state, 0.1, {});
  assert.ok(!state.systems.shored[foretold.comp], "the shores took it");
  assert.equal(state.systems.breaches.filter((b) => b.comp === foretold.comp).length, 0);
  assert.ok(state.systems.breaches.length >= before - 1);
});
