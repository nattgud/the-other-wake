import { defineConfig } from "vite";
import { createRelay } from "./server/relay.js";

// The co-op relay rides along on the dev and preview servers, so whoever runs
// `npm run dev` can host: friends on the same network open the same address.
function coopRelay() {
  return {
    name: "the-other-wake-coop",
    configureServer(server) {
      if (server.httpServer) createRelay().attach(server.httpServer);
    },
    configurePreviewServer(server) {
      if (server.httpServer) createRelay().attach(server.httpServer);
    },
  };
}

export default defineConfig({
  base: "./", // the built game runs from any folder, such as example.com/the-other-wake/
  plugins: [coopRelay()],
  server: {
    host: "0.0.0.0",
  },
});
