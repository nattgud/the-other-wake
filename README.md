# The Other Wake

A mobile-first, side-on horror game about keeping a 1920s steamer together through one long night at sea. The watch begins at 18:00 with the glass falling. Something is down there. You will not see what it is until just before dawn.

The game is being rebuilt in four rounds:

1. **Ship, graphics and controls** — done
2. **Ship systems and readable damage** — done: boilers, steam, pumps, electricity, flooding per compartment, fires; the ship can sink or burn
3. **Events and the monster** — done: a story director with 19 kinds of weather and unexplained "accidents" across four acts, glimpses that never quite show it, and the dawn reveal
4. **Drop-in co-op for up to 8 players** — done (this version), balanced so more hands do not make the night easier

## Play locally

Requires Node.js 20 or newer.

```powershell
npm install
npm run dev
```

Open the Vite URL shown in the terminal. Choose a voyage length (45, 90 or 120 real minutes for the whole night) and begin.

## Co-op

Up to eight watchkeepers can share the night, joining and leaving whenever they like. One player's browser runs the ship (the host); the others join it with a four-letter code. No account or outside service is needed — the co-op relay is built into the game's own server.

1. On the computer that runs the game, start it with `npm run dev` (or `npm run build` then `npm run server`, see below).
2. The host chooses **Host co-op** on the title screen — or, in a solo night already under way, opens the pause menu and chooses **Open the ship to crew**.
3. The pause menu shows the ship's code and the address friends should open, such as `http://192.168.1.20:5173/?join=KXRT`. On the same Wi-Fi, they open that address, type a name and choose **Go aboard**. (On Windows, allow Node.js through the firewall the first time it asks, or others cannot reach you.)

Each watchkeeper has their own oilskin colour and name above their head; all are shown on the ship diagram. In co-op the night does not stop when someone opens the pause menu. Someone whose connection drops is shown as gone below; their lantern stays hanging where they stood, and if they come back with the same browser tab they return to the same watchkeeper. If the host drops, guests wait up to two minutes for them to come back. Only the host's game is saved.

**Balance.** More hands bring more trouble: with every watchkeeper aboard, events come sooner, things break more often and leaks come in harder. The curve is steepest for the second and third player, who can split up and cover the ship far better than one. Playtests with simple scripted crews survive about as often with two, four or eight aboard as one diligent player does alone.

### Playing over the internet

`npm run server` serves the built game and the relay on one port (8787, or `PORT`). To play with people outside your network, put it behind an HTTPS reverse proxy (or a tunnel) and share that address; the relay uses the same address over `wss://`. Anyone with the code can join a ship that is under way, so share it only with your crew.

### Publishing

`deploy/deploy.ps1` tests, builds and publishes the game and the relay to a VPS with Docker and nginx. Copy `deploy/deploy.example.json` to `deploy/deploy.json` and fill in your own server.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Walk / run | A/D or arrows, Shift to run | Drag anywhere on the left half |
| Ladders and stairs | W/S near one (hold to keep climbing; step off sideways at the ends) | Push the stick up or down |
| Use (tap) / work (hold) | E, Space or Enter — hold for repairs, stoking, pumping | Action button (hold; the ring shows progress) |
| Pick between several actions | 1–9 | Tap a chip above the action button |
| Ship's report | M or Tab | Tap the ship diagram |
| Hang or take your lantern | F | Lantern button |
| Zoom | + / − or mouse wheel | Pinch |
| Pause | Esc or P | Pause button |

The ship pitches and heaves with the sea: walking uphill is slower, and you drift when you stand still in heavy weather. At night the ship is dark: the electric bulbs are only weak points to steer by, and you see a little way around yourself and wherever a lantern is. Each watchkeeper carries one lantern; hang it to leave light behind, but you must come back for it.

## The ship

A 96 m tramp steamer drawn at true scale against a 1.8 m sailor: wheelhouse and chart room on the bridge, the boat deck with wireless room and captain's cabin, mess, galley, saloon and fo'c'sle on the main deck, then four cargo holds, coal bunkers, the stokehold, the triple-expansion engine and the shaft tunnel below. Bulkheads are solid unless there is a door.

## Keeping her afloat

The night is lost if she **sinks** (freeboard below zero for too long) or **burns** (fire out of control). Reach 06:40 and you have survived.

- **Steam**: three furnaces burn down; carry coal from the bunker to the plates and stoke them. Low steam means a slow ship, dim lights and a weak fire hose.
- **Bridge**: set the telegraph (Stop / Slow / Half / Full) and hold her head to the sea at the wheel. Too fast into heavy seas strains the bow until plates spring; beam-on seas sweep the deck, tear hatch covers and start fires.
- **Leaks**: fetch timber from the carpenter's store (aft) or the bosun's store (forward) and shore the hole. Deep water stops you working; pump it down first.
- **Pumps**: the main bilge pump is shared between every open suction valve in the engine room — open only what needs it. The hand pump on deck works without steam. The watertight door can seal the shaft tunnel.
- **Fires**: hose them (needs steam) or smother them with sand.
- **Other trouble**: steering gear jams, hot shaft bearings, tripped breakers, torn hatch tarpaulins, lanterns thrown down.
- **Timber runs short**: saw dunnage from the hold into shores at the carpenter's bench.

## The night

The night has four acts, and it gets worse as it goes. Early on it is weather: squalls that throw her off her head, rogue waves, lightning that trips breakers and starts fires, cargo drums breaking loose on deck, a ventilator letting the sea into the engine room. Then things that have no explanation: knocks on the hull from below, soundings that make no sense, a wireless that picks up a ship sunk two years ago, the bell ringing by itself, a compass that spins, every light going out at once. Late in the night it comes closer — it strikes her from below, scrapes along her bottom, fouls the screw, lifts the whole ship and drops her, and answers the fog whistle from somewhere out in the murk.

Most events tell you what to do in the alert list. Some reward listening: a message on the wireless can warn you to ring STOP before the next strike. You never see it clearly — a shadow under the keel, lights far down, a black ridge on the horizon in a lightning flash where there is no land. Just before dawn it rises.

More watchkeepers bring events closer together, so more hands do not make the night easier.

The small diagram top-left shows water, fire, leaks and where everyone is. The alert list below it says what is wrong, how bad it is, where it is and how to fix it; the ship's report (M) shows everything at once.

## Your own music, sounds and pictures

Everything is drawn and synthesised procedurally, and every piece can be replaced by dropping files into `public/assets/` and listing them in `public/assets/manifest.json`. See [public/assets/README.md](public/assets/README.md) for every key (rooms, sky, player sprite, music cues, ambience loops and sound effects) and the sizes to use.

## Code layout

- `src/game/` — ship layout (`ship.js`), time, weather and sea (`world.js`), the host-authoritative simulation (`sim.js`), ship systems, damage and the ship's report (`systems.js`), and the night's events and the dawn (`story.js`)
- `src/render/` — Canvas2D scene layers composited by a WebGL2 lighting shader; the thing in the sea is drawn in `leviathan.js`
- `src/audio/` — Web Audio ambience and effects, with custom-file overrides
- `src/net/` — the co-op connection; `server/` — the relay and a small static server for the built game
- `src/assets/` — loader for the custom asset manifest

## Install and offline use

Serve the built client over `localhost` or HTTPS, then use the browser's install option. Files already visited are cached for offline solo play; co-op needs the server.

## Checks

```powershell
npm test
npm run build
```
