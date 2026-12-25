// The Merrow's own crew at their posts, in working clothes rather than oilskins, and
// Tom in the bunk where he was found.
import { CREW } from "../game/crew.js";
import { LOOKS } from "./figure.js";
import { drawWatchkeeper } from "./people.js";

const TASKS = { sparks: "key", mate: "wheel", trimmer: "shovel", stoker: "shovel" };
const TOM_LAID_OUT = { ...LOOKS.boy, dead: true, skin: "#a9a79c" };

export function drawCrew(ctx, state, time) {
  CREW.forEach((m, i) => {
    const c = state.crew?.[m.id];
    if (!c) return;
    const figure = { mode: "walk", stride: 0, moving: false, running: false, carrying: false, seed: i * 1.7 };
    if (!c.alive) {
      if (!m.corpse) return;
      // On his back in a dry bunk
      ctx.save();
      ctx.translate(m.corpse.x, m.corpse.y + 0.62);
      ctx.rotate(Math.PI / 2);
      drawWatchkeeper(ctx, { ...figure, x: 0, y: 0, facing: 1, look: TOM_LAID_OUT }, 0);
      ctx.restore();
      return;
    }
    const pace = { key: 9, wheel: 0.6, shovel: 3.2 }[TASKS[m.id]] ?? 1;
    drawWatchkeeper(ctx, { ...figure, x: c.x, y: c.y, facing: c.facing || 1, look: LOOKS[m.id], task: TASKS[m.id], work: c.working || m.id === "mate" ? Math.sin(time * pace) : 0 }, time);
  });
}
