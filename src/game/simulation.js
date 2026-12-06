export const DAWN_AT = 600;
export const STAIRS_XS = [0.27, 0.72];
export const LEVEL_COUNT = 3;
export const MAX_PLACED_LANTERNS = 8;
export const MAX_ACTIVE_TASKS = 32;
export const TIMED_TASK_PERIOD = 2.4;
export const TIMED_TASK_WINDOW = [0.34, 0.54];

const SYSTEM_STATIONS = [
  { id: "helm", x: 0.63, y: 0 },
  { id: "ballast", x: 0.27, y: 2 },
];

const STORY_EVENTS = [
  { at: 45, text: "Rainwater pools against the left-side deck drain.", task: ["scuppers", "Clear the left deck drain", 0.19, "gear", 0], deadlineAfter: 75, failureEffect: "flood", interaction: "timed-taps" },
  { at: 55, text: "A pod of whales surfaces off the ship's left side. Their breath hangs in the cold air." },
  { at: 90, text: "A hard wind comes over the bow. The foredeck lashings begin to slip.", task: ["mast", "Secure the foredeck lashings", 0.13, "mast", 0], deadlineAfter: 28, failureEffect: "listing", interaction: "sequence" },
  { at: 90, text: "At the same time, a cargo cover tears loose on the main deck.", task: ["cargo-cover", "Choose what to do with the shifting cargo", 0.78, "gear", 1], choice: {
    prompt: "Cargo slides for the rail: lash it to keep supplies, or cut it loose to steady the ship and lose those stores?",
    markerText: "Cargo shifting · choose a response",
    options: [
      { buttonLabel: "1 · LASH", compactLabel: "1 · LASH", taskLabel: "Lash down the cargo", detail: "Keep supplies · 4 taps", required: 4, interaction: "sequence", resultText: "The lashings hold. The stores stay aboard.", outcome: {} },
      { buttonLabel: "2 · CUT", compactLabel: "2 · CUT", taskLabel: "Cut the load free", detail: "Lose supplies · steady ship", required: 1, interaction: "sequence", resultText: "The loose cargo goes overboard. The ship steadies; supplies are lost.", outcome: { suppliesDelta: -20, listingFactor: 0.55 } },
    ],
  } },
  { at: 125, text: "A steep wave hits from the right, lifting the bow before dropping it into the trough.", impact: { strength: 0.22, side: 1 } },
  { at: 190, text: "The last light leaves the western edge of the sky." },
  { at: 205, text: "A vast shape rolls beneath the keel. The whole ship jolts once.", impact: { strength: 0.35, side: -1 } },
  { at: 220, text: "A hatch bangs open below. Cold mist rolls across the main deck.", task: ["hatch", "Seal the hatch before the compartment floods", 0.84, "gear", 1], deadlineAfter: 25, failureEffect: "flood", interaction: "sequence" },
  { at: 250, text: "A second pressure wave slaps the hull; the deck tilts underfoot.", impact: { strength: 0.45, side: 1 } },
  { at: 270, text: "Something immense strikes the lower hull from beneath. The timbers groan.", task: ["hull", "Patch the lower hull", 0.86, "hull", 2], impact: { strength: 0.8, side: -1 } },
  { at: 315, text: "A passage lamp goes dark. The corridor beyond it disappears.", task: ["passage-lamp", "Relight the passage lamp", 0.25, "gear", 1], interaction: "sequence" },
  { at: 330, text: "A dark ridge passes under the stern and drags the ship sideways.", impact: { strength: 0.55, side: 1 } },
  { at: 350, text: "The lamps dim. The generator is running rough.", task: ["generator", "Choose which circuit gets power", 0.58, "generator", 2], deadlineAfter: 30, failureEffect: "blackout", choice: {
    prompt: "Only one circuit will hold: restore lights and risk rising water, or run the pump and stay in darkness?",
    markerText: "Generator fault · choose a circuit",
    options: [
      { buttonLabel: "1 · LIGHTS", compactLabel: "1 · LIGHTS", taskLabel: "Restore passage lights", detail: "See the ship · pump stops", required: 3, interaction: "sequence", resultText: "The passage lights return. The bilge pump falls silent.", outcome: { generatorActive: true, pumpActive: false } },
      { buttonLabel: "2 · PUMP", compactLabel: "2 · PUMP", taskLabel: "Prioritize the bilge pump", detail: "Keep water down · stay dark", required: 3, interaction: "sequence", resultText: "The pump keeps running. The decks stay dark.", outcome: { generatorActive: false, pumpActive: true } },
    ],
  } },
  { at: 390, text: "A watertight door shudders in its frame with no wind behind it.", task: ["watertight-door", "Choose how to handle the aft pressure", 0.72, "gear", 1], deadlineAfter: 32, failureEffect: "flood", choice: {
    prompt: "Pressure is crushing the aft door: dog it shut and keep the locker dry, or flood the locker to ease hull strain?",
    markerText: "Aft pressure rising · choose a response",
    options: [
      { buttonLabel: "1 · DOG DOOR", compactLabel: "1 · DOG", taskLabel: "Dog the watertight door", detail: "Keep locker dry · 4 taps", required: 4, interaction: "sequence", resultText: "The aft door holds. The locker stays dry.", outcome: {} },
      { buttonLabel: "2 · FLOOD", compactLabel: "2 · FLOOD", taskLabel: "Flood the aft locker", detail: "Take on water · ease strain", required: 1, interaction: "sequence", resultText: "Water fills the aft locker. Hull strain eases.", outcome: { waterDelta: 12, hullDamageDelta: -8, listingFactor: 0.6 } },
    ],
  } },
  { at: 420, text: "Water runs uphill across the bilge grating. The pump shudders to a stop.", task: ["pump", "Prime the bilge pump", 0.82, "pump", 2], deadlineAfter: 28, failureEffect: "flood", interaction: "sequence" },
  { at: 455, text: "The radio repeats the ship's name in a voice from much farther away." },
  { at: 465, text: "A shoulder of water hits the ship's right side. The hull plates ring.", task: ["starboard-seam", "Patch the right-side hull seam", 0.77, "hull", 2], impact: { strength: 0.9, side: 1 } },
  { at: 475, text: "The ship rolls against the wind. Far below, an old bell rings once." },
  { at: 495, text: "A pipe swells and begins spraying the lower passage.", task: ["pipe-spray", "Clamp the pipe before the passage floods", 0.42, "gear", 2], deadlineAfter: 32, failureEffect: "flood", interaction: "sequence" },
  { at: 515, text: "A pipe knocks from inside the hull, slow as a second heartbeat." },
  { at: 535, text: "The horizon pales. The wind has fallen away, but the water has not." },
  { at: 545, text: "A slow heave lifts the stern. The old wreckage below shifts with it.", impact: { strength: 0.55, side: -1 } },
  { at: 580, text: "The sea goes still. Light gathers under the ship. The bilge is flooding.", task: ["dawn-pump", "Hold the emergency pump", 0.82, "critical", 2], deadlineAfter: 22, failureEffect: "flood" },
  { at: 580, text: "The lower-hold hatch begins to lift against its dogs.", task: ["dawn-hatch", "Hold down the lower-hold hatch", 0.86, "gear", 2], deadlineAfter: 28, failureEffect: "flood", interaction: "sequence" },
  { at: 590, text: "The ship rises on a swell with no wind behind it. The machinery tears loose.", task: ["dawn-chain", "Secure the hanging engine chain", 0.60, "gear", 2], impact: { strength: 1, side: -1 }, deadlineAfter: 18, failureEffect: "listing", repairEffect: "hull", interaction: "sequence" },
  { at: 600, text: "The water opens. An immense lid shifts beneath the ship; one ancient eye catches the dawn." },
];

const STORY_TASK_IDS = new Set(STORY_EVENTS.filter((event) => event.task).map((event) => event.task[0]));

export function createGame(playerId = "player-1") {
  return {
    version: 3,
    elapsed: 0,
    eventIndex: 0,
    stage: getPhase(0),
    water: 0,
    hullDamage: 0,
    supplies: 100,
    fuel: 100,
    courseMode: "ride-swell",
    ballastTrim: 0,
    generatorActive: true,
    listing: 0,
    impactAt: -1000,
    impactStrength: 0,
    impactSide: 0,
    pumpActive: true,
    lanterns: [],
    players: [{ id: playerId, x: 0.48, y: 0, lantern: true, target: null, climbLock: 0, interactHeld: false }],
    tasks: [],
    log: ["18:20 — The evening watch begins. The sea is calm."],
    climax: false,
    savedAt: null,
  };
}

export function migrateSavedGame(saved) {
  if (saved?.version === 1 && Array.isArray(saved.players) && Array.isArray(saved.tasks)) {
    saved.version = 2;
    saved.pumpActive = !saved.tasks.some((task) => task.id === "pump" || task.id === "dawn-pump");
    saved.lanterns = [];
    for (const player of saved.players) {
      player.y = Number.isFinite(player.y) && player.y >= 0.5 ? 2 : 0;
      player.target = null;
      player.climbLock = 0;
    }
    for (const task of saved.tasks) {
      const oldLevel = Number.isFinite(task.y) ? task.y : task.kind === "mast" || task.kind === "inspect" ? 0 : 1;
      task.y = oldLevel >= 0.5 ? 2 : 0;
    }
  }
  if ([2, 3].includes(saved?.version) && Array.isArray(saved.players)) {
    if (typeof saved.pumpActive !== "boolean") {
      saved.pumpActive = !(Array.isArray(saved.tasks) && saved.tasks.some((task) => task.id === "pump" || task.id === "dawn-pump"));
    }
    if (!Number.isFinite(saved.hullDamage)) saved.hullDamage = 0;
    if (!Number.isFinite(saved.supplies)) saved.supplies = 100;
    if (!Number.isFinite(saved.fuel)) saved.fuel = 100;
    if (!["bow-on", "ride-swell"].includes(saved.courseMode)) saved.courseMode = "ride-swell";
    if (!Number.isFinite(saved.ballastTrim)) saved.ballastTrim = 0;
    saved.ballastTrim = clamp(saved.ballastTrim, -0.6, 0.6);
    if (typeof saved.generatorActive !== "boolean") saved.generatorActive = true;
    if (!Number.isFinite(saved.listing)) saved.listing = 0;
    if (!Number.isFinite(saved.impactAt)) saved.impactAt = -1000;
    if (!Number.isFinite(saved.impactStrength)) saved.impactStrength = 0;
    if (!Number.isFinite(saved.impactSide)) saved.impactSide = 0;
    for (const player of saved.players) {
      if (player.target === undefined) player.target = null;
      player.climbLock = 0;
      player.interactHeld = false;
    }
    if (!Array.isArray(saved.lanterns)) saved.lanterns = [];
    saved.lanterns = saved.lanterns.filter((lantern) =>
      Number.isFinite(lantern.x) && lantern.x >= 0.08 && lantern.x <= 0.92 &&
      Number.isInteger(lantern.y) && lantern.y >= 0 && lantern.y < LEVEL_COUNT).slice(0, MAX_PLACED_LANTERNS);
    saved.tasks = (Array.isArray(saved.tasks) ? saved.tasks : []).filter((task) => {
      const sourceId = task.coOpFor ?? task.id?.replace(/-second-station$/, "");
      return STORY_TASK_IDS.has(sourceId);
    }).slice(0, MAX_ACTIVE_TASKS);
    saved.eventIndex = STORY_EVENTS.filter((event) => event.at <= saved.elapsed).length;
    saved.version = 3;
  }
  return saved;
}

export function addPlayer(state, playerId) {
  if (!playerId || state.players.some((player) => player.id === playerId)) return state;
  if (state.players.length >= 2) return state;
  state.players.push({ id: playerId, x: state.players.length === 1 ? 0.69 : 0.48, y: 0, lantern: true, target: null, climbLock: 0, interactHeld: false });
  for (const task of state.tasks) {
    if (!task.coOpFor) addCoOpTask(state, task);
  }
  addLog(state, "Another watchkeeper comes aboard. Major incidents now need both of you.");
  return state;
}

export function getPhase(elapsed) {
  if (elapsed < 150) return "Evening watch";
  if (elapsed < 250) return "Last light";
  if (elapsed < 535) return "Night watch";
  if (elapsed < DAWN_AT) return "First light";
  return "The opening";
}

export function formatShipTime(elapsed) {
  const minutesAfterStart = Math.floor(Math.max(0, elapsed) * (700 / DAWN_AT));
  const totalMinutes = (18 * 60 + 20 + minutesAfterStart) % (24 * 60);
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

export function getNearestTask(state, player) {
  return state.tasks
    .filter((task) => Math.abs(task.x - player.x) <= 0.14 && Math.abs((task.y ?? 0) - player.y) <= 0.18)
    .sort((a, b) => Number(b.kind === "critical") - Number(a.kind === "critical") ||
      Math.hypot(a.x - player.x, (a.y ?? 0) - player.y) - Math.hypot(b.x - player.x, (b.y ?? 0) - player.y))[0] ?? null;
}

export function getNearbyLantern(state, player) {
  const deck = Math.round(player.y);
  if (Math.abs(player.y - deck) > 0.015) return null;
  return state.lanterns
    .map((lantern, index) => ({ lantern, index }))
    .filter(({ lantern }) => lantern.y === deck && Math.abs(lantern.x - player.x) <= 0.14)
    .sort((a, b) => Math.abs(a.lantern.x - player.x) - Math.abs(b.lantern.x - player.x))[0] ?? null;
}

export function getNearbyStation(state, player) {
  const deck = Math.round(player.y);
  if (Math.abs(player.y - deck) > 0.015) return null;
  return SYSTEM_STATIONS.find((station) => station.y === deck && Math.abs(station.x - player.x) <= 0.1) ?? null;
}

export function getEffectiveListing(state) {
  return clamp((state.listing ?? 0) + (state.ballastTrim ?? 0), -1, 1);
}

export function getNextImpactForecast(state) {
  const firstEvent = Number.isInteger(state.eventIndex) ? Math.max(0, state.eventIndex) : 0;
  for (let index = firstEvent; index < STORY_EVENTS.length; index += 1) {
    const event = STORY_EVENTS[index];
    if (event.impact) {
      return {
        seconds: Math.max(0, event.at - state.elapsed),
        side: event.impact.side,
        strength: event.impact.strength,
      };
    }
  }
  return null;
}

export function getPrimaryTask(state, playerId) {
  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  const personalTasks = state.players.length > 1 && playerIndex >= 0
    ? state.tasks.filter((task) => Boolean(task.coOpFor) === (playerIndex === 1))
    : state.tasks;
  const tasks = personalTasks.length > 0 ? personalTasks : state.tasks;
  return [...tasks].sort((a, b) => Number(b.kind === "critical") - Number(a.kind === "critical"))[0] ?? null;
}

export function isTimedTaskWindowOpen(elapsed) {
  const phase = ((elapsed % TIMED_TASK_PERIOD) + TIMED_TASK_PERIOD) % TIMED_TASK_PERIOD / TIMED_TASK_PERIOD;
  return phase >= TIMED_TASK_WINDOW[0] && phase <= TIMED_TASK_WINDOW[1];
}

export function stepGame(state, deltaSeconds, inputs = {}) {
  const dt = Math.min(Math.max(deltaSeconds, 0), 0.1);
  if (dt === 0) return state;
  if (!Number.isFinite(state.supplies)) state.supplies = 100;
  if (!Number.isFinite(state.fuel)) state.fuel = 100;
  if (!["bow-on", "ride-swell"].includes(state.courseMode)) state.courseMode = "ride-swell";
  if (!Number.isFinite(state.ballastTrim)) state.ballastTrim = 0;

  state.elapsed += dt;
  state.stage = getPhase(state.elapsed);
  state.fuel = clamp(state.fuel - dt * (state.courseMode === "bow-on" ? 0.07 : 0.015), 0, 100);

  if (state.players.length > 1) {
    for (const task of [...state.tasks]) {
      if (!task.coOpFor) addCoOpTask(state, task);
    }
  }

  while (state.eventIndex < STORY_EVENTS.length && STORY_EVENTS[state.eventIndex].at <= state.elapsed) {
    const storyEvent = STORY_EVENTS[state.eventIndex++];
    addLog(state, storyEvent.text);
    if (storyEvent.impact) {
      const impact = storyEvent.impact;
      const bowOn = state.courseMode === "bow-on";
      const fuelCost = impact.strength * (bowOn ? 8 : 1.2);
      const protection = bowOn ? clamp(state.fuel / Math.max(fuelCost, 0.01), 0, 1) : 0;
      const hullMultiplier = protection > 0 ? 1 - protection * 0.45 : 1.25;
      const waterMultiplier = protection > 0 ? 1 - protection * 0.35 : 1.15;
      const heelMultiplier = protection > 0 ? 1 - protection * 0.65 : 1.4;
      state.impactAt = state.elapsed;
      state.impactStrength = impact.strength;
      state.impactSide = impact.side;
      state.hullDamage = clamp(state.hullDamage + impact.strength * 11 * hullMultiplier, 0, 100);
      state.listing = clamp(state.listing + impact.side * impact.strength * 0.2 * heelMultiplier, -1, 1);
      state.water = clamp(state.water + impact.strength * 6 * waterMultiplier, 0, 100);
      state.fuel = clamp(state.fuel - fuelCost, 0, 100);
      addLog(state, bowOn && protection > 0
        ? `You face the wave head-on; fuel reserve falls to ${Math.round(state.fuel)}%.`
        : "The wave hits from the side. Fuel is saved, but the ship takes a harder hit and tilts more.");
    }
    if (storyEvent.task) {
      const [id, label, x, kind, y] = storyEvent.task;
      if (id === "pump" || id === "dawn-pump") state.pumpActive = false;
      if (!state.tasks.some((task) => task.id === id)) {
        const task = {
          id,
          label,
          x,
          y,
          kind,
          progress: 0,
          required: storyEvent.interaction ? 3 : kind === "critical" ? 2.4 : 1.8,
          interaction: storyEvent.interaction ?? "hold",
          ...(storyEvent.choice ? { choice: cloneTaskChoice(storyEvent.choice) } : {}),
        };
        if (storyEvent.deadlineAfter) task.deadline = storyEvent.at + storyEvent.deadlineAfter;
        if (storyEvent.failureEffect) task.failureEffect = storyEvent.failureEffect;
        if (storyEvent.repairEffect) task.repairEffect = storyEvent.repairEffect;
        state.tasks.push(task);
        if (state.players.length > 1) addCoOpTask(state, task);
      }
    }
    if (storyEvent.at === DAWN_AT) state.climax = true;
  }

  resolveTaskDeadlines(state);
  const hullLeak = countTaskSources(state, "hull");
  const criticalLeak = countTaskSources(state, "critical");
  const waterRate = hullLeak * 0.12 + criticalLeak * 1.2 + (state.pumpActive ? -0.65 : 0.06);
  state.water = clamp(state.water + dt * waterRate, 0, 100);

  for (const player of state.players) {
    const input = inputs[player.id] ?? {};
    const interactPressed = Boolean(input.interact) && !player.interactHeld;
    if (![0, -1, 1].includes(player.climbLock)) player.climbLock = 0;
    if (input.moveTo && Number.isFinite(input.moveTo.x) && Number.isFinite(input.moveTo.y)) {
      player.target = {
        x: clamp(input.moveTo.x, 0.08, 0.92),
        y: clamp(Math.round(input.moveTo.y), 0, LEVEL_COUNT - 1),
        stairX: nearestStair(player.x),
      };
      input.moveTo = null;
    }

    const onDeck = Math.abs(player.y - Math.round(player.y)) <= 0.015;
    if ((input.left || input.right) && onDeck && player.target && player.target.y === Math.round(player.y)) {
      player.target = null;
    }

    const stairDirection = input.down ? 1 : input.up ? -1 : 0;
    if (stairDirection === 0) {
      player.climbLock = 0;
    } else if (player.climbLock === 0) {
      player.climbLock = stairDirection;
      if (!player.target && onDeck) {
        const currentDeck = Math.round(player.y);
        const destinationDeck = clamp(currentDeck + stairDirection, 0, LEVEL_COUNT - 1);
        if (destinationDeck !== currentDeck) {
          player.target = { x: player.x, y: destinationDeck, stairX: nearestStair(player.x) };
        }
      }
    }

    if (!player.target && !onDeck) {
      player.target = { x: player.x, y: Math.round(player.y), stairX: nearestStair(player.x) };
    }

    if (player.target) {
      moveTowardDestination(player, dt, getEffectiveListing(state));
    } else if (Math.abs(player.y - Math.round(player.y)) <= 0.001) {
      const speed = 0.32 * Math.max(0.55, 1 - Math.abs(getEffectiveListing(state)) * 0.3);
      if (input.left) player.x -= speed * dt;
      if (input.right) player.x += speed * dt;
      player.x = clamp(player.x, 0.08, 0.92);
    }

    if (input.toggleLantern) {
      player.lantern = !player.lantern;
      input.toggleLantern = false;
    }
    if (input.placeLantern) {
      input.placeLantern = false;
      const deck = Math.round(player.y);
      const onDeck = Math.abs(player.y - deck) <= 0.015;
      const duplicate = state.lanterns.some((lantern) => lantern.y === deck && Math.abs(lantern.x - player.x) < 0.12);
      if (onDeck && !duplicate && state.lanterns.length < MAX_PLACED_LANTERNS) {
        state.lanterns.push({ x: player.x, y: deck });
      }
    }
    if (input.removeLantern) {
      input.removeLantern = false;
      const nearbyLantern = getNearbyLantern(state, player);
      if (nearbyLantern) state.lanterns.splice(nearbyLantern.index, 1);
    }
    if (input.chooseOption === 0 || input.chooseOption === 1) {
      const task = getNearestTask(state, player);
      if (task?.choice && !Number.isInteger(task.selectedChoice)) {
        selectTaskOption(state, task, input.chooseOption);
      } else if (!task) {
        applyStationOption(state, getNearbyStation(state, player), input.chooseOption);
      }
      input.chooseOption = null;
    }
    if (input.interact) {
      const task = getNearestTask(state, player);
      const awaitingChoice = task?.choice && !Number.isInteger(task.selectedChoice);
      if (!awaitingChoice && task?.interaction === "sequence" && interactPressed) {
        task.progress = Math.min(task.required, task.progress + 1);
      } else if (!awaitingChoice && task?.interaction === "timed-taps" && interactPressed) {
        if (isTimedTaskWindowOpen(state.elapsed)) {
          task.progress = Math.min(task.required, task.progress + 1);
        } else {
          task.progress = 0;
          task.lastMissAt = state.elapsed;
        }
      } else if (!awaitingChoice && task && task.interaction !== "sequence" && task.interaction !== "timed-taps") {
        task.progress = Math.min(task.required, task.progress + dt);
      }
    }
    player.interactHeld = Boolean(input.interact);
  }

  const completed = state.tasks.filter((task) => task.progress >= task.required);
  if (completed.length > 0) {
    for (const task of completed) {
      const appliedChoice = task.choice && Number.isInteger(task.selectedChoice)
        ? applyTaskChoiceOutcome(state, task)
        : false;
      state.tasks = state.tasks.filter((active) => active.id !== task.id);
      const choiceMessage = appliedChoice ? task.choice?.options?.[task.selectedChoice]?.resultText : null;
      const message = choiceMessage ?? (task.id === "passage-lamp"
          ? "The passage lamp flickers back to life."
        : task.id === "dawn-pump"
          ? "The pump catches. The water begins to fall."
          : `${task.label} — secure.`);
      if (task.id === "pump" || task.id === "dawn-pump") state.pumpActive = true;
      if (task.id === "generator" && !task.missedDeadline && !task.choice) state.generatorActive = true;
      if (task.kind === "hull" || task.repairEffect === "hull") {
        const repairStrength = state.supplies < 60 ? 8 : 12;
        state.hullDamage = Math.max(0, state.hullDamage - repairStrength);
        state.water = Math.max(0, state.water - repairStrength / 2);
        state.listing *= 0.7;
      }
      if (task.id === "passage-lamp" && state.lanterns.length < MAX_PLACED_LANTERNS &&
        !state.lanterns.some((lantern) => lantern.y === task.y && Math.abs(lantern.x - task.x) < 0.12)) {
        state.lanterns.push({ x: task.x, y: task.y });
      }
      addLog(state, message);
      if (task.missedDeadline) recoverTaskFailure(state, task);
    }
  }

  return state;
}

function addCoOpTask(state, task) {
  const coOpId = `${task.id}-second-station`;
  if (state.tasks.some((active) => active.id === coOpId || active.coOpFor === task.id)) return;
  state.tasks.push({
    ...task,
    id: coOpId,
    label: `Second station: ${task.label}`,
    ...(task.choice ? { choice: cloneTaskChoice(task.choice) } : {}),
    x: 1 - task.x,
    progress: 0,
    coOpFor: task.id,
  });
}

function cloneTaskChoice(choice) {
  return {
    prompt: choice.prompt,
    markerText: choice.markerText,
    options: choice.options.map((option) => ({
      ...option,
      outcome: { ...option.outcome },
    })),
  };
}

function selectTaskOption(state, task, optionIndex) {
  if (!task?.choice || Number.isInteger(task.selectedChoice)) return;
  const option = task.choice.options[optionIndex];
  if (!option) return;

  const sourceId = task.coOpFor ?? task.id;
  const sourceTasks = state.tasks.filter((active) => (active.coOpFor ?? active.id) === sourceId);
  const missedDeadline = sourceTasks.some((active) => active.missedDeadline);
  for (const active of sourceTasks) {
    active.selectedChoice = optionIndex;
    active.label = missedDeadline ? `Emergency: ${option.taskLabel}` : option.taskLabel;
    active.required = option.required + (missedDeadline ? 2.4 : 0);
    active.interaction = missedDeadline ? "hold" : option.interaction;
    active.progress = 0;
  }
}

function applyStationOption(state, station, optionIndex) {
  if (!station || (optionIndex !== 0 && optionIndex !== 1)) return;

  if (station.id === "helm") {
    const courseMode = optionIndex === 0 ? "bow-on" : "ride-swell";
    if (state.courseMode === courseMode) return;
    state.courseMode = courseMode;
    addLog(state, courseMode === "bow-on"
      ? "Course changed: bow-on. Fuel use rises; upcoming swells hit the hull and bilge less hard."
      : "Course changed: ride the swell. Fuel use falls; upcoming swells roll the ship harder.");
    return;
  }

  const previousLean = getEffectiveListing(state);
  const ballastTrim = clamp(state.ballastTrim + (optionIndex === 0 ? -0.2 : 0.2), -0.6, 0.6);
  if (ballastTrim === state.ballastTrim) return;
  state.ballastTrim = ballastTrim;
  const newLean = getEffectiveListing(state);
  const direction = optionIndex === 0 ? "left" : "right";
  const result = Math.abs(newLean) < 0.01
    ? "The ship is level."
    : Math.abs(newLean) < Math.abs(previousLean)
      ? `The ship's ${previousLean > 0 ? "right" : "left"} lean is smaller.`
      : `The ship now leans ${newLean > 0 ? "right" : "left"}.`;
  const forecast = getNextImpactForecast(state);
  const bracesForWave = forecast && Math.abs(newLean) >= 0.01 && Math.sign(newLean) !== Math.sign(forecast.side);
  const waveNote = bracesForWave
    ? ` This braces against the next wave pushing ${forecast.side > 0 ? "right" : "left"}.`
    : "";
  addLog(state, `Moved weight ${direction}. ${result}${waveNote}`);
}

function applyTaskChoiceOutcome(state, task) {
  const sourceId = task.coOpFor ?? task.id;
  const sourceTasks = state.tasks.filter((active) => (active.coOpFor ?? active.id) === sourceId);
  if (sourceTasks.some((active) => active.choiceOutcomeApplied)) return false;
  for (const active of sourceTasks) active.choiceOutcomeApplied = true;

  const outcome = task.choice.options[task.selectedChoice]?.outcome;
  if (!outcome) return false;
  if (Number.isFinite(outcome.suppliesDelta)) state.supplies = clamp(state.supplies + outcome.suppliesDelta, 0, 100);
  if (Number.isFinite(outcome.waterDelta)) state.water = clamp(state.water + outcome.waterDelta, 0, 100);
  if (Number.isFinite(outcome.hullDamageDelta)) state.hullDamage = clamp(state.hullDamage + outcome.hullDamageDelta, 0, 100);
  if (Number.isFinite(outcome.listingDelta)) state.listing = clamp(state.listing + outcome.listingDelta, -1, 1);
  if (Number.isFinite(outcome.listingFactor)) state.listing *= outcome.listingFactor;
  if (typeof outcome.generatorActive === "boolean") state.generatorActive = outcome.generatorActive;
  if (typeof outcome.pumpActive === "boolean") state.pumpActive = outcome.pumpActive;
  return true;
}

function countTaskSources(state, kind) {
  return new Set(state.tasks
    .filter((task) => task.kind === kind)
    .map((task) => task.coOpFor ?? task.id)).size;
}

function resolveTaskDeadlines(state) {
  const expiredSources = new Set(state.tasks
    .filter((task) => Number.isFinite(task.deadline) && task.deadline <= state.elapsed && !task.missedDeadline)
    .map((task) => task.coOpFor ?? task.id));

  for (const sourceId of expiredSources) {
    const sourceTasks = state.tasks.filter((task) => (task.coOpFor ?? task.id) === sourceId);
    const effect = sourceTasks.find((task) => task.failureEffect)?.failureEffect;
    for (const task of sourceTasks) {
      task.missedDeadline = true;
      task.deadline = null;
      if (task.choice && !Number.isInteger(task.selectedChoice)) {
        task.required = 1.8;
      } else if (task.interaction === "sequence") {
        task.required += 2;
      } else if (task.interaction === "timed-taps") {
        task.required += 1;
        task.interaction = "sequence";
      } else {
        task.required += 2.4;
        task.interaction = "hold";
      }
      task.label = `Emergency: ${task.label}`;
      if (effect === "flood" && task.kind !== "critical") task.kind = "hull";
    }

    if (effect === "flood") {
      state.water = clamp(state.water + 14, 0, 100);
      state.hullDamage = clamp(state.hullDamage + 5, 0, 100);
      addLog(state, "A compartment floods. Water is rising fast!");
    } else if (effect === "blackout") {
      state.generatorActive = false;
      addLog(state, "The generator fails. The ship's corridor lights go out.");
    } else if (effect === "listing") {
      const side = sourceTasks[0]?.x < 0.5 ? -1 : 1;
      state.listing = clamp(state.listing + side * 0.4, -1, 1);
      addLog(state, "The ship takes a hard list as the load pulls loose.");
    }
  }
}

function recoverTaskFailure(state, task) {
  const sourceId = task.coOpFor ?? task.id;
  if (state.tasks.some((active) => (active.coOpFor ?? active.id) === sourceId && active.missedDeadline)) return;
  if (task.failureEffect === "blackout" && !(task.choice && Number.isInteger(task.selectedChoice))) state.generatorActive = true;
  if (task.failureEffect === "listing") state.listing *= 0.55;
  if (task.failureEffect === "flood") state.hullDamage = Math.max(0, state.hullDamage - 8);
}

function addLog(state, message) {
  state.log.push(message);
  if (state.log.length > 6) state.log.shift();
}

export function objectiveText(state, playerId) {
  if (state.tasks.length === 0) {
    if (state.climax) return "Stay with the ship. The water is still.";
    if (state.elapsed >= 250) return "Keep a light close. Listen for changes.";
    return "The sea is calm for now.";
  }
  const task = getPrimaryTask(state, playerId);
  const deck = ["Top deck", "Main deck", "Lower hold"][task.y] ?? "On deck";
  if (task.choice && !Number.isInteger(task.selectedChoice)) return `${task.choice.prompt} · Choose 1 or 2`;
  const deadline = Number.isFinite(task.deadline) ? ` · ${Math.max(0, Math.ceil(task.deadline - state.elapsed))}s left` : "";
  return `${task.label} · ${deck} · ${Math.round((task.progress / task.required) * 100)}%${deadline}`;
}

function moveTowardDestination(player, dt, listing) {
  const target = player.target;
  const speed = 0.32 * Math.max(0.55, 1 - Math.abs(listing) * 0.3) * dt;
  if (Math.abs(player.y - target.y) > 0.015) {
    if (Math.abs(player.x - target.stairX) > 0.015) {
      player.x = moveTowards(player.x, target.stairX, speed);
    } else {
      player.y = moveTowards(player.y, target.y, 0.95 * dt);
    }
    return;
  }

  player.y = target.y;
  player.x = moveTowards(player.x, target.x, speed);
  if (Math.abs(player.x - target.x) < 0.015) {
    player.x = target.x;
    player.target = null;
  }
}

function nearestStair(x) {
  return STAIRS_XS.reduce((nearest, stairX) =>
    Math.abs(stairX - x) < Math.abs(nearest - x) ? stairX : nearest,
  STAIRS_XS[0]);
}

function moveTowards(current, target, distance) {
  if (Math.abs(target - current) <= distance) return target;
  return current + Math.sign(target - current) * distance;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
