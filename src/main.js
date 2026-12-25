import "./styles.css";
import { loadAssets } from "./assets/assets.js";
import { SoundSystem } from "./audio/audio.js";
import { REWIND_CUT, Renderer } from "./render/renderer.js";
import { ENDINGS } from "./game/endings.js";
import { CREW } from "./game/crew.js";
import { MAX_CREW, addWatchkeeper, createVoyage, drainEvents, getConditions, isValidVoyage, nearbyLantern, poseOf, removeWatchkeeper, setAway, stepVoyage } from "./game/sim.js";
import { getRoom } from "./game/ship.js";
import { actionsFor, needleAt, pickAction, shipReport, telegraphSetting } from "./game/systems.js";
import { GUIDES, guideKeyOf, stationInfo } from "./ui/guides.js";
import { formatClock, phaseName, REVEAL_AT } from "./game/world.js";
import { CHAPTERS, actOf } from "./game/story.js";
import { drawDiagram } from "./render/diagram.js";
import { CREW_COLOURS } from "./render/people.js";
import { CoopSession } from "./net/coop.js";

const SAVE_KEY = "the-other-wake-voyage-v12";
const SETTINGS_KEY = "the-other-wake-settings";
const PLAYER_ID = "local";
const GUEST_ID_KEY = "the-other-wake-guest-id";
const HOST_KEY_KEY = "the-other-wake-host-key";
const SNAPSHOT_RATE = 15;
const INPUT_RATE = 20;

const $ = (id) => document.getElementById(id);
const canvas = $("scene");
const renderer = new Renderer(canvas);
const sound = new SoundSystem();

const settings = { master: 0.85, music: 0.6, effects: 0.9, zoom: 1, name: "", guides: {}, ...readJSON(SETTINGS_KEY) };
renderer.setZoom(settings.zoom);
for (const kind of ["master", "music", "effects"]) sound.volumes[kind] = settings[kind];

// A calm evening voyage plays behind the title screen.
let voyage = createVoyage({ seed: 1924 });
addWatchkeeper(voyage, PLAYER_ID);
voyage.players[PLAYER_ID].x = 31;
voyage.players[PLAYER_ID].y = 2.6;
let mode = "title"; // title | playing | paused | ended
// Co-op: the host's browser runs the ship; guests walk on their own screens and send
// what they do. A solo game is a host with nobody else aboard.
let role = "solo"; // solo | host | guest
let myId = PLAYER_ID;
const remoteInputs = {};
let outbox = [];
let snapshotTimer = 0;
let inputTimer = 0;
const edges = { interact: false, lantern: false, choose: null };
let invite = null;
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

// A new night starts with the briefing; the watch begins when they are ready.
$("begin-button").addEventListener("click", () => {
  sound.start();
  $("title-screen").hidden = true;
  $("briefing-screen").hidden = false;
  $("briefing-go").focus();
});
$("briefing-go").addEventListener("click", () => {
  $("briefing-screen").hidden = true;
  startVoyage(false);
});
$("continue-button").addEventListener("click", () => startVoyage(true));
$("pause-button").addEventListener("click", () => setPaused(true));
$("resume-button").addEventListener("click", () => setPaused(false));
$("quit-button").addEventListener("click", () => {
  saveVoyage();
  coop.leave();
  leaveToTitle();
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
  if (role !== "guest") localStorage.removeItem(SAVE_KEY);
  coop.leave();
  leaveToTitle();
});

function leaveToTitle() {
  sessionStorage.removeItem(HOST_KEY_KEY);
  location.href = location.pathname;
}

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
    voyage = createVoyage();
    addWatchkeeper(voyage, PLAYER_ID, playerName());
  }
  voyage.events = [];
  // Anyone left over from an earlier co-op night is ashore until they rejoin
  for (const id of Object.keys(voyage.players)) if (id !== PLAYER_ID) setAway(voyage, id, true);
  drainEvents(voyage);
  mode = voyage.outcome ? "ended" : "playing";
  if (voyage.outcome) showEnd();
  $("title-screen").hidden = true;
  $("hud").hidden = false;
  lastRoom = null;
  canvas.focus();
  saveVoyage();
  if (resume) showChapter(actOf(voyage.clock));
}

function setPaused(paused) {
  if (mode === "title" || mode === "ended") return;
  mode = paused ? "paused" : "playing";
  $("pause-screen").hidden = !paused;
  $("pause-screen").querySelector("h2").textContent = role === "solo" ? "Paused" : "The watch goes on";
  if (paused) {
    saveVoyage();
    updateCrewPanel();
  }
  sound.play("ui");
}

function zoomBy(factor) {
  renderer.setZoom(renderer.zoom * factor);
  settings.zoom = renderer.zoom;
  saveSettings();
}

// ───────────── co-op ─────────────
const coop = new CoopSession({
  onStatus: (text) => setCoopStatus(text),
  onError: (text) => {
    setCoopStatus(text, true);
    if (role === "guest" && mode === "title") coop.leave();
  },
  // Host
  onHosting(message) {
    role = "host";
    sessionStorage.setItem(HOST_KEY_KEY, message.hostKey);
    const port = location.port ? `:${location.port}` : "";
    const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
    const hosts = local && message.addresses?.length ? message.addresses.map((address) => `${address}${port}`) : [location.host];
    invite = { code: message.code, links: hosts.map((host) => `${location.protocol}//${host}${location.pathname}?join=${message.code}`) };
    for (const { playerId, name } of message.crew ?? []) welcomeAboard(playerId, name, true);
    snapshotTimer = 0;
    setCoopStatus("");
    updateCrewPanel();
    updateCrewBadge();
  },
  onJoined(playerId, name) {
    welcomeAboard(playerId, name);
  },
  onLeft(playerId, name) {
    setAway(voyage, playerId, true);
    delete remoteInputs[playerId];
    showSubtitle(`${name} has left the watch.`, 4);
    updateCrewPanel();
    updateCrewBadge();
  },
  onInput(playerId, data) {
    const player = voyage.players[playerId];
    if (!player || !data || typeof data !== "object") return;
    const remote = (remoteInputs[playerId] ??= {});
    remote.moveX = Number(data.moveX) || 0;
    remote.moveY = Number(data.moveY) || 0;
    remote.run = Boolean(data.run);
    remote.act = Boolean(data.act);
    remote.pose = data.pose && typeof data.pose === "object" ? data.pose : null;
    if (data.interact) remote.interact = true;
    if (data.lantern) remote.lantern = true;
    if (typeof data.choose === "string") remote.choose = data.choose.slice(0, 48);
  },
  // Guest
  onWelcome(message) {
    role = "guest";
    setCoopStatus(message.hostPresent ? "Aboard. Waiting for the ship…" : "The host is not here yet. Waiting…");
  },
  onState(data) {
    if (role !== "guest" || !data?.v || !isValidVoyage(data.v)) return;
    const mine = voyage.players[myId];
    const pose = mine && mode !== "title" ? poseOf(mine) : null;
    voyage = data.v;
    voyage.events = [];
    const me = voyage.players[myId];
    if (!me) return;
    if (pose) Object.assign(me, pose);
    if (mode === "title") enterAsGuest();
    for (const event of data.ev ?? []) playEvent(event);
    setBanner(null);
    updateCrewBadge();
  },
  onHostLost() {
    setBanner("The host's connection has dropped. Waiting for them to come back…");
  },
  onHostBack() {
    setBanner(null);
  },
  onClosed(reason) {
    if (role !== "guest") return;
    if (mode === "title") {
      setCoopStatus(reason, true);
      return;
    }
    showEnd({ type: "ashore", clock: voyage.clock, reason });
  },
});

function welcomeAboard(playerId, name, quiet = false) {
  const aboard = Object.values(voyage.players);
  if (!voyage.players[playerId] && aboard.length >= MAX_CREW) {
    // Make room by sending home whoever has been gone longest
    const gone = aboard.filter((p) => p.away && p.id !== PLAYER_ID).sort((a, b) => (a.awaySince ?? 0) - (b.awaySince ?? 0))[0];
    if (!gone) return coop.kick(playerId);
    removeWatchkeeper(voyage, gone.id);
  }
  addWatchkeeper(voyage, playerId, name);
  remoteInputs[playerId] = {};
  if (!quiet) {
    showSubtitle(`${name} has come aboard.`, 4);
    sound.play("ui");
  }
  snapshotTimer = 0;
  updateCrewPanel();
  updateCrewBadge();
}

function enterAsGuest() {
  mode = "playing";
  $("title-screen").hidden = true;
  $("hud").hidden = false;
  $("quit-button").textContent = "Leave the ship";
  $("invite-button").hidden = true;
  lastRoom = null;
  canvas.focus();
  showSubtitle("You come up on deck. The watch is already under way.", 5);
  showChapter(actOf(voyage.clock));
}

function playerName() {
  return ($("name-input").value || settings.name || "").trim().slice(0, 18) || "Deckhand";
}

function guestId() {
  let id = sessionStorage.getItem(GUEST_ID_KEY);
  if (!id) {
    id = `g-${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem(GUEST_ID_KEY, id);
  }
  return id;
}

function setCoopStatus(text, bad = false) {
  const element = $("coop-status");
  element.textContent = text ?? "";
  element.classList.toggle("bad", bad);
}

function setBanner(text) {
  const banner = $("net-banner");
  banner.hidden = !text;
  if (text) banner.textContent = text;
}

function updateCrewBadge() {
  const badge = $("crew-badge");
  const aboard = Object.values(voyage.players).filter((p) => !p.away).length;
  badge.hidden = role === "solo";
  if (role === "host") badge.textContent = `Ship's code ${invite?.code ?? "…"} · ${aboard} aboard`;
  if (role === "guest") badge.textContent = `${coop.code} · ${aboard} aboard`;
}

function updateCrewPanel() {
  $("invite-button").hidden = role !== "solo" || mode === "title";
  $("invite-info").hidden = role !== "host" || !invite;
  if (invite) {
    $("invite-code").textContent = invite.code;
    $("invite-link").textContent = invite.links.join("  or  ");
  }
  const list = $("crew-list");
  const crew = Object.values(voyage.players);
  list.hidden = role === "solo";
  list.replaceChildren(...crew.map((player) => {
    const item = document.createElement("li");
    item.className = player.away ? "away" : "";
    const dot = document.createElement("i");
    dot.style.background = CREW_COLOURS[player.colour ?? 0]?.tag;
    const label = document.createElement("span");
    label.textContent = `${player.name}${player.id === myId ? " (you)" : ""}${player.away ? " · gone below" : ""}`;
    item.append(dot, label);
    return item;
  }));
}

const tags = new Map();
// ───────────── guides and the pointer ─────────────
let pointerTarget = null;
let mapAlerts = [];
const guideQueue = [];
function showGuide(key) {
  const guide = GUIDES[key];
  settings.guides[key] = true;
  saveSettings();
  $("guide-title").textContent = guide.title;
  $("guide-steps").replaceChildren(...guide.steps.map((text) => Object.assign(document.createElement("li"), { textContent: text })));
  $("guide").hidden = false;
  clearTimeout(showGuide.timer);
  showGuide.timer = setTimeout(closeGuide, 30000);
}
function closeGuide() {
  $("guide").hidden = true;
}
$("guide-close").addEventListener("click", closeGuide);

function updatePointer() {
  const element = $("pointer");
  const me = voyage.players[myId];
  const where = pointerTarget?.where;
  const near = where && me && Math.abs(me.y - where.y) < 0.6 && Math.abs(me.x - where.x) < 1.4 + (where.span ?? 0);
  const point = where && !near ? renderer.screenOf(where.x, where.y + 2.1) : null;
  if (!point) {
    element.hidden = true;
    return;
  }
  element.hidden = false;
  element.className = `sev-${pointerTarget.severity}`;
  const margin = 46;
  const w = innerWidth;
  const h = innerHeight;
  const inside = point.x > margin && point.x < w - margin && point.y > margin && point.y < h - margin;
  const label = pointerTarget.title.split(" · ")[0];
  const floor = Math.abs(where.y - me.y) < 0.6 ? "" : where.y > me.y ? " ↑" : " ↓";
  element.lastElementChild.textContent = label + floor;
  const arrow = element.firstElementChild;
  if (inside) {
    element.classList.add("onscreen");
    element.style.left = `${point.x}px`;
    element.style.top = `${point.y - 18}px`;
    arrow.style.transform = "rotate(90deg)";
  } else {
    const cx = w / 2;
    const cy = h / 2;
    const dx = point.x - cx;
    const dy = point.y - cy;
    const scale = Math.min((w / 2 - margin) / Math.abs(dx || 1e-6), (h / 2 - margin) / Math.abs(dy || 1e-6));
    element.style.left = `${cx + dx * scale}px`;
    element.style.top = `${cy + dy * scale}px`;
    arrow.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
  }
}

// ───────────── the story on screen ─────────────
let lastBeatText = "";
const beatQueue = [];
function showChapter(act) {
  const chapter = CHAPTERS[act];
  if (!chapter) return;
  const card = $("chapter-card");
  $("chapter-numeral").textContent = chapter.numeral;
  $("chapter-name").textContent = chapter.name;
  $("chapter-text").textContent = chapter.text;
  card.classList.remove("fading");
  card.hidden = false;
  clearTimeout(showChapter.timer);
  showChapter.timer = setTimeout(() => {
    card.classList.add("fading");
    showChapter.timer = setTimeout(() => (card.hidden = true), 2000);
  }, 6500);
  sound.play("deep-horn", { volume: 0.5 });
}
function showBeat(beat) {
  lastBeatText = beat.text;
  const card = $("beat-card");
  if (!card.hidden && !card.classList.contains("fading")) {
    beatQueue.push(beat);
    return;
  }
  $("beat-title").textContent = beat.title;
  $("beat-text").textContent = beat.text;
  card.classList.toggle("omen", Boolean(beat.omen));
  card.classList.remove("fading");
  card.hidden = false;
  if (beat.omen) sound.play("groan", { volume: 0.4 });
  clearTimeout(showBeat.timer);
  const hold = Math.min(14000, 4500 + beat.text.length * 55);
  showBeat.timer = setTimeout(() => {
    card.classList.add("fading");
    showBeat.timer = setTimeout(() => {
      card.hidden = true;
      if (beatQueue.length) showBeat(beatQueue.shift());
    }, 1200);
  }, hold);
}

function journalHtml(limit) {
  return (voyage.story?.journal ?? []).slice(-limit).reverse()
    .map((entry) => `<li><time>${formatClock(entry.clock)}</time><b>${escapeHtml(entry.title)}</b>${escapeHtml(entry.text)}</li>`).join("");
}

function updateNameTags() {
  const container = $("name-tags");
  const show = role !== "solo";
  for (const [id, tag] of tags) {
    if (!show || !voyage.players[id] || id === myId) {
      tag.remove();
      tags.delete(id);
    }
  }
  if (!show) return;
  for (const player of Object.values(voyage.players)) {
    if (player.id === myId) continue;
    const shown = renderer.displayed(player.id);
    const point = shown && renderer.screenOf(shown.x, shown.y + 2.2);
    let tag = tags.get(player.id);
    if (!tag) {
      tag = document.createElement("span");
      container.append(tag);
      tags.set(player.id, tag);
    }
    if (!point) {
      tag.hidden = true;
      continue;
    }
    tag.hidden = false;
    tag.textContent = player.name;
    tag.style.color = CREW_COLOURS[player.colour ?? 0]?.tag;
    tag.classList.toggle("away", Boolean(player.away));
    tag.style.left = `${point.x}px`;
    tag.style.top = `${point.y}px`;
  }
}

// The ship's own crew are named when you are near them, alone or in company
const crewTags = new Map();
function updateCrewTags() {
  const me = voyage.players[myId];
  for (const m of CREW) {
    const c = voyage.crew?.[m.id];
    const close = me && c?.alive && Math.abs(me.y - c.y) < 1 && Math.abs(me.x - c.x) < 6;
    const point = close && renderer.screenOf(c.x, c.y + 2.2);
    let tag = crewTags.get(m.id);
    if (!point) {
      if (tag) tag.hidden = true;
      continue;
    }
    if (!tag) {
      tag = document.createElement("span");
      tag.className = "crew";
      tag.textContent = `${m.name} · ${m.title.replace(/^the /, "")}`;
      $("name-tags").append(tag);
      crewTags.set(m.id, tag);
    }
    tag.hidden = false;
    tag.style.left = `${point.x}px`;
    tag.style.top = `${point.y}px`;
  }
}

$("name-input").value = settings.name;
$("name-input").addEventListener("change", () => {
  settings.name = $("name-input").value.trim().slice(0, 18);
  saveSettings();
});
$("host-button").addEventListener("click", async () => {
  await startVoyage(false);
  coop.host();
});
$("invite-button").addEventListener("click", () => {
  coop.host(sessionStorage.getItem(HOST_KEY_KEY));
  $("invite-button").hidden = true;
  setCoopStatus("");
});
$("join-open").addEventListener("click", () => {
  $("join-panel").hidden = false;
  $("code-input").focus();
});
$("join-button").addEventListener("click", () => joinShip());
$("code-input").addEventListener("keydown", (event) => {
  if (event.key === "Enter") joinShip();
});

async function joinShip() {
  const code = $("code-input").value.trim().toUpperCase();
  if (!/^[A-Z0-9]{4}$/.test(code)) {
    setCoopStatus("The ship's code is four letters, like KXRT.", true);
    return;
  }
  settings.name = playerName();
  saveSettings();
  await sound.start();
  sound.play("ui");
  myId = guestId();
  coop.joinVoyage(code, myId, playerName());
}

// A link with ?join=CODE goes straight to the join panel
const joinParam = new URLSearchParams(location.search).get("join");
if (joinParam) {
  $("join-panel").hidden = false;
  $("code-input").value = joinParam.toUpperCase().slice(0, 4);
}

// A host whose tab is hidden (no animation frames) still has to keep the ship going
setInterval(() => {
  if (role !== "host" || mode === "title") return;
  const now = performance.now();
  if (now - lastFrame < 300) return;
  let behind = Math.min(2, (now - lastFrame) / 1000);
  lastFrame = now;
  while (behind > 0.001) {
    const step = Math.min(0.1, behind);
    stepHost(step);
    behind -= step;
  }
}, 250);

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
  if (event.code === "KeyG") closeGuide();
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
  const player = voyage.players[myId];
  // The hour comes back: the clock face runs backwards from four to three
  const rewind = renderer.rewindAge();
  if (rewind >= 0 && rewind < REWIND_CUT) {
    const u = rewind / REWIND_CUT;
    $("clock-time").textContent = formatClock(600 - 60 * u * u);
  } else $("clock-time").textContent = formatClock(voyage.clock);
  $("clock-time").classList.toggle("rewound", rewind >= 0 && rewind < REWIND_CUT + 6);
  $("clock-watch").textContent = phaseName(voyage.clock);
  const objective = CHAPTERS[actOf(voyage.clock)]?.objective ?? "";
  if ($("objective").textContent !== objective) $("objective").textContent = objective;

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
  drawDiagram($("ship-diagram"), voyage, myId, { alerts: mapAlerts, target: pointerTarget });
  if (reportOpen) drawDiagram($("report-diagram"), voyage, myId, { detailed: true, alerts: mapAlerts, target: pointerTarget });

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
  const progress = (current?.kind === "hold" || current?.kind === "timing") && current.progress !== null && current.progress !== undefined ? current.progress : null;
  button.style.setProperty("--progress", progress ?? 0);
  button.style.setProperty("--progress-show", progress === null ? 0 : 1);
  $("action-hint").textContent = current?.hint ?? "";
  $("action-hint").hidden = actions.length > 1;
  // What you carry: a prop, a shell, a rifle and how many rounds are left for it
  const carried = [player.item === "timber" ? "Timber prop · take it to a leak" : player.item === "shell" ? "4-inch shell · take it to the gun on the forecastle head" : null, player.rifle ? `Rifle · ${player.rounds ?? 0} rounds` : player.rounds ? `${player.rounds} rounds, no rifle` : null].filter(Boolean).join("  ·  ");
  const drown = player.drown ?? 0;
  if (Math.abs(($("drown").dataset.v ?? 0) - drown) > 0.02) {
    $("drown").dataset.v = drown;
    $("drown").style.opacity = drown > 0.01 ? (0.35 + drown * 0.65).toFixed(2) : "0";
  }
  $("carrying").hidden = !carried;
  if ($("carrying").textContent !== carried) $("carrying").textContent = carried;
  $("carrying").classList.toggle("empty", Boolean(player.rifle) && !player.rounds);
  const info = stationInfo(current);
  $("station-info").hidden = !info;
  if (info && $("station-info").dataset.key !== info[0] + info[1]) {
    $("station-info").dataset.key = info[0] + info[1];
    $("station-info").firstElementChild.textContent = info[0];
    $("station-info").lastElementChild.textContent = info[1];
  }
  const gauge = $("gauge");
  gauge.hidden = current?.kind !== "timing" || !current.enabled;
  if (!gauge.hidden) {
    const { zone, period, offset } = current.gauge;
    const zoneEl = gauge.firstElementChild;
    zoneEl.style.left = `${zone[0] * 100}%`;
    zoneEl.style.width = `${(zone[1] - zone[0]) * 100}%`;
    gauge.lastElementChild.style.left = `${needleAt(voyage.seconds, period, offset) * 100}%`;
  }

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
  // Each figure says what it is for, and what to do when it goes wrong
  const setStat = (id, text, caption, level) => {
    const element = $(id);
    element.firstElementChild.textContent = text;
    element.lastElementChild.textContent = caption;
    element.className = `stat${level === 2 ? " bad" : level === 1 ? " warn" : ""}`;
  };
  const fb = s.freeboard;
  setStat("st-freeboard", `Deck ${fb.toFixed(1)} m above the sea`,
    fb < 0.8 ? "Waves over the deck! Pump and plug leaks" : fb < 1.8 ? "Water inside is pulling her down" : "Water inside sinks her. At 0 m she's lost",
    fb < 0.8 ? 2 : fb < 1.8 ? 1 : 0);
  const p = s.pressure;
  setStat("st-steam", `Steam ${Math.round(p)} psi`,
    p < 80 ? "Failing: pumps stopping. Shovel coal!" : p < 115 ? "Weak: pumps and engine slowing. Add coal" : "Powers engine, pumps, lights, fire hose",
    p < 80 ? 2 : p < 115 ? 1 : 0);
  const setting = telegraphSetting(s);
  setStat("st-speed", `Engine ${setting.label.replace(" AHEAD", "")} · ${s.speed.toFixed(0)} knots`,
    s.bowStress > 0.3 ? "Too fast into the waves: bow cracking" : setting.id === "stop" ? "Stopped: she drifts and steers badly" : "Fast into big waves damages the bow",
    s.bowStress > 0.6 ? 2 : s.bowStress > 0.3 ? 1 : 0);
  const off = Math.abs(s.heading);
  setStat("st-heading", off < 3 ? "Bow into the waves" : `${Math.round(off)}° side-on to the waves`,
    off > 35 ? "Waves sweep the deck! Steer at the wheel" : off > 12 ? "She is rolling. Steer back at the wheel" : "Safe: waves meet her bow",
    off > 35 ? 2 : off > 12 ? 1 : 0);

  const report = shipReport(voyage).filter((alert) => alert.severity > 0);
  const alerts = report.slice(0, 4);
  // Point only at something a watchkeeper can still go and do
  pointerTarget = report.find((alert) => alert.where && !alert.waiting) ?? null;
  mapAlerts = report;
  for (const alert of report) {
    const key = guideKeyOf(alert);
    if (key && !settings.guides[key] && !guideQueue.includes(key)) guideQueue.push(key);
  }
  if ($("guide").hidden && guideQueue.length) showGuide(guideQueue.shift());
  const list = $("alerts");
  const html = alerts.map((alert) => `<li class="sev-${alert.severity}${alert.waiting ? " waiting" : ""}"><b>${escapeHtml(alert.title)}</b><span>${escapeHtml(alert.fix)}</span></li>`).join("");
  if (list.dataset.html !== html) {
    list.innerHTML = html;
    list.dataset.html = html;
  }
}

function updateReport() {
  const alerts = shipReport(voyage);
  $("report-alerts").innerHTML = alerts.length
    ? alerts.map((alert) => `<li class="sev-${alert.severity}"><b>${escapeHtml(alert.title)}</b>${alert.detail ? `<span>${escapeHtml(alert.detail)}</span>` : ""}<em>${escapeHtml(alert.fix)}</em></li>`).join("")
    : "<li>All is well. Keep her bow into the waves, keep steam up, keep the water out.</li>";
  $("report-journal").innerHTML = journalHtml(12);
  $("report-log").innerHTML = voyage.log.slice(-10).reverse()
    .map((entry) => `<li><time>${formatClock(entry.clock)}</time>${escapeHtml(entry.text)}</li>`).join("");
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

const FOUND_KEY = "the-other-wake-endings";
function endingsFound(type) {
  let found = [];
  try {
    found = JSON.parse(localStorage.getItem(FOUND_KEY) ?? "[]");
  } catch {}
  if (type && ENDINGS[type] && !found.includes(type)) found.push(type);
  localStorage.setItem(FOUND_KEY, JSON.stringify(found));
  return found;
}
let endShown = false;
function showEnd(override = null) {
  if (endShown) return;
  endShown = true;
  const outcome = override ?? voyage.outcome;
  $("end-time").textContent = `${formatClock(outcome.clock)} · S.S. Merrow`;
  $("end-title").textContent = ENDINGS[outcome.type]?.title ?? "The End";
  $("end-reason").textContent = outcome.reason;
  const found = endingsFound(outcome.type);
  $("end-found").textContent = `Endings found: ${found.length} of ${Object.keys(ENDINGS).length}`;
  $("end-log").innerHTML = voyage.log.filter((entry) => entry.severity >= 2).slice(-6)
    .map((entry) => `<li><time>${formatClock(entry.clock)}</time>${escapeHtml(entry.text)}</li>`).join("");
  $("end-journal").innerHTML = journalHtml(10);
  $("end-screen").hidden = false;
  $("hud").hidden = true;
  setReport(false);
  if (role !== "guest") localStorage.removeItem(SAVE_KEY);
}

function readInput() {
  const keyX = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
  const keyY = (keys.has("up") ? 1 : 0) - (keys.has("down") ? 1 : 0);
  // Stick: horizontal walks; a clear push up or down takes the stairs.
  const stickX = Math.abs(stick.dx) > 0.18 ? stick.dx : 0;
  const stickY = Math.abs(stick.dy) > 0.45 ? -stick.dy : 0;
  input.moveX = keyX || stickX;
  input.moveY = keyY || stickY;
  input.run = keys.has("run") || Math.abs(stick.dx) > 0.92;
}

// ───────────── loop ─────────────
function frame(now) {
  // Asked for first, so a fault in one frame can never stop the whole night
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;

  const live = mode === "playing" || mode === "ended" || (mode === "paused" && role !== "solo");
  if (live && voyage.players[myId]) {
    readInput();
    if (role === "guest") stepGuest(dt);
    else stepHost(dt);
    updateHud(dt);
    updateNameTags();
    updateCrewTags();
    updatePointer();
    if (voyage.outcome) {
      mode = "ended";
      const delay = voyage.outcome.type === "sunk" ? 9 : voyage.outcome.type === "survived" || voyage.outcome.type === "twentytwo" ? 7 : 3;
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
  renderer.render(voyage, conditions, myId, mode === "paused" && role === "solo" ? 0 : dt);
  updateSound(conditions, dt);
}

function stepHost(dt) {
  const own = mode === "paused" ? {} : input;
  const inputs = { [PLAYER_ID]: own };
  for (const [id, remote] of Object.entries(remoteInputs)) if (voyage.players[id]) inputs[id] = remote;
  stepVoyage(voyage, dt, inputs, { timeWarp: keys.has("warp") ? 25 : 1 });
  const events = drainEvents(voyage);
  for (const event of events) playEvent(event);
  if (role !== "host") return;
  outbox.push(...events);
  snapshotTimer -= dt;
  if (snapshotTimer <= 0) {
    snapshotTimer = 1 / SNAPSHOT_RATE;
    // The recorded footsteps of the hour that comes back stay with the host: they are large
    coop.sendState({ v: { ...voyage, events: [], loop: voyage.loop && { ...voyage.loop, paths: undefined } }, ev: outbox });
    outbox = [];
  }
}

// A guest moves their own watchkeeper at once and sends everything else to the host.
function stepGuest(dt) {
  const own = mode === "paused" ? {} : { moveX: input.moveX, moveY: input.moveY, run: input.run };
  stepVoyage(voyage, dt, { [myId]: own }, { predict: true });
  drainEvents(voyage);
  let pressed = false;
  if (input.interact) edges.interact = pressed = true;
  if (input.lantern) edges.lantern = pressed = true;
  if (input.choose) {
    edges.choose = input.choose;
    pressed = true;
  }
  input.interact = false;
  input.lantern = false;
  input.choose = null;
  inputTimer -= dt;
  if (inputTimer > 0 && !pressed) return;
  inputTimer = 1 / INPUT_RATE;
  const me = voyage.players[myId];
  coop.sendInput({
    moveX: own.moveX ?? 0,
    moveY: own.moveY ?? 0,
    run: Boolean(own.run),
    act: mode !== "paused" && input.act,
    pose: poseOf(me),
    interact: edges.interact,
    lantern: edges.lantern,
    choose: edges.choose,
  });
  edges.interact = false;
  edges.lantern = false;
  edges.choose = null;
}

function playEvent(event) {
  if (event.type === "look" && event.player === myId) showSubtitle(event.text);
  if (event.type === "say" && event.player === myId) showSubtitle(`${event.who}: “${event.text}”`, 6);
  if (event.type === "chapter") showChapter(event.act);
  if (event.type === "beat") showBeat(event);
  if (event.type === "timing" && event.player === myId) {
    const gauge = $("gauge");
    gauge.classList.remove("hit", "miss");
    void gauge.offsetWidth;
    gauge.classList.add(event.hit ? "hit" : "miss");
    clearTimeout(gauge.timer);
    gauge.timer = setTimeout(() => gauge.classList.remove("hit", "miss"), 350);
  }
  if (event.type === "sound") {
    sound.play(event.name);
    if (event.name === "whistle") renderer.whistleUntil = voyage.seconds + 3;
  }
  if (event.type === "lightning") sound.play("thunder", { delay: event.distance * 5, distance: event.distance, volume: 1 });
  if (event.type === "incident") {
    if (event.severity >= 1 && event.text !== lastBeatText) showSubtitle(event.text, event.severity >= 3 ? 7 : 5);
    if (event.severity >= 3) sound.play("alarm");
  }
  if (event.type === "face" && event.player === myId) {
    renderer.faceAt = performance.now() / 1000;
    renderer.faceKind = event.kind;
    renderer.shake = Math.max(renderer.shake, 1.2);
    sound.play("scare", { volume: 1.2 });
  }
  if (event.type === "hull-morse") {
    // Long and short, through the plating: a dot is a light tap, a dash a heavy blow
    const unit = 0.2;
    let t = 0;
    for (const symbol of event.morse) {
      if (symbol === ".") { sound.play("knock", { delay: t, volume: 0.45 }); t += unit * 2; }
      else if (symbol === "-") { sound.play("knock", { delay: t, volume: 1 }); t += unit * 4; }
      else if (symbol === " ") t += unit * 2;
      else if (symbol === "/") t += unit * 4;
    }
  }
  if (event.type === "rewind") {
    // The hour comes back. The lights gutter, the clock runs backwards, every lamp in her
    // goes out at once; then the bell strikes eight in the dark and the lights come back
    // on one by one, stern to bow, an hour ago.
    renderer.rewindAt = performance.now() / 1000;
    renderer.shake = Math.max(renderer.shake, 0.6);
    sound.play("rewind", { volume: 1.1 });
    for (let i = 0; i < 4; i += 1) sound.play("bell", { volume: 0.9, delay: REWIND_CUT + 1.2 + i * 2 });
    setTimeout(() => { renderer.shake = Math.max(renderer.shake, 2); }, REWIND_CUT * 1000);
    document.body.classList.remove("rewinding");
    void document.body.offsetWidth;
    document.body.classList.add("rewinding");
    setTimeout(() => document.body.classList.remove("rewinding"), 13000);
  }
  if (event.type === "fled") {
    // A huge body turning away under the keel: a heave through the plating and a rush of water
    renderer.shake = Math.max(renderer.shake, 0.5);
    sound.play("groan", { volume: 0.7 });
  }
  if (event.type === "colossus") {
    renderer.colossusFrames = 3;
    sound.play("scare", { volume: 0.9 });
  }
  if (event.type === "shake") renderer.shake = Math.max(renderer.shake, event.amount);
  if (event.type === "shot") {
    renderer.shots.push({ ...event, at: voyage.seconds });
    if (renderer.shots.length > 12) renderer.shots.shift();
  }
  if (event.type === "gunfire") {
    renderer.gunAt = voyage.seconds;
    if (event.hit && event.target === "surge") renderer.gunHitAt = voyage.seconds + 0.6;
  }
  if (event.type === "sea") {
    renderer.shake = Math.max(renderer.shake, 0.15 + event.severity * 0.05 + event.beam * 0.3);
    sound.play("wave-hit", { volume: Math.min(1.4, 0.4 + event.severity * 0.15) });
  }
}

function updateSound(conditions, dt) {
  const player = voyage.players[myId] ?? Object.values(voyage.players)[0];
  if (!sound.ctx || !player) return;
  const room = getRoom(player.room);
  sound.update({
    outdoors: Boolean(room?.open && !room?.sheltered) && player.mode === "walk",
    underDeck: player.y < 2,
    engineDistance: Math.hypot(player.x - 39, player.y + 3),
  }, conditions, voyage.ship, dt);

  // Footsteps, and steel treads on the stairs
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
    // Once the storm music has begun, the sea has to drop well off before it stops
    : weather.waves > (sound.music.key === "storm" ? 2.7 : 3.2) ? "storm" : "night";
  sound.setMusic(music);
}

function saveVoyage() {
  if (mode === "title" || voyage.outcome || role === "guest") return;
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
  if (document.hidden && mode === "playing" && role === "solo") setPaused(true);
});

if (import.meta.env.DEV) {
  // Debug handle for testing in the browser console: __game.voyage.clock = 300 jumps to 23:00.
  window.__game = { get voyage() { return voyage; }, get role() { return role; }, remoteInputs, renderer, sound, get coop() { return coop; } };
}

loadAssets().finally(() => requestAnimationFrame(frame));

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
