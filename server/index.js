import { createServer } from "node:http";
import { randomInt } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { MAX_ACTIVE_TASKS } from "../src/game/simulation.js";

const PORT = Number(process.env.PORT ?? 8787);
const ROOM_TTL_MS = 10 * 60 * 1000;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const rooms = new Map();
const httpServer = createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  response.writeHead(404);
  response.end("Not found");
});
const websocketServer = new WebSocketServer({ noServer: true, maxPayload: 65536 });

httpServer.on("upgrade", (request, socket, head) => {
  if (request.url !== "/ws") {
    socket.write("HTTP/1.1 404 Not Found\r\n\r\n");
    socket.destroy();
    return;
  }
  websocketServer.handleUpgrade(request, socket, head, (client) => {
    websocketServer.emit("connection", client, request);
  });
});

websocketServer.on("connection", (socket) => {
  socket.on("message", (raw) => {
    let message;
    try {
      message = JSON.parse(raw.toString());
    } catch {
      sendError(socket, "Invalid message.");
      return;
    }

    if (!socket.roomCode) {
      if (message.type === "create") createRoom(socket, message);
      else if (message.type === "join") joinRoom(socket, message);
      else sendError(socket, "Create or join a voyage first.");
      return;
    }

    const room = rooms.get(socket.roomCode);
    if (!room) {
      sendError(socket, "That voyage has expired. Ask the host for a new code.");
      socket.close(4001, "Voyage expired");
      return;
    }

    if (message.type === "input" && socket.role === "guest" && validInput(message.input)) {
      send(room.hostSocket, { type: "input", playerId: socket.playerId, input: message.input });
    } else if (message.type === "state" && socket.role === "host" && validGame(message.game)) {
      room.game = message.game;
      send(room.guestSocket, { type: "state", game: message.game });
    } else {
      sendError(socket, "That action is not available in this voyage.");
    }
  });

  socket.on("close", () => {
    const room = rooms.get(socket.roomCode);
    if (!room) return;
    const socketKey = socket.role === "host" ? "hostSocket" : "guestSocket";
    if (room[socketKey] !== socket) return;
    room[socketKey] = null;
    const otherSocket = socket.role === "host" ? room.guestSocket : room.hostSocket;
    send(otherSocket, { type: "peer-left", playerId: socket.playerId });
    scheduleExpiry(room);
  });
});

function createRoom(socket, message) {
  if (!validPlayerId(message.playerId) || !validGame(message.game)) {
    sendError(socket, "Could not start this voyage.");
    return;
  }
  const code = createCode();
  const room = {
    code,
    hostPlayerId: message.playerId,
    guestPlayerId: null,
    hostSocket: socket,
    guestSocket: null,
    game: message.game,
    expiry: null,
  };
  rooms.set(code, room);
  attach(socket, room, "host", message.playerId);
  send(socket, { type: "created", code });
}

function joinRoom(socket, message) {
  const code = typeof message.code === "string" ? message.code.toUpperCase() : "";
  const room = rooms.get(code);
  if (!room || !validPlayerId(message.playerId)) {
    sendError(socket, "No active voyage found for that code.");
    return;
  }

  let role;
  if (message.playerId === room.hostPlayerId) {
    role = "host";
  } else if (message.playerId === room.guestPlayerId) {
    role = "guest";
  } else if (!room.guestPlayerId) {
    role = "guest";
    room.guestPlayerId = message.playerId;
  } else {
    sendError(socket, "This voyage already has two watchkeepers.");
    return;
  }

  const previous = role === "host" ? room.hostSocket : room.guestSocket;
  if (previous && previous !== socket) previous.close(4002, "Reconnected on another connection");
  attach(socket, room, role, message.playerId);
  clearTimeout(room.expiry);
  room.expiry = null;
  send(socket, { type: "joined", code, role });

  if (role === "guest") {
    send(socket, { type: "state", game: room.game });
    send(room.hostSocket, { type: "peer-joined", playerId: message.playerId });
  } else {
    send(socket, { type: "peer-joined", playerId: room.guestPlayerId });
    send(socket, { type: "state", game: room.game });
    send(room.guestSocket, { type: "state", game: room.game });
  }
}

function attach(socket, room, role, playerId) {
  socket.roomCode = room.code;
  socket.role = role;
  socket.playerId = playerId;
  if (role === "host") room.hostSocket = socket;
  else room.guestSocket = socket;
}

function scheduleExpiry(room) {
  clearTimeout(room.expiry);
  room.expiry = setTimeout(() => {
    rooms.delete(room.code);
    room.hostSocket?.close(4001, "Voyage expired");
    room.guestSocket?.close(4001, "Voyage expired");
  }, ROOM_TTL_MS);
  room.expiry.unref?.();
}

function createCode() {
  let code;
  do {
    code = Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
  } while (rooms.has(code));
  return code;
}

function validPlayerId(id) {
  return typeof id === "string" && id.length > 0 && id.length <= 80;
}

function validInput(input) {
  return input && ["left", "right", "up", "down", "interact", "toggleLantern", "placeLantern", "removeLantern"].every((key) => input[key] === undefined || typeof input[key] === "boolean") &&
    (input.chooseOption === undefined || input.chooseOption === null || input.chooseOption === 0 || input.chooseOption === 1) &&
    (input.moveTo === undefined || input.moveTo === null ||
      (Number.isFinite(input.moveTo.x) && input.moveTo.x >= 0 && input.moveTo.x <= 1 &&
       Number.isFinite(input.moveTo.y) && input.moveTo.y >= 0 && input.moveTo.y <= 2));
}

function validGame(game) {
  return game?.version === 3 && Number.isFinite(game.elapsed) &&
    typeof game.pumpActive === "boolean" &&
    Array.isArray(game.lanterns) && game.lanterns.length <= 8 &&
    game.lanterns.every((lantern) => Number.isFinite(lantern.x) && lantern.x >= 0.08 && lantern.x <= 0.92 &&
      Number.isInteger(lantern.y) && lantern.y >= 0 && lantern.y <= 2) &&
    Array.isArray(game.players) && game.players.length > 0 && game.players.length <= 2 &&
    game.players.every((player) => typeof player.id === "string" && Number.isFinite(player.x) && player.x >= 0 && player.x <= 1 &&
      Number.isFinite(player.y) && player.y >= 0 && player.y <= 2 && typeof player.lantern === "boolean" &&
      (player.climbLock === undefined || [-1, 0, 1].includes(player.climbLock)) &&
      (player.target === null || (player.target && Number.isFinite(player.target.x) && player.target.x >= 0 && player.target.x <= 1 &&
        Number.isFinite(player.target.y) && player.target.y >= 0 && player.target.y <= 2 &&
        Number.isFinite(player.target.stairX) && player.target.stairX >= 0 && player.target.stairX <= 1))) &&
    Array.isArray(game.tasks) && game.tasks.length <= MAX_ACTIVE_TASKS &&
    game.tasks.every((task) => typeof task.id === "string" && Number.isFinite(task.x) && task.x >= 0 && task.x <= 1 &&
      Number.isFinite(task.y) && task.y >= 0 && task.y <= 2 && Number.isFinite(task.progress) && task.progress >= 0 &&
      Number.isFinite(task.required) && task.required > 0) &&
    Array.isArray(game.log) && game.log.length <= 16;
}

function send(socket, message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

function sendError(socket, message) {
  send(socket, { type: "error", message });
}

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`The Other Wake co-op server listening on ${PORT}`);
});

function shutdown() {
  websocketServer.close();
  httpServer.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
