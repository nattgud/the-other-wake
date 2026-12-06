import {
  getNearbyLantern,
  getNearbyStation,
  getNextImpactForecast,
  getEffectiveListing,
  getNearestTask,
  isTimedTaskWindowOpen,
  objectiveText,
  STAIRS_XS,
  TIMED_TASK_PERIOD,
  TIMED_TASK_WINDOW,
} from "./simulation.js";

const WIDTH = 1000;
const HEIGHT = 600;
const SHIP_LEFT = 42;
const SHIP_WIDTH = 916;
const LEVEL_Y = [276, 366, 455];
const TASK_Y = [294, 380, 469];
const CAMERA_ZOOM = 1.8;
const DAWN_AT = 600;

const shipX = (x) => SHIP_LEFT + x * SHIP_WIDTH;
let darknessSurface;

function sideLabel(side) {
  return side < 0 ? "LEFT" : "RIGHT";
}

function formatForecastTime(seconds) {
  const wholeSeconds = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function severityLabel(strength) {
  return strength < 0.3 ? "LIGHT" : strength < 0.65 ? "MODERATE" : "HEAVY";
}

function getStationOptions(state, station, forecast) {
  if (station.id === "helm") {
    const bowOn = state.courseMode === "bow-on";
    const hasFuel = (state.fuel ?? 100) > 0;
    return [
      {
        buttonLabel: bowOn ? "1 · FACE WAVES ✓" : "1 · FACE WAVES",
        compactLabel: bowOn ? "1 · FACE ✓" : "1 · FACE",
        detail: hasFuel ? "0.07 fuel/s · less hull/water/tilt damage" : "NO FUEL · no impact protection",
        disabled: bowOn || !hasFuel,
      },
      {
        buttonLabel: !bowOn ? "2 · RIDE WAVES ✓" : "2 · RIDE WAVES",
        compactLabel: !bowOn ? "2 · RIDE ✓" : "2 · RIDE",
        detail: "0.015/s · more hull/water/tilt damage",
        disabled: !bowOn,
      },
    ];
  }

  const trim = state.ballastTrim ?? 0;
  const effective = getEffectiveListing(state);
  const noAdjustmentNeeded = Math.abs(effective) < 0.01 && !forecast;
  const leftDetail = getBallastMoveDetail(state, forecast, -1, effective);
  const rightDetail = getBallastMoveDetail(state, forecast, 1, effective);
  return [
    { buttonLabel: "1 · MOVE WEIGHT LEFT", compactLabel: "1 · LEFT", detail: leftDetail, disabled: trim <= -0.6 || noAdjustmentNeeded },
    { buttonLabel: "2 · MOVE WEIGHT RIGHT", compactLabel: "2 · RIGHT", detail: rightDetail, disabled: trim >= 0.6 || noAdjustmentNeeded },
  ];
}

function getBallastMoveDetail(state, forecast, direction, effective) {
  if (Math.abs(effective) < 0.01 && !forecast) return "The ship is level · no adjustment needed";
  const trim = state.ballastTrim ?? 0;
  const nextTrim = Math.max(-0.6, Math.min(0.6, trim + direction * 0.2));
  const nextLean = Math.max(-1, Math.min(1, (state.listing ?? 0) + nextTrim));
  const side = sideLabel(direction).toLowerCase();
  if (Math.abs(nextLean) < 0.01) return "Brings the ship level";
  if (forecast && Math.sign(nextLean) === -Math.sign(forecast.side)) {
    return `Tilts ${side} now · braces for a ${sideLabel(forecast.side).toLowerCase()} wave`;
  }
  if (Math.abs(nextLean) < Math.abs(effective) - 0.01) {
    return `Reduces the ship's ${sideLabel(effective).toLowerCase()} lean`;
  }
  if (Math.abs(nextLean) > Math.abs(effective) + 0.01) {
    return `Tilts the ship ${side}`;
  }
  return `Moves weight ${side}`;
}

function getStationPrompt(state, station, forecast) {
  const forecastText = forecast
    ? `Next ${severityLabel(forecast.strength).toLowerCase()} wave pushes ${sideLabel(forecast.side).toLowerCase()} in ${formatForecastTime(forecast.seconds)}.`
    : "No major swell is forecast.";
  if (station.id === "helm") {
    if ((state.fuel ?? 100) <= 0) return `NO FUEL: facing waves cannot reduce impact damage. Ride them to stop spending reserve. ${forecastText}`;
    return `FACE WAVES: hull damage -45%, incoming water -35%, ship tilt -65% (uses fuel). RIDE WAVES: hull +25%, water +15%, tilt +40% (lower fuel use). ${forecastText}`;
  }
  const effective = getEffectiveListing(state);
  const direction = sideLabel(effective).toLowerCase();
  const lean = Math.abs(effective) < 0.05
    ? "The ship is level."
    : `The ship leans ${Math.abs(effective) < 0.25 ? "slightly" : Math.abs(effective) < 0.55 ? "noticeably" : "heavily"} ${direction}.`;
  const advice = Math.abs(effective) >= 0.05
    ? `Move weight ${effective > 0 ? "left" : "right"} to bring it level.`
    : forecast
      ? `Move weight ${forecast.side > 0 ? "left" : "right"} to brace for it; the ship will lean ${forecast.side > 0 ? "left" : "right"} until the wave arrives.`
      : "Move weight only when you need to correct a lean.";
  return `${lean} ${advice} Each press moves a little weight. ${forecastText}`;
}

export function getCameraTransform(state, playerId) {
  const player = state?.players?.find((entry) => entry.id === playerId) ?? state?.players?.[0];
  if (!player) return { x: WIDTH / 2, y: HEIGHT / 2, zoom: CAMERA_ZOOM };
  const reveal = state.climax ? Math.min(1, Math.max(0, (state.elapsed - DAWN_AT) / 4)) : 0;
  return {
    x: playerWorldX(player) + (WIDTH / 2 - playerWorldX(player)) * reveal,
    y: playerWorldY(player.y) + (HEIGHT / 2 - playerWorldY(player.y)) * reveal,
    zoom: CAMERA_ZOOM + (0.92 - CAMERA_ZOOM) * reveal,
  };
}

export function getShipTargetAtPointer(canvas, event, state, playerId) {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;

  const layout = getCanvasLayout(bounds.width, bounds.height);
  const screenX = (event.clientX - bounds.left - layout.scene.x) / layout.scene.scale;
  const screenY = (event.clientY - bounds.top - layout.scene.y) / layout.scene.scale;
  if (screenX < 0 || screenX > WIDTH || screenY < 0 || screenY > HEIGHT) return null;

  const camera = getCameraTransform(state, playerId);
  const worldX = (screenX - WIDTH / 2) / camera.zoom + camera.x;
  const worldY = (screenY - HEIGHT / 2) / camera.zoom + camera.y;
  if (worldX < SHIP_LEFT || worldX > SHIP_LEFT + SHIP_WIDTH || worldY < 250 || worldY > 500) return null;

  const level = TASK_Y.reduce((nearest, y, index) =>
    Math.abs(worldY - y) < Math.abs(worldY - TASK_Y[nearest]) ? index : nearest, 0);
  return { x: (worldX - SHIP_LEFT) / SHIP_WIDTH, y: level };
}

export function getCanvasLayout(width, height) {
  const compact = height < 520;
  const narrow = width < 720 || compact;
  const margin = narrow ? 14 : 24;
  const headerHeight = narrow ? 52 : 62;
  const footerHeight = compact ? 114 : narrow ? 164 : 112;
  const availableHeight = Math.max(1, height - headerHeight - footerHeight);
  const scale = Math.min((width - margin * 2) / WIDTH, availableHeight / HEIGHT);
  const sceneWidth = WIDTH * scale;
  const sceneHeight = HEIGHT * scale;
  const scene = {
    x: (width - sceneWidth) / 2,
    y: headerHeight + (availableHeight - sceneHeight) / 2,
    width: sceneWidth,
    height: sceneHeight,
    scale,
  };
  const footerY = height - footerHeight;
  const coop = { x: width - margin - (narrow ? 142 : 190), y: 9, width: narrow ? 142 : 190, height: 34 };
  const startCard = {
    x: (width - Math.min(440, width - 32)) / 2,
    y: (height - (narrow ? 300 : 310)) / 2,
    width: Math.min(440, width - 32),
    height: narrow ? 300 : 310,
  };
  const start = { x: startCard.x + 24, y: startCard.y + startCard.height - 66, width: startCard.width - 48, height: 42 };
  const resume = { x: startCard.x + 24, y: startCard.y + startCard.height - 24, width: startCard.width - 48, height: 22 };
  let footer;

  if (compact) {
    const gap = 6;
    const buttonY = footerY + 74;
    const contentWidth = width - margin * 2 - gap * 2;
    footer = {
      y: footerY,
      objective: { x: margin, y: footerY + 39, width: Math.max(40, width - margin * 2), height: 28 },
      interact: { x: margin, y: buttonY, width: contentWidth * 0.4, height: 34 },
      lantern: { x: margin + contentWidth * 0.4 + gap, y: buttonY, width: (contentWidth * 0.6 - gap * 2) / 3, height: 34 },
      place: { x: margin + contentWidth * 0.4 + gap + (contentWidth * 0.6 - gap * 2) / 3 + gap, y: buttonY, width: (contentWidth * 0.6 - gap * 2) / 3, height: 34 },
      save: { x: margin + contentWidth * 0.4 + gap + 2 * ((contentWidth * 0.6 - gap * 2) / 3 + gap), y: buttonY, width: (contentWidth * 0.6 - gap * 2) / 3, height: 34 },
    };
  } else if (narrow) {
    const gap = 6;
    const buttonY = footerY + 108;
    const contentWidth = width - margin * 2 - gap * 2;
    footer = {
      y: footerY,
      objective: { x: margin, y: footerY + 39, width: Math.max(40, width - margin * 2), height: 55 },
      interact: { x: margin, y: buttonY, width: contentWidth * 0.4, height: 44 },
      lantern: { x: margin + contentWidth * 0.4 + gap, y: buttonY, width: (contentWidth * 0.6 - gap * 2) / 3, height: 44 },
      place: { x: margin + contentWidth * 0.4 + gap + (contentWidth * 0.6 - gap * 2) / 3 + gap, y: buttonY, width: (contentWidth * 0.6 - gap * 2) / 3, height: 44 },
      save: { x: margin + contentWidth * 0.4 + gap + 2 * ((contentWidth * 0.6 - gap * 2) / 3 + gap), y: buttonY, width: (contentWidth * 0.6 - gap * 2) / 3, height: 44 },
    };
  } else {
    footer = {
      y: footerY,
      objective: { x: margin + 148, y: footerY + 16, width: Math.max(60, width - margin * 2 - 148), height: 34 },
      interact: { x: width - margin - 458, y: footerY + 61, width: 142, height: 40 },
      lantern: { x: width - margin - 306, y: footerY + 61, width: 90, height: 40 },
      place: { x: width - margin - 210, y: footerY + 61, width: 92, height: 40 },
      save: { x: width - margin - 108, y: footerY + 61, width: 108, height: 40 },
    };
  }

  const modal = {
    x: (width - Math.min(460, width - 28)) / 2,
    y: (height - Math.min(330, height - 24)) / 2,
    width: Math.min(460, width - 28),
    height: Math.min(330, height - 24),
  };
  const modalControls = {
    close: { x: modal.x + modal.width - 42, y: modal.y + 12, width: 30, height: 30 },
    server: { x: modal.x + 24, y: modal.y + 104, width: modal.width - 48, height: 40 },
    code: { x: modal.x + 24, y: modal.y + 164, width: modal.width - 48, height: 40 },
    host: { x: modal.x + 24, y: modal.y + modal.height - 58, width: (modal.width - 56) / 2, height: 40 },
    join: { x: modal.x + 32 + (modal.width - 56) / 2, y: modal.y + modal.height - 58, width: (modal.width - 56) / 2, height: 40 },
  };

  return { width, height, narrow, compact, margin, headerHeight, footerHeight, scene, footer, coop, startCard, start, resume, modal, modalControls };
}

export function getCanvasActionAtPointer(canvas, event, ui, state, playerId) {
  const bounds = canvas.getBoundingClientRect();
  const layout = getCanvasLayout(bounds.width, bounds.height);
  const x = event.clientX - bounds.left;
  const y = event.clientY - bounds.top;
  const inside = (rect) => rect && x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;

  if (ui.coopOpen) {
    if (inside(layout.modalControls.close)) return "close-coop";
    if (inside(layout.modalControls.server)) return "server-field";
    if (inside(layout.modalControls.code)) return "code-field";
    if (inside(layout.modalControls.host)) return "host";
    if (inside(layout.modalControls.join)) return "join";
    return "modal";
  }
  if (inside(layout.coop)) return "open-coop";
  if (!ui.running && inside(layout.start)) return "start";
  if (!ui.running && ui.resumeAvailable && inside(layout.resume)) return "resume";
  if (inside(layout.footer.save)) return "save";
  if (!ui.running) return "none";
  const player = state?.players?.find((entry) => entry.id === playerId);
  const nearbyTask = player ? getNearestTask(state, player) : null;
  const station = player && !nearbyTask ? getNearbyStation(state, player) : null;
  const hasOptions = (nearbyTask?.choice && !Number.isInteger(nearbyTask.selectedChoice)) || Boolean(station);
  if (inside(layout.footer.interact)) return hasOptions ? "choice-one" : "interact";
  if (inside(layout.footer.lantern)) return hasOptions ? "choice-two" : "lantern";
  if (inside(layout.footer.place)) return "place-light";
  if (inside(layout.footer.save)) return "save";
  return "none";
}

export function prepareCanvas(canvas) {
  const context = canvas.getContext("2d");
  const resize = () => {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * ratio);
    canvas.height = Math.round(bounds.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  return context;
}

export function renderScene(context, state, ui) {
  const width = context.canvas.clientWidth || window.innerWidth;
  const height = context.canvas.clientHeight || window.innerHeight;
  const layout = getCanvasLayout(width, height);
  context.clearRect(0, 0, width, height);
  drawBackdrop(context, width, height, state);

  const camera = getCameraTransform(state, ui.playerId);
  context.save();
  context.beginPath();
  context.rect(layout.scene.x, layout.scene.y, layout.scene.width, layout.scene.height);
  context.clip();
  context.translate(layout.scene.x, layout.scene.y);
  context.scale(layout.scene.scale, layout.scene.scale);
  context.translate(WIDTH / 2, HEIGHT / 2);
  context.scale(camera.zoom, camera.zoom);
  context.translate(-camera.x, -camera.y);
  renderWorldScene(context, state, ui);
  context.restore();

  drawCanvasInterface(context, state, ui, layout);
  if (!ui.running) drawStartScreen(context, ui, layout);
  if (ui.coopOpen) drawCoopModal(context, ui, layout);
  if (ui.toast && ui.toastUntil > performance.now()) drawToast(context, ui.toast, layout);
  return layout;
}

function renderWorldScene(context, state, ui) {
  const dusk = Math.min(1, Math.max(0, (state.elapsed - 110) / 140));
  const dawn = Math.min(1, Math.max(0, (state.elapsed - 535) / 65));
  const sky = context.createLinearGradient(0, 0, 0, 310);
  sky.addColorStop(0, blend("#192d46", "#07101b", dusk * (1 - dawn)));
  sky.addColorStop(1, blend("#e9a475", "#172331", dusk * (1 - dawn) * 0.88));
  context.fillStyle = sky;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  drawCelestial(context, state);
  drawHorizon(context, state);
  drawSea(context, state);
  drawImpactEffect(context, state);
  if (state.elapsed >= 475) drawAncientWreckage(context);
  if (state.climax) drawTheEye(context);
  drawShip(context, state);
  drawPlacedLanterns(context, state);
  drawTasks(context, state);
  drawPlayers(context, state, ui);
  drawDarkness(context, state);
  drawWaterGlow(context, state);
  if (state.climax) drawDawnEmergency(context);
  drawActionProgress(context, state, ui);
  drawFrame(context);
}

function drawBackdrop(context, width, height, state) {
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#102130");
  gradient.addColorStop(0.55, "#0b1925");
  gradient.addColorStop(1, "#07111a");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
  context.save();
  context.globalAlpha = 0.3;
  context.fillStyle = "#d8d1b9";
  for (let i = 0; i < 36; i += 1) {
    const x = (i * 193 + 43) % width;
    const y = (i * 79 + 31) % height;
    context.beginPath();
    context.arc(x, y, i % 7 === 0 ? 1.4 : 0.8, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawCanvasInterface(context, state, ui, layout) {
  const { width, height, margin, narrow, compact, headerHeight, footerHeight, footer, coop } = layout;
  context.fillStyle = "rgba(5,13,20,.78)";
  context.fillRect(0, 0, width, headerHeight);
  context.fillStyle = "rgba(224,215,193,.12)";
  context.fillRect(0, headerHeight - 1, width, 1);
  drawText(context, "✦", margin, narrow ? 32 : 37, narrow ? 17 : 21, "#d3b77f", "500");
  drawText(context, "THE OTHER WAKE", margin + 25, narrow ? 31 : 35, narrow ? 13 : 16, "#eee7d8", "600");
  if (!narrow) drawText(context, "A GAME OF KEEPING WATCH", margin + 25, 50, 9, "#91a0a5", "500");

  drawText(context, `${state.stage}  ·  ${formatClock(state.elapsed)}`, narrow ? margin : width / 2, narrow ? 47 : 25, narrow ? 9 : 13, "#c8c4b8", "500", narrow ? "left" : "center");
  const forecast = getNextImpactForecast(state);
  const courseStatus = `FUEL ${Math.round(state.fuel ?? 100)}% · ${state.courseMode === "bow-on" ? "FACE WAVES" : "RIDE WAVES"}${forecast ? ` · ${sideLabel(forecast.side)} ${formatForecastTime(forecast.seconds)}` : ""}`;
  if (narrow) drawText(context, courseStatus, width / 2, 47, 7, "#b8c2bd", "500", "center");
  else drawText(context, `${courseStatus} · ${ui.connectionStatus ?? "Solo voyage · no server needed"}`, width / 2, 45, 9, "#829c9e", "400", "center");
  drawButton(context, coop, `CO-OP  ·  ${ui.joinCode || "SOLO"}`, "secondary", false, narrow ? 10 : 11);
  if (ui.running) {
    const hint = { x: layout.scene.x + 12, y: layout.scene.y + 10, width: Math.min(380, layout.scene.width - 24), height: 24 };
    drawPanel(context, hint, "rgba(8,18,26,.76)", "rgba(231,220,187,.16)");
    const hintText = narrow ? "TAP DECK · W/S STAIRS · 1/2 CHOOSE · F/R LIGHT" : "TAP DECK TO WALK · W/S STAIRS · 1/2 CHOOSE · E ACT · F/R LIGHT";
    drawText(context, hintText, hint.x + 9, hint.y + 16, 8, "#d3c49d", "500", "left", hint.width - 18);
  }
  if (state.climax) {
    const reveal = Math.min(1, Math.max(0, (state.elapsed - DAWN_AT) / 4));
    context.save();
    context.globalAlpha = reveal;
    drawText(context, "WHEN THE WATER OPENS", layout.scene.x + layout.scene.width / 2, layout.scene.y + 42, narrow ? 10 : 14, "#f5e4bd", "700", "center");
    context.restore();
  }

  const footerTop = height - footerHeight;
  context.fillStyle = "rgba(5,13,20,.86)";
  context.fillRect(0, footerTop, width, footerHeight);
  context.fillStyle = "rgba(224,215,193,.15)";
  context.fillRect(0, footerTop, width, 1);

  const water = Math.round(state.water);
  const supplies = Math.round(state.supplies ?? 100);
  const hullHealth = Math.max(0, 100 - Math.round(state.hullDamage ?? 0));
  const hullLabel = hullHealth < 30 ? "CRITICAL" : water > 15 ? "TAKING WATER" : state.tasks.some((task) => task.kind === "hull" || task.kind === "critical") ? "BREACHED" : "STEADY";
  const player = state.players.find((entry) => entry.id === ui.playerId) ?? state.players[0];
  const nearbyTask = ui.running && player ? getNearestTask(state, player) : null;
  const choiceTask = nearbyTask?.choice && !Number.isInteger(nearbyTask.selectedChoice) ? nearbyTask : null;
  const station = ui.running && player && !nearbyTask ? getNearbyStation(state, player) : null;
  const stationOptions = station ? getStationOptions(state, station, forecast) : null;
  const actionOptions = choiceTask?.choice.options ?? stationOptions;
  const statusText = choiceTask
    ? choiceTask.choice.prompt
    : station ? getStationPrompt(state, station, forecast) : objectiveText(state, ui.playerId);
  if (compact) {
    drawText(context, `HULL ${hullHealth}%`, margin, footerTop + 27, 9, "#caba97", "600", "left", 128);
    const meterX = margin + 132;
    drawMeter(context, meterX, footerTop + 24, 48, state.water);
    drawText(context, `BILGE ${Math.round(state.water)}%`, meterX, footerTop + 36, 7, "#91a0a5", "500");
    if (choiceTask || station) {
      drawWrappedText(context, statusText, footer.objective.x, footerTop + 47, footer.objective.width, 10, 2, 8, "#d9d4c8");
    } else {
      drawText(context, `SUPPLIES ${supplies}%`, margin, footerTop + 50, 7, "#91a0a5", "500");
      drawText(context, statusText, footer.objective.x, footer.objective.y + 19, 10, "#d9d4c8", "400", "left", footer.objective.width);
    }
  } else if (narrow) {
    drawText(context, `HULL ${hullHealth}% · BILGE ${Math.round(state.water)}%`, margin, footerTop + 23, 9, "#caba97", "600", "left", width - margin * 2 - 120);
    drawMeter(context, width - margin - 105, footerTop + 18, 105, state.water);
    if (state.generatorActive === false) drawText(context, "LIGHTS OUT", margin, footerTop + 40, 8, "#ffb5a2", "700");
    drawText(context, `SUPPLIES ${supplies}%`, width - margin - 72, footerTop + 40, 7, "#91a0a5", "500", "right");
    drawWrappedText(context, statusText, margin, footerTop + 62, width - margin * 2, 15, 2, 11, "#d9d4c8");
  } else {
    drawText(context, `HULL ${hullHealth}%`, margin, footerTop + 24, 10, "#caba97", "600");
    drawMeter(context, margin, footerTop + 34, 128, state.water);
    drawText(context, `BILGE ${Math.round(state.water)}% · ${state.generatorActive === false ? "LIGHTS OUT" : hullLabel}`, margin, footerTop + 50, 8, state.generatorActive === false ? "#ffb5a2" : "#caba97", "600");
    drawText(context, `SUPPLIES ${supplies}%`, margin, footerTop + 64, 7, "#91a0a5", "500");
    if (choiceTask || station) drawWrappedText(context, statusText, footer.objective.x, footerTop + 23, footer.objective.width, 12, 2, 9, "#d9d4c8");
    else drawText(context, statusText, footer.objective.x, footerTop + 30, 12, "#d9d4c8", "400", "left", footer.objective.width);
  }

  const nearbyLantern = ui.running && player ? getNearbyLantern(state, player) : null;
  const interactLabel = actionOptions
    ? (compact ? actionOptions[0]?.compactLabel : actionOptions[0]?.buttonLabel) ?? "1 · CHOOSE"
    : nearbyTask?.interaction === "timed-taps"
      ? (compact ? "Tap in green" : "Tap when green")
      : nearbyTask?.interaction === "sequence"
        ? `Tap ${Math.max(1, Math.ceil(nearbyTask.required - nearbyTask.progress))} times`
        : nearbyTask && Number.isFinite(nearbyTask.deadline)
          ? (compact ? "Urgent · hold" : `Urgent · ${Math.max(0, Math.ceil(nearbyTask.deadline - state.elapsed))}s · hold`)
          : nearbyTask ? (compact ? "Interact" : "Hold to interact") : (compact ? "Find task" : "Move near a marker");
  const lanternLabel = actionOptions
    ? (compact ? actionOptions[1]?.compactLabel : actionOptions[1]?.buttonLabel) ?? "2 · CHOOSE"
    : `Lamp ${player?.lantern ? "on" : "off"}`;
  if (actionOptions) {
    drawText(context, actionOptions[0]?.detail ?? "", footer.interact.x + footer.interact.width / 2, footer.interact.y - 4, 7, "#b4bdba", "500", "center", footer.interact.width);
    drawText(context, actionOptions[1]?.detail ?? "", footer.lantern.x + footer.lantern.width / 2, footer.lantern.y - 4, 7, "#b4bdba", "500", "center", footer.lantern.width);
  }
  drawButton(context, footer.interact, interactLabel, "primary", !ui.running || (!nearbyTask && !actionOptions) || Boolean(actionOptions?.[0]?.disabled), compact ? 9 : 10);
  drawButton(context, footer.lantern, lanternLabel, "secondary", !ui.running || (Boolean(actionOptions) && (!actionOptions[1] || actionOptions[1].disabled)), compact ? 8 : 9);
  drawButton(context, footer.place, nearbyLantern ? (compact ? "Remove" : "Remove light") : (compact ? "Plant" : "Place light"), "secondary", !ui.running, compact ? 9 : 10);
  drawButton(context, footer.save, compact ? "Save" : "Save voyage", "secondary", false, compact ? 9 : 10);

  if (ui.running) drawMinimap(context, state, ui, layout);

  if (ui.toast && ui.toastUntil > performance.now()) {
    drawText(context, "A quiet place to keep watch.", width / 2, height - footerHeight - 8, 9, "#82909a", "400", "center");
  }
}

function drawMinimap(context, state, ui, layout) {
  const width = Math.min(layout.narrow ? 116 : 148, layout.scene.width * 0.36);
  const height = width * 0.7;
  const panel = {
    x: layout.scene.x + layout.scene.width - width - 12,
    y: layout.scene.y + 12,
    width,
    height,
  };
  drawPanel(context, panel, "rgba(5,13,20,.88)", "rgba(231,220,187,.35)");
  drawText(context, "SHIP LIGHTS", panel.x + 8, panel.y + 12, 7, "#caba97", "600");

  const map = { x: panel.x + 8, y: panel.y + 18, width: panel.width - 16, height: panel.height - 24 };
  context.save();
  context.strokeStyle = "rgba(214,204,179,.4)";
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(map.x + 2, map.y + 3);
  context.lineTo(map.x + map.width - 2, map.y + 3);
  context.lineTo(map.x + map.width - 7, map.y + map.height - 3);
  context.quadraticCurveTo(map.x + map.width / 2, map.y + map.height + 2, map.x + 7, map.y + map.height - 3);
  context.closePath();
  context.stroke();
  for (const fraction of [0.27, 0.56, 0.84]) {
    const y = map.y + map.height * fraction;
    context.beginPath();
    context.moveTo(map.x + 8, y);
    context.lineTo(map.x + map.width - 8, y);
    context.stroke();
  }

  const marker = (x, deck, color, radius) => {
    const markerX = map.x + 8 + x * (map.width - 16);
    const markerY = map.y + 4 + (deck / (LEVEL_Y.length - 1)) * (map.height - 8);
    context.fillStyle = color;
    context.beginPath();
    context.arc(markerX, markerY, radius, 0, Math.PI * 2);
    context.fill();
    return { x: markerX, y: markerY };
  };
  for (const lantern of state.lanterns ?? []) {
    const point = marker(lantern.x, lantern.y, "#f2cb82", 2.4);
    context.strokeStyle = "rgba(242,203,130,.5)";
    context.beginPath();
    context.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
    context.stroke();
  }
  const player = state.players.find((entry) => entry.id === ui.playerId) ?? state.players[0];
  if (player) {
    const point = marker(player.x, player.y, "#9ed5d4", 3);
    context.strokeStyle = "rgba(158,213,212,.75)";
    context.beginPath();
    context.arc(point.x, point.y, 5.5, 0, Math.PI * 2);
    context.stroke();
  }
  context.restore();
}

function drawStartScreen(context, ui, layout) {
  const { width, height, startCard, start, resume } = layout;
  context.fillStyle = "rgba(3,10,16,.48)";
  context.fillRect(0, 0, width, height);
  drawPanel(context, startCard, "rgba(9,20,29,.96)", "rgba(228,223,201,.24)");
  drawText(context, "THE NORTH ATLANTIC  ·  18:20", startCard.x + 26, startCard.y + 34, 9, "#b1a987", "500");
  drawText(context, "The watch is yours.", startCard.x + 26, startCard.y + 78, layout.narrow ? 23 : 27, "#eee7d8", "500", "left", startCard.width - 52, "Georgia, serif");
  drawWrappedText(context, "Keep the ship together until morning. The sea has other plans.", startCard.x + 26, startCard.y + 108, startCard.width - 52, 19, 2, 13, "#b4bdba");
  drawWrappedText(context, "Tap deck to walk · W/S stairs · A/D move · E/Space act. COURSE: face waves (costs fuel, less damage) or ride them (save fuel, more damage). BALANCE: move weight opposite the ship's lean to level it. Header shows next wave. 1/2 choose · F/R lights · L lantern.", startCard.x + 26, startCard.y + 151, startCard.width - 52, 15, 5, layout.narrow ? 10 : 11, "#d3c49d");
  drawButton(context, start, "Begin the voyage", "primary", false, 13);
  if (ui.resumeAvailable) drawText(context, "Resume saved voyage", resume.x + resume.width / 2, resume.y + 16, 11, "#c9b68f", "500", "center");
}

function drawCoopModal(context, ui, layout) {
  const { width, height, modal, modalControls } = layout;
  context.fillStyle = "rgba(2,8,13,.72)";
  context.fillRect(0, 0, width, height);
  drawPanel(context, modal, "rgba(9,20,29,.98)", "rgba(228,223,201,.3)");
  drawText(context, "CO-OP WATCH", modal.x + 24, modal.y + 38, 19, "#eee7d8", "500");
  drawText(context, "Host a voyage or join with a six-character code.", modal.x + 24, modal.y + 64, 11, "#aeb9b8", "400", "left", modal.width - 48);
  drawText(context, "SERVER ADDRESS", modal.x + 24, modal.y + 96, 9, "#9aa7a7", "600");
  drawInput(context, modalControls.server, ui.serverAddress, ui.activeField === "server");
  drawText(context, "JOIN CODE", modal.x + 24, modal.y + 156, 9, "#9aa7a7", "600");
  drawInput(context, modalControls.code, ui.joinCodeInput, ui.activeField === "code");
  drawButton(context, modalControls.host, ui.networkRole === "host" ? "Hosting" : "Host co-op", "primary", false, 11);
  drawButton(context, modalControls.join, "Join voyage", "secondary", false, 11);
  drawText(context, ui.connectionStatus ?? "Co-op requires a reachable self-hosted server.", modal.x + 24, modal.y + modal.height - 70, 9, "#82909a", "400", "left", modal.width - 48);
  drawButton(context, modalControls.close, "×", "secondary", false, 17);
}

function drawToast(context, message, layout) {
  const { width, height, footerHeight, narrow } = layout;
  const maxWidth = Math.min(width - 32, 620);
  const box = { x: (width - maxWidth) / 2, y: height - footerHeight - (narrow ? 46 : 38), width: maxWidth, height: 34 };
  drawPanel(context, box, "rgba(8,18,26,.95)", "rgba(231,220,187,.28)");
  drawText(context, message, width / 2, box.y + 22, 11, "#e5dfce", "400", "center", maxWidth - 20);
}

function drawInput(context, rect, value, focused) {
  drawPanel(context, rect, "rgba(2,9,14,.82)", focused ? "#e8d39e" : "rgba(215,224,222,.18)");
  drawText(context, value || "Tap to enter", rect.x + 10, rect.y + rect.height / 2 + 4, 12, value ? "#e7e1d3" : "#7e8d92", "400", "left", rect.width - 20);
}

function drawButton(context, rect, label, style, disabled, fontSize) {
  context.save();
  context.fillStyle = disabled ? "rgba(43,55,61,.86)" : style === "primary" ? "#b89f73" : "rgba(18,32,42,.96)";
  context.strokeStyle = disabled ? "rgba(215,224,222,.12)" : style === "primary" ? "rgba(229,208,159,.52)" : "rgba(215,224,222,.2)";
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(rect.x, rect.y, rect.width, rect.height, 6);
  context.fill();
  context.stroke();
  context.font = `600 ${fontSize}px "Segoe UI", system-ui, sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = disabled ? "#78868a" : style === "primary" ? "#10191c" : "#e0d8c6";
  context.fillText(label, rect.x + rect.width / 2, rect.y + rect.height / 2 + 0.5, Math.max(12, rect.width - 10));
  context.restore();
}

function drawPanel(context, rect, fill, stroke) {
  context.save();
  context.fillStyle = fill;
  context.strokeStyle = stroke;
  context.lineWidth = 1;
  context.beginPath();
  context.roundRect(rect.x, rect.y, rect.width, rect.height, 8);
  context.fill();
  context.stroke();
  context.restore();
}

function drawMeter(context, x, y, width, water) {
  context.fillStyle = "rgba(213,221,212,.12)";
  context.fillRect(x, y, width, 4);
  context.fillStyle = water > 60 ? "#c47465" : "#6b9ca1";
  context.fillRect(x, y, width * Math.min(100, water) / 100, 4);
}

function drawText(context, text, x, y, size, color, weight, align = "left", maxWidth = Infinity, family = '"Segoe UI", system-ui, sans-serif') {
  context.save();
  context.font = `${weight} ${size}px ${family}`;
  context.textAlign = align;
  context.textBaseline = "alphabetic";
  context.fillStyle = color;
  if (Number.isFinite(maxWidth)) context.fillText(text, x, y, maxWidth);
  else context.fillText(text, x, y);
  context.restore();
}

function drawWrappedText(context, text, x, y, maxWidth, lineHeight, maxLines, size, color) {
  context.save();
  context.font = `400 ${size}px "Segoe UI", system-ui, sans-serif`;
  context.fillStyle = color;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  const words = text.split(/\s+/);
  let line = "";
  const lines = [];
  let truncated = false;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    } else {
      line = next;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  else if (line) truncated = true;

  if (truncated && lines.length) {
    let last = lines[lines.length - 1];
    while (last && context.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last}…`;
  }
  lines.forEach((value, index) => context.fillText(value, x, y + index * lineHeight, maxWidth));
  context.restore();
}

function formatClock(elapsed) {
  const minutesAfterStart = Math.floor(Math.max(0, elapsed) * (700 / DAWN_AT));
  const totalMinutes = (18 * 60 + 20 + minutesAfterStart) % (24 * 60);
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

function drawHorizon(context, state) {
  const light = state.elapsed < 250 ? 1 - Math.min(1, state.elapsed / 270) : Math.min(1, Math.max(0, (state.elapsed - 535) / 65));
  context.save();
  context.globalAlpha = 0.24 + light * 0.5;
  const glow = context.createRadialGradient(720, 302, 20, 720, 302, 500);
  glow.addColorStop(0, state.climax ? "#f5d69c" : "#b9d1da");
  glow.addColorStop(1, "rgba(130,166,183,0)");
  context.fillStyle = glow;
  context.fillRect(55, 205, 890, 175);
  context.restore();
}

function drawSea(context, state) {
  const top = 301;
  const water = context.createLinearGradient(0, top, 0, HEIGHT);
  water.addColorStop(0, state.climax ? "#385969" : "#263e51");
  water.addColorStop(1, "#07131f");
  context.fillStyle = water;
  context.fillRect(0, top, WIDTH, HEIGHT - top);

  context.save();
  context.strokeStyle = state.climax ? "rgba(228,211,165,.32)" : "rgba(177,201,211,.13)";
  context.lineWidth = 2;
  for (let i = 0; i < 10; i += 1) {
    const y = top + 18 + i * 27;
    const motion = state.climax ? 0 : 1;
    const offset = Math.sin(state.elapsed * 0.8 + i * 1.7) * 8 * motion;
    context.beginPath();
    context.moveTo(0, y + offset);
    context.bezierCurveTo(270, y - offset, 680, y + offset, WIDTH, y - offset * 0.4);
    context.stroke();
  }
  context.restore();
}

function drawImpactEffect(context, state) {
  const age = state.elapsed - (Number.isFinite(state.impactAt) ? state.impactAt : -1000);
  const strength = state.impactStrength ?? 0;
  if (age < 0 || age > 2.2 || !strength) return;
  const x = state.impactSide < 0 ? 105 : 895;
  const y = 312;
  const fade = (1 - age / 2.2) * Math.min(1, strength);
  context.save();
  context.strokeStyle = `rgba(218,229,222,${fade * 0.8})`;
  context.lineWidth = 3;
  for (let ring = 0; ring < 3; ring += 1) {
    const radius = 18 + age * 74 + ring * 22;
    context.beginPath();
    context.ellipse(x, y, radius, radius * 0.38, 0, Math.PI * 1.08, Math.PI * 1.92);
    context.stroke();
  }
  context.restore();
}

function drawTheEye(context) {
  context.save();
  context.beginPath();
  context.rect(0, 160, WIDTH, 165);
  context.clip();

  const opening = context.createRadialGradient(515, 360, 20, 515, 360, 470);
  opening.addColorStop(0, "rgba(231,205,147,.95)");
  opening.addColorStop(0.52, "rgba(137,160,154,.75)");
  opening.addColorStop(1, "rgba(15,35,47,.1)");
  context.fillStyle = opening;
  context.beginPath();
  context.ellipse(510, 290, 610, 148, -0.02, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#182c37";
  context.beginPath();
  context.ellipse(760, 286, 154, 87, -0.05, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#a9aa91";
  context.beginPath();
  context.ellipse(760, 286, 77, 74, -0.05, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = "#101c25";
  context.beginPath();
  context.ellipse(770, 284, 31, 68, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(54,73,71,.7)";
  context.lineWidth = 6;
  context.beginPath();
  context.moveTo(277, 234);
  context.bezierCurveTo(334, 216, 371, 234, 410, 220);
  context.moveTo(720, 236);
  context.bezierCurveTo(758, 219, 793, 231, 829, 211);
  context.stroke();
  context.restore();

  context.save();
  context.strokeStyle = "rgba(31,47,56,.95)";
  context.lineWidth = 42;
  context.beginPath();
  context.ellipse(500, 296, 610, 148, -0.02, Math.PI * 1.04, Math.PI * 1.96);
  context.stroke();
  context.restore();
}

function drawAncientWreckage(context) {
  context.save();
  context.globalAlpha = 0.36;
  context.strokeStyle = "#64747a";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(55, 553);
  context.lineTo(193, 530);
  context.lineTo(165, 548);
  context.moveTo(108, 535);
  context.lineTo(91, 468);
  context.lineTo(139, 510);
  context.moveTo(893, 537);
  context.lineTo(985, 550);
  context.moveTo(934, 543);
  context.lineTo(947, 481);
  context.lineTo(905, 520);
  context.stroke();
  context.restore();
}

function drawShip(context, state) {
  const impactAge = Math.max(0, state.elapsed - (Number.isFinite(state.impactAt) ? state.impactAt : -1000));
  const impactKick = Math.sin(impactAge * 25) * Math.exp(-impactAge * 2.4) * (state.impactStrength ?? 0) * 8;
  const heel = getEffectiveListing(state);
  const roll = Math.sin(state.elapsed * 0.8) * (state.elapsed > 110 && state.elapsed < 535 ? 3 : 1) +
    heel * 7 + impactKick;
  context.save();
  context.translate(500, 400);
  context.rotate(heel * 0.025 + impactKick * 0.0015);
  context.translate(-500, -400);
  context.translate(0, roll);

  const hull = context.createLinearGradient(0, 294, 0, 580);
  hull.addColorStop(0, "#55564d");
  hull.addColorStop(1, "#252f32");
  context.fillStyle = hull;
  context.beginPath();
  context.moveTo(48, 294);
  context.lineTo(952, 294);
  context.lineTo(904, 526);
  context.quadraticCurveTo(500, 582, 96, 526);
  context.closePath();
  context.fill();

  context.fillStyle = "#8c8069";
  context.fillRect(48, 288, 904, 18);
  context.fillStyle = "#d1b88a";
  context.fillRect(76, 281, 848, 5);

  context.fillStyle = "#343e3e";
  context.fillRect(81, 310, 838, 215);
  drawBilgeWater(context, state);
  context.fillStyle = "rgba(181,157,113,.12)";
  context.fillRect(93, 313, 820, 60);
  context.fillStyle = "rgba(117,151,150,.1)";
  context.fillRect(93, 387, 820, 69);
  context.fillStyle = "rgba(184,143,91,.12)";
  context.fillRect(93, 475, 820, 43);

  context.fillStyle = "#a89470";
  context.fillRect(336, 205, 426, 78);
  context.fillStyle = "#534f47";
  [354, 427, 500, 573, 646, 719].forEach((x, index) => {
    context.fillRect(x, 222, 57, 42);
    context.fillStyle = index % 2 === 0 ? "#d7ba83" : "#b7c1b2";
    context.fillRect(x + 5, 227, 47, 31);
    context.fillStyle = "#534f47";
  });
  context.fillStyle = "#b09c73";
  context.fillRect(465, 159, 206, 44);
  context.fillStyle = "#3a4445";
  [478, 516, 554, 592, 630].forEach((x) => {
    context.beginPath();
    context.arc(x, 178, 11, 0, Math.PI * 2);
    context.fill();
  });
  context.fillStyle = "#d1b88a";
  context.fillRect(455, 153, 226, 6);

  context.strokeStyle = "#675c49";
  context.lineWidth = 10;
  context.beginPath();
  context.moveTo(181, 289);
  context.lineTo(181, 79);
  context.stroke();
  context.strokeStyle = "#b5a27e";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(190, 133);
  context.lineTo(317, 244);
  context.stroke();
  context.fillStyle = "#c8b58c";
  context.beginPath();
  context.moveTo(191, 136);
  context.lineTo(314, 238);
  context.lineTo(191, 252);
  context.closePath();
  context.fill();

  context.fillStyle = "#b59e75";
  context.fillRect(780, 246, 93, 20);
  context.strokeStyle = "#d0b98e";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(804, 245);
  context.lineTo(804, 209);
  context.lineTo(850, 209);
  context.lineTo(850, 245);
  context.stroke();

  context.fillStyle = "#8b795b";
  context.fillRect(104, 373, 792, 12);
  context.fillRect(119, 459, 762, 12);
  context.fillStyle = "rgba(222,198,150,.38)";
  context.fillRect(105, 373, 790, 3);
  context.fillRect(120, 459, 760, 3);

  context.strokeStyle = "rgba(13,25,32,.88)";
  context.lineWidth = 8;
  [151, 391, 515, 763, 873].forEach((x) => {
    context.beginPath();
    context.moveTo(x, 309);
    context.lineTo(x, 519);
    context.stroke();
  });

  STAIRS_XS.forEach((normalizedX) => {
    const stairX = shipX(normalizedX);
    const flights = [
      { x0: stairX - 34, y0: 310, x1: stairX + 34, y1: 371 },
      { x0: stairX + 34, y0: 390, x1: stairX - 34, y1: 456 },
    ];
    for (const flight of flights) {
      const stepCount = 7;
      const stepWidth = (flight.x1 - flight.x0) / stepCount;
      const stepHeight = (flight.y1 - flight.y0) / stepCount;
      context.strokeStyle = "#89795b";
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(flight.x0, flight.y0);
      for (let step = 0; step < stepCount; step += 1) {
        const x = flight.x0 + stepWidth * (step + 1);
        const y = flight.y0 + stepHeight * step;
        context.lineTo(x, y);
        context.lineTo(x, y + stepHeight);
      }
      context.stroke();
      context.strokeStyle = "#c0a878";
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(flight.x0 - 5, flight.y0 - 14);
      context.lineTo(flight.x1 + 5, flight.y1 - 14);
      for (let step = 0; step <= stepCount; step += 2) {
        const x = flight.x0 + stepWidth * step;
        const y = flight.y0 + stepHeight * step;
        context.moveTo(x, y - 14);
        context.lineTo(x, y - 2);
      }
      context.stroke();
    }
  });

  drawRoomDetails(context);
  drawRoomLabels(context);
  drawHullDamage(context, state);

  context.restore();
}

function drawBilgeWater(context, state) {
  if (state.water <= 0) return;
  const height = Math.min(52, state.water * 1.15);
  const surface = 523 - height;
  const water = context.createLinearGradient(0, surface, 0, 524);
  water.addColorStop(0, "rgba(102,157,166,.7)");
  water.addColorStop(1, "rgba(30,75,91,.88)");
  context.fillStyle = water;
  context.beginPath();
  context.moveTo(92, surface);
  context.bezierCurveTo(280, surface - 4, 670, surface + 5, 908, surface);
  context.lineTo(908, 525);
  context.lineTo(92, 525);
  context.closePath();
  context.fill();
}

function drawHullDamage(context, state) {
  const amount = Math.min(0.75, (state.hullDamage ?? 0) / 80);
  if (amount <= 0) return;
  context.save();
  context.strokeStyle = `rgba(29,20,19,${amount})`;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(568, 506);
  context.lineTo(578, 516);
  context.lineTo(570, 525);
  context.moveTo(735, 512);
  context.lineTo(724, 522);
  context.lineTo(731, 531);
  context.stroke();
  context.restore();
}

function drawRoomDetails(context) {
  context.save();
  context.fillStyle = "#927d5b";
  context.fillRect(443, 343, 93, 22);
  context.fillStyle = "#c5ad7f";
  context.fillRect(454, 338, 71, 7);
  context.fillStyle = "#526366";
  [465, 484, 503].forEach((x) => {
    context.beginPath();
    context.arc(x, 352, 4, 0, Math.PI * 2);
    context.fill();
  });

  context.fillStyle = "#756b59";
  context.fillRect(210, 337, 74, 26);
  context.fillRect(296, 337, 74, 26);
  context.fillStyle = "#bdad8e";
  context.fillRect(210, 337, 74, 5);
  context.fillRect(296, 337, 74, 5);
  context.strokeStyle = "#bda97f";
  context.lineWidth = 3;
  [226, 260, 312, 346].forEach((x) => {
    context.beginPath();
    context.moveTo(x, 340);
    context.lineTo(x, 362);
    context.stroke();
  });

  context.fillStyle = "#94774e";
  context.fillRect(531, 414, 74, 43);
  context.fillStyle = "#35484a";
  context.fillRect(542, 422, 52, 28);
  context.fillStyle = "#b78b56";
  context.fillRect(557, 407, 22, 8);
  context.strokeStyle = "#a99772";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(545, 413);
  context.lineTo(545, 395);
  context.lineTo(610, 395);
  context.lineTo(610, 421);
  context.moveTo(597, 413);
  context.lineTo(627, 413);
  context.stroke();

  context.fillStyle = "#897352";
  context.fillRect(777, 420, 55, 37);
  context.fillStyle = "#8db1a5";
  context.fillRect(785, 428, 39, 21);
  context.fillStyle = "#b39a6f";
  context.fillRect(816, 400, 6, 20);
  context.beginPath();
  context.arc(819, 397, 10, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#88734f";
  [[228, 490], [257, 490], [837, 493], [866, 493]].forEach(([x, y]) => {
    context.fillRect(x, y, 23, 25);
    context.strokeStyle = "#baa178";
    context.lineWidth = 2;
    context.strokeRect(x, y, 23, 25);
    context.beginPath();
    context.moveTo(x, y + 7);
    context.lineTo(x + 23, y + 7);
    context.stroke();
  });

  context.fillStyle = "#78694f";
  context.fillRect(shipX(0.63) - 25, 255, 50, 25);
  context.fillStyle = "#aac2b5";
  context.fillRect(shipX(0.63) - 17, 260, 34, 10);
  context.strokeStyle = "#c0aa7f";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(shipX(0.63), 270);
  context.lineTo(shipX(0.63), 278);
  context.stroke();

  context.fillStyle = "#766448";
  context.fillRect(shipX(0.27) - 23, 431, 46, 27);
  context.fillStyle = "#8ab0b1";
  context.fillRect(shipX(0.27) - 15, 438, 30, 9);
  context.strokeStyle = "#c0aa7f";
  context.strokeRect(shipX(0.27) - 23, 431, 46, 27);

  context.restore();
}

function drawRoomLabels(context) {
  context.save();
  context.fillStyle = "rgba(231,221,191,.56)";
  context.font = "11px system-ui, sans-serif";
  context.textAlign = "left";
  context.fillText("FOREDECK", 80, 270);
  context.fillText("BRIDGE", 480, 193);
  context.fillText("COURSE", shipX(0.63) - 23, 251);
  context.fillText("CREW QUARTERS", 173, 357);
  context.fillText("RADIO ROOM", 548, 357);
  context.fillText("ENGINE ROOM", 465, 452);
  context.fillText("BALANCE", shipX(0.27) - 27, 428);
  context.fillText("BILGE", 811, 450);
  context.restore();
}

function drawTasks(context, state) {
  for (const task of state.tasks) {
    const x = shipX(task.x);
    const y = TASK_Y[task.y] ?? TASK_Y[0];
    const pulse = 0.5 + Math.sin(state.elapsed * 4) * 0.18;
    const secondsLeft = Number.isFinite(task.deadline) ? Math.max(0, Math.ceil(task.deadline - state.elapsed)) : null;
    const urgent = secondsLeft !== null && secondsLeft <= 10;
    context.save();
    context.fillStyle = urgent
      ? `rgba(242,111,91,${pulse})`
      : task.kind === "critical" ? `rgba(236,177,116,${pulse})` : `rgba(220,205,161,${pulse})`;
    context.beginPath();
    context.arc(x, y, task.kind === "critical" || urgent ? 11 : 7, 0, Math.PI * 2);
    context.fill();
    if (task.kind === "critical" || task.choice || state.players.some((player) => Math.abs(player.x - task.x) <= 0.18 && Math.abs(player.y - task.y) <= 0.2)) {
      context.font = "15px system-ui, sans-serif";
      context.textAlign = "center";
      context.fillStyle = urgent ? "#ffb5a2" : "#f3ead4";
      const label = task.choice && !Number.isInteger(task.selectedChoice) ? task.choice.markerText : task.label;
      context.fillText(secondsLeft === null ? label : `${label} · ${secondsLeft}s`, x, y - 17);
    }
    context.restore();
  }
}

function drawPlayers(context, state) {
  state.players.forEach((player, index) => {
    const x = playerWorldX(player);
    const y = playerWorldY(player.y);
    context.save();
    context.fillStyle = index === 0 ? "#d9c49a" : "#9bc5c2";
    context.beginPath();
    context.arc(x, y - 17, 7, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#35434a";
    context.fillRect(x - 6, y - 10, 12, 21);
    context.strokeStyle = "#d5b879";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 4, y - 4);
    context.lineTo(x + 13, y + 1);
    context.stroke();
    context.restore();
  });
  drawDestinations(context, state);
}

function drawPlacedLanterns(context, state) {
  for (const lantern of state.lanterns ?? []) {
    const x = shipX(lantern.x);
    const y = TASK_Y[lantern.y] - 14;
    const glow = context.createRadialGradient(x, y, 2, x, y, 46);
    glow.addColorStop(0, "rgba(246,205,127,.3)");
    glow.addColorStop(1, "rgba(246,205,127,0)");
    context.fillStyle = glow;
    context.fillRect(x - 46, y - 46, 92, 92);
    context.fillStyle = "#e9c27d";
    context.fillRect(x - 3, y - 8, 6, 12);
    context.strokeStyle = "#f3dbad";
    context.lineWidth = 1.5;
    context.strokeRect(x - 4, y - 9, 8, 7);
  }
}

function drawActionProgress(context, state, ui) {
  const player = state.players.find((entry) => entry.id === ui.playerId) ?? state.players[0];
  if (!player) return;
  const task = getNearestTask(state, player);
  if (task?.choice && !Number.isInteger(task.selectedChoice)) {
    drawText(context, "CHOOSE 1 OR 2", playerWorldX(player), playerWorldY(player.y) - 48, 9, "#f3d9a1", "700", "center");
    return;
  }
  const station = !task ? getNearbyStation(state, player) : null;
  if (station) {
    drawText(context, "SYSTEM CONTROL · 1 / 2", playerWorldX(player), playerWorldY(player.y) - 48, 8, "#f3d9a1", "700", "center");
    return;
  }
  const taskHasMechanic = task?.interaction === "sequence" || task?.interaction === "timed-taps";
  if (!task || (!ui.interactHeld && task.progress <= 0 && !taskHasMechanic)) return;

  const x = playerWorldX(player);
  const y = playerWorldY(player.y) - 17;
  const progress = Math.max(0, Math.min(1, task.progress / task.required));
  context.save();
  context.lineWidth = 4;
  context.strokeStyle = "rgba(5,12,17,.88)";
  context.beginPath();
  context.arc(x, y, 22, 0, Math.PI * 2);
  context.stroke();
  context.strokeStyle = task.kind === "critical" ? "#f1ae72" : "#f1d18f";
  context.lineCap = "round";
  context.beginPath();
  context.arc(x, y, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
  context.stroke();
  context.font = "600 9px system-ui, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = "#fff1cf";
  context.fillText(`${Math.round(progress * 100)}%`, x, y);
  if (task.interaction === "sequence") {
    drawText(context, `TAP ${Math.max(1, Math.ceil(task.required - task.progress))} TIMES`, x, y - 37, 8, "#f3d9a1", "700", "center");
  } else if (task.interaction === "timed-taps") {
    const phase = ((state.elapsed % TIMED_TASK_PERIOD) + TIMED_TASK_PERIOD) % TIMED_TASK_PERIOD / TIMED_TASK_PERIOD;
    const start = -Math.PI / 2 + TIMED_TASK_WINDOW[0] * Math.PI * 2;
    const end = -Math.PI / 2 + TIMED_TASK_WINDOW[1] * Math.PI * 2;
    context.strokeStyle = "rgba(132,207,150,.95)";
    context.lineWidth = 5;
    context.beginPath();
    context.arc(x, y, 30, start, end);
    context.stroke();
    const needle = -Math.PI / 2 + phase * Math.PI * 2;
    context.fillStyle = isTimedTaskWindowOpen(state.elapsed) ? "#c4ffc8" : "#f1d18f";
    context.beginPath();
    context.arc(x + Math.cos(needle) * 30, y + Math.sin(needle) * 30, 4, 0, Math.PI * 2);
    context.fill();
    const missed = Number.isFinite(task.lastMissAt) && state.elapsed - task.lastMissAt < 1;
    drawText(context, missed ? "MISSED · TRY AGAIN" : isTimedTaskWindowOpen(state.elapsed) ? "TAP NOW" : "TAP IN GREEN", x, y - 39, 8, missed ? "#ffb5a2" : "#c4ffc8", "700", "center");
  }
  context.restore();
}

function drawDestinations(context, state) {
  for (const player of state.players) {
    if (!player.target) continue;
    const x = shipX(player.target.x);
    const y = LEVEL_Y[player.target.y];
    context.save();
    context.strokeStyle = "rgba(232,211,157,.9)";
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y - 5, 14 + Math.sin(state.elapsed * 5) * 2, 0, Math.PI * 2);
    context.stroke();
    context.restore();
  }
}

function drawDarkness(context, state) {
  const night = Math.min(1, Math.max(0, (state.elapsed - 180) / 110));
  const dawn = Math.min(0.78, Math.max(0, (state.elapsed - 535) / 85));
  const darkness = Math.max(0, night - dawn);
  if (darkness <= 0.01) return;

  if (!darknessSurface) {
    darknessSurface = document.createElement("canvas");
    darknessSurface.width = WIDTH;
    darknessSurface.height = HEIGHT;
  }
  const shadow = darknessSurface.getContext("2d");
  shadow.clearRect(0, 0, WIDTH, HEIGHT);
  shadow.fillStyle = `rgba(2,7,12,${darkness * 0.985})`;
  shadow.fillRect(0, 0, WIDTH, HEIGHT);
  shadow.globalCompositeOperation = "destination-out";
  const sources = (state.players ?? [])
    .filter((player) => player.lantern)
    .map((player) => ({ x: playerWorldX(player), y: playerWorldY(player.y), radius: 112 }));
  for (const lantern of state.lanterns ?? []) {
    sources.push({ x: shipX(lantern.x), y: TASK_Y[lantern.y] - 14, radius: 90 });
  }
  if (state.generatorActive !== false) {
    sources.push(
      { x: shipX(0.58), y: TASK_Y[1] - 14, radius: 58 },
      { x: shipX(0.46), y: TASK_Y[2] - 14, radius: 52 },
    );
  }
  for (const source of sources) {
    const beam = shadow.createRadialGradient(source.x, source.y, 3, source.x, source.y, source.radius);
    beam.addColorStop(0, "rgba(0,0,0,1)");
    beam.addColorStop(0.68, "rgba(0,0,0,.94)");
    beam.addColorStop(1, "rgba(0,0,0,0)");
    shadow.fillStyle = beam;
    shadow.fillRect(source.x - source.radius, source.y - source.radius, source.radius * 2, source.radius * 2);
  }
  shadow.globalCompositeOperation = "source-over";

  context.save();
  context.beginPath();
  context.moveTo(48, 278);
  context.lineTo(336, 278);
  context.lineTo(336, 205);
  context.lineTo(762, 205);
  context.lineTo(762, 278);
  context.lineTo(952, 278);
  context.lineTo(952, 294);
  context.lineTo(904, 526);
  context.quadraticCurveTo(500, 582, 96, 526);
  context.closePath();
  context.clip();
  context.drawImage(darknessSurface, 0, 0);
  context.restore();
}

function playerWorldY(playerY) {
  const level = Math.min(LEVEL_Y.length - 1, Math.max(0, playerY));
  const lowerLevel = Math.floor(level);
  return LEVEL_Y[lowerLevel] +
    (LEVEL_Y[Math.min(lowerLevel + 1, LEVEL_Y.length - 1)] - LEVEL_Y[lowerLevel]) * (level - lowerLevel);
}

function playerWorldX(player) {
  const deck = Math.floor(player.y);
  const fraction = player.y - deck;
  if (Math.abs(fraction) <= 0.015) return shipX(player.x);
  const side = deck % 2 === 0 ? -18 : 18;
  return shipX(player.x) + side * (1 - fraction * 2);
}

function drawCelestial(context, state) {
  const night = Math.min(1, Math.max(0, (state.elapsed - 120) / 180));
  const dawn = Math.min(1, Math.max(0, (state.elapsed - 535) / 65));
  context.save();
  if (night > 0) {
    for (let i = 0; i < 84; i += 1) {
      const x = (i * 193 + 47) % WIDTH;
      const y = (i * 71 + 23) % 228;
      context.globalAlpha = night * (1 - dawn * 0.55) * (0.32 + ((i * 13) % 67) / 100);
      context.fillStyle = "#e7e1ca";
      context.beginPath();
      context.arc(x, y, i % 9 === 0 ? 1.8 : 1, 0, Math.PI * 2);
      context.fill();
    }
  }

  const moonX = 790 - Math.min(1, state.elapsed / DAWN_AT) * 320;
  const moonY = 92 + Math.sin(Math.min(1, state.elapsed / DAWN_AT) * Math.PI) * 31;
  if (state.elapsed > 240) {
    context.globalAlpha = Math.max(0.4, 1 - dawn * 0.6);
    context.fillStyle = "#e7dfc3";
    context.beginPath();
    context.arc(moonX, moonY, 20, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#1c2a38";
    context.beginPath();
    context.arc(moonX + 8, moonY - 5, 17, 0, Math.PI * 2);
    context.fill();
  } else {
    const sunX = 160 + Math.min(1, state.elapsed / 220) * 430;
    context.globalAlpha = Math.max(0.25, 1 - state.elapsed / 270);
    context.fillStyle = "#f1c98d";
    context.beginPath();
    context.arc(sunX, 95 + state.elapsed * 1.05, 29, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

function drawWaterGlow(context, state) {
  if (state.elapsed < 535) return;
  const alpha = Math.min(0.42, (state.elapsed - 535) / 150);
  context.save();
  context.globalAlpha = alpha;
  const glow = context.createLinearGradient(0, 300, 0, 480);
  glow.addColorStop(0, "rgba(247,220,166,.7)");
  glow.addColorStop(1, "rgba(247,220,166,0)");
  context.fillStyle = glow;
  context.fillRect(45, 300, 910, 180);
  context.restore();
}

function drawDawnEmergency(context) {
  const x = shipX(0.82);
  const y = TASK_Y[2];
  context.save();
  context.fillStyle = "rgba(224,167,105,.9)";
  context.fillRect(x, y - 36, 4, 38);
  context.beginPath();
  context.arc(x + 2, y - 40, 8, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawFrame(context) {
  context.save();
  context.strokeStyle = "rgba(239,231,211,.12)";
  context.lineWidth = 2;
  context.strokeRect(1, 1, WIDTH - 2, HEIGHT - 2);
  context.restore();
}

function blend(from, to, amount) {
  const start = from.match(/\w\w/g).map((part) => parseInt(part, 16));
  const end = to.match(/\w\w/g).map((part) => parseInt(part, 16));
  const channels = start.map((value, index) => Math.round(value + (end[index] - value) * amount));
  return `rgb(${channels.join(",")})`;
}

