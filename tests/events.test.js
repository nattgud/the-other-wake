import test from "node:test";
import assert from "node:assert/strict";
import { addWatchkeeper, createVoyage, stepVoyage } from "../src/game/sim.js";
import { actionsFor, shipReport } from "../src/game/systems.js";
import { ACTS, EVENT_TYPES, STORY_SPOTS, actOf, revealRise, startEvent, stepStory } from "../src/game/story.js";

const WEATHER = { waves: 3, rain: 0.5, fog: 0.6, wind: 0.5, lightning: 0 };

function voyage(seed = 7) {
  const state = createVoyage({ seed });
  const player = addWatchkeeper(state, "local");
  state.story.nextAt = 1e9; // keep the director quiet unless a test wants it
  return { state, player, s: state.systems };
}

function hold(state, seconds, input = {}) {
  for (let t = 0; t < seconds; t += 0.1) stepVoyage(state, 0.1, { local: { ...input } });
}

test("acts follow the clock", () => {
  assert.equal(ACTS.length >= 4, true);
  assert.equal(actOf(0), 0);
  assert.equal(actOf(300), 1);
  assert.equal(actOf(500), 2);
  assert.equal(actOf(650), 3);
  assert.equal(actOf(720), 4);
});

test("the director starts many kinds of event over a night", () => {
  const { state } = voyage(11);
  state.story.nextAt = 45;
  // Drive only the story, with the ship held steady, through the whole night
  while (state.clock < 700) {
    state.seconds += 0.5;
    state.clock += 0.5 * (760 / 90 / 60);
    stepStory(state, 0.5, { ...WEATHER });
    state.systems.breaches = [];
    state.systems.fires = {};
  }
  const kinds = Object.keys(state.story.count);
  const total = Object.values(state.story.count).reduce((a, b) => a + b, 0);
  assert.ok(kinds.length >= 10, `only ${kinds.length} kinds: ${kinds.join(", ")}`);
  assert.ok(total >= 25 && total <= 80, `${total} events`);
  for (const kind of kinds) assert.ok(EVENT_TYPES.includes(kind));
});

test("a fouled screw clears when STOP is held, and tears the shaft when it is not", () => {
  const held = voyage();
  held.s.speed = 7;
  startEvent(held.state, "screw", WEATHER);
  assert.equal(held.s.screwFouled, true);
  held.s.telegraph = "stop";
  hold(held.state, 14);
  assert.equal(held.s.screwFouled, false);
  assert.equal(held.s.bearing.state, "ok");

  const ignored = voyage();
  ignored.s.speed = 7;
  startEvent(ignored.state, "screw", WEATHER);
  hold(ignored.state, 52, {});
  assert.equal(ignored.s.bearing.state, "seized");
  assert.ok(ignored.s.breaches.some((b) => b.compartment === "tunnel" || b.kind === "gland"));
});

test("a forewarned strike does far less harm to a stopped ship", () => {
  const rateAfterStrike = (warned) => {
    const { state, s } = voyage(3);
    state.clock = 500;
    s.speed = 7;
    if (warned) {
      state.story.forewarned = true;
      s.telegraph = "stop";
    }
    const before = s.breaches.length;
    startEvent(state, "strike", WEATHER);
    hold(state, warned ? 22 : 3);
    const fresh = s.breaches.slice(before);
    assert.equal(fresh.length, 1, "the strike should hole her once");
    return fresh[0].rate;
  };
  const unwarned = rateAfterStrike(false);
  const warned = rateAfterStrike(true);
  assert.ok(warned < unwarned * 0.6, `warned ${warned} vs ${unwarned}`);
});

test("fog: sounding the whistle keeps her from being run down", () => {
  const { state, player, s } = voyage();
  startEvent(state, "fog", WEATHER);
  player.x = STORY_SPOTS.whistle.x;
  player.y = STORY_SPOTS.whistle.y;
  player.mode = "walk";
  const action = actionsFor(state, player).find((a) => a.id === "story-fog");
  assert.ok(action, "the fog signal should be offered at the whistle");
  for (let i = 0; i < 5; i += 1) {
    hold(state, 25);
    hold(state, 0.2, { choose: "story-fog", act: true });
  }
  assert.equal(s.breaches.filter((b) => b.kind === "stove").length, 0);
});

test("fog ignored long enough stoves her in or brushes past", () => {
  const { state, s } = voyage(9);
  startEvent(state, "fog", WEATHER);
  hold(state, 140);
  const log = state.log.map((entry) => entry.text ?? entry).join("\n");
  assert.match(log, /No fog signal/);
});

test("it rises at dawn and the night ends survived", () => {
  assert.equal(revealRise(700), 0);
  // Up out of the sea in a few seconds of the dawn, not minutes
  const at = (seconds) => 705 + (seconds * 55) / 200;
  assert.ok(revealRise(at(3.5)) > 0.2 && revealRise(at(3.5)) < 1);
  assert.equal(revealRise(at(30)), 1);
  const { state } = voyage();
  state.clock = 759.5;
  hold(state, 10);
  assert.equal(state.outcome?.type, "survived");
  assert.match(state.outcome.reason, /sun/);
});

test("story actions reach the ship's action list", () => {
  const { state, player } = voyage();
  startEvent(state, "wireless", WEATHER);
  player.x = STORY_SPOTS.wireless.x;
  player.y = STORY_SPOTS.wireless.y;
  player.mode = "walk";
  const ids = actionsFor(state, player).map((a) => a.id);
  assert.ok(ids.some((id) => id.startsWith("story-")), ids.join(", "));
});

test("an event with nothing to happen to leaves no trace, whatever the hour that comes back asks for", () => {
  const { state } = voyage();
  assert.equal(Object.values(state.systems.water).some((w) => w > 5), false);
  startEvent(state, "choked", WEATHER);
  state.systems.sealed = { hold1: true, hold2: true, hold3: true, hold4: true };
  startEvent(state, "torn", WEATHER);
  assert.ok(!state.story.active.some((ev) => ev.type === "choked" || ev.type === "torn"));
  hold(state, 1);
  assert.doesNotThrow(() => shipReport(state));
});
