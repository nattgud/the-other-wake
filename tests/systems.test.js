import test from "node:test";
import assert from "node:assert/strict";
import { addWatchkeeper, createVoyage, stepVoyage } from "../src/game/sim.js";
import { FLOORS, LAMPS, ROOMS } from "../src/game/ship.js";
import { createCrew } from "../src/game/crew.js";
import { STATIONS, addBreach, actionsFor, capacityOf, getCompartment, inZone, shipReport, startFire, waterLevel } from "../src/game/systems.js";

function voyage(seed = 5) {
  const state = createVoyage({ seed });
  const player = addWatchkeeper(state, "local");
  return { state, player, s: state.systems };
}

function hold(state, seconds, input) {
  for (let t = 0; t < seconds; t += 0.1) stepVoyage(state, 0.1, { local: { ...input } });
}

function stand(player, station) {
  player.x = station.x;
  player.y = station.y;
  player.mode = "walk";
}

test("stoking fills a furnace from the coal on the plates", () => {
  const { state, player, s } = voyage();
  s.furnaces[0] = 0.1;
  const coal = s.coalPile;
  stand(player, STATIONS.furnaces[0]);
  hold(state, 1.5, { choose: "stoke-0", act: true });
  assert.ok(s.furnaces[0] > 0.6, `furnace at ${s.furnaces[0]}`);
  assert.ok(s.coalPile < coal - 3, "coal should be used");
});

test("steam falls without stoking and the engine slows with it", () => {
  const { state, s } = voyage();
  s.furnaces = [0, 0, 0];
  // Nobody below: Dunne the stoker is gone (crew.js)
  state.crew = createCrew();
  for (const c of Object.values(state.crew)) Object.assign(c, { alive: false, quiet: true });
  hold(state, 120, {});
  assert.ok(s.pressure < 60, `pressure ${s.pressure}`);
  assert.ok(s.speed < 3, `speed ${s.speed}`);
  assert.equal(s.power, false, "the dynamo stops without steam");
});

test("the telegraph sets the speed", () => {
  const { state, player, s } = voyage();
  stand(player, STATIONS.telegraph);
  hold(state, 0.1, { choose: "telegraph-slow" });
  assert.equal(s.telegraph, "slow");
  hold(state, 90, {});
  assert.ok(Math.abs(s.speed - 4) < 0.6, `speed ${s.speed}`);
});

test("a leak floods its compartment; shoring it with timber stops it", () => {
  const { state, player, s } = voyage();
  const breach = addBreach(state, "hold2", 0.8, "plating");
  assert.ok(breach);
  hold(state, 10, {});
  assert.ok(s.water.hold2 > 5, `water ${s.water.hold2}`);

  stand(player, breach);
  const without = actionsFor(state, player).find((a) => a.id === `breach-${breach.id}`);
  assert.equal(without.enabled, false, "cannot shore without timber");

  stand(player, STATIONS.bosun);
  hold(state, 0.1, { choose: "timber-bosun" });
  assert.equal(player.item, "timber");
  assert.equal(s.timber.bosun, 5);

  stand(player, breach);
  hold(state, 5, { choose: `breach-${breach.id}`, act: true });
  assert.equal(player.item, null, "the timber is set as a shore");
  const wedge = actionsFor(state, player).find((a) => a.id === `wedge-${breach.id}`);
  assert.equal(wedge.kind, "timing");
  // A blow out of time does nothing; three in time drive the wedges home
  for (let blows = 0; blows < 40 && s.breaches.length; ) {
    stepVoyage(state, 0.05, { local: {} });
    if (!inZone(state.seconds, wedge.gauge)) continue;
    stepVoyage(state, 0.02, { local: { choose: wedge.id } });
    blows += 1;
  }
  assert.equal(s.breaches.length, 0);
});

test("a stuck safety valve bursts the boiler unless it is struck free", () => {
  const { state, player, s } = voyage();
  s.valveStuck = { strikes: 0 };
  s.pressure = 240;
  stand(player, STATIONS.safety);
  const action = actionsFor(state, player).find((a) => a.id === "safety-valve");
  assert.ok(action);
  for (let i = 0; i < 400 && s.valveStuck; i += 1) {
    stepVoyage(state, 0.05, { local: {} });
    if (inZone(state.seconds, action.gauge)) stepVoyage(state, 0.02, { local: { choose: "safety-valve" } });
  }
  assert.equal(s.valveStuck, false);
  assert.ok(!s.fires.stokehold, "freed in time");

  const other = voyage();
  other.s.valveStuck = { strikes: 0 };
  other.s.pressure = 250;
  hold(other.state, 10, {});
  assert.equal(other.s.valveStuck, false);
  assert.ok(other.s.fires.stokehold > 0, "the boiler burst");
});

test("an overloaded dynamo is saved by throwing the switches in the card's order", () => {
  const { state, player, s } = voyage();
  stand(player, STATIONS.switchboard);
  state.systems.overload = { order: ["II", "IV", "I"], done: 0, timer: 45 };
  hold(state, 0.1, { choose: "switch-I" });
  assert.equal(s.overload.done, 0, "wrong switch starts it over");
  for (const id of ["II", "IV", "I"]) hold(state, 0.1, { choose: `switch-${id}` });
  assert.equal(s.overload, null);
  assert.equal(s.breakerTripped, false);
});

test("a hold stops filling at the waterline", () => {
  const { state, s } = voyage();
  addBreach(state, "hold1", 3, "plating");
  hold(state, 900, {});
  const level = waterLevel(s, getCompartment("hold1"));
  assert.ok(level < 2.6 && level > 0, `level ${level}`);
  assert.ok(s.water.hold1 < capacityOf(getCompartment("hold1")));
});

test("the bilge pump drains a compartment whose suction is open", () => {
  const { state, player, s } = voyage();
  s.water.hold2 = 100;
  stand(player, STATIONS.suction);
  hold(state, 0.1, { choose: "valve-hold2" });
  assert.equal(s.valves.hold2, true);
  hold(state, 60, {});
  assert.ok(s.water.hold2 < 60, `water ${s.water.hold2}`);
});

test("water aboard sinks her and trims her by the head; too much and she founders", () => {
  const { state, s } = voyage();
  s.water.hold1 = 500;
  hold(state, 0.2, {});
  assert.ok(s.sinkage > 0.4);
  assert.ok(s.trim > 0, "forward flooding trims her by the head");
  assert.ok(s.freeboard < 1.6);
  s.water.hold2 = 778;
  s.water.forepeak = 400;
  s.water.hold3 = 400;
  hold(state, 30, {});
  assert.equal(state.outcome?.type, "sunk");
  assert.match(state.outcome.reason, /Fore Hold/);
});

test("a fire grows unless it is fought", () => {
  const { state, player, s } = voyage();
  startFire(state, "saloon", 0.3);
  hold(state, 20, {});
  const grown = s.fires.saloon;
  assert.ok(grown > 0.3);
  player.x = 52;
  player.y = FLOORS.main;
  hold(state, 15, { choose: "fight-fire", act: true });
  assert.equal(s.fires.saloon, undefined, "the fire should be out");
});

test("a closed watertight door blocks the way into the tunnel", () => {
  const { state, player, s } = voyage();
  stand(player, STATIONS.wtdoor);
  player.x = 34.4;
  hold(state, 0.1, { choose: "wtdoor" });
  assert.equal(s.wtDoorOpen, false);
  hold(state, 4, { moveX: -1 });
  assert.ok(player.x >= 34, `x ${player.x}`);
});

test("the report explains each problem and how to fix it", () => {
  const { state, s } = voyage();
  addBreach(state, "hold2", 0.8, "plating");
  s.hatches.hatch1 = 0.3;
  s.heading = 40;
  startFire(state, "galley", 0.4);
  stepVoyage(state, 0.1, {});
  const report = shipReport(state);
  const titles = report.map((a) => a.title).join(" | ");
  assert.match(titles, /Leak · Fore Hold/);
  assert.match(titles, /Bow hatch/);
  assert.match(titles, /side-on to the waves · 40°/);
  assert.match(titles, /Fire · Galley/);
  for (const alert of report) assert.ok(alert.fix.length > 5, `${alert.title} needs a fix`);
  assert.equal(report[0].severity, 3, "worst first");
});

test("an unattended ship is lost before dawn", () => {
  const { state } = voyage(3);
  for (let t = 0; t < 5600 && !state.outcome; t += 0.1) stepVoyage(state, 0.1, {});
  assert.ok(state.outcome && state.outcome.type !== "survived", `outcome ${state.outcome?.type}`);
});

test("a bulb burns out now and then and can be changed in a few seconds", () => {
  const state = createVoyage({ seed: 3, length: "standard" });
  const player = addWatchkeeper(state, "local");
  state.systems.nextBulb = 0;
  stepVoyage(state, 1 / 60, { local: {} });
  const [id] = Object.keys(state.systems.lampsOut);
  assert.ok(id, "a bulb should have burnt out");
  assert.ok(shipReport(state).some((a) => a.id === `bulb-${id}`));
  const lamp = LAMPS.find((entry) => entry.id === id);
  const room = ROOMS.find((entry) => entry.id === lamp.room);
  player.x = lamp.x;
  player.y = room.y;
  player.room = room.id;
  for (let t = 0; t < 3; t += 1 / 60) stepVoyage(state, 1 / 60, { local: { act: true } });
  assert.equal(state.systems.lampsOut[id], undefined, "the new bulb should be in");
});
