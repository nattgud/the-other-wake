import "./styles.css";
import { loadAssets } from "./assets/assets.js";
import { SoundSystem } from "./audio/audio.js";
import { Renderer } from "./render/renderer.js";
import { addWatchkeeper, createVoyage, drainEvents, getConditions, isValidVoyage, nearbyFixture, nearbyLantern, stepVoyage } from "./game/sim.js";
import { getRoom } from "./game/ship.js";
import { formatClock, phaseName, REVEAL_AT } from "./game/world.js";

const SAVE_KEY = "the-other-wake-voyage-v10";
const SETTINGS_KEY = "the-other-wake-settings";
const PLAYER_ID = "local";

const $ = (id) => document.getElementById(id);
const canvas = $("scene");
const renderer = new Renderer(canvas);
const sound = new SoundSystem();

const settings = { master: 0.85, music: 0.6, effects: 0.9, zoom: 1, length: "standard", ...readJSON(SETTINGS_KEY) };
renderer.setZoom(settings.zoom);
for (const kind of ["master", "music", "effects"]) sound.volumes[kind] = settings[kind];
$("length-select").value = settings.length;

// A calm evening voyage plays behind the title screen.
let voyage = createVoyage({ seed: 1924, length: settings.length });
addWatchkeeper(voyage, PLAYER_ID);
voyage.players[PLAYER_ID].x = 31;
voyage.players[PLAYER_ID].y = 2.6;
let mode = "title"; // title | playing | paused
let lastFrame = performance.now();
let lastSave = 0;
let lastRoom = null;
let lastStride = 0;
let subtitleTimer = 0;
let roomTimer = 0;

const input = { moveX: 0, moveY: 0, run: false, interact: false, lantern: false };
const keys = new Set();
const stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };

// ───────────── menus ─────────────
const saved = readJSON(SAVE_KEY);
if (isValidVoyage(saved) && saved.players?.[PLAYER_ID]) $("continue-button").hidden = false;

$("begin-button").addEventListener("click", () => startVoyage(false));
$("continue-button").addEventListener("click", () => startVoyage(true));
$("length-select").addEventListener("change", (event) => {
  settings.length = event.target.value;
  saveSettings();
});
$("pause-button").addEventListener("click", () => setPaused(true));
$("resume-button").addEventListener("click", () => setPaused(false));
$("quit-button").addEventListener("click", () => {
  saveVoyage();
  location.reload();
});
for (const kind of ["master", "music", "effects"]) {
  const slider = $(`vol-${kind}`);
  slider.value = settings[kind];
  slider.addEventListener("input", () => {
    settings[kind] = Number(slider.value);
    sound.setVolume(kind, settings[kind]);
    saveSettings();
  });
}
$("zoom-in").addEventListener("click", () => zoomBy(1.2));
$("zoom-out").addEventListener("click", () => zoomBy(1 / 1.2));

async function startVoyage(resume) {
  await sound.start();
  sound.play("ui");
  const stored = readJSON(SAVE_KEY);
  if (resume && isValidVoyage(stored)) {
    voyage = stored;
  } else {
    voyage = createVoyage({ length: settings.length });
    addWatchkeeper(voyage, PLAYER_ID);
    showSubtitle("Evening. The glass is falling and the swell is getting up from the west. Keep the watch until dawn.", 7);
  }
  voyage.events = [];
  mode = "playing";
  $("title-screen").hidden = true;
  $("hud").hidden = false;
  lastRoom = null;
  canvas.focus();
  saveVoyage();
}

function setPaused(paused) {
  if (mode === "title") return;
  mode = paused ? "paused" : "playing";
  $("pause-screen").hidden = !paused;
  if (paused) saveVoyage();
  sound.play("ui");
}

function zoomBy(factor) {
  renderer.setZoom(renderer.zoom * factor);
  settings.zoom = renderer.zoom;
  saveSettings();
}

// ───────────── keyboard ─────────────
const KEY_MAP = {
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down",
  ShiftLeft: "run", ShiftRight: "run", KeyT: "warp",
};
addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return;
  if (event.code === "Escape" || event.code === "KeyP") {
    if (mode !== "title") setPaused(mode === "playing");
    return;
  }
  if (KEY_MAP[event.code]) {
    keys.add(KEY_MAP[event.code]);
    event.preventDefault();
  }
  if (event.repeat) return;
  if (event.code === "KeyE" || event.code === "Space" || event.code === "Enter") {
    input.interact = true;
    event.preventDefault();
  }
  if (event.code === "KeyF") input.lantern = true;
  if (event.code === "Equal" || event.code === "NumpadAdd") zoomBy(1.2);
  if (event.code === "Minus" || event.code === "NumpadSubtract") zoomBy(1 / 1.2);
});
addEventListener("keyup", (event) => {
  if (KEY_MAP[event.code]) keys.delete(KEY_MAP[event.code]);
});
addEventListener("blur", () => {
  keys.clear();
  stick.id = null;
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  zoomBy(Math.exp(-event.deltaY * 0.0012));
}, { passive: false });

// ───────────── touch: floating stick, pinch zoom ─────────────
const stickZone = $("stick-zone");
const stickBase = $("stick-base");
const stickKnob = $("stick-knob");
const STICK_RADIUS = 52;
stickZone.addEventListener("pointerdown", (event) => {
  if (stick.id !== null) return;
  stick.id = event.pointerId;
  stick.x = event.clientX;
  stick.y = event.clientY;
  stick.dx = 0;
  stick.dy = 0;
  stickBase.style.left = `${event.clientX}px`;
  stickBase.style.top = `${event.clientY - stickZone.getBoundingClientRect().top}px`;
  stickBase.classList.add("active");
  stickZone.setPointerCapture(event.pointerId);
});
stickZone.addEventListener("pointermove", (event) => {
  if (event.pointerId !== stick.id) return;
  let dx = event.clientX - stick.x;
  let dy = event.clientY - stick.y;
  const length = Math.hypot(dx, dy);
  if (length > STICK_RADIUS) {
    dx = (dx / length) * STICK_RADIUS;
    dy = (dy / length) * STICK_RADIUS;
  }
  stick.dx = dx / STICK_RADIUS;
  stick.dy = dy / STICK_RADIUS;
  stickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
});
const endStick = (event) => {
  if (event.pointerId !== stick.id) return;
  stick.id = null;
  stick.dx = 0;
  stick.dy = 0;
  stickKnob.style.transform = "";
  stickBase.classList.remove("active");
};
stickZone.addEventListener("pointerup", endStick);
stickZone.addEventListener("pointercancel", endStick);

const pinch = new Map();
let pinchStart = 0;
canvas.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "touch") return;
  pinch.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pinch.size === 2) pinchStart = pinchDistance();
});
canvas.addEventListener("pointermove", (event) => {
  if (!pinch.has(event.pointerId)) return;
  pinch.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pinch.size === 2 && pinchStart > 0) {
    const distance = pinchDistance();
    zoomBy(distance / pinchStart);
    pinchStart = distance;
  }
});
for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, (event) => pinch.delete(event.pointerId));
function pinchDistance() {
  const [a, b] = [...pinch.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}

$("action-button").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  input.interact = true;
});
$("lantern-button").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  input.lantern = true;
});

// ───────────── HUD ─────────────
function showSubtitle(text, seconds = 5) {
  const element = $("subtitle");
  element.textContent = text;
  element.classList.add("visible");
  subtitleTimer = seconds;
}

function updateHud(dt) {
  const player = voyage.players[PLAYER_ID];
  $("clock-time").textContent = formatClock(voyage.clock);
  $("clock-watch").textContent = phaseName(voyage.clock);

  const room = getRoom(player.room);
  if (room && room.id !== lastRoom) {
    lastRoom = room.id;
    $("room-label").textContent = room.name;
    $("room-label").classList.add("visible");
    roomTimer = 2.6;
  }
  roomTimer -= dt;
  if (roomTimer <= 0) $("room-label").classList.remove("visible");
  subtitleTimer -= dt;
  if (subtitleTimer <= 0) $("subtitle").classList.remove("visible");

  const fixture = nearbyFixture(player);
  const actionButton = $("action-button");
  actionButton.disabled = !fixture;
  actionButton.classList.toggle("ready", Boolean(fixture));
  $("action-label").textContent = fixture ? fixture.label : "—";

  const lanternNear = !player.carrying && nearbyLantern(voyage, player) >= 0;
  $("lantern-label").textContent = player.carrying ? "Hang lantern" : lanternNear ? "Take lantern" : "No lantern";
  $("lantern-button").disabled = player.mode !== "walk" || (!player.carrying && !lanternNear);

  const portrait = innerHeight > innerWidth;
  $("rotate-hint").classList.toggle("show", portrait && voyage.seconds < 20);
}

function readInput() {
  const keyX = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
  const keyY = (keys.has("up") ? 1 : 0) - (keys.has("down") ? 1 : 0);
  // Stick: horizontal walks; a clear push up or down takes the ladder.
  const stickX = Math.abs(stick.dx) > 0.18 ? stick.dx : 0;
  const stickY = Math.abs(stick.dy) > 0.45 ? -stick.dy : 0;
  input.moveX = keyX || stickX;
  input.moveY = keyY || stickY;
  input.run = keys.has("run") || Math.abs(stick.dx) > 0.92;
}

// ───────────── loop ─────────────
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;

  if (mode === "playing") {
    readInput();
    stepVoyage(voyage, dt, { [PLAYER_ID]: input }, { timeWarp: keys.has("warp") ? 25 : 1 });
    handleEvents();
    updateHud(dt);
    if (now - lastSave > 15000) {
      saveVoyage();
      lastSave = now;
    }
  } else if (mode === "title") {
    // Let the evening roll by behind the menu.
    stepVoyage(voyage, dt, {}, { timeWarp: 0.2 });
    drainEvents(voyage);
  }

  const conditions = getConditions(voyage);
  renderer.render(voyage, conditions, PLAYER_ID, mode === "paused" ? 0 : dt);
  updateSound(conditions, dt);
  requestAnimationFrame(frame);
}

function handleEvents() {
  for (const event of drainEvents(voyage)) {
    if (event.type === "look" && event.player === PLAYER_ID) showSubtitle(event.text);
    if (event.type === "sound") {
      sound.play(event.name);
      if (event.name === "whistle") renderer.whistleUntil = voyage.seconds + 3;
    }
    if (event.type === "lightning") sound.play("thunder", { delay: event.distance * 5, distance: event.distance, volume: 1 });
  }
}

function updateSound(conditions, dt) {
  if (!sound.ctx) return;
  const player = voyage.players[PLAYER_ID];
  const room = getRoom(player.room);
  sound.update({
    outdoors: Boolean(room?.open && !room?.sheltered) && player.mode === "walk",
    underDeck: player.y < 2,
    engineDistance: Math.hypot(player.x - 39, player.y + 3),
  }, conditions, voyage.ship, dt);

  // Footsteps and ladder rungs
  const stepLength = player.mode === "climb" ? 0.3 : 0.72;
  if (Math.floor(player.stride / stepLength) !== Math.floor(lastStride / stepLength)) {
    if (player.mode === "climb") sound.play("ladder", { volume: 0.7 });
    else sound.footstep(room);
  }
  lastStride = player.stride;

  const { weather } = conditions;
  const music = mode === "title" ? "menu"
    : voyage.clock < 110 ? "evening"
    : voyage.clock >= REVEAL_AT - 30 ? "dawn"
    : weather.waves > 3.2 ? "storm" : "night";
  sound.setMusic(music);
}

function saveVoyage() {
  if (mode === "title") return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...voyage, events: [] }));
  } catch (error) {
    console.warn("Could not save the voyage", error);
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Settings are a convenience; ignore storage failures.
  }
}

function readJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}

addEventListener("pagehide", saveVoyage);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "playing") setPaused(true);
});

if (import.meta.env.DEV) {
  // Debug handle for testing in the browser console: __game.voyage.clock = 300 jumps to 23:00.
  window.__game = { get voyage() { return voyage; }, renderer, sound };
}

loadAssets().finally(() => requestAnimationFrame(frame));

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {});
}
