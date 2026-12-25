import test from "node:test";
import assert from "node:assert/strict";
import { addWatchkeeper, createVoyage, stepVoyage } from "../src/game/sim.js";
import { FLOORS } from "../src/game/ship.js";
import { shipReport } from "../src/game/systems.js";
import { startEvent } from "../src/game/story.js";
import { CREW } from "../src/game/crew.js";

function voyage(clock = 0) {
  const state = createVoyage({ seed: 5 });
  const player = addWatchkeeper(state, "local");
  state.story.nextAt = 1e9;
  state.story.setPiece = 99;
  state.clock = clock;
  return { state, player, s: state.systems };
}

const step = (state, seconds) => {
  const events = [];
  for (let t = 0; t < seconds; t += 0.1) {
    stepVoyage(state, 0.1, { local: {} });
    events.push(...state.events.splice(0));
  }
  return events;
};

test("each of the crew does their job", () => {
  const { state, s } = voyage();
  step(state, 0.1);
  s.heading = 20;
  s.coalPile = 10;
  s.furnaces[0] = 0.1;
  s.bearing = { state: "hot", timer: 60, repair: 0 };
  const ev = startEvent(state, "wireless", {});
  step(state, 18);
  assert.ok(Math.abs(s.heading) < 12, `heading ${s.heading}`);
  assert.ok(s.furnaces[0] > 0.4, `furnace ${s.furnaces[0]}`);
  assert.ok(s.coalPile > 15, `coal ${s.coalPile}`);
  assert.equal(s.bearing.state, "ok");
  assert.equal(ev.taken, true);
});

test("each one dies at their hour, and the job is handed over", () => {
  for (const m of CREW) {
    const { state } = voyage(m.dies - 0.2);
    step(state, 0.1);
    assert.equal(state.crew[m.id].alive, true, m.name);
    const events = step(state, 6);
    assert.equal(state.crew[m.id].alive, false, m.name);
    assert.ok(events.some((e) => e.type === "crew-lost" && e.who === m.id));
    const alert = shipReport(state).find((a) => a.id === `crew-${m.id}`);
    assert.ok(alert?.where && alert.fix, `${m.name} hands over`);
  }
});

test("a man at his post speaks to whoever passes", () => {
  const { state, player } = voyage();
  Object.assign(player, { x: 48.5, y: FLOORS.tank, mode: "walk", room: "stokehold" });
  const said = step(state, 2).filter((e) => e.type === "say");
  assert.equal(said.length, 1);
  assert.equal(said[0].who, "Dunne");
});

test("Dunne comes back with the hour, and lives only if someone is with him", () => {
  for (const [room, x, lives] of [["stokehold", 48.5, true], ["engine", 38, false]]) {
    const { state, player } = voyage(539.9);
    step(state, 3);
    state.clock = 569.9;
    step(state, 3);
    assert.equal(state.crew.stoker.alive, false, "lost the first time");
    state.clock = 599.9;
    step(state, 3);
    assert.equal(state.loop.phase, "second");
    assert.equal(state.crew.stoker.alive, true, "back at his post");
    assert.equal(state.crew.mate.alive, false, "Pryce was lost before that hour");
    state.boarders = [];
    Object.assign(player, { x, y: FLOORS.tank, mode: "walk", room });
    state.clock = 569.9;
    step(state, 3);
    assert.equal(state.crew.stoker.alive, lives, room);
  }
});

test("the birds come once at half past seven and leave together", () => {
  const { state } = voyage(89.9);
  const titles = step(state, 200).filter((e) => e.type === "beat").map((e) => e.title);
  assert.equal(titles.filter((t) => t === "The birds").length, 1);
  assert.equal(titles.filter((t) => t === "The birds leave").length, 1);
});
