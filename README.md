# The Other Wake

A mobile-first, side-on survival game about keeping a ship together through one long watch. The solo campaign runs entirely in the browser; co-op uses a small self-hosted WebSocket relay.

The complete game view—including the ship, title screen, status display, controls, and co-op panel—is drawn in one full-screen, responsive canvas. The ship keeps its proportions as the canvas adapts to the viewport.

## Play locally

Requires Node.js 20 or newer.

```powershell
npm install
npm run dev
```

Open the Vite URL shown in the terminal. The camera follows your watchkeeper through a closer view of the ship. **Tap a visible deck to walk there**; tapping another deck redirects you to it. **W/S use the stairs one deck per press**; release and press again to continue to the next deck. **A/D** move along a deck. There is deliberately no auto-walk-to-task button: read the incidents, choose what to tackle, and navigate the ship yourself. At decision tasks, use the two contextual canvas buttons or press **1/2**; the consequences are shown before you commit. Use **Interact** or **E/Space** for the selected action; some jobs need a deliberate series of taps, others need timing. The circular meter beside your character shows progress. Toggle your carried lantern with its button or **L**. Use **Place light** or **F** to leave one of up to eight lights on the current deck; stand by one and use **Remove light** or **R** to pick it up. Placed lights persist and appear on the minimap. Use **Save voyage** to save on this device.

The ship has a bridge and foredeck above crew quarters and the radio room, with the engine room and bilge below. The watch starts at 18:20 and reaches dawn after about ten minutes. Only consequential incidents create tasks; once you resolve one, there is breathing room until the next event. There are no repeating maintenance chores. Once darkness falls, only the close pool of carried or placed lantern light reveals the ship; the minimap shows your position and placed lanterns, not rooms or objectives. The night sky remains visible.

Tasks have different pressures: some have visible deadlines, and missing them can flood the bilge, kill the corridor lights, or leave the ship listing. Other jobs have no timer. The ship also has persistent systems to plan around, not just incident-by-incident choices:

- At the **COURSE station on the bridge**, choose **Face waves** or **Ride waves**. Facing waves burns 0.07 fuel per second plus up to 8 fuel per impact; while fuel lasts, it reduces hull damage by 45%, incoming water by 35%, and ship tilt by 65%. Riding waves burns 0.015 fuel per second, but impacts hit harder. The header previews whether the next wave pushes left or right and when it arrives; the station explains the trade-off.
- At the **BALANCE station in the lower hold**, use **Move weight left/right**. The prompt tells you which way the ship is leaning: moving weight the other way brings it level and restores walking control. Before a forecast wave, you can lean the ship slightly the opposite way to brace for it; the prompt explains that temporary effect. Each press moves a little weight, so avoid overcorrecting.
- Fuel, course, balance, hull, and water persist in the voyage save and synchronize in co-op. The two stations must be reached by walking; their controls do not move the player or navigate to an objective.

Other ship decisions also have lasting consequences: lash cargo down or sacrifice supplies to steady the ship; route the failing generator to lights or the pump; dog a crushing door shut or flood a locker to ease hull strain. Each remaining task prevents a specific failure, restores a damaged system, or changes a resource trade-off; timed and multi-step controls are used only where they fit the emergency. All damage is recoverable. Unseen impacts from beneath the hull jolt and damage the ship before dawn. At the reveal, the camera pulls back to show the whole ship beside the immense eye, while the player remains in control of the emergency.

This is an expanded first story voyage, not the complete set of story content planned for the game.

Co-op doubles the repair workload: each active and new task gets a separate second-station job elsewhere on the ship. Each watchkeeper gets a different objective so they can split up. Joining mid-voyage adds second-station jobs for all unfinished tasks.

## Co-op

In another terminal, start the relay:

```powershell
npm run server
```

The server listens on port `8787`. In the game, enter its WebSocket address (default `ws://<this-device>:8787/ws`) and choose **Host co-op**. Share the six-character join code **and** the server address with a second player; they enter both and choose **Join**. The second player can join while a voyage is already underway. Reconnecting with the same browser and code restores that player's place for up to ten minutes after a connection drops.

Both browsers must be able to reach the server. `localhost` only works for a browser running on the server's own device; for a second device, use the host machine's reachable LAN address or a public hostname. For an internet-facing deployment, put the relay behind a TLS reverse proxy and use `wss://`. The relay has no accounts, matchmaking, or hosted-service dependency; anyone with a join code can enter its active voyage, so use it only on a network you trust.

## Install and offline use

Serve the client over `localhost` or HTTPS, then use the browser's install option. The app shell and files already visited are cached for offline solo play. Co-op always needs a reachable relay server.

## Checks

```powershell
npm test
npm run build
```
