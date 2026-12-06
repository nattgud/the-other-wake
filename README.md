# The Other Wake

A mobile-first, side-on horror game about keeping a 1920s steamer together through one long night at sea. The watch begins at 18:00 with the glass falling. Something is down there. You will not see what it is until just before dawn.

The game is being rebuilt in four rounds:

1. **Ship, graphics and controls** — done
2. **Ship systems and readable damage** — done: boilers, steam, pumps, electricity, flooding per compartment, fires; the ship can sink or burn
3. **Events and the monster** — done (this version): a story director with 19 kinds of weather and unexplained "accidents" across four acts, glimpses that never quite show it, and the dawn reveal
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
- `src/assets/` — loader for the custom asset manifest

## Install and offline use

Serve the built client over `localhost` or HTTPS, then use the browser's install option. Files already visited are cached for offline play.

## Checks

```powershell
npm test
npm run build
```
