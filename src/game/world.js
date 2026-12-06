// Time of day, weather and the sea. Everything here is a pure function of the ship's
// clock (minutes after 18:00) and the voyage seed, so every player sees the same night.

export const NIGHT_START_LABEL = "18:00";
export const REVEAL_AT = 705; // 05:45
export const NIGHT_END = 760; // 06:40

const G = 9.81;
export const SHIP_SPEED = 4.2; // m/s, about eight knots

export function formatClock(minutes) {
  const total = Math.floor(18 * 60 + Math.max(0, minutes)) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export function phaseName(minutes) {
  if (minutes < 55) return "First dog watch";
  if (minutes < 120) return "Last dog watch";
  if (minutes < 240) return "First watch";
  if (minutes < 480) return "Middle watch";
  if (minutes < REVEAL_AT) return "Morning watch";
  return "Dawn";
}

function keyframes(frames, t) {
  if (t <= frames[0][0]) return frames[0].slice(1);
  for (let index = 1; index < frames.length; index += 1) {
    const [time, ...values] = frames[index];
    if (t <= time) {
      const [prevTime, ...prev] = frames[index - 1];
      const amount = smooth((t - prevTime) / (time - prevTime));
      return prev.map((value, i) => value + (values[i] - value) * amount);
    }
  }
  return frames.at(-1).slice(1);
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

// [minute, wind m/s, significant wave m, rain 0-1, fog 0-1, cloud 0-1]
const WEATHER = [
  [0, 7, 1.1, 0, 0, 0.35],
  [60, 9, 1.5, 0, 0, 0.5],
  [150, 13, 2.3, 0.25, 0, 0.75],
  [240, 18, 3.4, 0.6, 0, 0.92],
  [300, 22, 4.4, 0.9, 0, 1],
  [420, 25, 5.0, 1, 0, 1],
  [480, 20, 4.2, 0.65, 0.1, 0.95],
  [540, 13, 3.0, 0.15, 0.5, 0.8],
  [600, 7, 2.0, 0, 0.85, 0.7],
  [660, 3, 1.0, 0, 0.6, 0.5],
  [700, 0.5, 0.22, 0, 0.25, 0.3],
  [760, 1, 0.3, 0, 0.1, 0.3],
];

export function hash(seed, n) {
  let h = (seed ^ Math.imul(n | 0, 0x27d4eb2d)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(seed, t) {
  const i = Math.floor(t);
  const f = smooth(t - i);
  return hash(seed, i) * (1 - f) + hash(seed, i + 1) * f;
}

export function getWeather(minutes, seed = 1) {
  const [wind, waves, rain, fog, cloud] = keyframes(WEATHER, minutes);
  const gust = valueNoise(seed + 11, minutes * 1.7) * 0.35 + valueNoise(seed + 12, minutes * 6.1) * 0.15 - 0.25;
  const squall = rain > 0.2 ? valueNoise(seed + 13, minutes / 9) : 0;
  return {
    wind: Math.max(0, wind * (1 + gust)),
    waves,
    rain: clamp(rain * (0.55 + squall * 0.75), 0, 1),
    fog,
    cloud,
  };
}

// Lightning runs on real simulation seconds (not the accelerated clock) so a flash
// lasts as long as a real one. Flashes come in short double flickers.
const BOLT_BUCKET = 5;

export function lightningStrikesBetween(fromSeconds, toSeconds, seed, rain) {
  const strikes = [];
  if (rain < 0.55) return strikes;
  for (let b = Math.floor(fromSeconds / BOLT_BUCKET) - 1; b <= Math.floor(toSeconds / BOLT_BUCKET); b += 1) {
    if (hash(seed + 31, b) > (rain - 0.5) * 0.4) continue;
    const at = (b + hash(seed + 32, b) * 0.8) * BOLT_BUCKET;
    if (at > fromSeconds && at <= toSeconds) strikes.push({ at, distance: 0.25 + hash(seed + 33, b) * 0.75, x: hash(seed + 34, b) });
  }
  return strikes;
}

export function lightningFlash(seconds, seed, rain) {
  let flash = 0;
  for (const strike of lightningStrikesBetween(seconds - 1.6, seconds, seed, rain)) {
    const age = seconds - strike.at;
    const power = 1.15 - strike.distance * 0.6;
    flash = Math.max(flash, power * (Math.exp(-age * 9) + (age > 0.16 ? Math.exp(-(age - 0.16) * 6) * 0.85 : 0)));
  }
  return clamp(flash, 0, 1);
}

// Sky lighting: ambient light colour falling on anything under open sky.
const SKY_LIGHT = [
  [0, 1.0, 0.9, 0.8],
  [40, 0.95, 0.72, 0.52],
  [62, 0.62, 0.4, 0.33],
  [82, 0.28, 0.2, 0.26],
  [110, 0.09, 0.09, 0.15],
  [140, 0.04, 0.045, 0.075],
  [670, 0.04, 0.045, 0.075],
  [700, 0.13, 0.12, 0.18],
  [725, 0.38, 0.32, 0.36],
  [760, 0.85, 0.74, 0.66],
];

// [minute, top r,g,b, horizon r,g,b] in 0-255
const SKY_COLOURS = [
  [0, 92, 128, 168, 238, 196, 150],
  [40, 70, 92, 138, 246, 162, 98],
  [62, 48, 52, 92, 214, 104, 72],
  [82, 26, 28, 54, 104, 62, 66],
  [110, 10, 13, 26, 30, 30, 44],
  [140, 4, 6, 12, 12, 15, 24],
  [670, 4, 6, 12, 12, 15, 24],
  [700, 14, 18, 34, 58, 48, 60],
  [725, 38, 46, 76, 176, 110, 88],
  [760, 86, 116, 156, 236, 190, 150],
];

export function getSky(minutes, weather) {
  const light = keyframes(SKY_LIGHT, minutes);
  const colours = keyframes(SKY_COLOURS, minutes);
  const overcast = weather.cloud * 0.55;
  const dim = 1 - overcast * 0.6;
  const moon = minutes > 150 && minutes < 640 ? (1 - weather.cloud) * 0.06 : 0;
  const flash = weather.lightning * 1.6;
  const ambient = light.map((value, i) => value * dim + moon * [0.7, 0.8, 1][i] + flash * [0.8, 0.85, 1][i]);
  const greyTop = (colours[0] + colours[1] + colours[2]) / 3;
  const greyBottom = (colours[3] + colours[4] + colours[5]) / 3;
  const mix = (value, grey) => value * (1 - overcast) + grey * 0.8 * overcast;
  return {
    ambient,
    top: [mix(colours[0], greyTop), mix(colours[1], greyTop), mix(colours[2], greyTop)],
    horizon: [mix(colours[3], greyBottom), mix(colours[4], greyBottom), mix(colours[5], greyBottom)],
    sunHeight: keyframes([[0, 0.32], [70, -0.02], [140, -0.4], [690, -0.4], [745, 0.02], [760, 0.1]], minutes)[0],
    darkness: clamp(1 - (light[0] + light[1] + light[2]) / 2.4, 0, 1),
  };
}

// The sea surface. x is ship-local metres; t is game seconds. Waves arrive from ahead.
const WAVE_COMPONENTS = [
  { length: 118, share: 0.5, phase: 0.3 },
  { length: 71, share: 0.32, phase: 2.1 },
  { length: 41, share: 0.16, phase: 4.0 },
  { length: 17, share: 0.06, phase: 1.2 },
  { length: 7.5, share: 0.025, phase: 5.1 },
];

export function seaHeight(x, seconds, waves) {
  let height = 0;
  for (const component of WAVE_COMPONENTS) {
    const k = (2 * Math.PI) / component.length;
    const speed = Math.sqrt((G * component.length) / (2 * Math.PI));
    const amplitude = waves * component.share * 0.5;
    height += amplitude * Math.sin(k * x + k * (speed + SHIP_SPEED) * seconds + component.phase);
  }
  return height;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
