import test from "node:test";
import assert from "node:assert/strict";
import { addWatchkeeper, createVoyage, drainEvents, isValidVoyage, stepVoyage, timeScale } from "../src/game/sim.js";
import { FLOORS } from "../src/game/ship.js";
import { formatClock, getWeather } from "../src/game/world.js";

function calmVoyage() {
  const state = createVoyage({ seed: 7, length: "standard" });
  const player = addWatchkeeper(state, "local");
  return { state, player };
}

function run(state, seconds, input = {}) {
  for (let t = 0; t < seconds; t += 1 / 60) stepVoyage(state, 1 / 60, { local: { ...input } });
}

test("a new voyage is valid and starts in the wheelhouse at 18:00", () => {
  const { state, player } = calmVoyage();
  assert.ok(isValidVoyage(state));
  assert.equal(formatClock(state.clock), "18:00");
  assert.equal(player.room, "wheelhouse");
  assert.equal(player.y, FLOORS.bridge);
});

test("the clock runs the whole night in the chosen real time", () => {
  for (const [length, minutes] of [["short", 45], ["standard", 90], ["long", 120]]) {
    const state = createVoyage({ seed: 1, length });
    assert.ok(Math.abs(timeScale(state) * minutes - 760) < 1e-9);
  }
  const { state } = calmVoyage();
  run(state, 60);
  assert.ok(Math.abs(state.clock - timeScale(state)) < 0.05, `one real minute should advance ${timeScale(state)} ship minutes, got ${state.clock}`);
});

test("bulkheads stop a walker; doors let them through", () => {
  const { state, player } = calmVoyage();
  player.y = FLOORS.main;
  player.x = 30; // aft well deck; the mess door at x=34 leads inside
  run(state, 6, { moveX: 1 });
  assert.ok(player.x > 34, "the mess door should let the player through");

  player.y = FLOORS.tween;
  player.x = 70; // Fore hold 'tween deck; a solid bulkhead at x=72
  player.vx = 0;
  run(state, 6, { moveX: 1 });
  assert.ok(player.x < 72, "the bulkhead between fore and bow holds should stop the player");

  player.x = 63;
  player.y = FLOORS.main;
  player.vx = 0;
  run(state, 20, { moveX: 1 });
  assert.ok(player.x < 96, "the bow is not walkable past the hull");
});

test("climbing stairs reaches the next deck and stepping off works", () => {
  const { state, player } = calmVoyage();
  player.x = 59.3;
  player.y = FLOORS.bridge;
  run(state, 12, { moveY: -1 });
  assert.equal(player.mode, "walk");
  assert.equal(player.y, FLOORS.upper);
  player.x = 14.3;
  player.y = FLOORS.main;
  run(state, 0.3, { moveY: 1 });
  assert.equal(player.mode, "climb");
  run(state, 6, { moveY: 1 });
  assert.equal(player.mode, "walk");
  assert.equal(player.y, FLOORS.upper);
});

test("chained flights of stairs are climbed in one go", () => {
  const { state, player } = calmVoyage();
  player.x = 70.5;
  player.y = FLOORS.tank;
  run(state, 20, { moveY: 1 });
  assert.equal(player.y, FLOORS.main);
});

test("a lantern can be hung and taken back", () => {
  const { state, player } = calmVoyage();
  stepVoyage(state, 1 / 60, { local: { lantern: true } });
  assert.equal(state.lanterns.length, 1);
  assert.equal(player.carrying, false);
  stepVoyage(state, 1 / 60, { local: { lantern: true } });
  assert.equal(state.lanterns.length, 0);
  assert.equal(player.carrying, true);
  const sounds = drainEvents(state).filter((e) => e.type === "sound").map((e) => e.name);
  assert.deepEqual(sounds, ["lantern-hang", "lantern-take"]);
});

test("using a fixture produces a look event", () => {
  const { state, player } = calmVoyage();
  player.x = 57.2;
  stepVoyage(state, 1 / 60, { local: { choose: "look-wheel" } });
  const looks = drainEvents(state).filter((e) => e.type === "look");
  assert.equal(looks.length, 1);
});

test("weather builds to a storm after midnight and calms before dawn", () => {
  const evening = getWeather(30, 3);
  const storm = getWeather(420, 3);
  const calm = getWeather(700, 3);
  assert.ok(storm.waves > evening.waves);
  assert.ok(storm.waves > calm.waves);
});
