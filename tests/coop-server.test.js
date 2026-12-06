import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { WebSocket } from "ws";

test("the co-op relay creates codes, admits a second player, and relays state and controls", async (t) => {
  const port = await getOpenPort();
  const child = spawn(process.execPath, [fileURLToPath(new URL("../server/index.js", import.meta.url))], {
    env: { ...process.env, PORT: String(port) },
    stdio: "ignore",
  });
  const sockets = [];
  t.after(async () => {
    for (const socket of sockets) socket.close();
    if (child.exitCode === null) {
      child.kill("SIGTERM");
      await Promise.race([
        new Promise((resolve) => child.once("exit", resolve)),
        new Promise((resolve) => setTimeout(resolve, 2000)),
      ]);
    }
  });

  await waitForServer(port, child);
  const host = await connect(`ws://127.0.0.1:${port}/ws`);
  sockets.push(host);
  const initialGame = { version: 3, elapsed: 40, pumpActive: true, lanterns: [], players: [{ id: "host", x: 0.4, y: 0, lantern: true, target: null }], tasks: [], log: [] };
  const legacyRejected = waitFor(host, "error");
  host.send(JSON.stringify({ type: "create", playerId: "host", game: { ...initialGame, version: 1 } }));
  assert.match((await legacyRejected).message, /could not start/i);

  const createdPromise = waitFor(host, "created");
  host.send(JSON.stringify({ type: "create", playerId: "host", game: initialGame }));
  const { code } = await createdPromise;
  assert.match(code, /^[A-Z0-9]{6}$/);

  const peerPromise = waitFor(host, "peer-joined");
  const guest = await connect(`ws://127.0.0.1:${port}/ws`);
  sockets.push(guest);
  const joinedPromise = waitFor(guest, "joined");
  const initialStatePromise = waitFor(guest, "state");
  guest.send(JSON.stringify({ type: "join", code, playerId: "guest" }));
  assert.equal((await joinedPromise).role, "guest");
  assert.equal((await peerPromise).playerId, "guest");
  assert.equal((await initialStatePromise).game.elapsed, 40);

  const inputPromise = waitFor(host, "input");
  guest.send(JSON.stringify({ type: "input", input: { right: true, left: false, up: true, down: false, interact: false, placeLantern: true, removeLantern: true, chooseOption: 1, moveTo: { x: 0.82, y: 2 } } }));
  const input = await inputPromise;
  assert.equal(input.playerId, "guest");
  assert.equal(input.input.right, true);
  assert.equal(input.input.up, true);
  assert.equal(input.input.placeLantern, true);
  assert.equal(input.input.removeLantern, true);
  assert.equal(input.input.chooseOption, 1);
  assert.deepEqual(input.input.moveTo, { x: 0.82, y: 2 });

  const invalidInputPromise = waitFor(guest, "error");
  guest.send(JSON.stringify({ type: "input", input: { moveTo: { x: 3, y: 2 } } }));
  assert.match((await invalidInputPromise).message, /not available/i);

  const updatedStatePromise = waitFor(guest, "state");
  host.send(JSON.stringify({ type: "state", game: { ...initialGame, elapsed: 52 } }));
  assert.equal((await updatedStatePromise).game.elapsed, 52);

  const thirdPlayer = await connect(`ws://127.0.0.1:${port}/ws`);
  sockets.push(thirdPlayer);
  const rejectedPromise = waitFor(thirdPlayer, "error");
  thirdPlayer.send(JSON.stringify({ type: "join", code, playerId: "third" }));
  assert.match((await rejectedPromise).message, /already has two/i);

  const peerLeftPromise = waitFor(host, "peer-left");
  guest.close();
  await peerLeftPromise;
  const reconnect = await connect(`ws://127.0.0.1:${port}/ws`);
  sockets.push(reconnect);
  const peerRejoinedPromise = waitFor(host, "peer-joined");
  const rejoinedPromise = waitFor(reconnect, "joined");
  reconnect.send(JSON.stringify({ type: "join", code, playerId: "guest" }));
  assert.equal((await rejoinedPromise).role, "guest");
  assert.equal((await peerRejoinedPromise).playerId, "guest");
});

async function getOpenPort() {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function waitForServer(port, child) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Co-op server exited with code ${child.exitCode}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }
  throw new Error("Co-op server did not start");
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.on("error", () => {});
    socket.once("open", () => resolve(socket));
    socket.once("error", reject);
  });
}

function waitFor(socket, type) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      socket.off("message", onMessage);
      reject(new Error(`Timed out waiting for ${type}`));
    }, 3000);
    const onMessage = (raw) => {
      const message = JSON.parse(raw.toString());
      if (message.type !== type) return;
      clearTimeout(timeout);
      socket.off("message", onMessage);
      resolve(message);
    };
    socket.on("message", onMessage);
  });
}
