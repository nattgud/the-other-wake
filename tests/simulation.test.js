import test from "node:test";
import assert from "node:assert/strict";
import {
  addPlayer,
  createGame,
  DAWN_AT,
  formatShipTime,
  getEffectiveListing,
  getNearbyStation,
  getNearestTask,
  getNextImpactForecast,
  getPhase,
  getPrimaryTask,
  isTimedTaskWindowOpen,
  migrateSavedGame,
  stepGame,
} from "../src/game/simulation.js";
import { getCameraTransform, getCanvasActionAtPointer, getCanvasLayout, getShipTargetAtPointer } from "../src/game/renderer.js";

function advance(game, seconds, inputs = {}) {
  for (let elapsed = 0; elapsed < seconds; elapsed += 0.1) {
    stepGame(game, Math.min(0.1, seconds - elapsed), inputs);
  }
}

test("the voyage begins in evening and reaches the dawn climax only after a continuous watch", () => {
  const game = createGame("watcher");
  assert.equal(getPhase(game.elapsed), "Evening watch");
  assert.equal(formatShipTime(game.elapsed), "18:20");
  advance(game, 599);
  assert.equal(game.climax, false);
  assert.equal(game.stage, "First light");
  advance(game, 1);
  assert.equal(game.climax, true);
  assert.equal(formatShipTime(game.elapsed), "06:00");
  assert.match(game.log.at(-1), /water opens/i);
});

test("the watch starts calm and gives the first task a clear flooding consequence", () => {
  const game = createGame("watcher");
  assert.equal(game.tasks.length, 0);
  assert.equal(getNearestTask(game, game.players[0]), null);
  advance(game, 44);
  assert.equal(game.tasks.length, 0);

  advance(game, 1.1);
  const drain = game.tasks.find((task) => task.id === "scuppers");
  assert.ok(drain);
  assert.match(drain.label, /left deck drain/i);
  assert.equal(drain.failureEffect, "flood");
  assert.equal(drain.deadline, 120);
});

test("shipboard events keep arriving throughout the watch", () => {
  const game = createGame("watcher");
  advance(game, 221);
  for (const id of ["scuppers", "mast", "cargo-cover", "hatch"]) {
    assert.ok(game.tasks.some((task) => task.id === id), `expected the ${id} task`);
  }
  assert.equal(game.tasks.some((task) => /radio-check|deck-line|watch-/.test(task.id)), false);
});

test("the helm trades persistent fuel use for reduced swell damage and forecasts the next impact", () => {
  const riding = createGame("riding");
  assert.deepEqual(getNextImpactForecast(riding), { seconds: 125, side: 1, strength: 0.22 });

  const bowOn = createGame("bow-on");
  bowOn.tasks = [];
  bowOn.players[0].x = 0.63;
  assert.equal(getNearbyStation(bowOn, bowOn.players[0]).id, "helm");
  stepGame(bowOn, 0.1, { "bow-on": { chooseOption: 0 } });
  assert.equal(bowOn.courseMode, "bow-on");

  advance(riding, 125);
  advance(bowOn, 125);
  assert.ok(bowOn.hullDamage < riding.hullDamage);
  assert.ok(bowOn.water < riding.water);
  assert.ok(bowOn.fuel < riding.fuel);
  assert.ok(riding.fuel > 85, "the economical course leaves a reserve for later impacts");

  const emptyBow = createGame("empty-bow");
  emptyBow.courseMode = "bow-on";
  emptyBow.fuel = 0;
  const emptyRide = createGame("empty-ride");
  advance(emptyBow, 125);
  advance(emptyRide, 125);
  assert.equal(emptyBow.hullDamage, emptyRide.hullDamage);
  assert.equal(emptyBow.water, emptyRide.water);
});

test("ballast trim counteracts listing and applies through ship handling state", () => {
  const game = createGame("watcher");
  game.tasks = [];
  game.listing = 0.5;
  game.players[0].x = 0.27;
  game.players[0].y = 2;
  assert.equal(getNearbyStation(game, game.players[0]).id, "ballast");

  stepGame(game, 0.1, { watcher: { chooseOption: 0 } });
  assert.equal(game.ballastTrim, -0.2);
  assert.equal(getEffectiveListing(game), 0.3);
  assert.match(game.log.at(-1), /Moved weight left.*lean is smaller/i);

  const preloaded = createGame("preloaded");
  preloaded.tasks = [];
  preloaded.players[0].x = 0.27;
  preloaded.players[0].y = 2;
  stepGame(preloaded, 0.1, { preloaded: { chooseOption: 0 } });
  assert.match(preloaded.log.at(-1), /Moved weight left.*leans left.*braces against the next wave pushing right/i);

  const oldSave = migrateSavedGame({
    version: 2,
    elapsed: 40,
    players: [{ id: "watcher", x: 0.5, y: 0, lantern: true }],
    tasks: [],
    log: [],
  });
  assert.equal(oldSave.fuel, 100);
  assert.equal(oldSave.courseMode, "ride-swell");
  assert.equal(oldSave.ballastTrim, 0);
});

test("co-op duplicates only consequential incident tasks, including for late joiners", () => {
  const solo = createGame("solo");
  advance(solo, 45);
  assert.equal(solo.tasks.length, 1);
  assert.equal(solo.tasks.some((task) => task.coOpFor), false);

  const coop = createGame("host");
  addPlayer(coop, "guest");
  advance(coop, 45);
  assert.equal(coop.tasks.length, 2);
  for (const task of coop.tasks.filter((active) => !active.coOpFor)) {
    const secondStation = coop.tasks.find((active) => active.coOpFor === task.id);
    assert.ok(secondStation, `expected a second station for ${task.id}`);
    assert.notEqual(secondStation.x, task.x);
    assert.equal(secondStation.required, task.required);
  }
  assert.equal(getPrimaryTask(coop, "host").coOpFor, undefined);
  assert.equal(getPrimaryTask(coop, "guest").coOpFor, "scuppers");

  const lateJoin = createGame("host");
  advance(lateJoin, 91);
  assert.equal(lateJoin.tasks.length, 3);
  addPlayer(lateJoin, "guest");
  assert.equal(lateJoin.tasks.length, 6);
  advance(lateJoin, 0.1);
  assert.equal(lateJoin.tasks.length, 6);

  const resumedCoop = createGame("host");
  resumedCoop.players.push({ id: "guest", x: 0.69, y: 0, lantern: true, target: null, climbLock: 0 });
  advance(migrateSavedGame(resumedCoop), 0.1);
  assert.equal(resumedCoop.tasks.length, 0);

  const fullWatch = createGame("host");
  addPlayer(fullWatch, "guest");
  advance(fullWatch, DAWN_AT);
  assert.equal(fullWatch.tasks.length, 28);
  assert.ok(fullWatch.tasks.length <= 32);
  assert.equal(fullWatch.tasks.some((task) => task.id.startsWith("watch-")), false);
});

test("overlapping incidents create urgent and relaxed jobs at the same time", () => {
  const game = createGame("watcher");
  advance(game, 90);
  const mast = game.tasks.find((task) => task.id === "mast");
  const cargo = game.tasks.find((task) => task.id === "cargo-cover");
  assert.ok(mast && cargo);
  assert.equal(mast.deadline, 118);
  assert.equal(cargo.deadline, undefined);

  advance(game, 28.1);
  assert.equal(mast.missedDeadline, true);
  assert.match(mast.label, /^Emergency:/);
  assert.notEqual(game.listing, 0);
  assert.equal(Boolean(cargo.missedDeadline), false);
  assert.ok(game.log.some((entry) => /hard list/i.test(entry)));
});

test("cargo response is an explicit choice with a lasting supplies and stability trade-off", () => {
  const game = createGame("watcher");
  advance(game, 90);
  const cargo = game.tasks.find((task) => task.id === "cargo-cover");
  const player = game.players[0];
  player.x = cargo.x;
  player.y = cargo.y;
  game.listing = 0.8;

  stepGame(game, 0.1, { watcher: { chooseOption: 1 } });
  assert.equal(cargo.selectedChoice, 1);
  assert.equal(cargo.label, "Cut the load free");
  assert.equal(cargo.interaction, "sequence");
  assert.equal(game.supplies, 100);
  stepGame(game, 0.1, { watcher: { interact: true } });
  assert.equal(game.tasks.some((task) => task.id === "cargo-cover"), false);
  assert.equal(game.supplies, 80);
  assert.ok(Math.abs(game.listing - 0.44) < 1e-9);
  assert.match(game.log.at(-1), /supplies are lost/i);
});

test("a generator decision makes light and pump priorities mutually exclusive", () => {
  const game = createGame("watcher");
  advance(game, 350);
  const generator = game.tasks.find((task) => task.id === "generator");
  const player = game.players[0];
  player.x = generator.x;
  player.y = generator.y;

  stepGame(game, 0.1, { watcher: { chooseOption: 1 } });
  for (let tap = 0; tap < 3; tap += 1) {
    stepGame(game, 0.1, { watcher: { interact: true } });
    stepGame(game, 0.1, { watcher: { interact: false } });
  }
  assert.equal(game.generatorActive, false);
  assert.equal(game.pumpActive, true);
  assert.match(game.log.at(-1), /pump keeps running/i);
});

test("flooding a locker trades bilge water for reduced hull stress", () => {
  const game = createGame("watcher");
  advance(game, 390);
  const door = game.tasks.find((task) => task.id === "watertight-door");
  const player = game.players[0];
  player.x = door.x;
  player.y = door.y;
  game.hullDamage = 30;

  stepGame(game, 0.1, { watcher: { chooseOption: 1 } });
  stepGame(game, 0.1, { watcher: { interact: true } });
  assert.equal(game.tasks.some((task) => task.id === "watertight-door"), false);
  assert.equal(game.hullDamage, 22);
  assert.ok(game.water > 11);
  assert.match(game.log.at(-1), /hull strain eases/i);
});

test("co-op decision selection is shared and its consequence only applies once", () => {
  const game = createGame("host");
  addPlayer(game, "guest");
  advance(game, 90);
  const cargo = game.tasks.find((task) => task.id === "cargo-cover");
  const secondStation = game.tasks.find((task) => task.coOpFor === "cargo-cover");
  const host = game.players[0];
  const guest = game.players[1];
  host.x = cargo.x;
  host.y = cargo.y;
  stepGame(game, 0.1, { host: { chooseOption: 1 } });
  assert.equal(cargo.selectedChoice, 1);
  assert.equal(secondStation.selectedChoice, 1);

  stepGame(game, 0.1, { host: { interact: true } });
  guest.x = secondStation.x;
  guest.y = secondStation.y;
  stepGame(game, 0.1, { guest: { interact: true } });
  assert.equal(game.supplies, 80);
});

test("fewer spare supplies make hull repairs weaker but still effective", () => {
  const game = createGame("watcher");
  const player = game.players[0];
  player.x = 0.6;
  player.y = 2;
  game.supplies = 40;
  game.hullDamage = 42;
  game.water = 35;
  game.tasks = [{ id: "repair", label: "Patch the hull", x: 0.6, y: 2, kind: "hull", progress: 0, required: 1.8 }];

  advance(game, 2, { watcher: { interact: true } });
  assert.equal(game.hullDamage, 34);
  assert.ok(game.water < 31);
});

test("missed hatch deadlines flood the bilge and the generator can black out", () => {
  const game = createGame("watcher");
  advance(game, 245.1);
  const hatch = game.tasks.find((task) => task.id === "hatch");
  assert.equal(hatch.missedDeadline, true);
  assert.equal(hatch.kind, "hull");
  assert.ok(game.water > 13);
  assert.ok(game.log.some((entry) => /compartment floods/i.test(entry)));

  advance(game, 135.1);
  assert.equal(game.generatorActive, false);
  assert.ok(game.log.some((entry) => /corridor lights go out/i.test(entry)));

  const generator = game.tasks.find((task) => task.id === "generator");
  game.tasks = [generator];
  game.players[0].x = generator.x;
  game.players[0].y = generator.y;
  stepGame(game, 0.1, { watcher: { chooseOption: 0 } });
  advance(game, 5.5, { watcher: { interact: true } });
  assert.equal(game.generatorActive, true);
});

test("unseen impacts visibly damage the ship without showing the creature", () => {
  const game = createGame("watcher");
  advance(game, 270);
  assert.equal(game.impactAt, 270);
  assert.equal(game.impactStrength, 0.8);
  assert.ok(game.hullDamage > 10);
  assert.ok(game.water > 10);
  assert.equal(game.climax, false);
  assert.equal(game.log.some((entry) => /eye|monster|creature/i.test(entry)), false);
});

test("hull repairs restore damage, bilge water, and listing", () => {
  const game = createGame("watcher");
  const player = game.players[0];
  player.x = 0.6;
  player.y = 2;
  game.hullDamage = 42;
  game.water = 35;
  game.listing = 0.8;
  game.tasks = [{ id: "repair", label: "Patch the hull", x: 0.6, y: 2, kind: "hull", progress: 0, required: 1.8 }];

  advance(game, 2, { watcher: { interact: true } });
  assert.equal(game.hullDamage, 30);
  assert.ok(game.water < 29);
  assert.ok(game.listing < 0.8);
});

test("multi-step tasks need distinct taps and timed tasks require the green window", () => {
  const game = createGame("watcher");
  game.tasks = [{ id: "mast", label: "Secure the mast", x: 0.48, y: 0, kind: "gear", progress: 0, required: 3, interaction: "sequence" }];
  const sequenceTask = game.tasks[0];
  const player = game.players[0];
  player.x = sequenceTask.x;
  player.y = sequenceTask.y;
  stepGame(game, 0.1, { watcher: { interact: true } });
  assert.equal(sequenceTask.progress, 1);
  stepGame(game, 1, { watcher: { interact: true } });
  assert.equal(sequenceTask.progress, 1);
  stepGame(game, 0.1, { watcher: { interact: false } });
  stepGame(game, 0.1, { watcher: { interact: true } });
  assert.equal(sequenceTask.progress, 2);

  const timed = createGame("watcher");
  timed.elapsed = 0.8;
  timed.tasks = [{ id: "valve", label: "Ease the valve", x: 0.48, y: 0, kind: "gear", progress: 0, required: 3, interaction: "timed-taps" }];
  assert.equal(isTimedTaskWindowOpen(0.9), true);
  assert.equal(isTimedTaskWindowOpen(0.2), false);
  stepGame(timed, 0.1, { watcher: { interact: true } });
  assert.equal(timed.tasks[0].progress, 1);
});

test("clearing an incident leaves a quiet gap instead of spawning chores", () => {
  const game = createGame("watcher");
  advance(game, 45.1);
  assert.ok(game.tasks.some((task) => task.id === "scuppers"));
  game.tasks = [];

  advance(game, 44);
  assert.equal(game.tasks.length, 0);
  advance(game, 1);
  assert.deepEqual(game.tasks.map((task) => task.id), ["mast", "cargo-cover"]);
});

test("moving between decks uses the stairs and never teleports", () => {
  const game = createGame("watcher");
  const player = game.players[0];
  advance(game, 0.75, { watcher: { right: true } });
  assert.ok(Math.abs(player.x - 0.72) < 0.01);
  assert.equal(player.y, 0);

  const stairX = player.x;
  advance(game, 0.5, { watcher: { down: true } });
  assert.ok(player.y > 0 && player.y < 1);
  assert.equal(player.x, stairX);
  advance(game, 0.7);
  assert.equal(player.y, 1);

  advance(game, 1, { watcher: { left: true } });
  assert.ok(player.x < stairX);
  assert.equal(getNearestTask(game, player), null);
});

test("W/S walks to the nearest stairs before changing decks", () => {
  const game = createGame("watcher");
  const player = game.players[0];
  advance(game, 1, { watcher: { down: true } });
  assert.ok(Math.abs(player.x - 0.27) < 0.01);
  assert.ok(player.y > 0 && player.y < 1);

  advance(game, 2);
  assert.equal(player.y, 1);
  assert.ok(Math.abs(player.x - 0.48) < 0.01);
});

test("holding a stair key stops on each deck and requires a fresh press to continue", () => {
  const game = createGame("watcher");
  const player = game.players[0];
  advance(game, 5, { watcher: { down: true } });
  assert.equal(player.y, 1);
  assert.equal(player.target, null);

  advance(game, 0.1);
  advance(game, 0.1, { watcher: { down: true } });
  assert.equal(player.target.y, 2);
  advance(game, 3);
  assert.equal(player.y, 2);
  assert.equal(player.target, null);
});

test("horizontal input during a climb does not strand the player between decks", () => {
  const game = createGame("watcher");
  const player = game.players[0];
  advance(game, 0.8, { watcher: { down: true } });
  assert.ok(player.y > 0 && player.y < 1);
  advance(game, 0.2, { watcher: { left: true } });
  assert.ok(player.target);
  advance(game, 3);
  assert.equal(player.y, 1);
  assert.equal(player.target, null);
});

test("a deck tap redirects a climb to the middle deck without precision timing", () => {
  const game = createGame("watcher");
  stepGame(game, 0.1, { watcher: { moveTo: { x: 0.5, y: 2 } } });
  advance(game, 1.3);
  assert.ok(game.players[0].y > 0 && game.players[0].y < 1);

  stepGame(game, 0.1, { watcher: { moveTo: { x: 0.5, y: 1 } } });
  advance(game, 3);
  assert.equal(game.players[0].y, 1);
  assert.equal(game.players[0].target, null);
});

test("click navigation finds a staircase, walks across three decks, and stops beside the task", () => {
  const game = createGame("watcher");
  const player = game.players[0];
  player.x = 0.15;
  game.tasks = [{ id: "pump", label: "Prime the bilge pump", x: 0.84, y: 2, kind: "pump", progress: 0, required: 1.8 }];

  const command = { moveTo: { x: 0.84, y: 2 } };
  stepGame(game, 0.1, { watcher: command });
  assert.equal(player.target.stairX, 0.27);
  advance(game, 0.2);
  assert.ok(player.x > 0.15 && player.x <= 0.27);
  assert.equal(player.y, 0);

  advance(game, 5);
  assert.equal(player.y, 2);
  assert.equal(player.x, 0.84);
  assert.equal(player.target, null);
  assert.equal(getNearestTask(game, player).id, "pump");
  advance(game, 2, { watcher: { interact: true } });
  assert.equal(game.tasks.some((task) => task.id === "pump"), false);
});

test("old saves migrate to the three-deck ship without losing campaign progress", () => {
  const saved = migrateSavedGame({
    version: 1,
    elapsed: 90,
    players: [{ id: "watcher", x: 0.7, y: 0.9, lantern: false }],
    tasks: [{ id: "mast", label: "Secure the lashings", x: 0.13, y: 0, kind: "mast", progress: 0.5, required: 1.8 }],
    log: [],
  });
  assert.equal(saved.version, 3);
  assert.equal(saved.pumpActive, true);
  assert.deepEqual(saved.lanterns, []);
  assert.deepEqual(saved.players[0], { id: "watcher", x: 0.7, y: 2, lantern: false, target: null, climbLock: 0, interactHeld: false });
  assert.equal(saved.tasks[0].progress, 0.5);
  assert.deepEqual(saved.tasks.map((task) => task.id), ["mast"]);
});

test("placing a lantern leaves a persistent light on the current deck", () => {
  const game = createGame("watcher");
  const input = { placeLantern: true };
  stepGame(game, 0.1, { watcher: input });
  assert.deepEqual(game.lanterns, [{ x: 0.48, y: 0 }]);
  assert.equal(input.placeLantern, false);

  stepGame(game, 0.1, { watcher: { placeLantern: true } });
  assert.equal(game.lanterns.length, 1);

  game.lanterns.push({ x: 0.82, y: 0 }, { x: 0.48, y: 2 });
  stepGame(game, 0.1, { watcher: { removeLantern: true } });
  assert.deepEqual(game.lanterns, [{ x: 0.82, y: 0 }, { x: 0.48, y: 2 }]);
});

test("the pump outage causes flooding and restoring the pump drains water", () => {
  const game = createGame("watcher");
  advance(game, 421);
  assert.equal(game.pumpActive, false);
  const pumpTask = game.tasks.find((task) => task.id === "pump");
  assert.ok(pumpTask);

  game.tasks = [pumpTask];
  advance(game, 10);
  assert.ok(game.water > 0);

  advance(game, 6, { watcher: { moveTo: { x: pumpTask.x, y: pumpTask.y } } });
  assert.equal(getNearestTask(game, game.players[0]).id, "pump");
  for (let tap = 0; tap < 3; tap += 1) {
    stepGame(game, 0.1, { watcher: { interact: true } });
    stepGame(game, 0.1, { watcher: { interact: false } });
  }
  assert.equal(game.pumpActive, true);
  assert.equal(game.tasks.some((task) => task.id === "pump"), false);
  assert.equal(game.tasks.length, 0);

  const waterAfterRepair = game.water;
  advance(game, 3);
  assert.ok(game.water < waterAfterRepair);
});

test("older saves infer a failed pump from the outstanding repair task", () => {
  const saved = migrateSavedGame({
    version: 2,
    elapsed: 430,
    players: [{ id: "watcher", x: 0.82, y: 2, lantern: true }],
    tasks: [{ id: "pump", label: "Prime the bilge pump", x: 0.82, y: 2, kind: "pump", progress: 0, required: 1.8 }],
    log: [],
  });
  assert.equal(saved.pumpActive, false);
  assert.equal(saved.players[0].target, null);
});

test("canvas taps map to ship positions and the selected deck", () => {
  const bounds = { left: 10, top: 20, width: 1000, height: 800 };
  const canvas = { getBoundingClientRect: () => bounds };
  const layout = getCanvasLayout(bounds.width, bounds.height);
  const game = createGame("watcher");
  game.players[0].x = 0.5;
  game.players[0].y = 0;
  const camera = getCameraTransform(game, "watcher");
  const point = {
    clientX: bounds.left + layout.scene.x + 500 * layout.scene.scale,
    clientY: bounds.top + layout.scene.y + (300 + (380 - camera.y) * camera.zoom) * layout.scene.scale,
  };
  assert.deepEqual(getShipTargetAtPointer(canvas, point, game, "watcher"), { x: 0.5, y: 1 });
  assert.deepEqual(getShipTargetAtPointer(canvas, {
    clientX: bounds.left + layout.scene.x + 500 * layout.scene.scale,
    clientY: bounds.top + layout.scene.y + 300 * layout.scene.scale,
  }, game, "watcher"), { x: 0.5, y: 0 });
  assert.equal(getShipTargetAtPointer(canvas, { clientX: 500, clientY: 100 }, game, "watcher"), null);
  assert.ok(Math.abs(camera.x - 500) < 1);
});

test("the full canvas layout preserves the ship aspect ratio and exposes usable controls on mobile", () => {
  const width = 390;
  const height = 844;
  const layout = getCanvasLayout(width, height);
  assert.ok(layout.scene.width <= width);
  assert.ok(Math.abs(layout.scene.width / layout.scene.height - 1000 / 600) < 0.001);
  assert.ok(layout.scene.y >= layout.headerHeight);
  assert.ok(layout.scene.y + layout.scene.height <= layout.footer.y);

  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) };
  const action = getCanvasActionAtPointer(canvas, {
    clientX: layout.footer.interact.x + layout.footer.interact.width / 2,
    clientY: layout.footer.interact.y + layout.footer.interact.height / 2,
  }, { running: true, coopOpen: false });
  assert.equal(action, "interact");
});

test("helm and ballast stations expose contextual controls only when physically nearby", () => {
  const width = 390;
  const height = 844;
  const layout = getCanvasLayout(width, height);
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) };
  const game = createGame("watcher");
  game.tasks = [];
  game.players[0].x = 0.63;
  const ui = { running: true, coopOpen: false };
  const actionAt = (rect) => getCanvasActionAtPointer(canvas, {
    clientX: rect.x + rect.width / 2,
    clientY: rect.y + rect.height / 2,
  }, ui, game, "watcher");

  assert.equal(actionAt(layout.footer.interact), "choice-one");
  assert.equal(actionAt(layout.footer.lantern), "choice-two");

  game.players[0].x = 0.27;
  game.players[0].y = 2;
  assert.equal(actionAt(layout.footer.interact), "choice-one");

  game.tasks = [{ id: "repair", label: "Repair", x: 0.27, y: 2, kind: "gear", progress: 0, required: 1 }];
  assert.equal(actionAt(layout.footer.interact), "interact");
});

test("the canvas offers manual choices but no go-to-objective shortcut", () => {
  const width = 390;
  const height = 844;
  const layout = getCanvasLayout(width, height);
  const canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width, height }) };
  const game = createGame("watcher");
  game.tasks = [{
    id: "decision",
    label: "Choose a response",
    x: game.players[0].x,
    y: game.players[0].y,
    kind: "gear",
    progress: 0,
    required: 1,
    choice: { options: [{ buttonLabel: "1 · BRACE" }, { buttonLabel: "2 · TURN" }] },
  }];
  const ui = { running: true, coopOpen: false };
  const actionAt = (rect) => getCanvasActionAtPointer(canvas, {
    clientX: rect.x + rect.width / 2,
    clientY: rect.y + rect.height / 2,
  }, ui, game, "watcher");

  assert.equal(layout.footer.go, undefined);
  assert.equal(actionAt(layout.footer.interact), "choice-one");
  assert.equal(actionAt(layout.footer.lantern), "choice-two");
});

test("compact canvas controls fit narrow, short screens", () => {
  const width = 320;
  const height = 480;
  const layout = getCanvasLayout(width, height);
  assert.equal(layout.compact, true);
  for (const control of Object.values(layout.footer).filter((entry) => entry && Number.isFinite(entry.x))) {
    assert.ok(control.x >= 0);
    assert.ok(control.y >= layout.footer.y);
    assert.ok(control.x + control.width <= width);
    assert.ok(control.y + control.height <= height);
  }
});

test("the ancient eye stays hidden until the dawn event", () => {
  const game = createGame();
  advance(game, DAWN_AT - 0.1);
  assert.equal(game.climax, false);
  assert.equal(game.log.some((entry) => /eye|being/i.test(entry)), false);
  assert.equal(getCameraTransform(game, "player-1").zoom, 1.8);
  advance(game, 0.1);
  assert.equal(game.climax, true);
  assert.match(game.log.at(-1), /eye catches the dawn/i);
  advance(game, 4);
  const revealCamera = getCameraTransform(game, "player-1");
  assert.equal(revealCamera.zoom, 0.92);
  assert.equal(revealCamera.x, 500);
  assert.equal(revealCamera.y, 300);
});

test("the dawn emergency is repairable while the player remains in control", () => {
  const game = createGame("watcher");
  advance(game, 580);
  assert.equal(game.climax, false);
  assert.ok(game.tasks.some((task) => task.id === "dawn-pump" && task.kind === "critical"));

  advance(game, 6, { watcher: { moveTo: { x: 0.82, y: 2 } } });
  assert.equal(game.players[0].y, 2);
  assert.equal(getNearestTask(game, game.players[0]).id, "dawn-pump");
  advance(game, 3, { watcher: { interact: true } });
  assert.equal(game.tasks.some((task) => task.id === "dawn-pump"), false);
  assert.ok(game.water > 0);

  const position = game.players[0].x;
  advance(game, 1, { watcher: { right: true } });
  assert.ok(game.players[0].x > position);
  advance(game, DAWN_AT - game.elapsed);
  assert.equal(game.climax, true);
});

test("a second watchkeeper can join once and movement remains inside the ship", () => {
  const game = createGame("host");
  addPlayer(game, "guest");
  addPlayer(game, "guest");
  assert.equal(game.players.length, 2);
  advance(game, 2, { host: { left: true }, guest: { right: true } });
  assert.ok(game.players[0].x >= 0.08);
  assert.ok(game.players[1].x <= 0.92);
  assert.ok(game.players[0].x < game.players[1].x);
});
