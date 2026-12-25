// Serves the built game (dist/) and the co-op relay on one port.
//   npm run build && npm run server        → http://<this machine>:8787
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createRelay } from "./relay.js";

const PORT = Number(process.env.PORT ?? 8787);
const ROOT = resolve(fileURLToPath(new URL("../dist", import.meta.url)));
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
};

const relay = createRelay({ log: (line) => console.log(line) });

const server = createServer(async (request, response) => {
  let path;
  try {
    path = decodeURIComponent((request.url ?? "/").split("?")[0]);
  } catch {
    response.writeHead(400);
    return response.end();
  }
  if (path === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    return response.end(JSON.stringify({ ok: true, voyages: relay.rooms.size }));
  }
  let file = normalize(join(ROOT, path === "/" ? "index.html" : path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) {
    response.writeHead(403);
    return response.end();
  }
  try {
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
  } catch {
    file = join(ROOT, "index.html");
  }
  try {
    const body = await readFile(file);
    // Vite puts a hash in the names of built scripts and styles; everything else may change under the same name
    const hashed = /-[\w-]{8}\.(js|css)$/.test(file);
    response.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      "cache-control": hashed ? "public, max-age=31536000, immutable" : "no-cache",
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("Not found. Run npm run build first.");
  }
});

relay.attach(server);
server.listen(PORT, "0.0.0.0", () => console.log(`The Other Wake: game and co-op relay on http://localhost:${PORT}`));

function shutdown() {
  relay.close();
  server.close(() => process.exit(0));
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
