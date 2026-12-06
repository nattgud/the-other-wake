import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocket } from "ws";
import { createRelay, RELAY_PATH } from "../server/relay.js";
import { MAX_CREW, addWatchkeeper, createVoyage, poseOf, removeWatchkeeper, setAway, stepVoyage } from "../src/game/sim.js";
import { crewLoad, crewSize } from "../src/game/systems.js";

// ───────────── the relay ─────────────

async function startRelay() {
  const server = createServer();
  const relay = createRelay();
  relay.attach(server);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `ws://127.0.0.1:${server.address().port}${RELAY_PATH}`;
  return {
    url,
    async stop() {
      relay.close();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

function client(url) {
  const socket = new WebSocket(url);
  const inbox = [];
  const waiters = [];
  socket.on("message", (raw) => {
    const message = JSON.parse(raw.toString());
    const index = waiters.findIndex((w) => w.type === message.type);
    if (index >= 0) waiters.splice(index, 1)[0].resolve(message);
    else inbox.push(message);
  });
  return {
    socket,
    open: () => new Promise((resolve) => socket.once("open", resolve)),
    send: (message) => socket.send(JSON.stringify(message)),
    next(type) {
      const index = inbox.findIndex((m) => m.type === type);
      if (index >= 0) return Promise.resolve(inbox.splice(index, 1)[0]);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`no ${type}`)), 2000);
        waiters.push({ type, resolve: (m) => (clearTimeout(timer), resolve(m)) });
      });
    },
    close: () => socket.close(),
  };
}

test("a host opens a ship, a guest joins with the code, and messages pass both ways", async () => {
  const relay = await startRelay();
  const host = client(relay.url);
  await host.open();
  host.send({ type: "host" });
  const hosting = await host.next("hosting");
  assert.match(hosting.code, /^[A-Z2-9]{4}$/);

  const guest = client(relay.url);
  await guest.open();
  guest.send({ type: "join", code: hosting.code.toLowerCase(), playerId: "g-test-1", name: "Mate<script>" });
  const welcome = await guest.next("welcome");
  assert.equal(welcome.playerId, "g-test-1");
  const joined = await host.next("joined");
  assert.equal(joined.playerId, "g-test-1");
  assert.equal(joined.name, "Matescript", "names are cleaned");

  guest.send({ type: "input", data: { moveX: 1 } });
  const input = await host.next("input");
  assert.deepEqual(input, { type: "input", playerId: "g-test-1", data: { moveX: 1 } });

  host.send({ type: "state", data: { clock: 42 } });
  const state = await guest.next("state");
  assert.equal(state.data.clock, 42);

  guest.close();
  const left = await host.next("left");
  assert.equal(left.playerId, "g-test-1");
  host.close();
  await relay.stop();
});

test("a wrong code is refused and a ship takes at most eight", async () => {
  const relay = await startRelay();
  const host = client(relay.url);
  await host.open();
  host.send({ type: "host" });
  const { code } = await host.next("hosting");

  const stranger = client(relay.url);
  await stranger.open();
  stranger.send({ type: "join", code: "ZZZZ", playerId: "g-nobody", name: "x" });
  assert.match((await stranger.next("error")).message, /No voyage/);

  const guests = [];
  for (let i = 0; i < MAX_CREW - 1; i += 1) {
    const guest = client(relay.url);
    await guest.open();
    guest.send({ type: "join", code, playerId: `g-crew-${i}`, name: `Hand ${i}` });
    await guest.next("welcome");
    guests.push(guest);
  }
  const ninth = client(relay.url);
  await ninth.open();
  ninth.send({ type: "join", code, playerId: "g-crew-9", name: "One too many" });
  assert.match((await ninth.next("error")).message, /8 watchkeepers/);

  for (const guest of [...guests, ninth, stranger, host]) guest.close();
  await relay.stop();
});

test("guests are told when the host drops and when they come back", async () => {
  const relay = await startRelay();
  const host = client(relay.url);
  await host.open();
  host.send({ type: "host" });
  const { code, hostKey } = await host.next("hosting");
  const guest = client(relay.url);
  await guest.open();
  guest.send({ type: "join", code, playerId: "g-test-2", name: "Mate" });
  await guest.next("welcome");

  host.close();
  await guest.next("host-lost");
  const again = client(relay.url);
  await again.open();
  again.send({ type: "host", hostKey });
  const reclaimed = await again.next("hosting");
  assert.equal(reclaimed.code, code, "the host gets the same ship back");
  assert.deepEqual(reclaimed.crew.map((c) => c.playerId), ["g-test-2"]);
  await guest.next("host-back");

  guest.close();
  again.close();
  await relay.stop();
});

// ───────────── the ship with a crew ─────────────

test("watchkeepers get their own oilskins, and a returning one gets theirs back", () => {
  const state = createVoyage({ seed: 4 });
  const ids = ["local", "a", "b", "c"];
  for (const id of ids) addWatchkeeper(state, id, id.toUpperCase());
  assert.deepEqual(ids.map((id) => state.players[id].colour), [0, 1, 2, 3]);
  setAway(state, "b");
  assert.equal(state.players.b.away, true);
  addWatchkeeper(state, "b", "B");
  assert.equal(state.players.b.away, false);
  assert.equal(state.players.b.colour, 2);
  removeWatchkeeper(state, "a");
  addWatchkeeper(state, "d", "D");
  assert.equal(state.players.d.colour, 1, "a freed colour is reused");
});

test("someone who drops leaves their lantern hanging and stops counting towards the crew", () => {
  const state = createVoyage({ seed: 4 });
  addWatchkeeper(state, "local", "Captain");
  addWatchkeeper(state, "g", "Mate");
  assert.equal(crewSize(state), 2);
  const two = crewLoad(state);
  setAway(state, "g");
  assert.equal(crewSize(state), 1);
  assert.ok(crewLoad(state) < two);
  assert.equal(state.players.g.carrying, false);
  assert.equal(state.lanterns.length, 1);
});

test("more hands bring more trouble", () => {
  const state = createVoyage({ seed: 4 });
  let previous = 0;
  for (let n = 1; n <= MAX_CREW; n += 1) {
    addWatchkeeper(state, `p${n}`, `P${n}`);
    const load = crewLoad(state);
    assert.ok(load > previous, `load for ${n} is ${load}`);
    previous = load;
  }
  assert.equal(crewLoad(createVoyage()), 1);
});

test("a guest's own walking is taken as they send it; nonsense is ignored", () => {
  const state = createVoyage({ seed: 4 });
  const guest = addWatchkeeper(state, "g", "Mate");
  const start = poseOf(guest);
  const moved = { ...start, x: start.x - 1.5, facing: -1 };
  stepVoyage(state, 0.1, { g: { pose: moved } });
  assert.equal(guest.x, moved.x);
  assert.equal(guest.facing, -1);
  stepVoyage(state, 0.1, { g: { pose: { ...moved, x: moved.x - 40 } } });
  assert.ok(Math.abs(guest.x - moved.x) < 1, "a teleport is refused");
  stepVoyage(state, 0.1, { g: { pose: { ...moved, y: 3.33 } } });
  assert.notEqual(guest.y, 3.33, "no floor there");
});

test("between snapshots a guest moves only themself and the sea", () => {
  const state = createVoyage({ seed: 4 });
  addWatchkeeper(state, "local", "Captain");
  const guest = addWatchkeeper(state, "g", "Mate");
  const water = JSON.stringify(state.systems.water);
  const log = state.log.length;
  const x = guest.x;
  for (let i = 0; i < 20; i += 1) stepVoyage(state, 0.1, { g: { moveX: -1 } }, { predict: true });
  assert.ok(guest.x < x, "the guest walks");
  assert.equal(JSON.stringify(state.systems.water), water);
  assert.equal(state.log.length, log);
  assert.equal(state.events.length, 0);
});
