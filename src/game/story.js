// The night's story. A director paces the trouble: weather, ordinary bad luck at sea, and
// things nobody aboard can explain. Most of them ask somebody to go somewhere and do
// something; a few only knock. Near dawn the thing beneath the Merrow shows itself.
import { FLOORS, HATCHES, getRoom } from "./ship.js";
import { REVEAL_AT, clamp, formatClock } from "./world.js";
import { FINALE_SECONDS, finaleTime, spawnBoarders, spawnWet } from "./combat.js";
import { timeScale } from "./sim.js";
import { loopRecord, stepLoop } from "./loop.js";
import { bankReading, endingActions, endingAlerts, stepEndings } from "./endings.js";
import { crewAlerts, crewAlive, stepCrew } from "./crew.js";
import {
  COMPARTMENTS,
  HATCH_NAME,
  HOLD_HATCH,
  STATIONS,
  compartmentAt,
  waterLevel,
  addBreach,
  crewLoad,
  getCompartment,
  heavySea,
  log,
  random,
  shipReport,
  startFire,
  storyHooks,
  strike,
  tripBreaker,
  soundingDepth,
} from "./systems.js";

// Places only the story uses. y is the floor you stand on.
export const STORY_SPOTS = {
  whistle: { x: 59.5, y: FLOORS.bridge, where: "Wheelhouse" },
  wireless: { x: 42.4, y: FLOORS.upper, where: "Wireless Room" },
  bell: { x: 92, y: FLOORS.upper, where: "Forecastle Head" },
  vent: { x: 47.4, y: FLOORS.upper, where: "Boat Deck · Funnel" },
  sounder: { x: 52.4, y: FLOORS.bridge, where: "Chart Room" },
  porthole: { x: 52.5, y: FLOORS.main, where: "Saloon" },
};

// Acts of the night, by the ship's clock (minutes after 18:00)
export const ACTS = [
  { until: 150, name: "Evening", gap: 115 },
  { until: 420, name: "The storm", gap: 100 },
  { until: 600, name: "The deep", gap: 78 },
  { until: REVEAL_AT, name: "The calm", gap: 70 },
  { until: Infinity, name: "Dawn", gap: Infinity },
];

// What each act is about, for the card that opens it and the line under the clock
export const CHAPTERS = [
  { numeral: "I", name: "Evening", text: "The glass is falling. Out to the west the sky has gone the colour of a bruise, and the swell is getting up.", objective: "Learn the ship. Keep steam up and the water out." },
  { numeral: "II", name: "The Storm", text: "The gale comes with the dark. She climbs every sea and drops off its back, and under the noise something keeps pace with her.", objective: "Keep her bow into the waves. Plug every leak." },
  { numeral: "III", name: "The Deep", text: "The storm is passing, but the knocking has not stopped. It comes from below the waterline. From outside.", objective: "Listen. When it rises beneath her, stop the engine." },
  { numeral: "IV", name: "The Calm", text: "The wind dies all at once. The sea goes flat as oil and the fog comes down. Nobody aboard can say why that is worse.", objective: "Hold on. Dawn comes at six." },
  { numeral: "V", name: "Dawn", text: "Grey light. The fog is thinning, and ahead of her the sea is rising.", objective: "Get her head to it." },
];

// Things that happen on this night whatever else does (clock in minutes after 18:00)
const BEATS = [
  { at: 14, title: "On the chart table", text: "In the captain's hand: “Calder Bay lost hereabouts, 1871. She reported a knocking under her hull for three nights before. Keep her moving.”" },
  { at: 60, title: "The articles", text: "Signed on at Cardiff: twenty-two hands. The mate counts heads at the change of watch and gets twenty-three. He counts again and gets twenty-two, and will not say who the extra one was." },
  { at: 95, title: "The lookout", text: "The lookout comes down white in the face. A light went past under the water, he says, as big as a lifeboat. Then a second one, keeping station on her." },
  { at: 185, title: "The cook", text: "The cook has nailed his galley porthole shut. He says a hand came up out of the sea and laid itself flat against the glass. It had too many joints in the fingers." },
  { at: 265, title: "Warm plating", text: "The trimmers say the bunker plating is warm to the touch. Below the waterline. In the North Atlantic, in October." },
  { at: 380, title: "The captain's cabin", text: "Captain Harrow's door stands open and his cabin is empty. There is salt water half an inch deep on the floor, and the porthole is screwed shut from the inside." },
  { at: 425, title: "The log", text: "The ship's log has a new entry in the captain's hand, written after he went missing: 'It is not following us. We are being brought.'" },
  { at: 470, title: "The rhythm", text: "The knocking has a rhythm now. Down in the shaft tunnel Tom Ashby counts it off on his fingers, and goes pale: it is the Merrow's own call sign." },
  { at: 560, title: "Soundings", text: "The lead finds bottom at forty fathoms where the chart says two thousand. Then, while they watch the line, the bottom moves." },
  { at: 602, title: "The wet bunk", text: "There is a bunk in the fo'c'sle that has been wet all night. The hands give it a wide berth. Nobody can say whose it is, and the blanket on it is shaped like a man lying very still." },
  { at: 606, title: "The bottom", text: "The second mate swears the echo sounder has found a real bottom ahead, shoaling: a bank that is on no chart. Too shallow, he says, for anything the size of what is following her." },
  { at: 610, title: "The stars", text: "The fog parts overhead for a minute. The stars are there, and none of them are the right ones." },
  { at: 650, title: "The breath", text: "In the flat calm every soul aboard hears it at once: one long, slow breath, from everywhere and nowhere." },
];

// The kind of trouble nobody can explain gets its own heading when it starts
const OMENS = {
  knock: "Something knocks",
  lights: "Lights below",
  scrape: "Something scrapes the keel",
  strike: "It rises",
  screw: "Something has the screw",
  bell: "The bell",
  compass: "The compass",
  blackout: "Darkness",
  lifted: "Lifted",
  horizon: "On the horizon",
  soundings: "Soundings",
  pass: "It goes by",
  rogue: "A great sea",
  torn: "Torn open",
  boarding: "The light bends",
  wet: "Wet marks",
  signal: "Long and short",
};

function remember(state, title, text) {
  const story = state.story;
  story.journal ??= [];
  story.journal.push({ clock: state.clock, title, text });
  if (story.journal.length > 40) story.journal.shift();
}

// Chapter cards, fixed beats: told to every screen through events, kept in the journal
function stepNarrative(state) {
  const story = state.story;
  const act = actOf(state.clock);
  if (story.chapter !== act) {
    story.chapter = act;
    const chapter = CHAPTERS[act];
    if (chapter) {
      state.events.push({ type: "chapter", act });
      remember(state, `${chapter.numeral} · ${chapter.name}`, chapter.text);
    }
  }
  story.beat ??= 0;
  while (story.beat < BEATS.length && state.clock >= BEATS[story.beat].at) {
    const beat = BEATS[story.beat++];
    // A beat long past (a resumed or warped night) is only written down
    if (state.clock - beat.at < 20) state.events.push({ type: "beat", title: beat.title, text: beat.text });
    remember(state, beat.title, beat.text);
  }
}

export function actOf(clock) {
  return ACTS.findIndex((act) => clock < act.until);
}

export function createStory() {
  return {
    nextAt: 45,
    active: [],
    cooldown: {},
    count: {},
    omen: 0,
    dread: 0,
    forewarned: false,
    lift: 0,
    flashAt: -99,
    glimpse: null,
    reveal: 0,
    swellAt: null,
    nextId: 1,
    chapter: null,
    beat: 0,
    journal: [],
  };
}

function smooth(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

// How far it has risen out of the sea at dawn: 0 under, 1 fully up.
// The dawn is short and violent: up out of the sea in a few seconds, and it stays up,
// fighting her, until the sun drives it down.
export function revealRise(clock) {
  if (clock < REVEAL_AT) return 0;
  const ft = finaleTime(clock);
  return smooth((ft - 1) / 5) * (1 - smooth((ft - (FINALE_SECONDS - 12)) / 10) * 0.9);
}

export function revealEye(clock) {
  if (clock < REVEAL_AT) return 0;
  const ft = finaleTime(clock);
  return smooth((ft - 6) / 1.5) * (1 - smooth((ft - (FINALE_SECONDS - 12)) / 3));
}

// ───────────────────────────── helpers ─────────────────────────────
function near(player, spot, range = 1) {
  return player.mode === "walk" && Math.abs(player.y - spot.y) < 0.01 && Math.abs(player.x - spot.x) <= range;
}

function alert(severity, id, title, detail, fix, where) {
  return { severity, id, title, detail, fix, where };
}

// The message comes through, whoever copies it down
function takeMessage(state, ev) {
  ev.done = true;
  ev.taken = true;
  const index = (state.story.count.wireless ?? 1) - 1;
  const message = MESSAGES[Math.min(MESSAGES.length - 1, index)];
  log(state, `Wireless: “${message}”`, 1);
  state.events.push({ type: "beat", title: "Message taken", text: `“${message}”` });
  state.story.forewarned = true;
  log(state, "Forewarned: the next time it rises beneath her, you will have time to stop the engine.", 0);
}

function sound(state, name, x = 48, y = 0) {
  state.events.push({ type: "sound", name, x, y });
}

function pick(state, list) {
  return list[Math.floor(random(state) * list.length) % list.length];
}

function omen(state, amount) {
  state.story.omen = Math.min(0.5, state.story.omen + amount);
}

// Fade in and out over `ramp` seconds across an event's life
function envelope(state, ev, ramp) {
  return Math.min(smooth((state.seconds - ev.started) / ramp), smooth((ev.until - state.seconds) / ramp));
}

const KNOCKS = [
  "Three slow knocks on the hull, below the waterline. Then nothing.",
  "Knocking again, under the engine room plates. Slower this time, and further forward.",
  "Something knocks along the hull from stern to bow, as if counting her frames.",
  "The knocking comes from directly beneath the keel. It is answering the engine's beat.",
];

const SOUNDINGS = [
  "In the chart room the echo sounder has begun to flash: twelve fathoms. The chart gives two thousand.",
  "The echo sounder is flashing again. Its ping comes back off something under the keel. Something wide.",
  "Twelve fathoms on the sounder, then eight, then nothing at all, as if whatever was there has moved. Then twelve again.",
];

const MESSAGES = [
  "SS Calder Bay to all ships: heavy swell out of a flat calm, compass unreliable. Something below keeps pace with us. Recommend engines slow.",
  "Calder Bay: it knocks. It comes when the screw turns. We are stopping engines when it rises.",
  "SOS SOS Calder Bay sinking 52°10′N 31°40′W. Not weather. Not weather. Not",
  "Shore station Valentia to SS Merrow: no vessel Calder Bay has been registered since 1871. Please confirm your position.",
  "No message. Only the slow tapping that is not Morse — until you realise it is spelling MERROW, over and over.",
];

// The hull speaks: knocks in Morse, from outside, below the waterline
const MORSE = {
  A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", F: "..-.", G: "--.", H: "....", I: "..", J: ".---", K: "-.-", L: ".-..", M: "--",
  N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-", V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
  0: "-----", 1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.",
};
export function toMorse(text) {
  return text.toUpperCase().split(" ").map((word) => [...word].map((ch) => MORSE[ch] ?? "").filter(Boolean).join(" ")).join(" / ");
}
// What it says once it has stopped warning them
const HULL_WORDS = ["TWENTY THREE ABOARD", "GIVE HIM BACK", "COME DOWN {NAME}"];
function lettersSoFar(text, count) {
  let out = "";
  for (const ch of text) {
    if (count <= 0) break;
    out += ch;
    if (ch !== " ") count -= 1;
  }
  return out;
}
// Where in a compartment you can put your ear to the plating: its lowest deck
function lowestFloor(c) {
  return c.bottom < FLOORS.tank ? FLOORS.tank : FLOORS.tween;
}

// ───────────────────────────── the events ─────────────────────────────
// weight is per act; when() can veto; start() sets ev.until for anything that lasts.
const EVENTS = {
  squall: {
    weight: [1.2, 3, 1.4, 0],
    cooldown: 150,
    when: (state, w) => w.wind > 6,
    start(state, ev) {
      ev.until = state.seconds + 45;
      state.systems.heading = clamp(state.systems.heading + (random(state) < 0.5 ? -1 : 1) * (8 + random(state) * 10), -90, 90);
      log(state, "A squall comes roaring out of the dark and knocks her head off. Steer her back into it.", 2);
    },
    weather(state, ev, w) {
      const k = envelope(state, ev, 6);
      w.wind *= 1 + 0.7 * k;
      w.waves += 1.3 * k;
      w.rain = Math.min(1, w.rain + 0.6 * k);
    },
    alerts: (state, ev) => [alert(1, `story-${ev.id}`, `Squall · ${Math.ceil(ev.until - state.seconds)} s`, "Wind and sea rising", "Steer her bow into the waves (Wheelhouse)", STATIONS.wheel)],
  },

  rogue: {
    weight: [0, 1.6, 1.4, 0],
    cooldown: 260,
    when: (state, w) => w.waves > 2.5,
    start(state, ev) {
      ev.hitAt = state.seconds + 18;
      ev.until = ev.hitAt + 6; // stays a little so the sea can be seen running on astern
      log(state, "Lookout! A great sea is rising out of the dark ahead. Ease her down and get her head to it!", 3);
      sound(state, "bell", 92, FLOORS.upper);
    },
    step(state, ev, dt, w) {
      if (ev.hit || state.seconds < ev.hitAt) return;
      ev.hit = true;
      heavySea(state, w, w.waves * 1.5 + 3.5);
      log(state, "The great sea breaks over her.", 1);
    },
    alerts: (state, ev) => (ev.hit ? [] : [alert(3, `story-${ev.id}`, `Great sea coming · ${Math.max(0, Math.ceil(ev.hitAt - state.seconds))} s`, "Driving hard or beam-on, it will smash hatches and spring the bow", "Set the engine to SLOW and steer her bow into it (Wheelhouse)", STATIONS.wheel)]),
  },

  lightning: {
    weight: [0, 0.8, 0, 0],
    cooldown: 600,
    max: 2,
    when: (state, w) => w.rain > 0.55,
    start(state) {
      state.story.flashAt = state.seconds;
      state.events.push({ type: "lightning", distance: 0 });
      const room = random(state) < 0.5 ? "radio" : "chartroom";
      tripBreaker(state, "Lightning struck the mainmast");
      startFire(state, room, 0.22);
      log(state, `The strike ran down into the ${getRoom(room).name}. It is burning.`, 3);
    },
  },

  cargo: {
    weight: [1.4, 1.8, 1, 0],
    cooldown: 220,
    when: (state, w) => w.waves > 1.8,
    start(state, ev) {
      const hatch = pick(state, HATCHES);
      ev.hatch = hatch.id;
      ev.x = hatch.x0 - 1.3;
      ev.progress = 0;
      ev.nextHit = state.seconds + 16;
      const deck = hatch.x0 < 48 ? "aft well deck" : "fore well deck";
      log(state, `Deck cargo has broken adrift on the ${deck}: a stack of oil drums is charging about by the ${HATCH_NAME[hatch.id].toLowerCase()}.`, 2);
    },
    step(state, ev) {
      if (state.seconds < ev.nextHit) return;
      ev.nextHit = state.seconds + 15 + random(state) * 10;
      const s = state.systems;
      s.hatches[ev.hatch] = Math.max(0, s.hatches[ev.hatch] - (0.12 + random(state) * 0.1));
      sound(state, "door", ev.x, FLOORS.main);
      ev.hits = (ev.hits ?? 0) + 1;
      log(state, `The loose drums slammed into the ${HATCH_NAME[ev.hatch].toLowerCase()}.`, ev.hits === 1 ? 1 : 0);
      for (const player of Object.values(state.players)) {
        if (near(player, { x: ev.x, y: FLOORS.main }, 3)) player.vx += (random(state) - 0.5) * 6;
      }
    },
    actions(state, player, ev) {
      if (!near(player, { x: ev.x, y: FLOORS.main }, 1.8)) return [];
      return [{
        id: `story-${ev.id}`, kind: "hold", enabled: true, progress: ev.progress,
        label: "Lash the loose drums", hint: "Hold to rope them down",
        run(dt) {
          ev.progress += dt / 6;
          if (ev.progress >= 1) {
            ev.done = true;
            log(state, "The drums are lashed down again.", 0);
          }
        },
      }];
    },
    alerts: (state, ev) => [alert(2, `story-${ev.id}`, "Cargo adrift on deck", `Battering the ${HATCH_NAME[ev.hatch].toLowerCase()}`, "Lash it down on deck (hold)", { x: ev.x, y: FLOORS.main })],
  },

  vent: {
    weight: [0, 1.3, 0.8, 0],
    cooldown: 340,
    when: (state, w) => w.waves > 3,
    start(state, ev) {
      ev.progress = 0;
      log(state, "A sea has carried away the stokehold ventilator cowl. Water is pouring down the shaft onto the boilers.", 3);
    },
    step(state, ev, dt, w) {
      state.systems.water.machinery += 0.3 * (0.5 + w.waves / 5) * dt;
    },
    actions(state, player, ev) {
      if (!near(player, STORY_SPOTS.vent, 1.4)) return [];
      return [{
        id: `story-${ev.id}`, kind: "hold", enabled: true, progress: ev.progress,
        label: "Rig canvas over the ventilator", hint: "Hold to lash a canvas cover over the open shaft",
        run(dt) {
          ev.progress += dt / 8;
          if (ev.progress >= 1) {
            ev.done = true;
            log(state, "The ventilator is covered. No more water down the shaft.", 0);
          }
        },
      }];
    },
    alerts: () => [alert(3, "story-vent", "Ventilator carried away", "Seas pour down onto the boilers", "Cover it on the boat deck by the funnel (hold)", STORY_SPOTS.vent)],
  },

  fog: {
    weight: [0, 0, 2, 2.4],
    cooldown: 220,
    when: (state, w) => w.fog > 0.3,
    start(state, ev) {
      ev.until = state.seconds + 150;
      ev.misses = 0;
      ev.answers = 0;
      state.systems.lastWhistle = state.seconds;
      log(state, "Fog has closed in thick. Sound the whistle every half minute, or something will run her down.", 2);
    },
    step(state, ev) {
      const s = state.systems;
      if (ev.answerAt && state.seconds >= ev.answerAt) {
        ev.answerAt = null;
        ev.answers += 1;
        sound(state, "deep-horn", 300, 0);
        if (ev.answers === 1) log(state, "Out in the fog, something answers the whistle. It is far lower than any ship's.", 1);
        omen(state, 0.03);
      }
      if (state.seconds - s.lastWhistle < 32) return;
      s.lastWhistle = state.seconds;
      ev.misses += 1;
      if (ev.misses === 1) {
        log(state, "No fog signal — and something huge slides past close along her side, unseen.", 2);
        return;
      }
      ev.misses = 0;
      if (random(state) < 0.4) {
        log(state, "Still no signal. Something passed so close the whole hull shuddered — and was gone.", 2);
        return;
      }
      const where = random(state) < 0.5 ? "hold1" : "forepeak";
      addBreach(state, where, 0.9, "stove");
      state.events.push({ type: "sea", severity: 8, beam: 0.6 });
      log(state, `Something struck her in the fog — no lights, no whistle, only that bulk. Plates are stove in, in the ${getCompartment(where).name}.`, 3);
    },
    actions(state, player) {
      if (!near(player, STORY_SPOTS.whistle, 0.8)) return [];
      const s = state.systems;
      const since = state.seconds - s.lastWhistle;
      return [{
        id: "story-fog", kind: "tap", enabled: since > 4,
        label: "Sound the fog signal", hint: `Next signal due in ${Math.max(0, Math.ceil(30 - since))} s`,
        run() {
          s.lastWhistle = state.seconds;
          sound(state, "whistle", 59.5, FLOORS.bridge);
          const ev = state.story.active.find((entry) => entry.type === "fog");
          if (ev && !ev.answerAt && random(state) < (actOf(state.clock) >= 3 ? 0.6 : 0.3)) ev.answerAt = state.seconds + 5 + random(state) * 4;
        },
      }];
    },
    alerts(state) {
      const due = Math.ceil(30 - (state.seconds - state.systems.lastWhistle));
      return [alert(due < 10 ? 2 : 1, "story-fog", `Fog · whistle due in ${Math.max(0, due)} s`, "Sound one long blast every half minute", "Pull the whistle lanyard (Wheelhouse)", STORY_SPOTS.whistle)];
    },
  },

  knock: {
    weight: [2, 1.4, 1, 1],
    cooldown: 150,
    start(state, ev) {
      ev.until = state.seconds + 5;
      ev.knocks = [0.2, 1.8, 3.4];
      log(state, KNOCKS[Math.min(KNOCKS.length - 1, state.story.count.knock - 1)], 1);
      omen(state, 0.03);
    },
    step(state, ev) {
      while (ev.knocks.length && state.seconds - ev.started >= ev.knocks[0]) {
        ev.knocks.shift();
        sound(state, "knock", 48, -6);
      }
    },
  },

  soundings: {
    weight: [1.4, 0.7, 0, 0],
    cooldown: 260,
    max: SOUNDINGS.length,
    start(state, ev) {
      ev.until = state.seconds + 50;
      log(state, SOUNDINGS[Math.min(SOUNDINGS.length - 1, state.story.count.soundings - 1)], 1);
      sound(state, "ping", STORY_SPOTS.sounder.x, FLOORS.bridge);
      omen(state, 0.03);
    },
    step(state, ev) {
      const beat = Math.floor((state.seconds - ev.started) / 6);
      if (beat !== ev.lastPing) {
        ev.lastPing = beat;
        sound(state, "ping", STORY_SPOTS.sounder.x, FLOORS.bridge);
      }
    },
    alerts: (state, ev) => (state.story.fled && state.seconds < state.story.fled.until ? [] : [alert(1, `story-${ev.id}`, "Echo sounder flashing", "Something under her, where there should be two miles of water", "Read the sounder (Chart Room, behind the wheelhouse)", STORY_SPOTS.sounder)]),
  },

  wireless: {
    weight: [1.3, 1, 1, 1],
    cooldown: 240,
    max: MESSAGES.length,
    start(state, ev) {
      ev.until = state.seconds + 100;
      ev.progress = 0;
      log(state, "The wireless is calling. Someone should take down the message.", 1);
      sound(state, "morse", 42, FLOORS.upper);
    },
    step(state, ev) {
      if (Math.floor(state.seconds - ev.started) % 12 === 0 && Math.floor(state.seconds - ev.started) !== ev.lastBeep) {
        ev.lastBeep = Math.floor(state.seconds - ev.started);
        sound(state, "morse", 42, FLOORS.upper);
      }
    },
    end(state, ev) {
      if (!ev.taken) log(state, "The wireless has fallen silent. Nobody took the message.", 0);
    },
    actions(state, player, ev) {
      if (!near(player, STORY_SPOTS.wireless, 1)) return [];
      const s = state.systems;
      // Copy the signal letter by letter: strike as each one comes through clearly
      const gauge = { period: 1.5, offset: ev.id * 0.29, zone: [0.38, 0.6] };
      return [{
        id: `story-${ev.id}`, kind: "timing", gauge, enabled: s.power, progress: ev.progress,
        label: `Copy the signal · ${Math.round(ev.progress * 5)}/5 letters`,
        hint: s.power ? "Strike E as the needle crosses the marked zone. Five clean letters take the message" : "No power for the wireless set",
        run() {
          strike(state, player, gauge, () => (ev.progress = Math.min(1, Math.round((ev.progress + 0.2) * 5) / 5)));
          if (ev.progress < 0.999) return;
          takeMessage(state, ev);
        },
      }];
    },
    alerts: (state, ev) => (crewAlive(state, "sparks")
      ? [{ ...alert(0, `story-${ev.id}`, "Wireless calling · Lyle is taking it down", "A warning may come with it", "Nothing to do: Lyle has it", STORY_SPOTS.wireless), waiting: true }]
      : [alert(1, `story-${ev.id}`, `Wireless calling · ${Math.round(ev.progress * 5)}/5 letters · ${Math.ceil(ev.until - state.seconds)} s`, "A warning may come with it", "Take the message (Wireless Room)", STORY_SPOTS.wireless)]),
  },

  bell: {
    weight: [0, 1.1, 1.4, 1.4],
    cooldown: 240,
    start(state, ev) {
      ev.until = state.seconds + 150;
      ev.progress = 0;
      ev.nextRing = state.seconds;
      log(state, "The ship's bell on the forecastle head is ringing by itself.", 2);
    },
    step(state, ev, dt) {
      omen(state, dt * 0.0006);
      if (state.seconds < ev.nextRing) return;
      ev.nextRing = state.seconds + 7;
      sound(state, "bell", 92, FLOORS.upper);
    },
    actions(state, player, ev) {
      if (!near(player, STORY_SPOTS.bell, 1.2)) return [];
      return [{
        id: `story-${ev.id}`, kind: "hold", enabled: true, progress: ev.progress,
        label: "Lash the bell's clapper", hint: "Hold to tie it still",
        run(dt) {
          ev.progress += dt / 4;
          if (ev.progress >= 1) {
            ev.done = true;
            log(state, "You lash the clapper. The bell stills under your hand. It is warm.", 1);
          }
        },
      }];
    },
    alerts: (state, ev) => [alert(1, `story-${ev.id}`, "The bell is ringing by itself", "While it rings, trouble comes faster", "Lash the clapper (Forecastle Head)", STORY_SPOTS.bell)],
  },

  compass: {
    weight: [0, 1, 1.4, 1.4],
    cooldown: 280,
    start(state, ev) {
      ev.until = state.seconds + 60;
      state.systems.compassSpin = true;
      log(state, "The compass card is turning slowly round and round, as if north were moving underneath her.", 2);
      omen(state, 0.03);
    },
    end(state) {
      state.systems.compassSpin = false;
      log(state, "The compass card settles. North is north again.", 0);
    },
    alerts: (state, ev) => [alert(2, `story-${ev.id}`, `Compass spinning · ${Math.ceil(ev.until - state.seconds)} s`, "She wanders off the sea faster and answers the helm slowly", "Keep steering by the sea (Wheelhouse)", STATIONS.wheel)],
  },

  blackout: {
    weight: [0, 0, 1, 1.2],
    cooldown: 360,
    start(state, ev) {
      ev.until = state.seconds + 22;
      state.systems.blackout = true;
      state.story.glimpse = { kind: "shadow", from: state.seconds, until: ev.until };
      sound(state, "groan", 48, -10);
      log(state, "Every light in the ship dies at once. In the dark the hull groans, as something vast slides by beneath her.", 3);
      omen(state, 0.05);
    },
    end(state) {
      state.systems.blackout = false;
      log(state, "The lights come back.", 0);
    },
    alerts: () => [alert(2, "story-blackout", "Every light out", "Not the breaker. It will pass", "Keep your lantern close", null)],
  },

  strike: {
    weight: [0, 0.6, 2, 2.2],
    cooldown: 170,
    when: (state) => state.clock > 300,
    // It comes when the screw turns
    bias: (state) => 0.4 + state.systems.speed / 7,
    start(state, ev) {
      if (state.story.foretold) {
        // Exactly where and when the hull said it would
        ev.comp = state.story.foretold;
        state.story.foretold = null;
        ev.hitAt = state.seconds + 1.5;
      } else if (state.story.forewarned) {
        state.story.forewarned = false;
        ev.warned = true;
        ev.hitAt = state.seconds + 20;
        log(state, "As the wireless warned: something is rising beneath her. Set the engine to STOP and brace!", 3);
      } else {
        ev.hitAt = state.seconds + 1.5;
      }
      ev.until = ev.hitAt + 1;
      sound(state, "groan", 48, -10);
    },
    step(state, ev) {
      if (ev.hit || state.seconds < ev.hitAt) return;
      ev.hit = true;
      const s = state.systems;
      const where = ev.comp ? getCompartment(ev.comp) : pick(state, COMPARTMENTS);
      let rate = (0.45 + random(state) * 0.4) * (0.5 + s.speed / 10);
      const stopped = s.telegraph === "stop" && s.speed < 3;
      if (stopped) rate *= 0.35;
      // Plating shored up ahead of time takes the blow
      if (s.shored?.[where.id]) {
        delete s.shored[where.id];
        state.events.push({ type: "sea", severity: 6, beam: 0.5 });
        sound(state, "knock", 48, -6);
        log(state, `It struck the ${where.name} exactly where the hull said it would. The shores you put in groan, bend, and hold.`, 1);
        omen(state, 0.04);
        return;
      }
      const breach = addBreach(state, where.id, rate, "plating");
      state.events.push({ type: "sea", severity: stopped ? 5 : 9, beam: 0.5 });
      sound(state, "knock", 48, -6);
      if (breach) {
        log(state, stopped
          ? `It struck her from below, but she lay still and it only glanced off. A small leak in the ${where.name}.`
          : `Something struck her from below. The whole hull rang like a bell, and the ${where.name} is holed.`, 3);
      } else {
        log(state, "Something struck her from below. The whole hull rang like a bell.", 2);
      }
      omen(state, 0.04);
    },
    alerts: (state, ev) => (ev.warned && !ev.hit ? [alert(3, `story-${ev.id}`, `Rising beneath her · ${Math.max(0, Math.ceil(ev.hitAt - state.seconds))} s`, "Moving, she will be holed badly", "Set the engine to STOP (Wheelhouse)", STATIONS.telegraph)] : []),
  },

  scrape: {
    weight: [0, 0, 1.4, 1.4],
    cooldown: 260,
    bias: (state) => 0.6 + state.systems.speed / 10,
    start(state, ev) {
      ev.until = state.seconds + 16;
      ev.marks = [4, 9, 13];
      ev.holed = [];
      state.story.glimpse = { kind: "shadow", close: true, from: state.seconds, until: ev.until };
      sound(state, "scrape", 48, -6);
      log(state, "A long, grinding scrape runs down her bottom, from stern to bow.", 2);
    },
    step(state, ev) {
      while (ev.marks.length && state.seconds - ev.started >= ev.marks[0]) {
        const x = (ev.marks.shift() / 16) * 90 + 3;
        const c = COMPARTMENTS.find((entry) => x >= entry.x0 && x < entry.x1 && entry.id !== "tunnel") ?? COMPARTMENTS[0];
        if (random(state) < 0.75 && addBreach(state, c.id, 0.15 + random(state) * 0.12, "rivets")) ev.holed.push(c.name);
      }
    },
    end(state, ev) {
      if (ev.holed.length) log(state, `In its wake, rivets are weeping in the ${[...new Set(ev.holed)].join(" and the ")}.`, 2);
    },
  },

  // It goes by. Something longer than the ship slides past her, close enough to touch:
  // the sounder goes mad, a rumble comes up through the plates, then the whole ship
  // is shouldered aside as its length drags along her. A lightning flash shows it.
  pass: {
    weight: [0, 1.5, 1.5, 1.6],
    cooldown: 200,
    start(state, ev) {
      ev.until = state.seconds + 24;
      ev.hitAt = state.seconds + 9;
      ev.shudders = [];
      for (let k = 0; k < 9; k += 1) ev.shudders.push(9.8 + k * 0.9 + random(state) * 0.5);
      state.story.glimpse = { kind: "pass", from: state.seconds + 2, until: state.seconds + 22, dir: random(state) < 0.5 ? -1 : 1 };
      sound(state, "leviathan-near", 48, -6);
      log(state, "The echo sounder flashes at ten fathoms, five, two. A low hum comes up through the soles of your boots. Something is coming up alongside.", 2);
      omen(state, 0.04);
    },
    step(state, ev) {
      const story = state.story;
      if (!ev.hit && state.seconds >= ev.hitAt) {
        ev.hit = true;
        sound(state, "leviathan-pass", 48, -6);
        state.events.push({ type: "shake", amount: 3.2 });
        const ship = state.ship;
        ship.heaveVel -= 1.6;
        ship.pitchVel += (random(state) - 0.5) * 0.12;
        ship.rollVel += 0.18;
        story.flashAt = state.seconds + 1.6; // and the sky lights up, and shows it
        log(state, "Something vast drags its length along her side. She is shouldered over like a rowing boat; every plate in her rings.", 3);
        omen(state, 0.07);
        if (random(state) < 0.55) {
          const c = COMPARTMENTS[Math.floor(random(state) * COMPARTMENTS.length)];
          if (c.id !== "tunnel" && addBreach(state, c.id, 0.18 + random(state) * 0.15, "rivets")) ev.holed = c.name;
        }
      }
      while (ev.shudders.length && state.seconds - ev.started >= ev.shudders[0]) {
        ev.shudders.shift();
        state.events.push({ type: "shake", amount: 0.8 + random(state) * 0.8 });
        state.ship.heaveVel -= 0.25;
      }
    },
    end(state, ev) {
      log(state, ev.holed ? `It is gone. Where it touched her, plates are weeping in the ${ev.holed}.` : "It is gone. The sounder spins and shows no bottom again.", ev.holed ? 2 : 1);
    },
  },

  // Something tears the side out of a hold. No prop can close a hole that size: the crew
  // must get out and seal the whole hold from the deck, or the sea goes on through the
  // bulkheads into the next ones and takes her down.
  torn: {
    weight: [0, 0.4, 1, 0.8],
    cooldown: 700,
    max: 1,
    when: (state) => state.clock > 220 && Object.keys(HOLD_HATCH).some((id) => !state.systems.sealed?.[id]),
    start(state, ev) {
      const s = state.systems;
      const options = Object.keys(HOLD_HATCH).filter((id) => !s.sealed?.[id] && !s.breaches.some((b) => b.torn && b.comp === id));
      const breach = options.length ? addBreach(state, pick(state, options), 3.4, "torn") : null;
      if (!breach) {
        ev.done = true;
        return;
      }
      breach.torn = true;
      ev.comp = breach.comp;
      ev.breach = breach.id;
      ev.seal = 0;
      state.events.push({ type: "shake", amount: 4.5 });
      state.events.push({ type: "sea", severity: 9, beam: 0.6 });
      state.ship.rollVel += 0.22;
      sound(state, "limb-slam", breach.x, breach.y);
      sound(state, "roar", breach.x, -8);
      const name = getCompartment(ev.comp).name;
      log(state, `Something has torn the side of the ${name} open like a tin. The sea is roaring in faster than any pump can take it. Get everyone out and seal the hold, or it will take the next ones with it.`, 3);
      omen(state, 0.08);
    },
    step(state, ev) {
      const s = state.systems;
      if (!s.breaches.some((b) => b.id === ev.breach)) {
        ev.done = true;
        return;
      }
      const c = getCompartment(ev.comp);
      if (!ev.spilling && waterLevel(s, c) > FLOORS.tween) {
        ev.spilling = true;
        log(state, `The ${c.name} is full to the 'tween deck and the bulkheads either side are going. Seal it, now.`, 3);
      }
    },
    actions(state, player, ev) {
      const s = state.systems;
      const hatch = HATCHES.find((h) => h.id === HOLD_HATCH[ev.comp]);
      if (Math.abs(player.y - FLOORS.main) > 0.01 || player.x < hatch.x0 - 0.8 || player.x > hatch.x1 + 0.8) return [];
      const c = getCompartment(ev.comp);
      const inside = Object.values(state.players).filter((p) => !p.away && compartmentAt(p.x, p.y)?.id === ev.comp);
      return [{
        id: `seal-${ev.id}`, kind: "hold", enabled: !inside.length, progress: ev.seal,
        label: `Seal off the ${c.name}`,
        hint: inside.length ? `${inside.map((p) => p.name).join(" and ")} ${inside.length > 1 ? "are" : "is"} still down there` : "Batten the hatch and shore the bulkheads. The hold is lost; the ship need not be.",
        run(dt) {
          ev.seal = Math.min(1, ev.seal + dt / 9);
          if (ev.seal < 1) return;
          s.sealed ??= {};
          s.sealed[ev.comp] = true;
          s.hatches[hatch.id] = 1;
          ev.done = true;
          sound(state, "door", (hatch.x0 + hatch.x1) / 2, FLOORS.main);
          log(state, `The ${c.name} is sealed off. Whatever is in there now stays in there.`, 1);
        },
      }];
    },
    alerts(state, ev) {
      const s = state.systems;
      const c = getCompartment(ev.comp);
      const hatch = HATCHES.find((h) => h.id === HOLD_HATCH[ev.comp]);
      const spilling = waterLevel(s, c) > FLOORS.tween;
      return [alert(3, `story-${ev.id}`, `Torn open · ${c.name}${ev.seal > 0 ? ` · sealing ${Math.round(ev.seal * 100)}%` : ""}`,
        spilling ? "Full, and pouring through the bulkheads into the next holds" : "Too big to shore. Filling fast",
        `Get everyone out, then seal it at the ${HATCH_NAME[hatch.id].toLowerCase()} (main deck)`, { x: (hatch.x0 + hatch.x1) / 2, y: FLOORS.main })];
    },
  },

  // The hull speaks. The knocking is Morse, and it is loudest low down in one compartment.
  // Copy it there and it tells you where and when it will strike next, and you can shore
  // the plating and stop the engine in time. Later it stops warning, and says other things.
  signal: {
    weight: [0, 0.5, 1.2, 1.1],
    cooldown: 380,
    when: (state) => state.clock > 200 && state.clock < REVEAL_AT - 40 && !state.story.active.some((ev) => ev.type === "foretold"),
    start(state, ev) {
      const story = state.story;
      const decoded = story.decoded ?? 0;
      const holds = COMPARTMENTS.filter((c) => c.id !== "tunnel" && !state.systems.sealed?.[c.id]);
      ev.listen = pick(state, holds).id;
      ev.until = state.seconds + 90;
      ev.progress = 0;
      if (decoded < 2) {
        ev.target = pick(state, holds).id;
        ev.at = Math.round(state.clock + 25 + random(state) * 15);
        ev.text = `${getCompartment(ev.target).name.split(" ")[0]} ${formatClock(ev.at).replace(":", "")}`;
      } else {
        const name = (Object.values(state.players)[0]?.name ?? "WATCH").toUpperCase().replace(/[^A-Z ]/g, "");
        ev.text = HULL_WORDS[Math.min(HULL_WORDS.length - 1, decoded - 2)].replace("{NAME}", name);
      }
      ev.morse = toMorse(ev.text);
      ev.nextTap = state.seconds + 2;
      log(state, decoded === 0
        ? `The knocking is back, and it is not random: long and short, long and short, over and over. It is loudest down in the ${getCompartment(ev.listen).name}. Someone should write it down.`
        : `It is knocking in Morse again, loudest in the ${getCompartment(ev.listen).name}.`, 2);
      omen(state, 0.03);
    },
    step(state, ev) {
      if (state.seconds < ev.nextTap) return;
      const c = getCompartment(ev.listen);
      state.events.push({ type: "hull-morse", morse: ev.morse, x: (c.x0 + c.x1) / 2, y: lowestFloor(c) });
      ev.nextTap = state.seconds + 6 + ev.morse.length * 0.32;
    },
    end(state, ev) {
      if (!ev.taken) log(state, "The knocking stops. Nobody wrote it down.", 0);
    },
    actions(state, player, ev) {
      const c = getCompartment(ev.listen);
      if (player.mode !== "walk" || Math.abs(player.y - lowestFloor(c)) > 0.01 || compartmentAt(player.x, player.y)?.id !== c.id) return [];
      const gauge = { period: 1.4, offset: ev.id * 0.23, zone: [0.4, 0.62] };
      const letters = ev.text.replace(/ /g, "").length;
      const got = Math.round(ev.progress * letters);
      return [{
        id: `listen-${ev.id}`, kind: "timing", gauge, enabled: true, progress: ev.progress,
        label: `Ear to the plating · ${lettersSoFar(ev.text, got) || "…"}`,
        hint: "Strike E as the needle crosses the mark, one letter at a time",
        run() {
          strike(state, player, gauge, () => (ev.progress = Math.min(1, (Math.round(ev.progress * letters) + 1) / letters)));
          if (ev.progress < 0.999) return;
          ev.done = true;
          ev.taken = true;
          const story = state.story;
          story.decoded = (story.decoded ?? 0) + 1;
          if (ev.target) {
            story.active.push({ id: story.nextId++, type: "foretold", started: state.seconds, until: state.seconds + ((ev.at - state.clock) / timeScale(state)) * 60, comp: ev.target, at: ev.at });
            const text = `The hull spells it out, knock by knock: ${ev.text}. It is telling you where it will strike her, and when.`;
            log(state, text, 2);
            state.events.push({ type: "beat", title: "The hull speaks", text, omen: true });
            remember(state, "The hull speaks", text);
          } else {
            const text = `The hull spells it out, knock by knock: ${ev.text}.`;
            log(state, text, 3);
            state.events.push({ type: "beat", title: "The hull speaks", text, omen: true });
            remember(state, "The hull speaks", text);
            omen(state, 0.08);
          }
        },
      }];
    },
    alerts(state, ev) {
      const c = getCompartment(ev.listen);
      return [alert(2, `story-${ev.id}`, `Knocking in Morse · ${c.name} · ${Math.ceil(ev.until - state.seconds)} s`, "It is saying something", `Go down into the ${c.name} and put your ear to the plating`, { x: (c.x0 + c.x1) / 2, y: lowestFloor(c) })];
    },
  },

  // What the hull foretold. Never picked by the director; started when a message is taken.
  foretold: {
    weight: [0, 0, 0, 0],
    cooldown: 0,
    start() {},
    end(state, ev) {
      if (state.outcome) return;
      state.story.foretold = ev.comp;
      startEvent(state, "strike");
    },
    actions(state, player, ev) {
      const s = state.systems;
      const c = getCompartment(ev.comp);
      if (s.shored?.[ev.comp] || player.mode !== "walk" || Math.abs(player.y - lowestFloor(c)) > 0.01 || compartmentAt(player.x, player.y)?.id !== c.id) return [];
      const hasTimber = player.item === "timber";
      ev.shore ??= 0;
      return [{
        id: `shore-${ev.id}`, kind: "hold", enabled: hasTimber, progress: ev.shore,
        label: "Shore the plating ahead of it",
        hint: hasTimber ? "Brace the timber against the frames before it strikes" : "You need a timber prop (Bosun's Store forward, or the carpenter's bench aft)",
        run(dt) {
          ev.shore = Math.min(1, ev.shore + dt / 5);
          if (ev.shore < 1) return;
          player.item = null;
          s.shored ??= {};
          s.shored[ev.comp] = true;
          log(state, `The plating in the ${c.name} is shored up. Let it come.`, 0);
        },
      }];
    },
    alerts(state, ev) {
      const s = state.systems;
      const c = getCompartment(ev.comp);
      const left = Math.max(0, Math.ceil(ev.until - state.seconds));
      const ready = s.shored?.[ev.comp];
      return [alert(ready ? 1 : 3, `story-${ev.id}`, `Foretold: the ${c.name} at ${formatClock(ev.at)} · ${left} s`, ready ? "Shored. Stop the engine when it comes" : "It will strike there. Moving, she will be holed badly",
        ready ? "Set the engine to STOP before it strikes (Wheelhouse)" : `Shore the plating in the ${c.name} with a timber prop, and stop the engine in time`, ready ? STATIONS.telegraph : { x: (c.x0 + c.x1) / 2, y: lowestFloor(c) })];
    },
  },

  // Things that drink light come aboard: over the rail, or up out of a flooded hold.
  boarding: {
    weight: [0, 0.25, 0.9, 1.1],
    cooldown: 420,
    when: (state) => state.clock > 280 && !state.boarders?.length,
    start(state) {
      const flooded = COMPARTMENTS.some((c) => c.id !== "tunnel" && c.id !== "machinery" && state.systems.water[c.id] > 40);
      spawnBoarders(state, Math.max(1, Math.round(crewLoad(state) * (state.clock > 550 ? 1.5 : 1))), flooded && random(state) < 0.6 ? "hold" : "rail");
    },
  },

  // The wet ones: out of flooded water, or through the seams of a hold that was sealed.
  // A sealed hold is never quite done with: what is in there now comes up through it.
  wet: {
    weight: [0, 0.15, 0.8, 1],
    cooldown: 360,
    when: (state) => state.clock > 300 && !state.boarders?.some((b) => b.kind === "wet"),
    bias: (state) => 1 + Object.values(state.systems.sealed ?? {}).filter(Boolean).length * 0.8,
    start(state) {
      spawnWet(state, Math.max(1, Math.round(crewLoad(state) * 0.8)));
    },
  },

  // The storm right overhead, and in one flash, for a frame or two, something standing up
  // out of the sea on the horizon, taller than the clouds. The next flash shows empty sea.
  colossus: {
    weight: [0, 0.5, 0.25, 0],
    cooldown: 900,
    max: 1,
    start(state, ev) {
      ev.until = state.seconds + 16;
      ev.flashes = [5, 10.5];
      state.story.glimpse = { kind: "colossus", from: state.seconds + 1.5, until: state.seconds + 14 };
      log(state, "The storm is right on top of her now. The thunder comes with the lightning, no gap between.", 1);
    },
    weather(state, ev, w) {
      const k = envelope(state, ev, 3);
      w.rain = Math.max(w.rain, 0.85 * k);
      w.wind *= 1 + 0.3 * k;
    },
    step(state, ev) {
      while (ev.flashes.length && state.seconds - ev.started >= ev.flashes[0]) {
        const first = ev.flashes.length === 2;
        ev.flashes.shift();
        state.story.flashAt = state.seconds;
        state.events.push({ type: "lightning", distance: 0.15 });
        if (first) state.events.push({ type: "colossus", seed: ev.id });
      }
      if (!ev.told && state.seconds - ev.started > 7.5) {
        ev.told = true;
        const text = "In that flash, for no longer than a blink, every soul on deck saw it: out on the horizon something stood up out of the sea, taller than the clouds, and it was turned towards her.";
        log(state, text, 3);
        state.events.push({ type: "beat", title: "In the lightning", text, omen: true });
        remember(state, "In the lightning", text);
        omen(state, 0.12);
      }
      if (!ev.empty && ev.flashes.length === 0) {
        ev.empty = true;
        log(state, "The next flash shows only empty sea.", 2);
      }
    },
  },

  screw: {
    weight: [0, 0, 1.2, 1.2],
    cooldown: 400,
    when: (state) => state.systems.speed > 2.5 && state.systems.bearing.state === "ok",
    start(state, ev) {
      ev.strain = 0;
      ev.stopped = 0;
      state.systems.screwFouled = true;
      sound(state, "groan", 10, -5);
      log(state, "Something has wrapped itself around the screw. The engine is labouring — stop the engine before the shaft is torn out of her!", 3);
    },
    step(state, ev, dt) {
      const s = state.systems;
      if (s.telegraph === "stop") {
        ev.stopped += dt;
        if (ev.stopped >= 12) {
          ev.done = true;
          s.screwFouled = false;
          log(state, "Whatever held the screw lets go, and slides away under the stern. Ring her on again.", 1);
        }
        return;
      }
      ev.stopped = 0;
      ev.strain += dt;
      if (ev.strain >= 50 && !ev.torn) {
        ev.torn = true;
        s.bearing = { state: "seized", timer: 0, repair: 0 };
        addBreach(state, "tunnel", 0.6, "gland");
        state.events.push({ type: "sea", severity: 6, beam: 0 });
        log(state, "The shaft has been wrenched in her. The stern gland is torn open and the tunnel bearing has seized.", 3);
      }
    },
    end(state) {
      state.systems.screwFouled = false;
    },
    alerts(state, ev) {
      const s = state.systems;
      if (s.telegraph === "stop") return [alert(2, "story-screw", `Propeller fouled · hold STOP ${Math.max(0, Math.ceil(12 - ev.stopped))} s`, "Let it work itself free", "Keep the telegraph at STOP", STATIONS.telegraph)];
      return [alert(3, "story-screw", ev.torn ? "Propeller fouled · shaft damaged" : `Propeller fouled · shaft tears in ${Math.max(0, Math.ceil(50 - ev.strain))} s`, "The engine is straining against something", "Set the engine to STOP (Wheelhouse)", STATIONS.telegraph)];
    },
  },

  lifted: {
    weight: [0, 0, 0, 1.6],
    cooldown: 9999,
    max: 1,
    start(state, ev) {
      ev.until = state.seconds + 14;
      sound(state, "groan", 48, -10);
      log(state, "The whole ship is rising. Not on a wave: she is being lifted, bodily, out of the sea…", 3);
      omen(state, 0.06);
    },
    step(state, ev, dt, w) {
      const t = state.seconds - ev.started;
      if (t < 8) state.story.lift = 2.8 * smooth(t / 8);
      else {
        state.story.lift = Math.max(0, state.story.lift - dt * 4);
        if (!ev.dropped) {
          ev.dropped = true;
          heavySea(state, w, 8);
          log(state, "…and dropped.", 3);
        }
      }
    },
    end(state) {
      state.story.lift = 0;
    },
  },

  choked: {
    weight: [0, 1, 1, 1],
    cooldown: 300,
    when: (state) => COMPARTMENTS.some((c) => state.systems.valves[c.id] && state.systems.water[c.id] > 5),
    start(state, ev) {
      const s = state.systems;
      const open = COMPARTMENTS.filter((c) => s.valves[c.id] && s.water[c.id] > 5).sort((a, b) => s.water[b.id] - s.water[a.id]);
      // In the hour that comes back nothing need be pumping where something was the first time
      if (!open.length) {
        ev.done = true;
        return;
      }
      ev.comp = open[0].id;
      ev.progress = 0;
      s.choked = ev.comp;
      log(state, `The pump intake for the ${open[0].name} is blocked with something like black weed. The pump draws nothing from it.`, 2);
    },
    end(state) {
      state.systems.choked = null;
    },
    actions(state, player, ev) {
      if (!near(player, STATIONS.suction, 1)) return [];
      return [{
        id: `story-${ev.id}`, kind: "hold", enabled: true, progress: ev.progress,
        label: "Clear the choked strainer", hint: `${getCompartment(ev.comp).name} pump valve`,
        run(dt) {
          ev.progress += dt / 6;
          if (ev.progress >= 1) {
            ev.done = true;
            log(state, "The strainer is clear. What you pulled out of it is still moving.", 1);
          }
        },
      }];
    },
    alerts: (state, ev) => [alert(2, `story-${ev.id}`, `Pump intake blocked · ${getCompartment(ev.comp).name}`, "The pump draws nothing from it", "Clear it at the bilge valves (Engine Room)", STATIONS.suction)],
  },

  calm: {
    weight: [0, 0, 0, 1.2],
    cooldown: 9999,
    max: 1,
    start(state, ev) {
      ev.until = state.seconds + 70;
      log(state, "The sea has gone flat. Not calm — flat, as if something below were holding it down. The engine sounds very loud.", 2);
      omen(state, 0.05);
    },
    weather(state, ev, w) {
      const k = envelope(state, ev, 5);
      w.waves *= 1 - 0.92 * k;
      w.wind *= 1 - 0.9 * k;
      w.rain *= 1 - k;
    },
    end(state, ev, w) {
      heavySea(state, w, 6);
      log(state, "The sea comes back all at once, in one long heaving swell.", 2);
    },
  },

  lights: {
    weight: [0, 0, 1, 1],
    cooldown: 300,
    start(state, ev) {
      ev.until = state.seconds + 40;
      state.story.glimpse = { kind: "lights", from: state.seconds, until: ev.until };
      log(state, "Far down under the keel, lights are moving. Pale, slow, too many to count.", 1);
      omen(state, 0.04);
    },
    alerts: (state, ev) => [alert(1, `story-${ev.id}`, `Lights under the keel · ${Math.ceil(ev.until - state.seconds)} s`, "Something is down there in the dark water", "Look out a porthole (E at any porthole)", STORY_SPOTS.porthole)],
  },

  horizon: {
    weight: [0, 1, 0.6, 0],
    cooldown: 400,
    max: 2,
    when: (state, w) => w.rain > 0.5,
    start(state, ev) {
      ev.until = state.seconds + 40;
      state.story.flashAt = state.seconds + 0.4;
      log(state, "In the lightning, for an instant, there is land to port: a long black range of hills. There is no land within four hundred miles.", 1);
      omen(state, 0.04);
    },
  },
};

export const EVENT_TYPES = Object.keys(EVENTS);

export function startEvent(state, type, weather) {
  const story = state.story;
  if (type !== "foretold" && type !== "signal") loopRecord(state, "events", { type, rng: state.systems.rng });
  const ev = { id: story.nextId++, type, started: state.seconds, until: null };
  story.count[type] = (story.count[type] ?? 0) + 1;
  story.cooldown[type] = state.seconds + EVENTS[type].cooldown;
  story.active.push(ev);
  const logged = state.log.length;
  EVENTS[type].start(state, ev, weather);
  // Nothing for it to happen to: it never was, and no alert may ask about it
  if (ev.done) {
    story.active.splice(story.active.indexOf(ev), 1);
    return ev;
  }
  // The unexplained gets a heading of its own on screen and a line in the journal
  const said = state.log.slice(logged).find((entry) => entry.severity >= 1);
  if (OMENS[type] && said) {
    state.events.push({ type: "beat", title: OMENS[type], text: said.text, omen: true });
    remember(state, OMENS[type], said.text);
  }
  if (ev.until === null && !EVENTS[type].actions && !EVENTS[type].step) ev.done = true;
  return ev;
}

function endEvent(state, ev, weather) {
  EVENTS[ev.type].end?.(state, ev, weather);
}

// ───────────────────────────── step ─────────────────────────────
export function applyStoryWeather(state, weather) {
  const story = state.story;
  if (!story) return weather;
  for (const ev of story.active) EVENTS[ev.type].weather?.(state, ev, weather);
  const sinceFlash = state.seconds - story.flashAt;
  if (sinceFlash >= 0 && sinceFlash < 1.5) weather.lightning = Math.max(weather.lightning ?? 0, Math.exp(-sinceFlash * 5) + (sinceFlash > 0.15 ? Math.exp(-(sinceFlash - 0.15) * 5) * 0.8 : 0));
  return weather;
}

export function stepStory(state, dt, weather) {
  const story = state.story;
  if (!story || state.outcome) return;

  for (const ev of [...story.active]) {
    EVENTS[ev.type].step?.(state, ev, dt, weather);
    if (ev.done || (ev.until !== null && state.seconds >= ev.until)) {
      story.active.splice(story.active.indexOf(ev), 1);
      endEvent(state, ev, weather);
    }
  }
  if (story.glimpse && state.seconds > story.glimpse.until) story.glimpse = null;
  // Before the chapter cards, so four o'clock is not announced on the stroke that turns it back to three
  stepLoop(state, dt, weather, { startEvent, toMorse });
  stepNarrative(state);
  stepPeering(state, dt);
  stepBirds(state);
  stepEndings(state, dt);
  stepCrew(state, dt, { takeMessage, sound });

  const act = actOf(state.clock);
  // In the hour that comes back, nothing new happens: only what happened before
  if (act < 4 && state.loop?.phase !== "second") direct(state, act, weather);
  else stepReveal(state, weather);

  // Dread: the night's own weight, what has been seen, and the dawn
  story.omen = Math.max(0, story.omen - dt * 0.00035);
  const base = clamp(state.clock / 1100, 0, 0.55);
  story.dread = act < 4 ? clamp(base + story.omen, 0, 0.85) : clamp(0.8 - story.reveal * 0.2 - revealEye(state.clock) * 0.2 - Math.max(0, state.clock - 750) * 0.05, 0, 0.85);
}

// Set pieces every night has, whatever the dice say: if one has not happened by its hour,
// the director makes it happen.
const SET_PIECES = [
  { at: 210, type: "pass" },
  { at: 320, type: "colossus" },
  { at: 290, type: "signal" },
  { at: 440, type: "torn" },
  { at: 475, type: "wet" },
  { at: 530, type: "boarding" },
  { at: 610, type: "pass" },
];

// 19:30: the birds. They come once, sit for a few minutes, and leave all together.
const BIRDS_AT = 90;
const BIRDS_STAY = 180; // real seconds

function stepBirds(state) {
  const story = state.story;
  if (!story.birds) {
    if (state.clock < BIRDS_AT || state.clock > BIRDS_AT + 20) return;
    const leave = state.seconds + BIRDS_STAY;
    story.birds = { from: state.seconds, leave, gone: leave + 12 };
    birdBeat(state, "The birds", "Birds are coming down out of the dusk, thousands of them, four hundred miles from land. They settle on every rail and every roof, wing to wing, and not one of them makes a sound. They are all facing the sea.");
    sound(state, "wings");
  } else if (!story.birds.left && state.seconds >= story.birds.leave) {
    story.birds.left = true;
    birdBeat(state, "The birds leave", "All at once, as if somebody had given the order, every bird aboard lifts and goes east, back the way you came. Thousands of wings, and no sound at all. Not one of them flies on ahead.");
    omen(state, 0.04);
  }
}

function birdBeat(state, title, text) {
  state.log.push({ clock: state.clock, text, severity: 1 });
  state.events.push({ type: "beat", title, text, omen: true });
  remember(state, title, text);
}

// Whoever keeps watch at a porthole is shown something. Not always the same thing.
function stepPeering(state, dt) {
  const story = state.story;
  for (const player of Object.values(state.players)) {
    if (!player.peering || player.away) {
      player.peerT = 0;
      continue;
    }
    player.peerT = (player.peerT ?? 0) + dt;
    // Whatever lurks under her will not be looked at: as soon as the view is down there, it is gone
    if (player.peerT >= 1.6 && !(story.fled && state.seconds < story.fled.until)) {
      const lurking = soundingDepth(state, { shyOnly: true });
      if (lurking !== null && lurking < 60) {
        story.fled = { at: state.seconds, until: state.seconds + 75, dir: player.x < 48 ? -1 : 1, depth: lurking };
        state.events.push({ type: "fled" });
        log(state, "Under her, something the size of a street turns away from the glass and is gone, faster than anything that big can move. The echo sounder goes quiet.", 2);
        omen(state, 0.03);
      }
    }
    if (player.peerT < 2.5 || state.seconds < (story.peerNext ?? 0) || story.glimpse || state.clock < 40 || state.clock >= REVEAL_AT) continue;
    const faces = story.count.face ?? 0;
    const face = state.clock > 140 && (faces === 0 || random(state) < 0.35) && state.seconds > (story.faceNext ?? 0);
    if (face) {
      story.count.face = faces + 1;
      story.faceNext = state.seconds + 240;
      story.peerNext = state.seconds + 25;
      state.events.push({ type: "face", player: player.id, kind: faces % 2 });
      omen(state, 0.05);
      remember(state, "At the glass", `${player.name} was at a porthole when something outside pressed its face to the glass.`);
    } else {
      story.peerNext = state.seconds + 60 + random(state) * 40;
      story.glimpse = random(state) < 0.55 || state.clock < 150
        ? { kind: "shadow", close: random(state) < 0.5, from: state.seconds, until: state.seconds + 14 }
        : { kind: "pass", from: state.seconds, until: state.seconds + 20, dir: random(state) < 0.5 ? -1 : 1 };
      sound(state, story.glimpse.kind === "pass" ? "leviathan-near" : "groan", player.x, -8);
    }
  }
}

function direct(state, act, weather) {
  const story = state.story;
  if (state.seconds < story.nextAt) return;
  story.setPiece ??= 0;
  while (story.setPiece < SET_PIECES.length && state.clock >= SET_PIECES[story.setPiece].at) {
    const piece = SET_PIECES[story.setPiece++];
    const due = piece.type === "pass" ? (story.count.pass ?? 0) < (piece.at > 400 ? 2 : 1) : !story.count[piece.type];
    if (!due || story.active.some((ev) => ev.type === piece.type) || EVENTS[piece.type].when?.(state, weather) === false) continue;
    startEvent(state, piece.type, weather);
    story.nextAt = state.seconds + ACTS[act].gap * 0.6;
    return;
  }
  // Give the crew room to breathe when the ship is already in serious trouble
  const serious = shipReport(state).filter((a) => a.severity >= 3).length;
  if (serious >= 3 && random(state) < 0.8) {
    story.nextAt = state.seconds + 15;
    return;
  }
  const choices = [];
  for (const [type, def] of Object.entries(EVENTS)) {
    const weight = (def.weight[act] ?? 0) * (def.bias?.(state) ?? 1);
    if (weight <= 0) continue;
    if ((story.cooldown[type] ?? 0) > state.seconds) continue;
    if (def.max && (story.count[type] ?? 0) >= def.max) continue;
    if (story.active.some((ev) => ev.type === type)) continue;
    if (def.when && !def.when(state, weather)) continue;
    choices.push([type, weight]);
  }
  if (choices.length) {
    let roll = random(state) * choices.reduce((sum, [, w]) => sum + w, 0);
    const chosen = choices.find(([, w]) => (roll -= w) < 0) ?? choices.at(-1);
    startEvent(state, chosen[0], weather);
  }
  const ringing = story.active.some((ev) => ev.type === "bell") ? 0.7 : 1;
  story.nextAt = state.seconds + (ACTS[act].gap * (0.6 + random(state) * 0.8) * ringing) / crewLoad(state) ** 0.7;
}

function stepReveal(state, weather) {
  const story = state.story;
  story.reveal = revealRise(state.clock);
  if ((story.revealStage ?? 0) < 1) {
    // The night's lesser troubles give way to the one that matters
    story.revealStage = 1;
    for (const ev of [...story.active]) {
      if (ev.type === "fog" || ev.type === "knock" || ev.type === "lights" || ev.type === "bell" || ev.type === "compass" || ev.type === "blackout" || ev.type === "pass") {
        story.active.splice(story.active.indexOf(ev), 1);
        endEvent(state, ev, weather);
      }
    }
    story.glimpse = null;
  }
  if (story.swellAt !== null && state.seconds >= story.swellAt) {
    story.swellAt = null;
    heavySea(state, weather, 9);
  }
}

// ───────────────────────────── hooks ─────────────────────────────
// Replace rather than add, so reloading this module never registers twice
storyHooks.actions.length = 0;
storyHooks.endings = [endingActions];
storyHooks.endingAlerts = [endingAlerts, crewAlerts];
storyHooks.sounder = bankReading;
storyHooks.alerts.length = 0;
storyHooks.actions.push((state, player) => {
  const list = [];
  for (const ev of state.story?.active ?? []) {
    const actions = EVENTS[ev.type].actions?.(state, player, ev);
    if (actions) list.push(...actions);
  }
  return list;
});

// True when the crew has already done what an event asks and only has to ride it out:
// the alert stays on the list, but the arrow no longer points at it.
function waitingOn(state, type) {
  const s = state.systems;
  const onCourse = Math.abs(s.heading) < 12;
  switch (type) {
    case "squall":
    case "compass":
    case "swell":
      return onCourse;
    case "rogue":
      return onCourse && (s.telegraph === "slow" || s.telegraph === "stop");
    case "strike":
    case "screw":
      return s.telegraph === "stop";
    case "fog":
      return state.seconds - s.lastWhistle < 20;
    case "blackout":
      return true;
    default:
      return false;
  }
}

storyHooks.alerts.push((state) => {
  const list = [];
  const story = state.story;
  if (!story) return list;
  for (const ev of story.active) {
    const alerts = EVENTS[ev.type].alerts?.(state, ev);
    if (alerts) list.push(...alerts.map((a) => ({ ...a, guide: ev.type, waiting: waitingOn(state, ev.type) })));
  }
  if (story.swellAt !== null && story.swellAt !== undefined) {
    list.push({ guide: "swell", waiting: waitingOn(state, "swell"), ...alert(3, "story-swell", `Great swell · ${Math.max(0, Math.ceil(story.swellAt - state.seconds))} s`, "Beam-on, it will roll her over the hatches", "Steer her bow into it (Wheelhouse)", STATIONS.wheel) });
  }
  return list;
});
