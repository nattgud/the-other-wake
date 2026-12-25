// Sound. Every layer and effect is synthesised with Web Audio unless a file is
// provided in /assets/manifest.json (see public/assets/README.md).
import { customAudio, customAudioOptions } from "../assets/assets.js";

const METAL_FLOORS = new Set(["engine", "engine-upper", "stokehold", "boiler-top", "tunnel", "bunker", "casing", "steering", "hold", "store", "forepeak"]);

export class SoundSystem {
  constructor() {
    this.ctx = null;
    this.volumes = { master: 0.85, music: 0.6, effects: 0.9 };
    this.buffers = new Map();
    this.music = { key: null, track: null, next: 0 };
    this.lastStep = 0;
    this.creakTimer = 2;
  }

  // Must be called from a user gesture.
  async start() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volumes.master;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.ratio.value = 4;
    this.master.connect(compressor).connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.volumes.effects;
    this.sfx.connect(this.master);
    this.ambience = ctx.createGain();
    this.ambience.gain.value = this.volumes.effects;
    this.ambience.connect(this.master);
    this.noise = makeNoise(ctx, 4);
    this.brown = makeBrownNoise(ctx, 6);
    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = this.volumes.music;
    this.musicBus.connect(this.master);
    // The files load while the night begins; nothing waits for them
    this.buildLayers();
  }

  async buildLayers() {
    const ctx = this.ctx;
    const layer = async (name, fallbackBuffer, filterType, frequency, q = 0.7) => {
      const urls = customAudio("ambience", name);
      const custom = urls.length ? await this.loadBuffer(urls[0]) : null;
      const source = ctx.createBufferSource();
      source.buffer = custom ?? fallbackBuffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = custom ? "lowpass" : filterType;
      filter.frequency.value = custom ? 20000 : frequency;
      filter.Q.value = q;
      const muffle = ctx.createBiquadFilter();
      muffle.type = "lowpass";
      muffle.frequency.value = 18000;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(filter).connect(muffle).connect(gain).connect(this.ambience);
      source.start(0, Math.random() * (source.buffer.duration - 0.1));
      const volume = customAudioOptions("ambience", name).volume ?? 1;
      return { source, filter, muffle, gain, custom: Boolean(custom), volume };
    };
    const [wind, gust, sea, rain, engine, hull] = await Promise.all([
      layer("wind", this.noise, "bandpass", 500, 0.8),
      layer("wind-gust", this.noise, "bandpass", 900, 7),
      layer("sea", this.brown, "lowpass", 420),
      layer("rain", this.noise, "highpass", 1800),
      layer("engine", makeEngineCycle(ctx), "lowpass", 1400),
      layer("hull", this.brown, "lowpass", 90),
    ]);
    this.layers = { wind, gust, sea, rain, engine, hull };
  }

  async loadBuffer(url) {
    if (this.buffers.has(url)) return this.buffers.get(url);
    const promise = fetch(url)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.status))))
      .then((data) => this.ctx.decodeAudioData(data))
      .catch((error) => {
        console.warn(`[audio] Could not load ${url}; using the synthesised sound.`, error);
        return null;
      });
    this.buffers.set(url, promise);
    return promise;
  }

  setVolume(kind, value) {
    this.volumes[kind] = value;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (kind === "master") this.master.gain.setTargetAtTime(value, now, 0.05);
    if (kind === "effects") {
      this.sfx.gain.setTargetAtTime(value, now, 0.05);
      this.ambience.gain.setTargetAtTime(value, now, 0.05);
    }
    if (kind === "music") this.musicBus.gain.setTargetAtTime(value, now, 0.05);
  }

  // Called every frame with what the listener can hear.
  update(listener, conditions, ship, dt) {
    if (!this.ctx || !this.layers) return;
    const now = this.ctx.currentTime;
    const { weather } = conditions;
    const L = this.layers;
    const outdoors = listener.outdoors ? 1 : 0;
    const set = (param, value, time = 0.25) => param.setTargetAtTime(value, now, time);
    const exposure = outdoors ? 1 : listener.underDeck ? 0.12 : 0.3;
    const muffle = outdoors ? 16000 : listener.underDeck ? 380 : 900;

    set(L.wind.gain.gain, Math.min(0.7, (weather.wind / 25) ** 1.5 * 0.55 * exposure + 0.01) * L.wind.volume);
    if (!L.wind.custom) set(L.wind.filter.frequency, 280 + weather.wind * 28);
    set(L.wind.muffle.frequency, muffle);
    const gustiness = Math.max(0, Math.sin(now * 0.37) + Math.sin(now * 0.91 + 1) - 0.6);
    set(L.gust.gain.gain, (weather.wind / 25) ** 2 * 0.12 * gustiness * exposure * L.gust.volume, 0.5);
    if (!L.gust.custom) set(L.gust.filter.frequency, 600 + weather.wind * 35 + Math.sin(now * 1.3) * 120, 0.4);
    set(L.gust.muffle.frequency, muffle);

    const surge = Math.min(1, Math.abs(ship.heaveVel) * 0.6 + Math.abs(ship.pitchVel) * 8);
    set(L.sea.gain.gain, (0.06 + weather.waves * 0.05 + surge * 0.15) * (listener.underDeck ? 0.8 : 1) * L.sea.volume, 0.3);
    if (!L.sea.custom) set(L.sea.filter.frequency, 260 + weather.waves * 80 + surge * 300);
    set(L.sea.muffle.frequency, listener.underDeck ? 260 : outdoors ? 16000 : 1200);

    const rainExposure = outdoors ? 1 : listener.underDeck ? 0.05 : 0.35;
    set(L.rain.gain.gain, weather.rain * 0.3 * rainExposure * L.rain.volume);
    set(L.rain.muffle.frequency, outdoors ? 16000 : 700);

    const engineNear = 1 / (1 + (listener.engineDistance / 7) ** 2);
    set(L.engine.gain.gain, (0.05 + engineNear * 0.5) * L.engine.volume);
    set(L.engine.muffle.frequency, 300 + engineNear * 6000);

    const strain = Math.min(1, Math.abs(ship.pitchVel) * 10 + weather.waves * 0.08);
    set(L.hull.gain.gain, (listener.underDeck ? 0.25 : 0.08) * strain * L.hull.volume);

    // Creaks and groans of the hull working in a seaway
    this.creakTimer -= dt * (0.25 + strain * 1.6);
    if (this.creakTimer <= 0) {
      this.creakTimer = 1.5 + Math.random() * 5;
      this.play("creak", { volume: (listener.outdoors ? 0.3 : 0.7) * (0.4 + strain) });
    }
  }

  footstep(room) {
    this.play(METAL_FLOORS.has(room?.kind) ? "footstep-metal" : "footstep-wood", { volume: 0.5 });
  }

  async play(name, { volume = 1, delay = 0, distance = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const asked = ctx.currentTime;
    const urls = customAudio("sounds", name);
    if (urls.length) {
      const buffer = await this.loadBuffer(urls[Math.floor(Math.random() * urls.length)]);
      if (buffer) {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const options = customAudioOptions("sounds", name);
        // The same recording never sounds quite the same twice, unless it has a note of its own
        source.playbackRate.value = 1 + (Math.random() * 2 - 1) * (options.vary ?? 0.06);
        const gain = ctx.createGain();
        gain.gain.value = volume * (options.volume ?? 1) * (1 - distance * 0.6);
        let out = source;
        if (distance > 0) {
          // Far off, only the low end carries
          const far = ctx.createBiquadFilter();
          far.type = "lowpass";
          far.frequency.value = 6000 * (1 - Math.min(1, distance)) ** 2 + 250;
          out = source.connect(far);
        }
        out.connect(gain).connect(this.sfx);
        source.start(Math.max(ctx.currentTime, asked + delay));
        return;
      }
    }
    const synth = SYNTHS[name];
    if (synth) synth(ctx, this.sfx, Math.max(ctx.currentTime, asked + delay), volume, this, distance);
  }

  // Change to another music cue. A cue with several tracks plays them in turn, with a
  // stretch of nothing but wind and engine between them (`gap`, in seconds).
  setMusic(key) {
    if (this.music.key === key || !this.ctx) return;
    this.music.key = key;
    clearTimeout(this.music.timer);
    this.stopTrack();
    if (key && customAudio("music", key).length) this.playTrack(key, Math.floor(Math.random() * 100));
  }

  stopTrack() {
    const track = this.music.track;
    if (!track) return;
    this.music.track = null;
    track.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 1);
    setTimeout(() => {
      track.element.pause();
      track.gain.disconnect();
      URL.revokeObjectURL(track.element.src);
    }, 5000);
  }

  async playTrack(key, index) {
    const urls = customAudio("music", key);
    const { volume = 1, gap = 0 } = customAudioOptions("music", key);
    const url = urls[index % urls.length];
    try {
      // Fetched whole: phones refuse to stream from a server that cannot send parts of a file
      const response = await fetch(url);
      if (!response.ok) throw new Error(response.status);
      const blob = await response.blob();
      if (this.music.key !== key) return; // the night has moved on meanwhile
      const element = new Audio(URL.createObjectURL(blob));
      element.loop = !gap;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      this.ctx.createMediaElementSource(element).connect(gain).connect(this.musicBus);
      gain.gain.setTargetAtTime(volume, this.ctx.currentTime, 1.2);
      this.music.track = { element, gain };
      element.addEventListener("ended", () => {
        if (this.music.track?.element !== element) return;
        this.stopTrack();
        this.music.timer = setTimeout(() => this.playTrack(key, index + 1), gap * (0.6 + Math.random() * 0.8) * 1000);
      });
      // A browser that wants a touch first gets another chance at the next one
      element.play().catch(() => addEventListener("pointerdown", () => element.play().catch(() => {}), { once: true }));
    } catch (error) {
      console.warn(`[audio] Could not load ${url}; no music for now.`, error);
    }
  }
}

function makeNoise(ctx, seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function makeBrownNoise(ctx, seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  return buffer;
}

// One revolution of a triple-expansion engine at 72 rpm: six beats, clank and hiss.
function makeEngineCycle(ctx) {
  const seconds = 60 / 72;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.round(rate * seconds), rate);
  const data = buffer.getChannelData(0);
  const beats = 6;
  for (let b = 0; b < beats; b += 1) {
    const start = Math.round((b / beats) * data.length);
    const accent = b % 2 === 0 ? 1 : 0.65;
    for (let i = 0; i < rate * 0.12 && start + i < data.length; i += 1) {
      const t = i / rate;
      const env = Math.exp(-t * 32);
      data[start + i] += Math.sin(2 * Math.PI * 48 * t) * env * 0.8 * accent;
      data[start + i] += (Math.random() * 2 - 1) * Math.exp(-t * 90) * 0.18 * accent;
    }
    // Valve clack
    const clack = start + Math.round(rate * 0.05);
    for (let i = 0; i < rate * 0.02 && clack + i < data.length; i += 1) {
      const t = i / rate;
      data[clack + i] += Math.sin(2 * Math.PI * 1300 * t) * Math.exp(-t * 300) * 0.12;
    }
  }
  for (let i = 0; i < data.length; i += 1) data[i] += (Math.random() * 2 - 1) * 0.025;
  return buffer;
}

function envelope(ctx, destination, when, attack, hold, release, peak) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), when + attack);
  gain.gain.setValueAtTime(Math.max(0.0002, peak), when + attack + hold);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + hold + release);
  gain.connect(destination);
  return gain;
}

function noiseBurst(ctx, system, destination, when, duration, type, frequency, q, peak, attack = 0.002) {
  const source = ctx.createBufferSource();
  source.buffer = system.noise;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = envelope(ctx, destination, when, attack, 0, duration, peak);
  source.connect(filter).connect(gain);
  source.start(when, Math.random() * 3);
  source.stop(when + attack + duration + 0.05);
  return filter;
}

function tone(ctx, destination, when, frequency, duration, peak, type = "sine", attack = 0.003) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = frequency;
  const gain = envelope(ctx, destination, when, attack, 0, duration, peak);
  osc.connect(gain);
  osc.start(when);
  osc.stop(when + attack + duration + 0.05);
  return osc;
}

// A thin, inhuman scream: two sawtooths beating, swept up and down through a narrow band
function shriek(ctx, out, when, volume, length = 0.9) {
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.setValueAtTime(1800, when);
  band.frequency.linearRampToValueAtTime(2600, when + length * 0.3);
  band.frequency.linearRampToValueAtTime(1200, when + length);
  band.Q.value = 6;
  band.connect(envelope(ctx, out, when, 0.02, length * 0.4, length * 0.6, 0.35 * volume));
  for (const detune of [0, 37]) {
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(820, when);
    osc.frequency.linearRampToValueAtTime(1150, when + length * 0.3);
    osc.frequency.exponentialRampToValueAtTime(500, when + length);
    osc.connect(band);
    osc.start(when);
    osc.stop(when + length + 0.1);
  }
}

const SYNTHS = {
  "footstep-metal"(ctx, out, when, volume, system) {
    noiseBurst(ctx, system, out, when, 0.07, "bandpass", 2400 + Math.random() * 600, 2, 0.25 * volume);
    tone(ctx, out, when, 180 + Math.random() * 40, 0.06, 0.2 * volume);
  },
  "footstep-wood"(ctx, out, when, volume, system) {
    noiseBurst(ctx, system, out, when, 0.09, "lowpass", 700 + Math.random() * 200, 0.8, 0.35 * volume);
    tone(ctx, out, when, 110 + Math.random() * 20, 0.08, 0.18 * volume);
  },
  ladder(ctx, out, when, volume, system) {
    tone(ctx, out, when, 820 + Math.random() * 60, 0.18, 0.06 * volume, "triangle");
    tone(ctx, out, when, 1240 + Math.random() * 80, 0.12, 0.04 * volume);
    noiseBurst(ctx, system, out, when, 0.04, "bandpass", 3000, 3, 0.12 * volume);
  },
  "lantern-hang"(ctx, out, when, volume, system) {
    tone(ctx, out, when, 1900, 0.25, 0.05 * volume, "triangle");
    tone(ctx, out, when + 0.07, 2600, 0.2, 0.03 * volume);
    noiseBurst(ctx, system, out, when, 0.05, "highpass", 3000, 1, 0.08 * volume);
  },
  "lantern-take"(ctx, out, when, volume, system) {
    tone(ctx, out, when, 1500, 0.2, 0.05 * volume, "triangle");
    noiseBurst(ctx, system, out, when, 0.06, "bandpass", 2500, 2, 0.08 * volume);
  },
  bell(ctx, out, when, volume) {
    const f = 520;
    for (const [ratio, amp, decay] of [[1, 0.25, 3.5], [2.0, 0.14, 2.5], [2.4, 0.12, 2.2], [3.0, 0.08, 1.6], [4.2, 0.06, 1.0], [0.5, 0.08, 4]]) {
      tone(ctx, out, when, f * ratio, decay, amp * volume);
      tone(ctx, out, when + 0.9, f * ratio, decay, amp * volume * 0.9);
    }
  },
  whistle(ctx, out, when, volume, system) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 1600;
    const gain = envelope(ctx, out, when, 0.25, 2.2, 0.8, 0.12 * volume);
    filter.connect(gain);
    for (const f of [182, 228, 273]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f * 0.94, when);
      osc.frequency.linearRampToValueAtTime(f, when + 0.3);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + 3.4);
    }
    noiseBurst(ctx, system, out, when, 3.0, "bandpass", 2000, 1.5, 0.05 * volume, 0.2);
  },
  thunder(ctx, out, when, volume, system, distance) {
    const filter = noiseBurst(ctx, system, out, when, 4 + distance * 2, "lowpass", 260 - distance * 140, 0.6, 0.9 * volume * (1.15 - distance), 0.05 + distance * 0.3);
    filter.frequency.setValueAtTime(600 - distance * 300, when);
    filter.frequency.exponentialRampToValueAtTime(70, when + 4);
    const crack = noiseBurst(ctx, system, out, when, 0.6, "lowpass", 1800, 0.5, 0.3 * volume * (1 - distance));
    crack.frequency.exponentialRampToValueAtTime(200, when + 0.6);
  },
  creak(ctx, out, when, volume, system) {
    // Stick-slip creak: a buzzy tone chopped by a fast tremolo, through a resonant band
    const duration = 0.4 + Math.random() * 1.1;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    const base = 55 + Math.random() * 60;
    osc.frequency.setValueAtTime(base, when);
    osc.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.8), when + duration);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 350 + Math.random() * 700;
    band.Q.value = 9;
    const chop = ctx.createGain();
    const lfo = ctx.createOscillator();
    lfo.type = "square";
    lfo.frequency.value = 18 + Math.random() * 30;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.5;
    lfo.connect(lfoGain).connect(chop.gain);
    chop.gain.value = 0.5;
    const gain = envelope(ctx, out, when, 0.12, duration * 0.5, duration * 0.5, 0.11 * volume);
    osc.connect(band).connect(chop).connect(gain);
    osc.start(when);
    lfo.start(when);
    osc.stop(when + duration + 0.3);
    lfo.stop(when + duration + 0.3);
  },
  "wave-hit"(ctx, out, when, volume, system) {
    tone(ctx, out, when, 42, 0.6, 0.5 * volume);
    noiseBurst(ctx, system, out, when + 0.05, 1.4, "lowpass", 1200, 0.5, 0.35 * volume, 0.04);
  },
  alarm(ctx, out, when, volume) {
    // Fire-alarm gong: a quick run of hard strokes
    for (let i = 0; i < 6; i += 1) {
      tone(ctx, out, when + i * 0.16, 880, 0.5, 0.09 * volume, "square");
      tone(ctx, out, when + i * 0.16, 1310, 0.35, 0.05 * volume);
    }
  },
  telegraph(ctx, out, when, volume, system) {
    for (const d of [0, 0.22]) {
      tone(ctx, out, when + d, 1180, 0.9, 0.1 * volume);
      tone(ctx, out, when + d, 2360, 0.5, 0.04 * volume);
    }
    noiseBurst(ctx, system, out, when, 0.08, "bandpass", 1800, 2, 0.15 * volume);
  },
  valve(ctx, out, when, volume, system) {
    noiseBurst(ctx, system, out, when, 0.25, "bandpass", 900, 4, 0.2 * volume);
    tone(ctx, out, when, 140, 0.2, 0.12 * volume, "triangle");
  },
  strike(ctx, out, when, volume, system) {
    // A maul ringing on a wedge
    tone(ctx, out, when, 620, 0.35, 0.16 * volume, "triangle");
    tone(ctx, out, when, 1490, 0.18, 0.06 * volume);
    noiseBurst(ctx, system, out, when, 0.06, "highpass", 2500, 1, 0.25 * volume);
  },
  miss(ctx, out, when, volume, system) {
    tone(ctx, out, when, 95, 0.25, 0.18 * volume, "triangle");
    noiseBurst(ctx, system, out, when, 0.12, "lowpass", 500, 1, 0.2 * volume);
  },
  door(ctx, out, when, volume, system) {
    tone(ctx, out, when, 70, 0.6, 0.35 * volume);
    noiseBurst(ctx, system, out, when, 0.3, "lowpass", 900, 0.7, 0.3 * volume);
    tone(ctx, out, when + 0.35, 95, 0.4, 0.25 * volume);
  },
  timber(ctx, out, when, volume, system) {
    noiseBurst(ctx, system, out, when, 0.12, "lowpass", 600, 0.8, 0.35 * volume);
    tone(ctx, out, when, 160, 0.15, 0.15 * volume, "triangle");
  },
  knock(ctx, out, when, volume, system) {
    // A blow on the hull from outside: a dull thud and the plating's ring
    tone(ctx, out, when, 34, 0.9, 0.7 * volume);
    tone(ctx, out, when, 52, 0.5, 0.35 * volume);
    noiseBurst(ctx, system, out, when, 0.35, "lowpass", 260, 0.7, 0.5 * volume);
    tone(ctx, out, when + 0.02, 173, 2.2, 0.05 * volume, "triangle");
    tone(ctx, out, when + 0.02, 241, 1.6, 0.03 * volume, "triangle");
  },
  scrape(ctx, out, when, volume, system) {
    // Something hard dragged along the bottom plating, stern to bow
    const duration = 12;
    const filter = noiseBurst(ctx, system, out, when, duration, "bandpass", 380, 4, 0.5 * volume, 1.2);
    filter.frequency.setValueAtTime(260, when);
    filter.frequency.linearRampToValueAtTime(520, when + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(300, when + duration);
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(38, when);
    osc.frequency.linearRampToValueAtTime(29, when + duration);
    const band = ctx.createBiquadFilter();
    band.type = "lowpass";
    band.frequency.value = 220;
    const gain = envelope(ctx, out, when, 1.5, duration - 3, 2, 0.18 * volume);
    osc.connect(band).connect(gain);
    osc.start(when);
    osc.stop(when + duration + 0.5);
  },
  groan(ctx, out, when, volume, system) {
    // The hull, or something against it, under enormous strain
    const duration = 5.5;
    for (const [f0, f1, peak] of [[31, 22, 0.35], [46, 33, 0.18], [93, 61, 0.05]]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f0, when);
      osc.frequency.exponentialRampToValueAtTime(f1, when + duration);
      const band = ctx.createBiquadFilter();
      band.type = "lowpass";
      band.frequency.value = 360;
      const gain = envelope(ctx, out, when, 1.2, duration - 2.5, 1.3, peak * volume);
      osc.connect(band).connect(gain);
      osc.start(when);
      osc.stop(when + duration + 0.2);
    }
    noiseBurst(ctx, system, out, when, duration, "lowpass", 120, 0.5, 0.3 * volume, 1);
    // and through it, something that is almost a voice
    const formant = ctx.createBiquadFilter();
    formant.type = "bandpass";
    formant.Q.value = 6;
    formant.frequency.setValueAtTime(240, when + 1);
    formant.frequency.linearRampToValueAtTime(560, when + 3);
    formant.frequency.linearRampToValueAtTime(200, when + duration);
    formant.connect(envelope(ctx, out, when + 1, 1.2, 1.8, 2.3, 0.3 * volume));
    const voice = ctx.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(62, when + 1);
    voice.frequency.linearRampToValueAtTime(49, when + duration);
    voice.connect(formant);
    voice.start(when + 1);
    voice.stop(when + duration + 0.3);
  },
  "leviathan-near"(ctx, out, when, volume, system) {
    // Something very large coming up alongside: a pressure you feel, then a moan you hear
    const duration = 10;
    tone(ctx, out, when, 28, duration, 0.45 * volume, "sine", 4);
    tone(ctx, out, when, 29.6, duration, 0.4 * volume, "sine", 4);
    tone(ctx, out, when, 56, duration * 0.9, 0.16 * volume, "sine", 5);
    tone(ctx, out, when, 59.1, duration * 0.9, 0.14 * volume, "sine", 5);
    noiseBurst(ctx, system, out, when, duration, "lowpass", 170, 0.7, 0.45 * volume, 6);
    // The moan: a throat the size of a church, almost a voice
    const formant = ctx.createBiquadFilter();
    formant.type = "bandpass";
    formant.Q.value = 5;
    formant.frequency.setValueAtTime(180, when + 3);
    formant.frequency.linearRampToValueAtTime(620, when + 6.5);
    formant.frequency.linearRampToValueAtTime(260, when + duration);
    const moan = envelope(ctx, out, when + 3, 2.2, 2.5, 2.3, 0.5 * volume);
    formant.connect(moan);
    for (const [f, detune] of [[55, 0], [55, 9], [82.5, -6]]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.detune.value = detune;
      osc.frequency.setValueAtTime(f, when + 3);
      osc.frequency.linearRampToValueAtTime(f * 0.86, when + 6);
      osc.frequency.linearRampToValueAtTime(f * 1.08, when + duration);
      osc.connect(formant);
      osc.start(when + 3);
      osc.stop(when + duration + 0.3);
    }
    // Her plates creaking under the pressure of the water it pushes
    for (let i = 0; i < 6; i += 1) {
      const at = when + 2 + Math.random() * 7;
      noiseBurst(ctx, system, out, at, 0.35 + Math.random() * 0.5, "bandpass", 700 + Math.random() * 900, 9, 0.12 * volume, 0.08);
      tone(ctx, out, at, 160 + Math.random() * 120, 0.6, 0.04 * volume, "triangle");
    }
  },
  "leviathan-pass"(ctx, out, when, volume, system) {
    // It strikes her side and drags its length along her: a blow, a grinding roar, the ship ringing
    const duration = 11;
    // The blow
    const sub = ctx.createOscillator();
    sub.frequency.setValueAtTime(70, when);
    sub.frequency.exponentialRampToValueAtTime(19, when + 1.8);
    sub.connect(envelope(ctx, out, when, 0.01, 0.3, 2.2, 0.9 * volume));
    sub.start(when);
    sub.stop(when + 2.6);
    noiseBurst(ctx, system, out, when, 1.4, "lowpass", 420, 0.8, 0.9 * volume, 0.005);
    tone(ctx, out, when, 110, 0.9, 0.3 * volume, "triangle", 0.005);
    // The roar of its passing
    noiseBurst(ctx, system, out, when, duration, "lowpass", 180, 0.6, 0.6 * volume, 0.4);
    const grind = noiseBurst(ctx, system, out, when + 0.2, duration - 1, "bandpass", 520, 3, 0.35 * volume, 0.6);
    grind.frequency.setValueAtTime(620, when + 0.2);
    grind.frequency.linearRampToValueAtTime(240, when + duration);
    // A growl beneath the roar, beating and shuddering
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.setValueAtTime(520, when);
    low.frequency.linearRampToValueAtTime(160, when + duration);
    const throb = ctx.createGain();
    throb.gain.value = 0.6;
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(7, when);
    lfo.frequency.linearRampToValueAtTime(2.5, when + duration);
    const depth = ctx.createGain();
    depth.gain.value = 0.4;
    lfo.connect(depth).connect(throb.gain);
    low.connect(throb).connect(envelope(ctx, out, when + 0.1, 0.5, duration - 4, 3.2, 0.55 * volume));
    for (const f of [38, 41, 57, 76.5]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, when);
      osc.frequency.linearRampToValueAtTime(f * 0.8, when + duration);
      osc.connect(low);
      osc.start(when);
      osc.stop(when + duration + 0.2);
    }
    lfo.start(when);
    lfo.stop(when + duration + 0.2);
    // Every plate in her ringing like a bell
    for (const [f, peak] of [[173, 0.12], [241, 0.09], [389, 0.06], [577, 0.035], [911, 0.02]]) tone(ctx, out, when + 0.01, f * (0.99 + Math.random() * 0.02), 6.5, peak * volume, "triangle", 0.004);
    // And, as it goes, a long falling call out of the deep
    const call = ctx.createBiquadFilter();
    call.type = "bandpass";
    call.Q.value = 3;
    call.frequency.setValueAtTime(700, when + 4);
    call.frequency.linearRampToValueAtTime(240, when + 10);
    call.connect(envelope(ctx, out, when + 4, 1.5, 2.5, 3, 0.35 * volume));
    const voice = ctx.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(150, when + 4);
    voice.frequency.exponentialRampToValueAtTime(58, when + 11);
    voice.connect(call);
    voice.start(when + 4);
    voice.stop(when + 11.5);
  },
  rifle(ctx, out, when, volume, system) {
    // A .303 in a steel space: a crack that slaps off every bulkhead
    noiseBurst(ctx, system, out, when, 0.06, "highpass", 1800, 0.7, 1.1 * volume, 0.001);
    noiseBurst(ctx, system, out, when, 0.5, "lowpass", 900, 0.6, 0.8 * volume, 0.002);
    tone(ctx, out, when, 90, 0.25, 0.5 * volume, "sine", 0.002);
    noiseBurst(ctx, system, out, when + 0.08, 0.7, "bandpass", 600, 1.2, 0.25 * volume, 0.01);
  },
  "rifle-bolt"(ctx, out, when, volume, system) {
    noiseBurst(ctx, system, out, when, 0.04, "bandpass", 3200, 4, 0.3 * volume);
    noiseBurst(ctx, system, out, when + 0.18, 0.05, "bandpass", 2600, 4, 0.35 * volume);
    tone(ctx, out, when + 0.18, 1900, 0.06, 0.05 * volume, "triangle");
  },
  gun(ctx, out, when, volume, system) {
    // The 4-inch: a slam you feel in your chest, and the whole ship shivering
    const sub = ctx.createOscillator();
    sub.frequency.setValueAtTime(80, when);
    sub.frequency.exponentialRampToValueAtTime(24, when + 0.9);
    sub.connect(envelope(ctx, out, when, 0.003, 0.1, 1.2, 1.2 * volume));
    sub.start(when);
    sub.stop(when + 1.5);
    noiseBurst(ctx, system, out, when, 0.15, "highpass", 1200, 0.7, 1.0 * volume, 0.001);
    noiseBurst(ctx, system, out, when, 2.4, "lowpass", 500, 0.6, 0.9 * volume, 0.003);
    for (const f of [173, 241, 389]) tone(ctx, out, when + 0.01, f, 2, 0.05 * volume, "triangle", 0.004);
  },
  wet(ctx, out, when, volume, system) {
    // Water where there should be none: a slap on the plates, then slow, heavy dripping
    noiseBurst(ctx, system, out, when, 0.35, "lowpass", 500, 0.9, 0.6 * volume, 0.01);
    for (let i = 0; i < 9; i += 1) {
      const t = when + 0.6 + i * (0.35 + Math.random() * 0.4);
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(900 + Math.random() * 500, t);
      osc.frequency.exponentialRampToValueAtTime(1800 + Math.random() * 600, t + 0.05);
      osc.connect(envelope(ctx, out, t, 0.002, 0, 0.07, 0.12 * volume));
      osc.start(t);
      osc.stop(t + 0.1);
    }
  },
  boarders(ctx, out, when, volume, system) {
    // Something wet slapping onto the deck, then many hard feet, then a shriek
    noiseBurst(ctx, system, out, when, 0.5, "lowpass", 700, 0.8, 0.7 * volume, 0.01);
    for (let i = 0; i < 26; i += 1) noiseBurst(ctx, system, out, when + 0.4 + i * 0.06 + Math.random() * 0.03, 0.03, "bandpass", 2800 + Math.random() * 1500, 6, 0.18 * volume);
    shriek(ctx, out, when + 1.2, volume * 0.8);
  },
  seize(ctx, out, when, volume, system) {
    shriek(ctx, out, when, volume);
    noiseBurst(ctx, system, out, when, 0.6, "bandpass", 500, 2, 0.5 * volume, 0.01);
  },
  "creature-hit"(ctx, out, when, volume, system) {
    noiseBurst(ctx, system, out, when, 0.12, "lowpass", 600, 1, 0.6 * volume, 0.002);
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(700, when);
    osc.frequency.exponentialRampToValueAtTime(260, when + 0.35);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1100;
    band.Q.value = 3;
    osc.connect(band).connect(envelope(ctx, out, when, 0.01, 0.05, 0.3, 0.3 * volume));
    osc.start(when);
    osc.stop(when + 0.5);
  },
  "creature-die"(ctx, out, when, volume, system) {
    shriek(ctx, out, when, volume, 1.4);
    noiseBurst(ctx, system, out, when + 0.2, 0.8, "lowpass", 400, 0.8, 0.6 * volume, 0.02);
  },
  limb(ctx, out, when, volume, system) {
    // Something huge coming up out of the sea beside her: a rushing roar of water
    noiseBurst(ctx, system, out, when, 3.5, "lowpass", 600, 0.7, 0.8 * volume, 0.6);
    noiseBurst(ctx, system, out, when + 0.5, 2.5, "bandpass", 1500, 0.8, 0.25 * volume, 0.8);
    tone(ctx, out, when, 32, 3, 0.4 * volume, "sine", 1);
  },
  "limb-slam"(ctx, out, when, volume, system) {
    const sub = ctx.createOscillator();
    sub.frequency.setValueAtTime(65, when);
    sub.frequency.exponentialRampToValueAtTime(20, when + 1.4);
    sub.connect(envelope(ctx, out, when, 0.005, 0.2, 1.6, 1.1 * volume));
    sub.start(when);
    sub.stop(when + 2);
    noiseBurst(ctx, system, out, when, 1.6, "lowpass", 380, 0.8, 1.0 * volume, 0.003);
    noiseBurst(ctx, system, out, when, 0.4, "bandpass", 2200, 1.5, 0.4 * volume, 0.002);
    for (const f of [131, 197, 283, 412]) tone(ctx, out, when + 0.01, f * (0.98 + Math.random() * 0.04), 3, 0.08 * volume, "triangle", 0.003);
  },
  roar(ctx, out, when, volume, system) {
    // Its voice: too low to be a voice, too much like one not to be
    const duration = 6;
    const formant = ctx.createBiquadFilter();
    formant.type = "bandpass";
    formant.Q.value = 2.5;
    formant.frequency.setValueAtTime(220, when);
    formant.frequency.linearRampToValueAtTime(760, when + 1.6);
    formant.frequency.linearRampToValueAtTime(300, when + duration);
    formant.connect(envelope(ctx, out, when, 0.8, 3, 2, 0.9 * volume));
    for (const [f, detune] of [[46, 0], [46, 14], [69, -9], [92, 5]]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.detune.value = detune;
      osc.frequency.setValueAtTime(f * 0.8, when);
      osc.frequency.linearRampToValueAtTime(f, when + 1.2);
      osc.frequency.linearRampToValueAtTime(f * 0.7, when + duration);
      osc.connect(formant);
      osc.start(when);
      osc.stop(when + duration + 0.2);
    }
    tone(ctx, out, when, 23, duration, 0.6 * volume, "sine", 1);
    noiseBurst(ctx, system, out, when, duration, "lowpass", 220, 0.7, 0.6 * volume, 0.8);
  },
  rewind(ctx, out, when, volume, system) {
    // Played backwards: a bell and a sea that swell up out of nothing and stop dead
    const swell = 3;
    for (const [ratio, amp] of [[1, 0.2], [2.0, 0.12], [2.4, 0.1], [3.0, 0.07], [0.5, 0.1]]) tone(ctx, out, when, 520 * ratio, 0.03, amp * volume, "sine", swell);
    noiseBurst(ctx, system, out, when, 0.03, "bandpass", 900, 0.7, 0.5 * volume, swell);
    noiseBurst(ctx, system, out, when, 0.03, "lowpass", 220, 0.7, 0.6 * volume, swell);
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(48, when);
    osc.frequency.exponentialRampToValueAtTime(1400, when + swell);
    const low = ctx.createBiquadFilter();
    low.type = "lowpass";
    low.frequency.value = 1800;
    osc.connect(low).connect(envelope(ctx, out, when, swell, 0, 0.03, 0.12 * volume));
    osc.start(when);
    osc.stop(when + swell + 0.1);
    // ...and the silence lands like a blow
    tone(ctx, out, when + swell, 32, 1.6, 0.9 * volume, "sine", 0.004);
    noiseBurst(ctx, system, out, when + swell, 0.5, "lowpass", 160, 0.8, 0.5 * volume, 0.003);
  },
  wings(ctx, out, when, volume, system) {
    // Thousands of birds settling: soft flutters that thicken, thin out, and stop
    for (let i = 0; i < 90; i += 1) {
      const t = 1 + (Math.random() + Math.random()) * 6;
      const beats = 3 + Math.floor(Math.random() * 4);
      const pitch = 500 + Math.random() * 900;
      for (let b = 0; b < beats; b += 1) noiseBurst(ctx, system, out, when + t + b * 0.07, 0.05, "bandpass", pitch, 0.9, 0.07 * volume, 0.012);
    }
  },
  scare(ctx, out, when, volume, system) {
    // A sting: a sudden shriek of bowed metal and a thud
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(1400, when);
    osc.frequency.exponentialRampToValueAtTime(380, when + 1.2);
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 1600;
    band.Q.value = 4;
    osc.connect(band).connect(envelope(ctx, out, when, 0.01, 0.3, 1, 0.45 * volume));
    osc.start(when);
    osc.stop(when + 1.5);
    tone(ctx, out, when, 40, 1, 0.8 * volume, "sine", 0.003);
    noiseBurst(ctx, system, out, when, 0.3, "lowpass", 300, 0.8, 0.6 * volume, 0.003);
  },
  "deep-horn"(ctx, out, when, volume, system) {
    // An answer out of the fog: like a ship's whistle, but far too deep
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    const gain = envelope(ctx, out, when, 1.4, 3.2, 2.4, 0.2 * volume);
    filter.connect(gain);
    for (const f of [41, 49.5, 61]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f * 0.9, when);
      osc.frequency.linearRampToValueAtTime(f, when + 1.5);
      osc.frequency.linearRampToValueAtTime(f * 0.97, when + 6.5);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + 7.2);
    }
  },
  rise(ctx, out, when, volume, system) {
    // A mountain coming up out of the sea: sub-bass and endless pouring water
    const duration = 22;
    tone(ctx, out, when, 21, duration, 0.6 * volume, "sine", 5);
    tone(ctx, out, when, 27.5, duration * 0.8, 0.3 * volume, "sine", 6);
    noiseBurst(ctx, system, out, when, duration, "lowpass", 140, 0.6, 0.7 * volume, 4);
    noiseBurst(ctx, system, out, when + 3, duration, "bandpass", 1400, 0.4, 0.22 * volume, 6);
  },
  "bulb-pop"(ctx, out, when, volume, system) {
    // A filament going: a tiny glassy pop and a fizz
    noiseBurst(ctx, system, out, when, 0.05, "highpass", 4000, 1, 0.12 * volume);
    tone(ctx, out, when, 3100, 0.12, 0.02 * volume, "triangle");
    noiseBurst(ctx, system, out, when + 0.03, 0.25, "bandpass", 7000, 2, 0.03 * volume);
  },
  ping(ctx, out, when, volume) {
    // The echo sounder: a clean ping into the sea, and a fainter one coming back
    tone(ctx, out, when, 1180, 1.1, 0.07 * volume, "sine", 0.002);
    tone(ctx, out, when, 2360, 0.3, 0.012 * volume, "sine", 0.002);
    tone(ctx, out, when + 0.42, 1172, 0.9, 0.025 * volume, "sine", 0.01);
  },
  morse(ctx, out, when, volume) {
    // A wireless call: short and long, faint through the set's speaker
    const pattern = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1];
    let t = when;
    for (const long of pattern) {
      tone(ctx, out, t, 720, long ? 0.24 : 0.08, 0.05 * volume, "square", 0.004);
      t += long ? 0.32 : 0.16;
    }
  },
  ui(ctx, out, when, volume) {
    tone(ctx, out, when, 660, 0.08, 0.05 * volume, "triangle");
  },
};
