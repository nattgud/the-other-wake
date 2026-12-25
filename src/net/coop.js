// Talks to the co-op relay (server/relay.js) over a WebSocket on the same address
// the game was loaded from. One browser hosts and runs the ship; the others join
// with a four-letter code, send what their watchkeeper is doing and receive the ship.

const RETRY_LIMIT_MS = 8000;

export function relayUrl() {
  const scheme = location.protocol === "https:" ? "wss" : "ws";
  const folder = location.pathname.replace(/[^/]*$/, "");
  return `${scheme}://${location.host}${folder}coop`;
}

export class CoopSession {
  constructor(handlers) {
    this.handlers = handlers; // onStatus, onHosting, onWelcome, onJoined, onLeft, onInput, onState, onHostLost, onHostBack, onClosed, onError
    this.socket = null;
    this.role = null; // "host" | "guest"
    this.code = "";
    this.hostKey = null;
    this.join = null;
    this.retries = 0;
    this.retryTimer = null;
    this.closed = true;
    this.connected = false;
  }

  host(hostKey = null) {
    this.reset();
    this.role = "host";
    this.hostKey = hostKey;
    this.connect();
  }

  joinVoyage(code, playerId, name) {
    this.reset();
    this.role = "guest";
    this.join = { code: code.trim().toUpperCase(), playerId, name };
    this.connect();
  }

  sendState(data) {
    if (this.role === "host") this.send({ type: "state", data });
  }

  sendInput(data) {
    if (this.role === "guest") this.send({ type: "input", data });
  }

  kick(playerId) {
    if (this.role === "host") this.send({ type: "kick", playerId });
  }

  leave() {
    if (this.role === "host") this.send({ type: "close" });
    this.reset();
    this.role = null;
  }

  reset() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }
    this.connected = false;
    this.closed = false;
    this.retries = 0;
  }

  connect() {
    if (this.closed || !this.role) return;
    this.status(this.retries ? "Reconnecting…" : "Connecting…");
    let socket;
    try {
      socket = new WebSocket(relayUrl());
    } catch {
      this.retry();
      return;
    }
    this.socket = socket;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.connected = true;
      this.retries = 0;
      if (this.role === "host") this.send({ type: "host", hostKey: this.hostKey ?? undefined });
      else this.send({ type: "join", ...this.join });
    };
    socket.onmessage = (event) => {
      if (this.socket !== socket) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      this.receive(message);
    };
    socket.onclose = () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.connected = false;
      if (this.closed) return;
      this.status("Connection lost · reconnecting…");
      this.retry();
    };
    socket.onerror = () => {
      if (this.socket === socket && !this.connected) this.status("Cannot reach the ship's wireless (the co-op relay).");
    };
  }

  receive(message) {
    const h = this.handlers;
    switch (message.type) {
      case "hosting":
        this.code = message.code;
        this.hostKey = message.hostKey;
        h.onHosting?.(message);
        break;
      case "welcome":
        this.code = message.code;
        h.onWelcome?.(message);
        break;
      case "joined":
        h.onJoined?.(message.playerId, message.name);
        break;
      case "left":
        h.onLeft?.(message.playerId, message.name);
        break;
      case "input":
        h.onInput?.(message.playerId, message.data);
        break;
      case "state":
        h.onState?.(message.data);
        break;
      case "host-lost":
        h.onHostLost?.();
        break;
      case "host-back":
        h.onHostBack?.();
        break;
      case "closed":
        this.closed = true;
        h.onClosed?.(message.reason);
        break;
      case "error":
        h.onError?.(message.message);
        break;
      default:
    }
  }

  send(message) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }

  status(text) {
    this.handlers.onStatus?.(text);
  }

  retry() {
    if (this.closed || this.retryTimer) return;
    const delay = Math.min(RETRY_LIMIT_MS, 400 * 2 ** this.retries);
    this.retries += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, delay);
  }
}
