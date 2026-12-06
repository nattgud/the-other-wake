// Procedural surface textures, generated once. Each texture covers `metres` x `metres`
// of ship surface; patterns are set up to be used in ship-local metre coordinates.

const PX = 128; // pixels per metre in the source textures

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function speckle(ctx, w, h, rand, count, colours, size = [1, 3]) {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = colours[Math.floor(rand() * colours.length)];
    const s = size[0] + rand() * (size[1] - size[0]);
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

// Painted steel plating with riveted seams; frames every 0.6 m are drawn separately.
function plating(base, seam, highlight, rust, seed, { rustAmount = 0.2, plateW = 2, plateH = 1.2 } = {}) {
  const w = PX * 4;
  const h = PX * 2.4;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  // Subtle plate-to-plate tone variation
  for (let py = 0; py < h; py += plateH * PX) {
    for (let px = 0; px < w; px += plateW * PX) {
      ctx.fillStyle = `rgba(${rand() > 0.5 ? "255,255,255" : "0,0,0"},${0.03 + rand() * 0.05})`;
      ctx.fillRect(px, py, plateW * PX, plateH * PX);
    }
  }
  speckle(ctx, w, h, rand, 2400, ["rgba(0,0,0,0.06)", "rgba(255,255,255,0.04)"], [1, 3]);
  // Rust weeping from rivets and seams
  for (let i = 0; i < 40 * rustAmount; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const length = 20 + rand() * 120;
    const gradient = ctx.createLinearGradient(x, y, x, y + length);
    gradient.addColorStop(0, rust);
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, 2 + rand() * 5, length);
  }
  // Seams and rivets
  ctx.strokeStyle = seam;
  ctx.lineWidth = 2;
  for (let py = 0; py <= h; py += plateH * PX) {
    ctx.beginPath();
    ctx.moveTo(0, py + 0.5);
    ctx.lineTo(w, py + 0.5);
    ctx.stroke();
    ctx.fillStyle = highlight;
    ctx.fillRect(0, py + 2, w, 1);
    for (let rx = 6; rx < w; rx += 12) {
      ctx.fillStyle = seam;
      ctx.beginPath();
      ctx.arc(rx, py + 7, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = highlight;
      ctx.fillRect(rx - 1.5, py + 5, 1.5, 1.5);
    }
  }
  for (let px = 0; px <= w; px += plateW * PX) {
    ctx.fillStyle = seam;
    ctx.fillRect(px, 0, 2, h);
    for (let ry = 6; ry < h; ry += 12) {
      ctx.beginPath();
      ctx.arc(px + 7, ry, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return { canvas, metresW: w / PX, metresH: h / PX };
}

function woodPanels(seed) {
  const w = PX * 3;
  const h = PX * 2.8;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  ctx.fillStyle = "#6b3a22";
  ctx.fillRect(0, 0, w, h);
  // Vertical grain
  for (let i = 0; i < 260; i += 1) {
    ctx.strokeStyle = `rgba(${rand() > 0.5 ? "40,18,8" : "140,86,50"},${0.12 + rand() * 0.2})`;
    ctx.lineWidth = 0.5 + rand() * 1.6;
    const x = rand() * w;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + rand() * 8 - 4, h * 0.3, x + rand() * 8 - 4, h * 0.7, x + rand() * 6 - 3, h);
    ctx.stroke();
  }
  // Raised panels with mouldings
  const panelW = PX * 0.75;
  for (let px = 0; px < w; px += panelW) {
    for (const [py, ph] of [[PX * 0.15, PX * 0.75], [PX * 1.05, PX * 1.2]]) {
      ctx.strokeStyle = "rgba(25,10,4,0.55)";
      ctx.lineWidth = 3;
      ctx.strokeRect(px + 10, py, panelW - 20, ph);
      ctx.strokeStyle = "rgba(200,140,90,0.25)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 13, py + 3, panelW - 26, ph - 6);
    }
  }
  // Dado rail and skirting
  ctx.fillStyle = "#3c1d0e";
  ctx.fillRect(0, PX * 0.98, w, 8);
  ctx.fillRect(0, h - PX * 0.42, w, PX * 0.42);
  ctx.fillStyle = "rgba(220,160,100,0.3)";
  ctx.fillRect(0, PX * 0.98, w, 2);
  return { canvas, metresW: w / PX, metresH: h / PX };
}

function coal(seed) {
  const w = PX * 2;
  const h = PX * 2;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  ctx.fillStyle = "#121212";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 3 + rand() * 9;
    ctx.fillStyle = `rgb(${18 + rand() * 22},${18 + rand() * 22},${20 + rand() * 24})`;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    for (let k = 1; k < 6; k += 1) {
      const a = (k / 6) * Math.PI * 2;
      const rr = r * (0.6 + rand() * 0.5);
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.fill();
    ctx.fillStyle = "rgba(170,180,200,0.18)";
    ctx.fillRect(x - r * 0.3, y - r * 0.5, r * 0.4, 1.5);
  }
  return { canvas, metresW: w / PX, metresH: h / PX };
}

function canvasCloth(seed) {
  const w = PX * 2;
  const h = PX * 1;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  ctx.fillStyle = "#4f5038";
  ctx.fillRect(0, 0, w, h);
  speckle(ctx, w, h, rand, 3000, ["rgba(0,0,0,0.12)", "rgba(255,255,220,0.06)"], [1, 2]);
  for (let x = 0; x < w; x += 24) {
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect(x, 0, 1, h);
  }
  return { canvas, metresW: w / PX, metresH: h / PX };
}

function crates(seed) {
  const w = PX * 4;
  const h = PX * 2;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d");
  const rand = seeded(seed);
  ctx.fillStyle = "#6e5434";
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 400; i += 1) {
    ctx.fillStyle = `rgba(${rand() > 0.5 ? "30,20,10" : "160,120,80"},${0.1 + rand() * 0.15})`;
    ctx.fillRect(0, rand() * h, w, 1 + rand() * 2);
  }
  for (let y = 0; y < h; y += PX * 0.2) {
    ctx.fillStyle = "rgba(20,12,4,0.5)";
    ctx.fillRect(0, y, w, 2);
  }
  return { canvas, metresW: w / PX, metresH: h / PX };
}

let cache = null;

export function getTextures(ctx) {
  if (cache?.ctx === ctx) return cache.textures;
  const build = (texture) => {
    const pattern = ctx.createPattern(texture.canvas, "repeat");
    // Map texture pixels to metres, and flip so it reads upright in the y-up ship frame.
    pattern.setTransform(new DOMMatrix().scaleSelf(1 / PX, -1 / PX));
    return { ...texture, pattern };
  };
  const textures = {
    cream: build(plating("#cfc4a8", "rgba(70,60,45,0.55)", "rgba(255,250,235,0.35)", "rgba(120,60,25,0.22)", 11, { rustAmount: 0.25 })),
    white: build(plating("#d9d6cb", "rgba(80,80,80,0.45)", "rgba(255,255,255,0.4)", "rgba(120,70,30,0.2)", 12, { rustAmount: 0.4 })),
    machinery: build(plating("#56655c", "rgba(20,26,22,0.6)", "rgba(200,220,200,0.2)", "rgba(110,60,25,0.35)", 13, { rustAmount: 0.6 })),
    hold: build(plating("#4e4337", "rgba(20,14,8,0.6)", "rgba(220,200,170,0.15)", "rgba(130,58,18,0.45)", 14, { rustAmount: 1.4 })),
    bunker: build(plating("#2c2925", "rgba(0,0,0,0.6)", "rgba(200,200,200,0.08)", "rgba(110,50,20,0.4)", 15, { rustAmount: 0.9 })),
    hull: build(plating("#1d1f22", "rgba(0,0,0,0.6)", "rgba(200,210,220,0.1)", "rgba(120,55,25,0.4)", 16, { rustAmount: 0.8, plateW: 4, plateH: 1.6 })),
    bottom: build(plating("#6e2a1f", "rgba(30,6,2,0.55)", "rgba(240,160,130,0.12)", "rgba(40,60,30,0.35)", 17, { rustAmount: 0.8, plateW: 4, plateH: 1.6 })),
    buff: build(plating("#b8955a", "rgba(70,50,20,0.5)", "rgba(255,230,180,0.25)", "rgba(90,40,10,0.3)", 18, { rustAmount: 0.5 })),
    wood: build(woodPanels(19)),
    coal: build(coal(20)),
    tarp: build(canvasCloth(21)),
    crates: build(crates(22)),
  };
  cache = { ctx, textures };
  return textures;
}
