// Co-op relay. The host's browser runs the simulation; the relay only passes
// messages between the host and up to seven guests in a room with a short code.
//
//   host  → relay: { type: "host", hostKey? }              open (or reclaim) a room
//   guest → relay: { type: "join", code, playerId, name }
//   host  → relay: { type: "state", data }                 broadcast to every guest
//   host  → relay: { type: "kick", playerId }
//   guest → relay: { type: "input", data }                 forwarded to the host
//   relay → host : { type: "hosting", code, hostKey } / { type: "joined" | "left", playerId, name }
//   relay → guest: { type: "welcome", code, playerId } / { type: "state", data } / { type: "host-lost" } / { type: "closed", reason }
import { randomBytes, randomInt } from "node:crypto";
import { networkInterfaces } from "node:os";
import { WebSocketServer, WebSocket } from "ws";

export const MAX_CREW = 8;
export const RELAY_PATH = "/coop";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const HOST_GRACE_MS = 2 * 60 * 1000;
const MAX_MESSAGE = 256 * 1024;

export function createRelay({ log = () => {} } = {}) {
  const rooms = new Map();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE });

  wss.on("connection", (socket) => {
    socket.isAlive = true;
    socket.on("pong", () => {
      socket.isAlive = true;
    });
    socket.on("message", (raw) => {
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        return send(socket, { type: "error", message: "Unreadable message." });
      }
      if (!message || typeof message.type !== "string") return;
      if (!socket.room) {
        if (message.type === "host") return openRoom(socket, message);
        if (message.type === "join") return joinRoom(socket, message);
        return send(socket, { type: "error", message: "Host or join a voyage first." });
      }
      const room = rooms.get(socket.room);
      if (!room) return;
      if (socket.role === "host") {
        if (message.type === "state") {
          const payload = JSON.stringify({ type: "state", data: message.data });
          for (const guest of room.guests.values()) if (guest.socket?.readyState === WebSocket.OPEN) guest.socket.send(payload);
        } else if (message.type === "kick" && typeof message.playerId === "string") {
          const guest = room.guests.get(message.playerId);
          if (guest) {
            send(guest.socket, { type: "closed", reason: "The host has put you ashore." });
            guest.socket?.close(4003, "Kicked");
            room.guests.delete(message.playerId);
          }
        } else if (message.type === "close") {
          closeRoom(room, "The host has ended the voyage.");
        }
      } else if (message.type === "input") {
        send(room.host, { type: "input", playerId: socket.playerId, data: message.data });
      }
    });
    socket.on("close", () => {
      const room = rooms.get(socket.room);
      if (!room) return;
      if (socket.role === "host") {
        if (room.host !== socket) return;
        room.host = null;
        for (const guest of room.guests.values()) send(guest.socket, { type: "host-lost" });
        clearTimeout(room.expiry);
        room.expiry = setTimeout(() => closeRoom(room, "The host did not come back."), HOST_GRACE_MS);
        room.expiry.unref?.();
      } else {
        const guest = room.guests.get(socket.playerId);
        if (guest?.socket !== socket) return;
        guest.socket = null;
        send(room.host, { type: "left", playerId: socket.playerId, name: guest.name });
      }
    });
  });

  function openRoom(socket, message) {
    // A host that dropped can reclaim its room with the key it was given.
    if (typeof message.hostKey === "string") {
      for (const room of rooms.values()) {
        if (room.hostKey !== message.hostKey) continue;
        if (room.host && room.host !== socket) room.host.close(4002, "Reconnected elsewhere");
        room.host = socket;
        clearTimeout(room.expiry);
        attach(socket, room, "host", "host");
        send(socket, { type: "hosting", code: room.code, hostKey: room.hostKey, crew: [...room.guests].filter(([, g]) => g.socket).map(([id, g]) => ({ playerId: id, name: g.name })), addresses: lanAddresses() });
        for (const guest of room.guests.values()) send(guest.socket, { type: "host-back" });
        return;
      }
    }
    const room = { code: makeCode(), hostKey: randomBytes(12).toString("hex"), host: socket, guests: new Map(), expiry: null };
    rooms.set(room.code, room);
    attach(socket, room, "host", "host");
    send(socket, { type: "hosting", code: room.code, hostKey: room.hostKey, crew: [], addresses: lanAddresses() });
    log(`voyage ${room.code} opened`);
  }

  function joinRoom(socket, message) {
    const code = typeof message.code === "string" ? message.code.trim().toUpperCase() : "";
    const room = rooms.get(code);
    const playerId = typeof message.playerId === "string" && /^[\w-]{4,40}$/.test(message.playerId) ? message.playerId : null;
    const name = cleanName(message.name);
    if (!room) return send(socket, { type: "error", message: "No voyage with that code is under way." });
    if (!playerId) return send(socket, { type: "error", message: "Could not join this voyage." });
    const existing = room.guests.get(playerId);
    if (!existing && room.guests.size + 1 >= MAX_CREW) {
      // Make room by forgetting someone who left long ago
      const gone = [...room.guests].find(([, g]) => !g.socket);
      if (gone) room.guests.delete(gone[0]);
      else return send(socket, { type: "error", message: `This ship already has ${MAX_CREW} watchkeepers.` });
    }
    if (existing?.socket && existing.socket !== socket) existing.socket.close(4002, "Reconnected elsewhere");
    room.guests.set(playerId, { socket, name });
    attach(socket, room, "guest", playerId);
    send(socket, { type: "welcome", code: room.code, playerId, hostPresent: Boolean(room.host) });
    send(room.host, { type: "joined", playerId, name });
  }

  function closeRoom(room, reason) {
    clearTimeout(room.expiry);
    rooms.delete(room.code);
    for (const guest of room.guests.values()) {
      send(guest.socket, { type: "closed", reason });
      guest.socket?.close(4001, "Voyage over");
    }
    room.host?.close(4001, "Voyage over");
    log(`voyage ${room.code} closed`);
  }

  function makeCode() {
    let code;
    do code = Array.from({ length: 4 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");
    while (rooms.has(code));
    return code;
  }

  // Drop sockets that have silently gone away (phones sleeping, wifi lost)
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) {
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, 15000);
  heartbeat.unref?.();

  return {
    rooms,
    wss,
    // Attach to any node http server: Vite's dev server, preview server or our own.
    attach(httpServer) {
      httpServer.on("upgrade", (request, socket, head) => {
        const path = (request.url ?? "").split("?")[0];
        if (path !== RELAY_PATH) return; // leave other upgrades (Vite's HMR) alone
        wss.handleUpgrade(request, socket, head, (client) => wss.emit("connection", client, request));
      });
    },
    close() {
      clearInterval(heartbeat);
      for (const room of [...rooms.values()]) closeRoom(room, "The relay is shutting down.");
      wss.close();
    },
  };
}

// This machine's addresses on the local network, so the host can tell friends where to go
export function lanAddresses() {
  const found = [];
  for (const entries of Object.values(networkInterfaces())) {
    for (const entry of entries ?? []) if (entry.family === "IPv4" && !entry.internal) found.push(entry.address);
  }
  // Home routers hand out 192.168.x.x; 172.x is often a virtual adapter (WSL, Docker)
  const rank = (address) => (address.startsWith("192.168.") ? 0 : address.startsWith("10.") ? 1 : 2);
  return found.sort((a, b) => rank(a) - rank(b)).slice(0, 2);
}

function attach(socket, room, role, playerId) {
  socket.room = room.code;
  socket.role = role;
  socket.playerId = playerId;
}

function cleanName(name) {
  const text = typeof name === "string" ? name.replace(/[^\p{L}\p{N} '._-]/gu, "").trim().slice(0, 18) : "";
  return text || "Deckhand";
}

function send(socket, message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}
