# The Other Wake: long-term story plan

The game is a single-player story: one whole night aboard the Merrow, played in about
four hours, with a save to come back to. Co-op is optional: friends can drop in to a
player's night when that player opens it to them, but the story, pacing and balance are
built for one player first. The night needs an arc that keeps escalating.
The horror should be blatant and keep getting worse. Every act should leave the ship
visibly more damaged, darker and stranger than the act before.

## Principles

- **Seen, not hinted.** Every act has at least one set piece the crew cannot miss and
  cannot explain away: something huge goes by, something shows in the lightning, or
  something comes aboard.
- **Unique creatures.** Each kind of thing has *one* rule of its own that the crew
  learns to read. Here are the rules so far, and some for later:
  - *The light-drinkers* (built): invisible. They are noticed only because light bends
    toward them and goes out. Muzzle flashes and lightning show them for a single frame.
  - *The wet ones* (built): seen only where they have been. Floors, walls and ceilings
    go wet in a trail, and the trail leads to someone. Lantern light makes them steam,
    which shows them and drives them back. They will not go near a lit furnace. If one
    catches you, you drown standing on a dry floor. They come out of flooded water and
    through the seams of sealed holds.
  - *The counted one* (idea): one extra crew member on the roster. Its name is in the
    player list. It never moves while anyone is looking at it.
  - *The singer* (idea): heard through the hull on one note. Anyone who stands still
    while it sings walks slowly toward the nearest open hatch.
- **The ship keeps its scars.** Sealed holds stay sealed, dead lamps stay dead
  unless they are fixed, and the waterline creeps up over the hours. Late in the
  night the Merrow should be a wreck that is still fighting.
- **Weapons stay scarce.** Ammunition is a resource the crew plans around:
  - the locker holds what it holds;
  - the bench turns powder into rounds slowly;
  - later, powder can be found or salvaged (e.g. signal rockets broken down for powder).

## The acts (one whole night, played in about four hours)

The clock runs 18:00 to 06:40. Event pacing is in real seconds and set pieces are pinned
to the clock, so every night has them.

| Clock | Act | Set piece (guaranteed) | Also in this act |
|---|---|---|---|
| 18:00–20:30 | I · Evening | the first glimpse at a porthole | weather, cargo, the extra man on the roster |
| 20:30–21:30 | II · The storm | **it goes by**: something longer than the ship drags along her | squalls, great seas, lightning fires |
| ~23:20 | II · The storm | **the colossus**: a lightning flash shows a giant standing on the horizon, for 2–3 frames | |
| ~22:50 | II · The storm | **the hull speaks**: Morse on the plating foretells where and when it will strike | |
| ~01:20 | III · The deep | **a hold torn open**: seal it off or lose the ship | strikes from below, the fouled screw |
| ~01:55 | III · The deep | **the wet ones**: trails that lead to someone | most often through a sealed hold |
| ~02:50 | III · The deep | **the light-drinkers come aboard** | boarders return while flooded holds remain |
| 03:00–04:00 ×2 | III · The deep | **the hour that comes back** (built) | |
| ~04:10 | IV · The calm | it goes by again, closer; the eye opens | fog, the bell, the wrong stars |
| 05:45–06:40 | V · Dawn | **it rises**: a 200-second defence with rifles and the deck gun | limbs, charges, boarders |

## The truth, and the endings

### What is going on

At Cardiff the mate signs on twenty-two hands, and from the first change of watch
there are twenty-three aboard. The twenty-third is the first wet one. In 1871 the
Calder Bay's crew brought something up off the bank, and it has worn a drowned
sailor's shape ever since. It signs on to ships. The thing in the sea is not hunting
the Merrow. It is following what was taken from it.

The player is never told this. They piece it together from clues spread across the night:
- **The articles** (18:30): twenty-two signed, twenty-three counted.
- **The face at the glass** (kind 2): a drowned face, the player's own.
- **Wet trails** usually begin at the same bunk in the fo'c'sle, which is always wet.
- **The hull speaks:** after its warnings it knocks TWENTY THREE ABOARD, then GIVE HIM
  BACK, and at last COME DOWN followed by the player's name.
- **The Calder Bay's log**, if they board her: her crew list, with one name crossed
  out and written in again in a different hand.

### Endings (built: src/game/endings.js)

Each ending is reached by doing one clear thing, not by picking it from a menu. All the
new ones open in the calm (04:00, after the hour that came back), and each is signposted
by a beat, an alert and a guide card. The end screen counts the endings found (9 in all).

1. **Dawn:** hold it off until the sun is up. In Halifax the mate counts twenty-three
   down the gangway. It got ashore.
2. **Twenty-Two:** burn the man from the wet bunk away with a lantern (hold it to his
   face for 4 s), then survive the dawn. The count comes out right.
3. **The Grey Sea (given back, push):** pull back the blanket on the wet bunk in the
   fo'c'sle. The man there has your face and follows a step behind. Lead him to the bow
   and push him in. No dawn rising; you are found drowned in a dry bunk in Halifax.
4. **The Letter Home (given back, go yourself):** at the bow, step off instead. A letter
   in your hand reaches home a week later.
5. **Ashore:** in the calm the echo sounder finds a bank. Plot it on the chart table,
   then FULL AHEAD with her bow to the sea for 60 s. She is lost; the crew is saved.
6. **Adrift:** lower the boat on the boat deck (in the calm, or any time she is going
   down). Picked up three days later; the count is twenty-three, or twenty-two.
7. **Failures:** she founders, burns, or is taken.

In co-op the man has the face of whoever uncovered him, and anyone can choose at the bow.

## The hour that comes back (built)

At 04:00 the ship's bell strikes, and every clock aboard shows 03:00 again. It happens
once, and the rules are fixed and learnable:

1. **The same hour, the same events.** Everything that happened from 03:00 to 04:00
   happens again, at the same minute and in the same place: the same strike in the same
   hold, the same squall. The journal pages for that hour are blank.
2. **What you fixed comes undone.** Every leak shored and every fire put out in the first
   hour reopens at the minute it first appeared. Water already in her stays, so the
   second hour starts worse.
3. **But you remember.** The player knows what is coming and where. That knowledge is
   the reward: shore the hold before the strike, have the lantern ready, stop the
   engine early.
4. **Your own wet trail.** During the second hour, a wet one walks the path the player
   walked in the first hour, minute by minute: the same stairs, the same pauses. Its
   prints appear exactly where the player's feet went an hour ago, so a player who
   looks can see their own route being walked again. Where the player stood still, it
   stands still. **If the player is where they were an hour ago at the same minute,
   it is there too.** Doing the same work the same way gets them caught, so the hour
   must be played differently.
5. **The hull says what you did.** The Morse in the second hour describes the player's
   own first-hour actions back to them, e.g. 0320 BOW HOLD YOU WERE HERE.

How it is built (src/game/loop.js): each player's position is recorded every second and every fix they
make between 03:00 and 04:00, with every leak and fire that opens and every event that
starts (with the dice it started on). At 04:00 the clock goes back, the hour's log is
wiped, and the events replay with the same dice. Mended leaks reopen where they were
unless that hold is shored. One echo wet one per player reads the recording; it can
take no one for its first 25 seconds. The recording is kept in the save but left out of
co-op snapshots.

The moment itself: the lights gutter for three seconds while the HUD clock runs back
from 04:00 to 03:00 and a bell swells backwards. Then a white flash, every lamp in the
ship goes out, the camera shows her whole length, the bell strikes eight in the dark,
and the lamps come back on one by one from the stern to the bow while the colour seeps
back into the picture.

## The crew (built)

Five of the Merrow's own crew each keep one post and do one job, in `src/game/crew.js`.
They speak when passed, and die one by one. Each death hands that job to the players.

| Who | Job | Lost |
|---|---|---|
| Lyle, wireless operator | takes down wireless messages | 23:50 |
| Tom Ashby, deck boy | oils the shaft bearing | 01:55 |
| McAvoy, trimmer | keeps coal on the stokehold plates | 02:20 |
| Mr Pryce, mate | holds her bow to the sea | 02:50 |
| Dunne, stoker | feeds the furnaces | 03:30 |

When the hour comes back, Dunne is at his post again, and lives if someone is in the
stokehold with him at 03:30 the second time.

## The birds (built)

At 19:30 they land on every rail and roof, silent, all facing the sea. After three real
minutes they all lift at once and go east, without a sound.

## Next set pieces to build (in rough order)

1. **The Calder Bay.** A derelict ship from 1871 drifts alongside in the fog. The crew
   can cross on a line to salvage powder, timber and the Calder Bay's log, which holds
   the strongest clue. It is not empty.
2. **The boiler-room thing.** Something in the coal bunker that the trimmers must wall
   off with coal. Rationing coal becomes a choice: steam, or the wall.
