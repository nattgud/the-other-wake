// The hour that comes back. At 04:00 the bell strikes and every clock aboard shows 03:00
// again. What happened in that hour happens again, at the same minute and in the same
// place; what the crew fixed comes undone; and a wet one walks the path each of them
// walked the first time.
import { roomAt } from "./ship.js";
import { log, random } from "./systems.js";
import { formatClock } from "./world.js";
import { reviveCrew } from "./crew.js";
// story.js hands in startEvent and toMorse: importing it here would close an import cycle

export const LOOP_FROM = 540; // 03:00
export const LOOP_TO = 600; // 04:00
const SAMPLE = 1; // real seconds between recorded footsteps
const KNOCKS = [551, 568, 584];
const AHEAD = 4; // the hull says where you were a few minutes from now
const NOT_AGAIN = new Set(["foretold", "signal"]); // the hull speaks for itself in the second hour

const round = (v, n) => Math.round(v * n) / n;

// Called by systems and story while the first hour runs
export function loopRecord(state, list, entry) {
  const loop = state.loop;
  if (loop?.phase !== "first" || state.clock < LOOP_FROM) return;
  loop[list].push({ c: round(state.clock, 100), ...entry });
}

export function stepLoop(state, dt, weather, story) {
  const loop = (state.loop ??= { phase: "before" });
  if (loop.phase === "before" && state.clock >= LOOP_FROM) {
    if (state.clock >= LOOP_TO) {
      loop.phase = "missed";
      return;
    }
    Object.assign(loop, { phase: "first", paths: {}, breaches: [], fires: [], events: [], sampleAt: 0 });
  }
  if (loop.phase === "first") {
    record(state, loop);
    if (state.clock >= LOOP_TO) rewind(state, loop);
  } else if (loop.phase === "second") {
    replay(state, loop, weather, story);
    if (state.clock >= LOOP_TO) finish(state, loop);
  }
}

function record(state, loop) {
  if (state.seconds < loop.sampleAt) return;
  loop.sampleAt = state.seconds + SAMPLE;
  const c = round(state.clock, 100);
  for (const player of Object.values(state.players)) {
    if (player.away) continue;
    (loop.paths[player.id] ??= []).push(c, round(player.x, 10), round(player.y, 10));
  }
}

// Where a player was at this minute of the first hour
export function echoAt(loop, id, clock) {
  const path = loop?.paths?.[id];
  if (!path || path.length < 6) return null;
  const n = path.length / 3;
  if (clock <= path[0]) return { x: path[1], y: path[2] };
  if (clock >= path[(n - 1) * 3]) return { x: path[(n - 1) * 3 + 1], y: path[(n - 1) * 3 + 2] };
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid * 3] <= clock) lo = mid;
    else hi = mid;
  }
  const c0 = path[lo * 3];
  const c1 = path[hi * 3];
  const t = c1 > c0 ? (clock - c0) / (c1 - c0) : 0;
  const x0 = path[lo * 3 + 1];
  const y0 = path[lo * 3 + 2];
  const x1 = path[hi * 3 + 1];
  const y1 = path[hi * 3 + 2];
  // A jump (knocked down, dragged off) is a jump, not a glide
  if (Math.abs(x1 - x0) + Math.abs(y1 - y0) > 8) return t < 0.5 ? { x: x0, y: y0 } : { x: x1, y: y1 };
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t };
}

function rewind(state, loop) {
  state.clock = LOOP_FROM;
  loop.phase = "second";
  loop.ev = 0;
  loop.br = 0;
  loop.fi = 0;
  loop.knock = 0;
  // The log for the last hour is blank, in every hand
  state.log = state.log.filter((entry) => entry.clock < LOOP_FROM);
  if (state.story?.journal) state.story.journal = state.story.journal.filter((entry) => entry.clock < LOOP_FROM);
  const text = "The bell strikes eight. Every clock aboard, the chronometer, the engine-room clock, every watch in every pocket, stands at three o'clock. The log for the last hour is blank, in every hand.";
  state.log.push({ clock: state.clock, text, severity: 3 });
  state.events.push({ type: "rewind" });
  state.events.push({ type: "beat", title: "The hour comes back", text, omen: true });
  state.story.journal?.push({ clock: state.clock, title: "The hour comes back", text });

  // Whoever was lost in that hour stands at their post again, as if nothing had happened
  reviveCrew(state, LOOP_FROM);

  // One for each of them: it walks where they walked
  const list = (state.boarders ??= []);
  for (const id of Object.keys(loop.paths)) {
    const at = echoAt(loop, id, state.clock);
    if (!at) continue;
    list.push({ id: state.systems.nextId++, kind: "wet", echo: id, x: at.x, y: at.y, mode: "walk", connector: null, t: 0, dir: 0, hp: 4, born: state.seconds, hitAt: -9, stun: 0, seize: null, seizeT: 0, chew: 0, facing: 1, stride: 0, steam: 0 });
  }
}

function replay(state, loop, weather, { startEvent, toMorse }) {
  const s = state.systems;
  const story = state.story;
  // The same events, at the same minute, with the same dice
  while (loop.ev < loop.events.length && loop.events[loop.ev].c <= state.clock) {
    const rec = loop.events[loop.ev++];
    if (story.active.some((ev) => ev.type === rec.type)) continue;
    const dice = s.rng;
    s.rng = rec.rng;
    startEvent(state, rec.type, weather);
    s.rng = dice;
  }
  // What was mended comes undone, exactly where it was
  while (loop.br < loop.breaches.length && loop.breaches[loop.br].c <= state.clock) {
    const rec = loop.breaches[loop.br++];
    if (s.breaches.some((b) => b.room === rec.room && Math.abs(b.x - rec.x) < 1.5)) continue;
    const name = roomAt(rec.x, rec.y)?.name ?? "hold";
    if (s.shored?.[rec.comp]) {
      delete s.shored[rec.comp];
      log(state, `Something strikes the ${name} where it struck an hour ago, to the minute. The shores you put in this time take it.`, 1);
      continue;
    }
    s.breaches.push({ id: s.nextId++, comp: rec.comp, room: rec.room, x: rec.x, y: rec.y, rate: rec.rate, patch: 0, kind: rec.kind, at: state.seconds });
    log(state, `The leak in the ${name} is open again, exactly where it was at ${formatClock(rec.c)}, as if nobody had ever touched it.`, 3);
  }
  while (loop.fi < loop.fires.length && loop.fires[loop.fi].c <= state.clock) {
    const rec = loop.fires[loop.fi++];
    if (s.fires[rec.room]) continue;
    s.fires[rec.room] = rec.intensity;
    log(state, `The ${roomAt(rec.x, rec.y)?.name ?? rec.room} is burning again. The scorch marks from the last time are gone.`, 3);
  }
  // The hull says where you were
  if (loop.knock < KNOCKS.length && state.clock >= KNOCKS[loop.knock]) {
    loop.knock += 1;
    const ids = Object.keys(loop.paths).filter((id) => state.players[id] && !state.players[id].away);
    if (ids.length) {
      const id = ids[Math.floor(random(state) * ids.length)];
      const when = state.clock + AHEAD;
      const at = echoAt(loop, id, when);
      const room = at && roomAt(at.x, at.y);
      if (room) {
        const hhmm = formatClock(when).replace(":", "");
        const place = room.name.toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").trim();
        const words = `${hhmm} ${place} YOU WERE HERE`;
        state.events.push({ type: "hull-morse", morse: toMorse(words), x: at.x, y: at.y });
        const who = Object.keys(state.players).length > 1 ? `${state.players[id].name}, ` : "";
        const text = `Slow and heavy through the plating, so nobody could miss it: ${words}. ${who}at ${formatClock(when)} an hour ago you were in the ${room.name}.`;
        state.log.push({ clock: state.clock, text, severity: 2 });
        state.events.push({ type: "beat", title: "Long and short", text, omen: true });
        state.story.journal?.push({ clock: state.clock, title: "Long and short", text });
      }
    }
  }
}

function finish(state, loop) {
  loop.phase = "done";
  state.boarders = (state.boarders ?? []).filter((b) => !b.echo);
  for (const player of Object.values(state.players)) {
    if (player.seized && !state.boarders.some((b) => b.id === player.seized)) {
      player.seized = null;
      player.drown = 0;
    }
  }
  log(state, "Four o'clock, for the second time. The bell strikes as it should, and the clocks go on. Whatever walked where you walked is gone, and its prints are drying.", 2);
}
