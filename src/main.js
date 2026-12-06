import "./styles.css";
import { loadAssets } from "./assets/assets.js";
import { SoundSystem } from "./audio/audio.js";
import { Renderer } from "./render/renderer.js";
import { addWatchkeeper, createVoyage, drainEvents, getConditions, isValidVoyage, nearbyLantern, stepVoyage } from "./game/sim.js";
import { getRoom } from "./game/ship.js";
import { actionsFor, pickAction, shipReport, telegraphSetting } from "./game/systems.js";
import { formatClock, phaseName, REVEAL_AT } from "./game/world.js";
import { drawDiagram } from "./render/diagram.js";

const SAVE_KEY = "the-other-wake-voyage-v12";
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
let mode = "title"; // title | playing | paused | ended
let lastFrame = performance.now();
let lastSave = 0;
let lastRoom = null;
let lastStride = 0;
let subtitleTimer = 0;
let roomTimer = 0;

const input = { moveX: 0, moveY: 0, run: false, interact: false, act: false, choose: null, lantern: false };
let hudTimer = 0;
let choiceKey = "";
let currentActions = [];
let reportOpen = false;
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
$("ship-panel").addEventListener("click", () => setReport(true));
$("report-close").addEventListener("click", () => setReport(false));
$("report-screen").addEventListener("click", (event) => {
  if (event.target.id === "report-screen") setReport(false);
});
$("end-new").addEventListener("click", () => {
  localStorage.removeItem(SAVE_KEY);
  location.reload();
});

function setReport(open) {
  reportOpen = open;
  $("report-screen").hidden = !open;
  if (open) updateReport();
}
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
  mode = voyage.outcome ? "ended" : "playing";
  if (voyage.outcome) showEnd();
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
  if (event.code === "Escape" && reportOpen) {
    setReport(false);
    return;
  }
  if (event.code === "Escape" || event.code === "KeyP") {
    if (mode === "playing" || mode === "paused") setPaused(mode === "playing");
    return;
  }
  if ((event.code === "KeyM" || event.code === "Tab") && mode === "playing") {
    event.preventDefault();
    if (!event.repeat) setReport(!reportOpen);
    return;
  }
  const digit = /^Digit([1-9])$/.exec(event.code);
  if (digit && !event.repeat) {
    const action = currentActions[Number(digit[1]) - 1];
    if (action) input.choose = action.id;
  }
  if (KEY_MAP[event.code]) {
    keys.add(KEY_MAP[event.code]);
    event.preventDefault();
  }
  if (event.repeat) return;
  if (event.code === "KeyE" || event.code === "Space" || event.code === "Enter") {
    input.interact = true;
    input.act = true;
    event.preventDefault();
  }
  if (event.code === "KeyF") input.lantern = true;
  if (event.code === "Equal" || event.code === "NumpadAdd") zoomBy(1.2);
  if (event.code === "Minus" || event.code === "NumpadSubtract") zoomBy(1 / 1.2);
});
addEventListener("keyup", (event) => {
  if (KEY_MAP[event.code]) keys.delete(KEY_MAP[event.code]);
  if (event.code === "KeyE" || event.code === "Space" || event.code === "Enter") input.act = false;
});
addEventListener("blur", () => {
  keys.clear();
  input.act = false;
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
  input.act = true;
  $("action-button").setPointerCapture(event.pointerId);
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  $("action-button").addEventListener(type, () => {
    input.act = false;
  });
}
$("choices").addEventListener("pointerdown", (event) => {
  const button = event.target.closest(".choice");
  if (!button) return;
  event.preventDefault();
  input.choose = button.dataset.id;
  // Holding a chip works it too, like the main button
  input.act = true;
});
$("choices").addEventListener("pointerup", () => {
  input.act = false;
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

  updateActions(player);
  hudTimer -= dt;
  if (hudTimer <= 0) {
    hudTimer = 0.25;
    updateStatus();
    if (reportOpen) updateReport();
  }
  drawDiagram($("ship-diagram"), voyage, PLAYER_ID);
  if (reportOpen) drawDiagram($("report-diagram"), voyage, PLAYER_ID, { detailed: true });

  const lanternNear = !player.carrying && nearbyLantern(voyage, player) >= 0;
  $("lantern-label").textContent = player.carrying ? "Hang lantern" : lanternNear ? "Take lantern" : "No lantern";
  $("lantern-button").disabled = player.mode !== "walk" || (!player.carrying && !lanternNear);

  const portrait = innerHeight > innerWidth;
  $("rotate-hint").classList.toggle("show", portrait && voyage.seconds < 20);
}

function updateActions(player) {
  const actions = actionsFor(voyage, player);
  currentActions = actions;
  const current = pickAction(player, actions);
  const button = $("action-button");
  button.disabled = !current || !current.enabled;
  button.classList.toggle("ready", Boolean(current?.enabled));
  button.classList.toggle("working", player.working !== null && player.working === current?.id);
  $("action-label").textContent = current ? current.label : "—";
  const progress = current?.kind === "hold" && current.progress !== null && current.progress !== undefined ? current.progress : null;
  button.style.setProperty("--progress", progress ?? 0);
  button.style.setProperty("--progress-show", progress === null ? 0 : 1);
  $("action-hint").textContent = current?.hint ?? "";
  $("action-hint").hidden = actions.length > 1;
  $("carrying").hidden = player.item !== "timber";

  const key = actions.length > 1 ? actions.map((a) => `${a.id}:${a.enabled}:${a.label}`).join("|") : "";
  const container = $("choices");
  if (key !== choiceKey) {
    choiceKey = key;
    container.replaceChildren(...(actions.length > 1 ? actions.map((action, index) => {
      const chip = document.createElement("button");
      chip.className = "choice";
      chip.dataset.id = action.id;
      chip.disabled = !action.enabled;
      chip.innerHTML = `<small></small><span class="label"></span><span class="key">${index + 1}</span>`;
      chip.querySelector(".label").textContent = action.label;
      return chip;
    }) : []));
  }
  for (const chip of container.children) {
    const action = actions.find((a) => a.id === chip.dataset.id);
    chip.classList.toggle("selected", action === current);
    const small = chip.querySelector("small");
    if (small.textContent !== (action?.hint ?? "")) small.textContent = action?.hint ?? "";
  }
}

function updateStatus() {
  const s = voyage.systems;
  const setStat = (id, text, level) => {
    const element = $(id);
    element.textContent = text;
    element.className = `stat${level === 2 ? " bad" : level === 1 ? " warn" : ""}`;
  };
  setStat("st-freeboard", `Freeboard ${s.freeboard.toFixed(1)} m`, s.freeboard < 0.8 ? 2 : s.freeboard < 1.8 ? 1 : 0);
  setStat("st-steam", `Steam ${Math.round(s.pressure)} psi`, s.pressure < 80 ? 2 : s.pressure < 130 ? 1 : 0);
  setStat("st-speed", `${telegraphSetting(s).label.replace(" AHEAD", "")} ${s.speed.toFixed(0)} kn`, s.bowStress > 0.6 ? 2 : s.bowStress > 0.3 ? 1 : 0);
  const off = Math.abs(s.heading);
  setStat("st-heading", `Head ${Math.round(off)}° off`, off > 35 ? 2 : off > 12 ? 1 : 0);

  const alerts = shipReport(voyage).filter((alert) => alert.severity > 0).slice(0, 4);
  const list = $("alerts");
  const html = alerts.map((alert) => `<li class="sev-${alert.severity}"><b>${escapeHtml(alert.title)}</b><span>${escapeHtml(alert.fix)}</span></li>`).join("");
  if (list.dataset.html !== html) {
    list.innerHTML = html;
    list.dataset.html = html;
  }
}

function updateReport() {
  const alerts = shipReport(voyage);
  $("report-alerts").innerHTML = alerts.length
    ? alerts.map((alert) => `<li class="sev-${alert.severity}"><b>${escapeHtml(alert.title)}</b>${alert.detail ? `<span>${escapeHtml(alert.detail)}</span>` : ""}<em>${escapeHtml(alert.fix)}</em></li>`).join("")
    : "<li>All is well. Keep her head to the sea, keep steam up, keep the water out.</li>";
  $("report-log").innerHTML = voyage.log.slice(-10).reverse()
    .map((entry) => `<li><time>${formatClock(entry.clock)}</time>${escapeHtml(entry.text)}</li>`).join("");
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

const END_TITLES = { sunk: "She Foundered", burnt: "Lost to Fire", survived: "Dawn" };
let endShown = false;
function showEnd() {
  if (endShown) return;
  endShown = true;
  const outcome = voyage.outcome;
  $("end-time").textContent = `${formatClock(outcome.clock)} · S.S. Merrow`;
  $("end-title").textContent = END_TITLES[outcome.type] ?? "The End";
  $("end-reason").textContent = outcome.reason;
  $("end-log").innerHTML = voyage.log.filter((entry) => entry.severity >= 2).slice(-6)
    .map((entry) => `<li><time>${formatClock(entry.clock)}</time>${escapeHtml(entry.text)}</li>`).join("");
  $("end-screen").hidden = false;
  $("hud").hidden = true;
  setReport(false);
  localStorage.removeItem(SAVE_KEY);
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

  if (mode === "playing" || mode === "ended") {
    readInput();
    stepVoyage(voyage, dt, { [PLAYER_ID]: input }, { timeWarp: keys.has("warp") ? 25 : 1 });
    handleEvents();
    updateHud(dt);
    if (voyage.outcome) {
      mode = "ended";
      const delay = voyage.outcome.type === "sunk" ? 9 : voyage.outcome.type === "survived" ? 7 : 3;
      if ((voyage.outcome.age ?? 0) > delay) showEnd();
    }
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
    if (event.type === "incident") {
      if (event.severity >= 1) showSubtitle(event.text, event.severity >= 3 ? 7 : 5);
      if (event.severity >= 3) sound.play("alarm");
    }
    if (event.type === "sea") {
      renderer.shake = Math.max(renderer.shake, 0.15 + event.severity * 0.05 + event.beam * 0.3);
      sound.play("wave-hit", { volume: Math.min(1.4, 0.4 + event.severity * 0.15) });
    }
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
    : voyage.clock >= REVEAL_AT + 14 ? "reveal"
    : voyage.clock >= REVEAL_AT - 30 ? "dawn"
    : weather.waves > 3.2 ? "storm" : "night";
  sound.setMusic(music);
}

function saveVoyage() {
  if (mode === "title" || voyage.outcome) return;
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
