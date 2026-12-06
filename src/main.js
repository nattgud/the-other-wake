import "./styles.css";
import { addPlayer, createGame, getNearbyLantern, getNearestTask, MAX_ACTIVE_TASKS, MAX_PLACED_LANTERNS, migrateSavedGame, stepGame } from "./game/simulation.js";
import { getCanvasActionAtPointer, getShipTargetAtPointer, prepareCanvas, renderScene } from "./game/renderer.js";
import { CoOpClient } from "./net/coop-client.js";

const canvas = document.getElementById("scene");
const textEntry = document.getElementById("canvas-text-entry");
const context = prepareCanvas(canvas);
const playerId = getPlayerId();
const defaultServer = `${location.protocol === "https:" ? "wss" : "ws"}://${location.hostname}:8787/ws`;
let game = readSavedGame() ?? createGame(playerId);
const localInput = { left: false, right: false, up: false, down: false, interact: false };
const remoteInputs = Object.create(null);
let savedRoom = readSavedRoom();
const ui = {
  running: false,
  resumeAvailable: game.elapsed > 0,
  coopOpen: false,
  activeField: null,
  serverAddress: savedRoom?.serverUrl ?? defaultServer,
  joinCodeInput: "",
  joinCode: savedRoom?.code ?? "SOLO",
  networkRole: "",
  connectionStatus: "Solo voyage · no server needed",
  playerId,
  toast: "",
  toastUntil: 0,
};

let lastFrame = 0;
let lastSave = 0;
let lastBroadcast = 0;
let lastInputSend = 0;
let lastSeenLog = game.log.length;
let pendingLanternToggle = false;
let pendingLanternPlacement = false;
let pendingLanternRemoval = false;
let pendingMoveTo = null;
let pendingChoice = null;
let pressedAction = "";

const network = new CoOpClient(playerId, {
  onStatus: (message) => { ui.connectionStatus = message; },
  onRoom: (code, role) => {
    ui.networkRole = role;
    ui.joinCode = code;
    ui.joinCodeInput = "";
    savedRoom = { code, role, serverUrl: ui.serverAddress.trim() };
    try {
      localStorage.setItem("the-other-wake-room", JSON.stringify(savedRoom));
    } catch (error) {
      showToast(`Could not save co-op reconnect details: ${error.message}`);
    }
    showToast(`Share join code ${code} and the server address with your watchkeeper.`);
  },
  onPeerJoined: (id) => {
    addPlayer(game, id);
    remoteInputs[id] = blankInput();
    showToast("A second watchkeeper is aboard.");
  },
  onState: (state) => {
    if (ui.networkRole !== "guest" || !isValidGame(state)) return;
    game = state;
    lastSeenLog = game.log.length;
  },
  onRemoteInput: (id, input) => {
    if (ui.networkRole === "host" && isValidInput(input)) remoteInputs[id] = input;
  },
  onPeerLeft: (id) => {
    if (ui.networkRole === "host" && remoteInputs[id]) remoteInputs[id] = blankInput();
  },
  onError: (message) => showToast(message),
});

function getPlayerId() {
  let id = localStorage.getItem("the-other-wake-player-id");
  if (!id) {
    id = globalThis.crypto?.randomUUID?.() ?? `watch-${Math.random().toString(36).slice(2, 12)}`;
    localStorage.setItem("the-other-wake-player-id", id);
  }
  return id;
}

function blankInput() {
  return { left: false, right: false, up: false, down: false, interact: false, placeLantern: false, removeLantern: false, chooseOption: null };
}

function readSavedGame() {
  const raw = localStorage.getItem("the-other-wake-save");
  if (!raw) return null;
  try {
    const saved = migrateSavedGame(JSON.parse(raw));
    return isValidGame(saved) ? saved : null;
  } catch {
    return null;
  }
}

function readSavedRoom() {
  try {
    const saved = JSON.parse(localStorage.getItem("the-other-wake-room") ?? "null");
    if (saved && /^[A-Z0-9]{6}$/.test(saved.code) && ["host", "guest"].includes(saved.role) && /^wss?:\/\//i.test(saved.serverUrl)) {
      return saved;
    }
  } catch {
    return null;
  }
  return null;
}

function isValidTaskChoice(choice) {
  return choice === undefined || choice === null ||
    (typeof choice.prompt === "string" && typeof choice.markerText === "string" &&
      Array.isArray(choice.options) && choice.options.length === 2 &&
      choice.options.every((option) => typeof option.buttonLabel === "string" &&
        typeof option.compactLabel === "string" &&
        typeof option.taskLabel === "string" && typeof option.detail === "string" &&
        Number.isFinite(option.required) && option.required > 0 &&
        ["hold", "sequence", "timed-taps"].includes(option.interaction) &&
        option.outcome && typeof option.outcome === "object"));
}

function isValidGame(value) {
  return value?.version === 3 && Number.isFinite(value.elapsed) && Array.isArray(value.players) &&
    Number.isFinite(value.fuel) && value.fuel >= 0 && value.fuel <= 100 &&
    ["bow-on", "ride-swell"].includes(value.courseMode) &&
    Number.isFinite(value.ballastTrim) && value.ballastTrim >= -0.6 && value.ballastTrim <= 0.6 &&
    typeof value.pumpActive === "boolean" &&
    Array.isArray(value.lanterns) && value.lanterns.length <= MAX_PLACED_LANTERNS &&
    value.lanterns.every((lantern) => Number.isFinite(lantern.x) && lantern.x >= 0.08 && lantern.x <= 0.92 &&
      Number.isInteger(lantern.y) && lantern.y >= 0 && lantern.y <= 2) &&
    value.players.length > 0 && value.players.length <= 2 &&
    value.players.every((player) => typeof player.id === "string" && Number.isFinite(player.x) && player.x >= 0 && player.x <= 1 &&
      Number.isFinite(player.y) && player.y >= 0 && player.y <= 2 && typeof player.lantern === "boolean" &&
      (player.climbLock === undefined || [-1, 0, 1].includes(player.climbLock)) &&
      (player.target === null || (player.target && Number.isFinite(player.target.x) && player.target.x >= 0 && player.target.x <= 1 &&
        Number.isFinite(player.target.y) && player.target.y >= 0 && player.target.y <= 2 &&
        Number.isFinite(player.target.stairX) && player.target.stairX >= 0 && player.target.stairX <= 1))) &&
    Array.isArray(value.tasks) && value.tasks.length <= MAX_ACTIVE_TASKS &&
    value.tasks.every((task) => typeof task.id === "string" && Number.isFinite(task.x) && task.x >= 0 && task.x <= 1 &&
      Number.isFinite(task.y) && task.y >= 0 && task.y <= 2 && Number.isFinite(task.progress) && task.progress >= 0 &&
      Number.isFinite(task.required) && task.required > 0 && isValidTaskChoice(task.choice) &&
      (task.selectedChoice === undefined || task.selectedChoice === 0 || task.selectedChoice === 1)) &&
    Array.isArray(value.log) && value.log.length <= 16;
}

function isValidInput(value) {
  return value && ["left", "right", "up", "down", "interact", "toggleLantern", "placeLantern", "removeLantern"].every((key) => value[key] === undefined || typeof value[key] === "boolean") &&
    (value.chooseOption === undefined || value.chooseOption === null || value.chooseOption === 0 || value.chooseOption === 1) &&
    (value.moveTo === undefined || value.moveTo === null ||
      (Number.isFinite(value.moveTo.x) && value.moveTo.x >= 0 && value.moveTo.x <= 1 &&
       Number.isFinite(value.moveTo.y) && value.moveTo.y >= 0 && value.moveTo.y <= 2));
}

function saveGame(notify = true) {
  try {
    game.savedAt = new Date().toISOString();
    localStorage.setItem("the-other-wake-save", JSON.stringify(game));
    ui.resumeAvailable = true;
    if (notify) showToast("Voyage saved. Resume it from this device.");
  } catch (error) {
    showToast(`Could not save this voyage: ${error.message}`);
  }
}

function beginVoyage(resume) {
  if (!resume) {
    game = createGame(playerId);
    network.disconnect();
    localStorage.removeItem("the-other-wake-room");
    savedRoom = null;
    ui.networkRole = "";
    ui.joinCode = "SOLO";
  } else {
    const ownPlayer = game.players.find((player) => player.id === playerId);
    if (!ownPlayer) game.players[0].id = playerId;
  }
  ui.running = true;
  ui.resumeAvailable = false;
  ui.activeField = null;
  lastSeenLog = game.log.length;
  showToast(game.log.at(-1) ?? "The watch is yours.");
  saveGame(false);
  if (resume && savedRoom) network.resume(savedRoom.serverUrl, savedRoom.code, savedRoom.role);
}

function showToast(message) {
  ui.toast = message;
  ui.toastUntil = performance.now() + 4200;
}

function requestMoveTo(x, y) {
  pendingMoveTo = { x, y };
}

function requestLanternPlacement() {
  const player = game.players.find((entry) => entry.id === playerId);
  if (!player) return;
  const deck = Math.round(player.y);
  if (Math.abs(player.y - deck) > 0.015) {
    showToast("Reach a deck before placing a lantern.");
    return;
  }
  if (game.lanterns.length >= MAX_PLACED_LANTERNS) {
    showToast("No spare lanterns remain.");
    return;
  }
  if (game.lanterns.some((lantern) => lantern.y === deck && Math.abs(lantern.x - player.x) < 0.12)) {
    showToast("A lantern is already lit nearby.");
    return;
  }
  pendingLanternPlacement = true;
  showToast("Lantern placed. Its light will stay here.");
}

function requestLanternRemoval() {
  const player = game.players.find((entry) => entry.id === playerId);
  if (!player || !getNearbyLantern(game, player)) {
    showToast("Move close to a placed lantern to remove it.");
    return;
  }
  pendingLanternRemoval = true;
  showToast("Lantern removed.");
}

function joinCoop() {
  const code = ui.joinCodeInput.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) {
    ui.connectionStatus = "Enter the six-character code shared by the host.";
    return;
  }
  ui.activeField = null;
  textEntry.blur();
  if (!ui.running) beginVoyage(game.elapsed > 0);
  network.join(ui.serverAddress.trim(), code);
}

function hostCoop() {
  ui.activeField = null;
  textEntry.blur();
  if (!ui.running) beginVoyage(game.elapsed > 0);
  network.host(ui.serverAddress.trim(), game);
}

function focusCanvasField(field) {
  ui.activeField = field;
  textEntry.value = field === "server" ? ui.serverAddress : ui.joinCodeInput;
  textEntry.maxLength = field === "code" ? 6 : 240;
  textEntry.focus({ preventScroll: true });
}

function handleAction(action) {
  if (action === "start") beginVoyage(false);
  else if (action === "resume") beginVoyage(true);
  else if (action === "open-coop") ui.coopOpen = true;
  else if (action === "close-coop") {
    ui.coopOpen = false;
    ui.activeField = null;
    textEntry.blur();
  } else if (action === "server-field") focusCanvasField("server");
  else if (action === "code-field") focusCanvasField("code");
  else if (action === "host") hostCoop();
  else if (action === "join") joinCoop();
  else if (action === "choice-one") pendingChoice = 0;
  else if (action === "choice-two") pendingChoice = 1;
  else if (action === "lantern") pendingLanternToggle = true;
  else if (action === "place-light") {
    const player = game.players.find((entry) => entry.id === playerId);
    if (player && getNearbyLantern(game, player)) requestLanternRemoval();
    else requestLanternPlacement();
  }
  else if (action === "save") saveGame();
}

canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 && event.pointerType === "mouse") return;
  pressedAction = getCanvasActionAtPointer(canvas, event, ui, game, playerId);
  if (pressedAction === "interact") {
    localInput.interact = true;
    event.preventDefault();
  }
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointerup", (event) => {
  const action = pressedAction || getCanvasActionAtPointer(canvas, event, ui, game, playerId);
  if (action === "interact") {
    localInput.interact = false;
  } else if (action && action !== "none" && action !== "modal") {
    handleAction(action);
  } else if (ui.running && !ui.coopOpen) {
    const target = getShipTargetAtPointer(canvas, event, game, playerId);
    if (target) requestMoveTo(target.x, target.y);
  }
  pressedAction = "";
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
});

canvas.addEventListener("pointercancel", () => {
  localInput.interact = false;
  pressedAction = "";
});

textEntry.addEventListener("input", () => {
  if (ui.activeField === "server") ui.serverAddress = textEntry.value;
  else if (ui.activeField === "code") ui.joinCodeInput = textEntry.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  if (ui.activeField === "code") textEntry.value = ui.joinCodeInput;
});

textEntry.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    ui.coopOpen = false;
    ui.activeField = null;
    textEntry.blur();
  } else if (event.key === "Enter") {
    event.preventDefault();
    if (ui.activeField === "server") focusCanvasField("code");
    else joinCoop();
  }
});

window.addEventListener("keydown", (event) => {
  if (ui.coopOpen) {
    if (event.key === "Escape") {
      ui.coopOpen = false;
      ui.activeField = null;
      textEntry.blur();
    }
    return;
  }
  if (event.target === textEntry) return;
  const key = event.key.toLowerCase();
  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) event.preventDefault();
  if (key === "a" || key === "arrowleft") localInput.left = true;
  if (key === "d" || key === "arrowright") localInput.right = true;
  if (key === "w" || key === "arrowup") localInput.up = true;
  if (key === "s" || key === "arrowdown") localInput.down = true;
  if ((key === " " || key === "e") && !event.repeat) localInput.interact = true;
  if (key === "1" && !event.repeat) pendingChoice = 0;
  if (key === "2" && !event.repeat) pendingChoice = 1;
  if (key === "l" && !event.repeat) pendingLanternToggle = true;
  if (key === "f" && !event.repeat) requestLanternPlacement();
  if (key === "r" && !event.repeat) requestLanternRemoval();
});

window.addEventListener("keyup", (event) => {
  const key = event.key.toLowerCase();
  if (key === "a" || key === "arrowleft") localInput.left = false;
  if (key === "d" || key === "arrowright") localInput.right = false;
  if (key === "w" || key === "arrowup") localInput.up = false;
  if (key === "s" || key === "arrowdown") localInput.down = false;
  if (key === " " || key === "e") localInput.interact = false;
});

window.addEventListener("blur", () => {
  Object.assign(localInput, blankInput());
  pendingChoice = null;
  pressedAction = "";
});

function frame(timestamp) {
  const dt = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.1) : 0;
  lastFrame = timestamp;

  if (ui.running && ui.networkRole !== "guest") {
    const input = {
      ...localInput,
      toggleLantern: pendingLanternToggle,
      placeLantern: pendingLanternPlacement,
      removeLantern: pendingLanternRemoval,
      moveTo: pendingMoveTo,
      chooseOption: pendingChoice,
    };
    pendingLanternToggle = false;
    pendingLanternPlacement = false;
    pendingLanternRemoval = false;
    pendingMoveTo = null;
    pendingChoice = null;
    stepGame(game, dt, { [playerId]: input, ...remoteInputs });
    if (timestamp - lastSave > 10000) {
      saveGame(false);
      lastSave = timestamp;
    }
    if (ui.networkRole === "host" && timestamp - lastBroadcast > 200) {
      network.sendState(game);
      lastBroadcast = timestamp;
    }
  } else if (ui.running && ui.networkRole === "guest" && timestamp - lastInputSend > 80) {
    network.sendInput({ ...localInput, toggleLantern: pendingLanternToggle, placeLantern: pendingLanternPlacement, removeLantern: pendingLanternRemoval, moveTo: pendingMoveTo, chooseOption: pendingChoice });
    pendingLanternToggle = false;
    pendingLanternPlacement = false;
    pendingLanternRemoval = false;
    pendingMoveTo = null;
    pendingChoice = null;
    lastInputSend = timestamp;
    if (timestamp - lastSave > 10000) {
      saveGame(false);
      lastSave = timestamp;
    }
  }

  if (game.log.length > lastSeenLog) {
    if (ui.running) showToast(game.log.at(-1));
    lastSeenLog = game.log.length;
  }
  ui.interactHeld = localInput.interact;
  renderScene(context, game, ui);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
window.addEventListener("pagehide", () => saveGame(false));

if (import.meta.env.PROD && "serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("/sw.js").catch((error) => {
    ui.connectionStatus = `Offline install support unavailable: ${error.message}`;
  });
}
