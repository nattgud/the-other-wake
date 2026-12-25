// Optional custom assets. Everything in the game is drawn and synthesised procedurally,
// but any image, music track or sound listed in /assets/manifest.json replaces the
// built-in version. Missing or broken files fall back silently (with a console warning).

const BASE = "assets/"; // relative to the page, so the game can live in a subfolder

const state = {
  manifest: { images: {}, music: {}, ambience: {}, sounds: {} },
  images: new Map(),
  audioUrls: new Map(),
  ready: false,
};

export async function loadAssets() {
  try {
    const response = await fetch(`${BASE}manifest.json`, { cache: "no-cache" });
    if (response.ok) {
      const manifest = await response.json();
      for (const key of ["images", "music", "ambience", "sounds"]) {
        if (manifest[key] && typeof manifest[key] === "object") state.manifest[key] = manifest[key];
      }
    }
  } catch (error) {
    console.warn("[assets] No usable /assets/manifest.json; using built-in art and sound.", error);
  }

  const imageLoads = Object.entries(state.manifest.images)
    .filter(([key]) => !key.startsWith("_"))
    .map(async ([key, entry]) => {
      const spec = typeof entry === "string" ? { src: entry } : entry;
      if (!spec?.src) return;
      try {
        const image = await loadImage(resolve(spec.src));
        state.images.set(key, { ...spec, image });
      } catch {
        console.warn(`[assets] Could not load image "${key}" from ${spec.src}; using the built-in drawing.`);
      }
    });
  await Promise.all(imageLoads);
  state.ready = true;
  return state.manifest;
}

function resolve(path) {
  return /^(https?:)?\//.test(path) ? path : BASE + path;
}

function loadImage(src) {
  return new Promise((resolvePromise, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolvePromise(image);
    image.onerror = reject;
    image.src = src;
  });
}

// Returns { image, ...spec } or null.
export function customImage(key) {
  return state.images.get(key) ?? null;
}

// Returns a list of URLs (a sound can have variants) or [].
export function customAudio(group, key) {
  const entry = state.manifest[group]?.[key];
  if (!entry) return [];
  const list = [typeof entry === "string" || Array.isArray(entry) ? entry : entry.src].flat();
  return list.filter(Boolean).map(resolve);
}

export function customAudioOptions(group, key) {
  const entry = state.manifest[group]?.[key];
  return entry && typeof entry === "object" && !Array.isArray(entry) ? entry : {};
}
