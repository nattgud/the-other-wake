export class CoOpClient {
  constructor(playerId, callbacks) {
    this.playerId = playerId;
    this.callbacks = callbacks;
    this.socket = null;
    this.serverUrl = "";
    this.mode = "";
    this.code = "";
    this.retryCount = 0;
    this.retryTimer = null;
    this.closed = false;
  }

  host(serverUrl, game) {
    this.disconnect();
    this.closed = false;
    this.mode = "host";
    this.game = game;
    this.serverUrl = serverUrl;
    this.code = "";
    this.connect();
  }

  join(serverUrl, code) {
    this.disconnect();
    this.closed = false;
    this.mode = "guest";
    this.serverUrl = serverUrl;
    this.code = code.toUpperCase();
    this.connect();
  }

  resume(serverUrl, code, role) {
    this.disconnect();
    this.closed = false;
    this.mode = role === "host" ? "host" : "guest";
    this.serverUrl = serverUrl;
    this.code = code.toUpperCase();
    this.connect();
  }

  sendInput(input) {
    if (this.mode === "guest") this.send({ type: "input", input });
  }

  sendState(game) {
    if (this.mode === "host") this.send({ type: "state", game });
  }

  disconnect() {
    this.closed = true;
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }
    this.mode = "";
    this.code = "";
    this.callbacks.onStatus("Solo voyage · no server needed");
  }

  connect() {
    if (this.closed || !this.mode) return;
    if (!/^wss?:\/\//i.test(this.serverUrl)) {
      this.callbacks.onStatus("Enter a server address starting with ws:// or wss://");
      return;
    }
    this.callbacks.onStatus(this.retryCount ? "Reconnecting to the watch..." : "Connecting to the watch...");
    let socket;
    try {
      socket = new WebSocket(this.serverUrl);
    } catch (error) {
      this.scheduleReconnect();
      this.callbacks.onStatus(`Connection failed: ${error.message}`);
      return;
    }
    this.socket = socket;
    socket.addEventListener("open", () => {
      if (this.socket !== socket) return;
      this.retryCount = 0;
      if (this.code) {
        this.send({ type: "join", code: this.code, playerId: this.playerId });
      } else {
        this.send({ type: "create", playerId: this.playerId, game: this.game });
      }
    });
    socket.addEventListener("message", (event) => {
      if (this.socket !== socket) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        this.callbacks.onStatus("The server sent an unreadable message.");
        return;
      }
      this.handleMessage(message);
    });
    socket.addEventListener("close", () => {
      if (this.socket !== socket || this.closed) return;
      this.socket = null;
      this.callbacks.onStatus("Connection lost. Reconnecting...");
      this.scheduleReconnect();
    });
    socket.addEventListener("error", () => {
      if (this.socket === socket) this.callbacks.onStatus("Cannot reach the co-op server.");
    });
  }

  handleMessage(message) {
    if (message.type === "created") {
      this.code = message.code;
      this.callbacks.onRoom(this.code, "host");
      this.callbacks.onStatus("Hosting · share the code and server address");
    } else if (message.type === "joined") {
      this.code = message.code;
      this.callbacks.onRoom(this.code, message.role);
      this.callbacks.onStatus("Connected · the watch is shared");
    } else if (message.type === "peer-joined") {
      this.callbacks.onPeerJoined(message.playerId);
      this.callbacks.onStatus("A second watchkeeper is aboard");
    } else if (message.type === "state") {
      this.callbacks.onState(message.game);
    } else if (message.type === "input") {
      this.callbacks.onRemoteInput(message.playerId, message.input);
    } else if (message.type === "peer-left") {
      this.callbacks.onPeerLeft(message.playerId);
      this.callbacks.onStatus("Your co-op partner disconnected. Their place is saved for reconnection.");
    } else if (message.type === "error") {
      this.callbacks.onStatus(message.message);
      this.callbacks.onError(message.message);
    }
  }

  send(message) {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  scheduleReconnect() {
    if (this.closed || this.retryTimer) return;
    const delay = Math.min(15000, 500 * (2 ** this.retryCount));
    this.retryCount += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, delay);
  }
}
