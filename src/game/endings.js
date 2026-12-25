// The ways the night can end, besides holding on until dawn. Each is reached by doing
// one clear thing, and each opens only in the calm, after the hour that came back:
//   Given back: uncover the wet bunk, lead the man in it to the bow, and push him in, or go yourself.
//   Twenty-Two: burn him away with a lantern, then hold on until dawn.
//   Ashore:     find the bank on the echo sounder, plot it, and drive her onto it.
//   Adrift:     lower the boat and leave her.
import { FLOORS } from "./ship.js";
import { STATIONS, log, telegraphSetting } from "./systems.js";
import { NIGHT_END, REVEAL_AT } from "./world.js";

export const CALM_FROM = 600; // 04:00, once the hour has come back
export const BUNK = { x: 89, y: FLOORS.main, where: "Crew Fo'c'sle" };
export const BOW = { x: 93.6, y: FLOORS.upper, where: "Forecastle Head" };
export const CHART = { x: 53.5, y: FLOORS.bridge, where: "Chart Room" };
export const BOAT = { x: 36.5, y: FLOORS.upper, where: "Boat Deck" };
const BANK_RUN = 60; // real seconds at full ahead to drive her up onto the bank
const BURN = 4; // seconds of lantern light in his face
const FOLLOW_GAP = 1.6; // metres he keeps behind

// What every ending is called and how it reads; the end screen uses these too
export const ENDINGS = {
  survived: { title: "Dawn", good: true },
  twentytwo: { title: "Twenty-Two", good: true },
  pushed: { title: "The Grey Sea", good: true },
  given: { title: "The Letter Home", good: true },
  ashore: { title: "Ashore", good: true },
  adrift: { title: "Adrift", good: true },
  sunk: { title: "She Foundered" },
  burnt: { title: "Lost to Fire" },
  taken: { title: "Taken" },
};

export function inCalm(state) {
  return state.clock >= CALM_FROM && state.loop?.phase !== "second" && !state.outcome;
}

function near(player, spot, range) {
  return player.mode === "walk" && Math.abs(player.y - spot.y) < 0.01 && Math.abs(player.x - spot.x) <= range;
}

function end(state, type, reason) {
  state.outcome = { type, clock: state.clock, reason };
  state.log.push({ clock: state.clock, text: reason, severity: 0 });
}

// The hands counted down the gangway, or up a rescuer's ladder
export function headcount(state) {
  return state.story?.man?.state === "burnt" ? "twenty-two" : "twenty-three";
}

export function stepEndings(state, dt) {
  const story = state.story;
  if (!story || state.outcome) return;
  const man = story.man;
  if (man && (man.state === "follow" || man.state === "wait")) {
    if (state.clock >= REVEAL_AT) {
      // When it rises he is simply not there any more: only the wet prints
      man.state = "gone";
      log(state, "When you look round for him he is gone. There are wet prints on the deck, leading to the rail and stopping.", 2);
    } else if (man.state === "follow") stepFollower(state, man);
  }
  const run = story.bankRun;
  if (run && !run.done) {
    const s = state.systems;
    const going = s.telegraph === "full" && s.speed > 7.5 && Math.abs(s.heading) < 20;
    if (going) run.t += dt;
    const lead = [[15, "The lead: twenty fathoms, and shoaling."], [30, "The lead: ten fathoms. Something huge turns in the water astern and comes after her."], [45, "The lead: four fathoms! Hold on to something!"]];
    for (const [at, text] of lead) if (run.t >= at && run.said < at) {
      run.said = at;
      log(state, text, 3);
    }
    if (run.t >= BANK_RUN) {
      run.done = true;
      state.events.push({ type: "sea", severity: 9, beam: 0.2 });
      end(state, "ashore", `She drove up onto the bank at full speed and broke her back on it, and the sea it lives in was suddenly too shallow for it. You watched from the boats as it circled, out where the water turns black, until the sun came up. The Merrow is lost. In Halifax the harbour master counts the hands up out of the boats, the ones you lost in the night among them: ${headcount(state)}.`);
    }
  }
}

// He walks behind whoever uncovered him, in their footsteps, a step and a half back
function stepFollower(state, man) {
  const lead = state.players[man.follows];
  if (!lead || lead.away) return;
  const trail = man.trail;
  const last = trail.at(-1);
  if (!last || Math.hypot(lead.x - last[0], lead.y - last[1]) > 0.12) trail.push([Math.round(lead.x * 100) / 100, Math.round(lead.y * 100) / 100]);
  // Far behind (knocked down, dragged off): he is simply there again
  if (trail.length > 60) trail.splice(0, trail.length - 60);
  let walked = 0;
  for (let i = trail.length - 1; i > 0; i -= 1) walked += Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
  while (trail.length > 2 && walked > FOLLOW_GAP) {
    const [a, b] = trail;
    walked -= Math.hypot(b[0] - a[0], b[1] - a[1]);
    trail.shift();
    const dx = b[0] - man.x;
    man.stride += Math.hypot(dx, b[1] - man.y);
    if (Math.abs(dx) > 0.005) man.facing = Math.sign(dx);
    man.x = b[0];
    man.y = b[1];
  }
  // Brought to the bow, he goes no further
  if (Math.abs(man.y - BOW.y) < 0.01 && man.x >= BOW.x - 0.8) {
    man.state = "wait";
    man.facing = 1;
    log(state, "At the bow he stops, and looks down at the water, and waits.", 2);
  }
}

export function endingActions(state, player) {
  const list = [];
  const story = state.story;
  if (!story || !inCalm(state) || player.seized) return list;
  const s = state.systems;
  const man = story.man;

  // The wet bunk
  if (!man && state.clock < REVEAL_AT && near(player, BUNK, 1.2)) {
    list.push({
      id: "wet-bunk", kind: "tap", enabled: true, label: "Pull back the wet blanket", hint: "Someone is in the bunk nobody sleeps in",
      run() {
        story.man = { state: "follow", follows: player.id, x: BUNK.x, y: BUNK.y, trail: [], stride: 0, facing: 1, burn: 0, colour: player.colour ?? 0 };
        state.events.push({ type: "face", player: player.id, kind: 2 });
        const text = `There is a man in the bunk, soaked through, with sea water running out of his sleeves. He has your face. He gets up without a word and stands at your shoulder, and when you move, he follows.`;
        state.log.push({ clock: state.clock, text, severity: 3 });
        state.events.push({ type: "beat", title: "He has your face", text, omen: true });
        story.journal?.push({ clock: state.clock, title: "He has your face", text });
      },
    });
  }
  if (man && (man.state === "follow" || man.state === "wait") && player.mode === "walk" && Math.abs(player.y - man.y) < 0.6 && Math.abs(player.x - man.x) < 2.2) {
    if (player.carrying) {
      list.push({
        id: "burn-man", kind: "hold", enabled: true, progress: man.burn / BURN, label: "Hold the lantern to his face", hint: "He steams like the wet ones do",
        run(dt) {
          man.burn += dt;
          if (man.burn >= BURN) {
            man.state = "burnt";
            state.events.push({ type: "sound", name: "wet", x: man.x, y: man.y });
            log(state, "He does not cry out. He steams, and thins, and is gone, and there is only a puddle of sea water on the plates, going cold. Twenty-two hands. Now get her to the morning.", 3);
          }
        },
      });
    }
    if (man.state === "wait") {
      list.push({
        id: "push-man", kind: "hold", enabled: true, label: "Push him over the bow", hint: "Give him back",
        run(dt) {
          man.push = (man.push ?? 0) + dt;
          if (man.push < 1.5) return;
          end(state, "pushed", `He went over without a sound, and the sea closed over him flat and grey and never moved again. Nothing rose at dawn; there was only an empty sea, and two days later Halifax. The morning she docked, they found ${player.name} in a dry bunk in the fo'c'sle, drowned. Nobody aboard can say which of the two of you walked down the gangway.`);
        },
      });
      list.push({
        id: "go-yourself", kind: "hold", enabled: true, label: "Step off the bow yourself", hint: "Go in his place",
        run(dt) {
          man.go = (man.go ?? 0) + dt;
          if (man.go < 2.5) return;
          end(state, "given", `You stepped off the bow. The water was warm. The Merrow made Halifax without another knock on her hull, and the harbour master counted twenty-two down the gangway, the ones you lost in the night among them, and one standing at the rail who would not come ashore yet. A week later a letter reached your mother, in your hand, posted in Halifax. It says you are well, and that you will be home soon.`);
        },
      });
    }
  }

  // The bank: read on the sounder, plotted on the chart, run for with everything she has
  if (near(player, CHART, 0.9) && !story.bankRun) {
    list.push({
      id: "plot-bank", kind: "hold", enabled: Boolean(story.bankFound),
      label: "Plot the bank and lay a course for it", hint: story.bankFound ? "Drive her onto it: the ship is lost, the crew saved" : "Read the echo sounder first",
      run(dt) {
        story.plot = (story.plot ?? 0) + dt;
        if (story.plot < 3) return;
        story.bankRun = { t: 0, said: 0 };
        log(state, "The bank is plotted: a hump of sea floor no chart has ever shown, eight miles ahead. Ring FULL AHEAD and hold her on course, and she will drive right up onto it. Nothing that big can follow her into that shallow water. Neither can she ever leave it.", 2);
      },
    });
  }

  // The boat
  const sinking = s.freeboard < 0.9;
  if (near(player, BOAT, 2.2) && (sinking || state.clock >= CALM_FROM)) {
    list.push({
      id: "abandon", kind: "hold", enabled: true, label: "Lower the boat and leave her", hint: "Abandon the Merrow",
      run(dt) {
        story.abandon = (story.abandon ?? 0) + dt;
        if (story.abandon < 5) return;
        end(state, "adrift", `You pulled away from the Merrow and watched her lights go into the fog, still burning, with nobody aboard to tend them. Three days in an open boat. A Norwegian collier picked you up off the Banks, and her mate counted you up the ladder: ${headcount(state)}.${headcount(state) === "twenty-three" ? " Every one of you soaked through, and one soaked more than the rest." : ""}`);
      },
    });
  }
  return list;
}

export function endingAlerts(state) {
  const story = state.story;
  const list = [];
  if (!story || !inCalm(state)) return list;
  const man = story.man;
  if (!man && state.clock < REVEAL_AT) list.push({ severity: 1, id: "wet-bunk", title: "A wet bunk · Crew Fo'c'sle", detail: "Wet all night, and nobody sleeps in it", fix: "Pull back the blanket", where: BUNK, guide: "bunk" });
  if (man?.state === "follow") list.push({ severity: 2, id: "man", title: "He follows you", detail: "Lead him to the bow, or burn him away with a lantern", fix: "Walk to the bow (Forecastle Head)", where: BOW, guide: "bunk" });
  if (man?.state === "wait") list.push({ severity: 3, id: "man", title: "He waits at the bow", detail: "Push him in, or go in his place", fix: "Choose at the bow", where: { x: man.x, y: man.y }, guide: "bunk" });
  const run = story.bankRun;
  if (run && !run.done) {
    const going = state.systems.telegraph === "full";
    list.push({ severity: 3, id: "bank", title: `Running for the bank · ${Math.max(0, Math.ceil(BANK_RUN - run.t))} s`, detail: going ? "Hold her on course" : `The telegraph stands at ${telegraphSetting(state.systems).label}`, fix: "FULL AHEAD, bow to the sea (Wheelhouse)", where: STATIONS.telegraph, guide: "bank", waiting: going });
  } else if (story.bankFound && !run) {
    list.push({ severity: 1, id: "bank", title: "A bank no chart shows", detail: "Shallow water: nothing that big can follow her there", fix: "Plot it on the chart table (Chart Room)", where: CHART, guide: "bank" });
  }
  return list;
}

// The echo sounder in the calm finds the bank
export function bankReading(state) {
  if (!inCalm(state) || state.clock >= NIGHT_END) return null;
  state.story.bankFound = true;
  return "The lamp flashes at forty fathoms, steady as a rock, and stays there: real sea floor, rising ahead of her. A bank, where the chart gives two thousand fathoms. Water that shallow is no place for anything the size of what follows her.";
}
