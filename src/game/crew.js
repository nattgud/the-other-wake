// (Station spots are looked up lazily: systems.js reaches this module through loop.js
// before its own STATIONS exist.)
// The Merrow's own crew. Five of them, each at one post doing one job, and each there to
// tell the story: they say what they have seen when you pass them. They die one by one,
// at fixed points in the night, and when one goes, their job is yours.
//
//   Lyle, wireless operator · takes down the wireless messages · over the side at 23:50
//   Tom Ashby, deck boy      · keeps the shaft bearing oiled      · drowned in a dry bunk at 01:55
//   McAvoy, coal trimmer     · keeps coal coming to the stokehold  · into the coal at 02:20
//   Mr Pryce, the mate       · holds her bow to the sea            · from the wheel at 02:50
//   Dunne, stoker            · feeds the furnaces                  · from the stokehold at 03:30,
//                              and again when the hour comes back, unless someone is there
import { FLOORS } from "./ship.js";
import { STATIONS, getCompartment, log, waterLevel } from "./systems.js";

const COAL_PER_FURNACE = 8;

export const CREW = [
  {
    id: "sparks", name: "Lyle", title: "the wireless operator", room: "radio", x: 42.9, y: FLOORS.upper, facing: -1, colour: 3, dies: 350,
    job: "Copy the wireless messages yourself", where: () => ({ x: 42.4, y: FLOORS.upper, where: "Wireless Room" }),
    lines: [
      ["The Calder Bay keeps calling. She went down in seventy-one.", "Static, mostly. And under it, something tapping. Not Morse."],
      ["It's sending our call sign now. Slower than any man could key it.", "Don't ask me what it says. I'm not writing that down."],
    ],
    death: "Lyle the wireless operator takes off his headphones and says, quite calmly, that they are asking for him by name. He walks out onto the boat deck. Nobody sees him go over. His headphones are still warm.",
    gone: "Lyle is gone · the wireless is yours",
  },
  {
    id: "boy", name: "Tom", title: "the deck boy", room: "tunnel", x: 17, y: FLOORS.tank, facing: 1, colour: 4, dies: 475,
    job: "Oil the shaft bearing yourself when it runs hot (Shaft Tunnel)", where: () => STATIONS.bearing,
    corpse: { x: 86.75, y: FLOORS.main },
    lines: [
      ["I counted the lights under us, sir. There was one more every time.", "Mr Pryce says I'm to mind the bearing. I like it down here. It's warm."],
      ["When I knock on the shaft, something knocks back.", "Sir, who sleeps in the wet bunk? It's not anyone's."],
      ["I'm not going back up. It's dry down here.", "The water came up to the edge of the tunnel and stopped. Like it was looking in."],
    ],
    death: "Tom Ashby, the deck boy, is found in his bunk in the fo'c'sle. Drowned. The bunk is bone dry. Down in the shaft tunnel his oil can is still on the plates, and a trail of wet prints leads away from it.",
    gone: "Tom is gone · the shaft bearing is yours",
  },
  {
    id: "trimmer", name: "McAvoy", title: "the coal trimmer", room: "bunker-lower", x: 56.4, y: FLOORS.tank, facing: -1, colour: 5, dies: 500,
    job: "Shovel coal through from the bunker yourself", where: () => STATIONS.bunker,
    lines: [
      ["Coal's coming through. Mind your feet.", "Bunker plating's warm. It's never warm."],
      ["There's a draught from inside the coal. Coal doesn't breathe.", "Somebody's digging. In there. From the other side."],
    ],
    death: "McAvoy the trimmer heard digging inside the coal and went in after it with a lamp. They watched the lamp go in, a long way, much further than the bunker goes. Then it went out. When they dug for him there was only coal, wet to the touch.",
    gone: "McAvoy is gone · the coal is yours",
  },
  {
    id: "mate", name: "Mr Pryce", title: "the mate", room: "wheelhouse", x: 56.5, y: FLOORS.bridge, facing: 1, colour: 1, dies: 530,
    job: "Steer her bow into the waves yourself (Wheelhouse)", where: () => STATIONS.wheel,
    lines: [
      ["Twenty-two signed on at Cardiff. I keep counting twenty-three.", "I have the wheel. You keep her afloat."],
      ["Don't look at the water too long. That's an order.", "Whatever it is, it isn't on any chart I've sailed by."],
      ["The captain wrote that we're being brought. Brought where, he didn't say.", "Keep moving. Whatever you do down there, keep moving."],
    ],
    death: "The wheelhouse lamp leans, stretches towards the wheel, and goes out. When it comes back the wheel is spinning free and Mr Pryce is gone. There is nothing on the floor, not even his cap.",
    gone: "Mr Pryce is gone · the helm is yours",
  },
  {
    id: "stoker", name: "Dunne", title: "the stoker", room: "stokehold", x: 48, y: FLOORS.tank, facing: 1, colour: 2, dies: 570,
    job: "Shovel coal into the furnaces yourself (Stokehold)", where: () => STATIONS.furnaces[1],
    lines: [
      ["Steam's my business. Yours is the water.", "Keep the furnaces lit and nothing wet comes in here. That's what I've seen."],
      ["Something keeps time with my shovel. Hear it?", "Trimmer's quiet. Trimmer's never quiet."],
      ["Ten fathoms of coal in that bunker, and something under it. I'm not looking.", "Stay a bit. I don't like it down here on my own tonight."],
    ],
    death: "Dunne the stoker steps back from furnace two to wipe his face, and the dark behind him leans in, and he is gone between one shovel and the next. His shovel is still ringing on the plates.",
    gone: "Dunne is gone · the furnaces are yours",
    // When the hour comes back, so does he. This time he can be saved: be there.
    spared: "Dunne turns from the furnace at half past three and finds you standing there. The dark behind him draws back. 'You were here,' he says. 'Last time you weren't. Last time I...' He does not finish. He goes back to his shovel.",
  },
];

export function createCrew() {
  return Object.fromEntries(CREW.map((m) => [m.id, { id: m.id, x: m.x, y: m.y, facing: m.facing, alive: true, diedAt: null, sayNext: 0, said: 0, spared: false, stride: 0 }]));
}

export function crewAlive(state, id) {
  return Boolean(state.crew?.[id]?.alive);
}

// helpers is { takeMessage, sound }, handed in by story.js
export function stepCrew(state, dt, helpers) {
  if (!state.crew) {
    // A night saved before there was a crew: whoever would be gone by now is gone
    state.crew = createCrew();
    for (const m of CREW) if (state.clock >= m.dies) Object.assign(state.crew[m.id], { alive: false, diedAt: m.dies, quiet: true });
  }
  for (const m of CREW) {
    const c = state.crew[m.id];
    if (!c.alive) continue;
    if (state.clock >= m.dies && !c.spared) {
      die(state, m, c, helpers);
      continue;
    }
    work(state, m, c, dt, helpers);
    speak(state, m, c);
  }
}

function die(state, m, c, helpers) {
  // In the hour that comes back, whoever is with him keeps him
  const second = state.loop?.phase === "second";
  if (m.spared && second && Object.values(state.players).some((p) => !p.away && p.room === m.room)) {
    c.spared = true;
    state.log.push({ clock: state.clock, text: m.spared, severity: 2 });
    state.events.push({ type: "beat", title: `${m.name} is still here`, text: m.spared, omen: true });
    state.story?.journal?.push({ clock: state.clock, title: `${m.name} is still here`, text: m.spared });
    return;
  }
  c.alive = false;
  c.diedAt = state.clock;
  c.goneAt = state.seconds;
  state.log.push({ clock: state.clock, text: m.death, severity: 3 });
  state.events.push({ type: "beat", title: `${m.name}, ${m.title}`, text: m.death, omen: true });
  state.story?.journal?.push({ clock: state.clock, title: `${m.name}, ${m.title}`, text: m.death });
  state.events.push({ type: "crew-lost", who: m.id });
  helpers.sound(state, "scare", c.x, c.y);
}

// When the hour comes back, the dead of that hour stand at their posts again
export function reviveCrew(state, from) {
  for (const m of CREW) {
    const c = state.crew?.[m.id];
    if (c && !c.alive && c.diedAt !== null && c.diedAt >= from) Object.assign(c, { alive: true, diedAt: null, goneAt: null, x: m.x, y: m.y });
  }
}

function work(state, m, c, dt, helpers) {
  const s = state.systems;
  const drowned = waterLevel(s, getCompartment("machinery")) > FLOORS.tank + 0.8;
  c.working = false;
  switch (m.id) {
    case "sparks": {
      const ev = state.story?.active.find((e) => e.type === "wireless" && !e.done);
      if (!ev || !s.power) break;
      c.working = true;
      ev.npc = (ev.npc ?? 0) + dt;
      ev.progress = Math.max(ev.progress, Math.min(0.8, Math.floor(ev.npc / 3) / 5));
      if (ev.npc >= 15) {
        log(state, "Lyle takes the message down and reads it out.", 0);
        helpers.takeMessage(state, ev);
      }
      break;
    }
    case "boy":
      if (s.bearing.state !== "hot") break;
      c.working = true;
      s.bearing.repair += dt / 12;
      if (s.bearing.repair >= 1) {
        s.bearing = { state: "ok", timer: 0, repair: 0 };
        log(state, "Tom has oiled the hot bearing in the shaft tunnel. It runs cool again.", 0);
      }
      break;
    case "trimmer":
      if (drowned || s.coalPile >= 24) break;
      c.working = true;
      s.coalPile = Math.min(24, s.coalPile + dt * 1.1);
      break;
    case "mate":
      if (s.steeringJammed || s.pressure <= 40 || Math.abs(s.heading) < 5) break;
      c.working = true;
      s.heading -= Math.sign(s.heading) * Math.min(Math.abs(s.heading), 3.2 * dt * (s.compassSpin ? 0.55 : 1));
      break;
    case "stoker": {
      if (drowned || s.coalPile <= 0.2) break;
      let index = 0;
      s.furnaces.forEach((f, i) => {
        if (f < s.furnaces[index]) index = i;
      });
      if (s.furnaces[index] >= 0.55) break;
      c.working = true;
      const add = Math.min(dt * 0.22, 1 - s.furnaces[index], s.coalPile / COAL_PER_FURNACE);
      s.furnaces[index] += add;
      s.coalPile -= add * COAL_PER_FURNACE;
      c.x = 46.6 + index * 2.4 + 0.7;
      break;
    }
    default:
      break;
  }
  if (m.id !== "stoker") c.x = m.x;
  if (c.working) c.stride += dt * 0.6;
}

// Pass by and they talk: one line at a time, what they have seen so far tonight
function speak(state, m, c) {
  if (state.seconds < c.sayNext) return;
  const listener = Object.values(state.players).find((p) => !p.away && p.mode === "walk" && Math.abs(p.y - c.y) < 0.01 && Math.abs(p.x - c.x) < 3.2);
  if (!listener) return;
  const act = Math.min(m.lines.length - 1, state.clock < 150 ? 0 : state.clock < 420 ? 1 : 2);
  const lines = m.lines[act];
  const text = lines[c.said % lines.length];
  c.said += 1;
  c.sayNext = state.seconds + 28;
  c.facing = Math.sign(listener.x - c.x) || c.facing;
  state.events.push({ type: "say", player: listener.id, who: m.name, text });
}

export function crewAlerts(state) {
  const list = [];
  for (const m of CREW) {
    const c = state.crew?.[m.id];
    if (!c || c.alive || c.quiet || c.goneAt === undefined || c.goneAt === null) continue;
    if (state.seconds - c.goneAt > 150) continue;
    list.push({ severity: 1, id: `crew-${m.id}`, title: m.gone, detail: `${m.name} did this for you until now`, fix: m.job, where: m.where(), guide: "crew" });
  }
  return list;
}
