# The Other Wake

A mobile-first, side-on horror game about keeping a 1920s steamer together through one long night at sea. The watch begins at 18:00 with the glass falling. Something is down there. You will not see what it is until just before dawn.

The game is being rebuilt in four rounds:

1. **Ship, graphics and controls** — done (this version)
2. Ship systems and readable damage: boilers, steam, pumps, electricity, flooding per compartment, fires; the ship can sink
3. Events and the monster: a large pool of weather and unexplained "accidents", and the dawn reveal
4. Drop-in co-op for up to 8 players, balanced so more hands do not make the night easier

Co-op from the earlier version has been removed for now and returns in round 4.

## Play locally

Requires Node.js 20 or newer.

```powershell
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Choose a voyage length (45, 90 or 120 real minutes for the whole night) and begin.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Walk / run | A/D or arrows, Shift to run | Drag anywhere on the left half |
| Ladders and stairs | W/S near one (hold to keep climbing; step off sideways at the ends) | Push the stick up or down |
| Use / examine | E, Space or Enter | Action button |
| Hang or take your lantern | F | Lantern button |
| Zoom | + / − or mouse wheel | Pinch |
| Pause | Esc or P | Pause button |

The ship pitches and heaves with the sea: walking uphill is slower, and you drift when you stand still in heavy weather. Each watchkeeper carries one lantern; hang it to leave light behind, but you must come back for it.

## The ship

A 96 m tramp steamer drawn at true scale against a 1.8 m sailor: wheelhouse and chart room on the bridge, the boat deck with wireless room and captain's cabin, mess, galley, saloon and fo'c'sle on the main deck, then four cargo holds, coal bunkers, the stokehold, the triple-expansion engine and the shaft tunnel below. Bulkheads are solid unless there is a door.

## Your own music, sounds and pictures

Everything is drawn and synthesised procedurally, and every piece can be replaced by dropping files into `public/assets/` and listing them in `public/assets/manifest.json`. See [public/assets/README.md](public/assets/README.md) for every key (rooms, sky, player sprite, music cues, ambience loops and sound effects) and the sizes to use.

## Code layout

- `src/game/` — ship layout (`ship.js`), time, weather and sea (`world.js`), and the host-authoritative simulation (`sim.js`)
- `src/render/` — Canvas2D scene layers composited by a WebGL2 lighting shader
- `src/audio/` — Web Audio ambience and effects, with custom-file overrides
- `src/assets/` — loader for the custom asset manifest

## Install and offline use

Serve the built client over `localhost` or HTTPS, then use the browser's install option. Files already visited are cached for offline play.

## Checks

```powershell
npm test
npm run build
```
