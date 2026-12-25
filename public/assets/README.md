# Custom art, music and sound

*The Other Wake* can draw and synthesise everything in code, so it runs even if every file here is missing.
Every key below can be replaced with your own file. To do that:

1. Put the file in `public/assets/images/` or `public/assets/audio/`.
2. Add the key to `public/assets/manifest.json`, pointing at the file relative to `public/assets/`.
3. Reload the game. If a file fails to load, the game warns in the browser console and uses the built-in version.

```json
{
  "images": {
    "room:saloon": "images/saloon.png",
    "player": { "src": "images/sailor.png", "frameWidth": 64, "frameHeight": 128,
                "animations": { "idle": { "row": 0, "frames": 1, "fps": 1 },
                                "walk": { "row": 1, "frames": 8, "fps": 10 },
                                "run":  { "row": 2, "frames": 8, "fps": 14 },
                                "climb":{ "row": 3, "frames": 4, "fps": 6 } } }
  },
  "music":    { "night": "audio/night-theme.ogg" },
  "ambience": { "wind": "audio/wind-loop.ogg" },
  "sounds":   { "footstep-metal": ["audio/step-1.ogg", "audio/step-2.ogg", "audio/step-3.ogg"] }
}
```

A sound may be a single path or a list of variants (one is picked at random each time).
Any audio entry may also be an object: `{ "src": "audio/x.ogg", "volume": 0.6 }`, where `src` may be a list too.
Sounds take `vary` (how much the pitch wanders each time, 0.06 if left out, 0 for bells and horns).
Music takes `gap`: the tracks then play in turn with about that many seconds of silence between them. Without it, one track loops.

Use `.ogg` or `.mp3` for audio (`.ogg` loops seamlessly). Use `.png` or `.webp` for images; transparency is respected.
All art is lit by the game's lighting, so paint it **evenly lit and fairly bright**. The night, the lanterns and the shadows are added on top.

## Images

| Key | What it replaces | Notes |
| --- | --- | --- |
| `player` | The watchkeeper | Sprite sheet facing **right**; one animation per row. `frameWidth`/`frameHeight` in pixels. The frame is scaled so its height is `heightMeters` (default 2.0 m, the character itself is 1.8 m), with the feet at the bottom edge. Rows: `idle`, `walk`, `run`, `climb`. |
| `room:<id>` | The back wall and furniture of one room | Stretched over the room from floor to ceiling. See the room ids below. Room size in metres is given so you can paint at the right proportions (for example 100 px per metre). |
| `sky:day`, `sky:dusk`, `sky:night`, `sky:dawn` | The sky backdrop | Cross-faded with the time of day. Wide images work best (for example 4096 × 1024). Drawn behind clouds and weather. |
| `lantern` | The hurricane lantern | Drawn about 0.4 m tall. |
| `monster:*` | Reserved | For the creature, in a later update. |

### Room ids

| Id | Room | Size (w × h, metres) |
| --- | --- | --- |
| `chartroom` | Chart room | 3 × 2.6 |
| `wheelhouse` | Wheelhouse | 5 × 2.6 |
| `radio` | Wireless room | 4 × 2.6 |
| `captain` | Captain's quarters | 6 × 2.8 |
| `steering` | Steering gear room | 10.5 × 2.8 |
| `mess` | Engineers' mess | 5 × 2.8 |
| `galley` | Galley | 5 × 2.8 |
| `casing` | Engine casing | 5 × 2.8 |
| `saloon` | Saloon | 7 × 2.8 |
| `cabins` | Officers' cabins | 6 × 2.8 |
| `focsle` | Crew fo'c'sle | 11 × 2.8 |
| `hold4-tween`, `hold3-tween`, `hold2-tween`, `hold1-tween` | Cargo holds, 'tween deck | 14 / 14 / 12 / 12 × 3.6 |
| `hold2`, `hold1` | Cargo holds, lower | 12 × 4.2 |
| `engine-upper` | Engine room upper grating | 10 × 3.6 |
| `engine` | Engine room | 10 × 4.2 |
| `boiler-top` | Boiler tops | 10 × 3.6 |
| `stokehold` | Stokehold | 10 × 4.2 |
| `bunker-upper`, `bunker-lower` | Coal bunkers | 6 × 3.6 / 6 × 4.2 |
| `bosun` | Bosun's store | 9 × 3.6 |
| `forepeak` | Chain locker | 6 × 4.2 |
| `tunnel` | Shaft tunnel | 28 × 2.2 |

Open decks (`poop`, `aft-well`, `fore-well`, `boatdeck-*`, `officers-deck`, `forecastle-deck`) have no back wall, because you see the sky behind them.

## Music

Music plays only if you supply it; the game has no built-in score. Tracks loop and cross-fade.

| Key | When it plays |
| --- | --- |
| `menu` | Title screen |
| `evening` | 18:00 – about 20:00 |
| `night` | The dark hours, in calmer spells |
| `storm` | Heavy weather |
| `dread` | (later update) when the creature is close |
| `dawn` | First light |
| `reveal` | When it rises out of the sea |

## Ambience loops

Each replaces a synthesised layer. The game still controls its volume (for example, wind is loud on deck and muffled inside).

`wind`, `wind-gust`, `sea`, `rain`, `engine`, `hull`

## Sounds

`footstep-metal`, `footstep-wood`, `ladder`, `lantern-hang`, `lantern-take`, `bell`, `whistle`, `thunder`, `creak`, `wave-hit`, `alarm` (fire or flooding alarm), `telegraph`, `valve`, `door` (watertight door), `timber` (picking up shoring timber), `knock` (a blow on the hull from below), `scrape` (something dragged along the bottom), `groan` (the hull under impossible strain), `deep-horn` (the answer out of the fog), `rise` (the dawn: it comes up out of the sea), `morse` (the wireless calling), `ui`
