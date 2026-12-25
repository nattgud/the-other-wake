// The first time each kind of trouble turns up, a short card says what to do about it.
// Keyed by the alert's guide (story events) or the start of its id (ship systems).
export const GUIDES = {
  boarders: {
    title: "Something aboard",
    steps: [
      "You cannot see it. You can see the light: lamps near it bend towards it and go dim, and where it stands is darker than the dark.",
      "Get a rifle and cartridges from the arms locker in the captain's cabin. More cartridges can be loaded at the engineers' bench in the engine room, from the powder kept there.",
      "Shoot into the dark where the light runs. Each muzzle flash shows it for an instant.",
      "If it seizes someone, shoot it or beat it off quickly, or it drags them away.",
    ],
  },
  signal: {
    title: "Knocking in Morse",
    steps: [
      "The knocking on the hull is Morse code: long and short.",
      "Go down to the lowest deck of the compartment where it is loudest (follow the arrow) and put your ear to the plating.",
      "Strike E as the needle crosses the mark, one letter at a time, until the whole message is down.",
      "So far it has always told the truth.",
    ],
  },
  bunk: {
    title: "The wet bunk",
    steps: [
      "Something has signed on with the crew. Pull back the blanket on the wet bunk in the fo'c'sle.",
      "He follows you, a step behind. Lead him up to the bow, and choose there: push him in, or go in his place.",
      "Or hold a lantern to his face until he steams away, and then hold on until dawn.",
    ],
  },
  crew: {
    title: "The crew",
    steps: [
      "Five of the Merrow's own crew keep a post each: Lyle at the wireless, Tom in the shaft tunnel, McAvoy in the bunker, Mr Pryce at the wheel, Dunne at the furnaces.",
      "While they live they do that job for you. Walk past them and they will tell you what they have seen.",
      "When one of them is lost, the job is yours. The alert says what it is and where.",
    ],
  },
  bank: {
    title: "The bank",
    steps: [
      "In the calm the echo sounder in the chart room finds a bank that no chart shows. Read it.",
      "Plot it on the chart table, then ring FULL AHEAD and keep her bow to the sea for a minute.",
      "She will run aground and be lost, but it cannot follow into shallow water.",
      "Or lower the boat on the boat deck and leave her to it.",
    ],
  },
  foretold: {
    title: "Foretold",
    steps: [
      "The hull has said where it will strike, and when.",
      "Take a timber prop down into that compartment and hold E to shore the plating before it comes.",
      "Then set the engine to STOP in time. Shored and stopped, she takes the blow.",
    ],
  },
  wet: {
    title: "Wet marks",
    steps: [
      "Something you cannot see is aboard. You can see where it has been: wet marks across the floor, up the wall, over the ceiling. Follow them with a light.",
      "Lantern light makes it steam. Steaming, it shows, and it backs away from you. Carry a lantern (L), and keep it on it.",
      "Shoot it while it steams. In the dark you will almost always miss.",
      "It will not go near the furnaces while they burn. If it gets hold of you, you drown where you stand: hold E to tear free.",
    ],
  },
  torn: {
    title: "A hold torn open",
    steps: [
      "No timber prop can close a hole that size, and the pumps cannot keep up with it.",
      "Get everyone out of that hold.",
      "Go to its hatch on the main deck and hold E to seal it. The hold is lost, but sealed off it cannot drag the rest of the ship down.",
      "Left open, once it is full the sea goes on through the bulkheads into the holds either side.",
    ],
  },
  dawn: {
    title: "It has risen",
    steps: [
      "It cannot be killed. Hold it off until the sun is up.",
      "Rifles are in the captain's arms locker. Shells for the forecastle gun are in the bosun's store.",
      "Shoot the limbs it raises over the deck before they come down. Fire the gun when it charges her bow.",
    ],
  },
  limb: {
    title: "A limb over the deck",
    steps: [
      "A limb is arched over the ship, gathering to come down. Where it lands, plates split and the room below floods.",
      "Shoot it from the open deck. Enough hits and it whips back into the sea.",
      "Get out from under it.",
    ],
  },
  surge: {
    title: "It is charging",
    steps: [
      "It is coming straight at her bow. Rammed, the forepart of her is stove in.",
      "Carry a shell from the bosun's store up to the 4-inch gun on the forecastle head and load it.",
      "Fire when the needle is in the marked zone. A hit drives it off.",
    ],
  },
  leak: {
    title: "A leak",
    steps: [
      "Fetch a timber prop: from the Bosun's Store at the front of the ship, or the carpenter's bench at the back.",
      "Go to the leak (follow the arrow) and hold E to jam the prop against the hole.",
      "Then strike E each time the swinging needle is in the marked zone. Three good blows hammer the wedges in and the hole is plugged.",
      "Pump out what came in: open that section's pump valve in the Engine Room.",
    ],
  },
  fire: {
    title: "Fire",
    steps: [
      "Go into the burning room.",
      "Hold E to fight it: a hose while there is steam, sand when there is not.",
      "Be quick. Fire spreads to the rooms next door, and a big enough blaze loses the ship.",
    ],
  },
  water: {
    title: "Water in a compartment",
    steps: [
      "Go to the pump valves in the Engine Room, at the bottom of the ship in the middle.",
      "Open the valve for the flooded section. The main pump empties every section whose valve is open.",
      "Keep steam up: the pump runs on it. The front cargo holds can also be pumped by hand on the open deck in front of the bridge.",
      "Plug the leak too, or the water keeps coming.",
    ],
  },
  hatch: {
    title: "A hatch cover working loose",
    steps: ["Hatches are the big covered openings in the deck down into the cargo holds: stern, aft, fore and bow hatch, back to front.", "Go to it on the main deck and hold E to fasten the cover.", "A torn cover lets every wave pour into the hold below."],
  },
  heading: {
    title: "Turned side-on to the waves",
    steps: ["Climb to the wheelhouse at the top of the bridge.", "Hold E at the wheel to turn her bow back into the waves.", "Side-on, waves sweep the deck, tear hatch covers and throw down lanterns."],
  },
  bow: {
    title: "Bow taking a beating",
    steps: ["The bow is the front of the ship. Going fast into big waves slams it until the hull cracks.", "Go to the engine telegraph (the speed lever) in the wheelhouse and set it to SLOW.", "The strain eases while she goes slow. Set HALF again when it is low."],
  },
  steam: {
    title: "Steam falling",
    steps: ["Go down to the stokehold (the boiler room), at the bottom in the middle of the ship.", "Hold E at a furnace to shovel coal in.", "When the coal pile by the furnaces runs out, fetch more from the coal store (Cross Bunker) next door.", "Steam drives the engine, the pumps, the lights and the fire hose."],
  },
  coal: {
    title: "Coal pile running low",
    steps: ["Go to the coal store (Cross Bunker, lower level) next to the boiler room.", "Hold E to shovel coal through to the furnaces."],
  },
  breaker: {
    title: "Lights out",
    steps: ["Go to the switchboard on the Engine Room's upper walkway.", "Hold E to reset the main fuse. Put out any fire there first."],
  },
  steering: {
    title: "Steering jammed",
    steps: ["Go to the Steering Gear Room at the very back of the ship.", "Hold E to free the jammed gear.", "Until it is free, turning the wheel does nothing."],
  },
  bearing: {
    title: "Propeller shaft overheating",
    steps: ["Go to the Shaft Tunnel behind the engine room, through the watertight door.", "Hold E to oil it before the time runs out.", "Seized, it holds the engine to SLOW until it is freed."],
  },
  safety: {
    title: "Safety valve stuck",
    steps: ["Run to the stokehold. The valve lever is aft of the boilers.", "Strike E when the swinging needle is in the marked zone. Four good blows free it.", "At 255 psi the boiler bursts: fire, scalding steam and a hole in her."],
  },
  overload: {
    title: "Dynamo overloading",
    steps: ["Go to the switchboard on the Engine Room's upper walkway.", "The card gives an order. Flip the switches in exactly that order (number keys, or tap them).", "A wrong switch starts it over and costs time. Run out of time and the lights go."],
  },
  rogue: {
    title: "A great sea",
    steps: ["Set the engine to SLOW at the telegraph in the wheelhouse.", "Steer her bow straight into it.", "Driving hard or beam-on, it will smash hatches and spring the bow."],
  },
  swell: { title: "The great swell", steps: ["Get to the wheel.", "Steer her bow into it before it reaches her."] },
  squall: { title: "A squall", steps: ["It pushes her side-on to the waves.", "Hold E at the wheel in the wheelhouse to turn her bow back into them."] },
  compass: { title: "The compass spins", steps: ["She drifts side-on to the waves faster and turns slowly.", "Keep someone at the wheel until it settles."] },
  fog: { title: "Fog", steps: ["Ships cannot see her. Sound one long blast every half minute.", "Use the whistle lanyard in the wheelhouse (E)."] },
  wireless: {
    title: "The wireless is calling",
    steps: ["Go to the Wireless Room on the boat deck.", "Strike E as the needle crosses the marked zone to copy each letter.", "The message may warn you of what is coming."],
  },
  cargo: { title: "Cargo adrift", steps: ["Loose drums are battering a hatch cover.", "Go to them on the main deck and hold E to lash them down."] },
  vent: { title: "A ventilator carried away", steps: ["Seas are pouring down onto the boilers.", "Go up to the boat deck by the funnel and hold E to rig canvas over it."] },
  bell: { title: "The bell rings by itself", steps: ["While it rings, trouble comes faster.", "Go to the forecastle head and hold E to lash the clapper."] },
  strike: { title: "Something rising beneath her", steps: ["Set the engine to STOP at the telegraph in the wheelhouse, now.", "A moving ship is holed far worse when it strikes."] },
  screw: { title: "Screw fouled", steps: ["Set the engine to STOP in the wheelhouse.", "Keep the telegraph at STOP until the screw works itself free."] },
  bulb: { title: "A bulb burnt out", steps: ["That room is dark until it is changed.", "Go there, stand under the dead lamp and hold E to put in a spare. It takes a couple of seconds."] },
  soundings: {
    title: "The echo sounder",
    steps: ["It pings the sea under her and flashes a lamp at the depth the echo comes back from.", "Out here there is no bottom to find. If it flashes, something is under her.", "Read it in the Chart Room (E). Knowing it is there gives you warning when it rises."],
  },
  lights: {
    title: "Lights under the keel",
    steps: ["Go below to a cabin with portholes: the saloon, the mess, the fo'c'sle.", "Press E at a porthole to look out at the sea under her.", "Move to step back."],
  },
  choked: { title: "A strainer choked", steps: ["The pump draws nothing from that compartment.", "Clear it at the pump valves in the Engine Room (hold E)."] },
};

const BY_ID = { breach: "leak", fire: "fire", water: "water", hatch: "hatch", heading: "heading", bow: "bow", steam: "steam", furnace: "steam", power: "steam", coal: "coal", breaker: "breaker", steering: "steering", bearing: "bearing", safety: "safety", overload: "overload", bulb: "bulb" };

export function guideKeyOf(alert) {
  if (alert.guide) return GUIDES[alert.guide] ? alert.guide : null;
  return BY_ID[alert.id.split("-")[0]] ?? null;
}


// What a thing aboard is for, shown while you stand at it. Keyed by the start of an action's id.
export const STATION_INFO = {
  steer: ["The wheel", "Turns the ship. Keep her bow pointing into the waves: side-on, they flood the deck and roll her."],
  telegraph: ["Engine telegraph", "Tells the engine room how fast to go. SLOW is safe in a storm; fast into big waves cracks the bow and burns more steam."],
  stoke: ["Furnace", "Burning coal heats the boiler. Its steam drives the engine, the pumps, the lights and the fire hose. A full furnace lasts about eight minutes."],
  "trim-coal": ["Coal store", "Moves coal through to the pile by the furnaces, ready to be shovelled in."],
  "reset-breaker": ["Switchboard", "The ship's electrics. When the main fuse trips, every electric light goes out."],
  switch: ["Switchboard", "The ship's electrics. Overloaded, the dynamo must shed circuits in the right order or the fuse trips."],
  valve: ["Pump valves", "The main pump empties every section whose valve is open. Open only the flooded ones: the pump is shared between them."],
  wtdoor: ["Watertight door", "Closed, it keeps water in the shaft tunnel out of the engine room. Open it to get through."],
  steering: ["Steering gear", "Moves the rudder when the wheel is turned. Jammed, the wheel does nothing."],
  "saw-timber": ["Carpenter's bench", "Spare wood is sawn into timber props here. Props plug leaks."],
  timber: ["Timber props", "Carry one to a leak and brace it against the hole to plug it."],
  handpump: ["Hand pump", "Pumps water out of the front cargo holds by hand. Slow, but it needs no steam."],
  bearing: ["Propeller shaft", "Carries the engine's power to the propeller. Overheated, it seizes and she can only go slow."],
  breach: ["Leak", "Sea water pours in here and sinks her lower. Brace a timber prop, then hammer the wedges in."],
  wedge: ["Leak", "The prop is in. Hammer the wedges home to stop the water."],
  hatch: ["Hatch cover", "Closes the opening down into a cargo hold. Loose, every wave pours water in."],
  "fight-fire": ["Fire", "Spreads to the rooms next door. The hose needs steam pressure; sand is slower."],
  bulb: ["Electric lamp", "Lights this part of the room while the dynamo runs. A burnt-out bulb leaves it dark until changed."],
  arms: ["Arms locker", "Rifles and cartridges. Each rifle holds what you carry; nothing more is coming."],
  "bench-load": ["Loading bench", "Powder, shot and empty cases. Slow work, but it turns powder into cartridges."],
  shell: ["Shell racks", "Shells for the 4-inch gun on the forecastle head. Heavy: one at a time."],
  gun: ["4-inch gun", "The only thing aboard that can make it flinch. Load a shell, then fire on the mark."],
  struggle: ["Seized", "It has you. Fight, or be dragged away."],
  shoot: ["Rifle", "Fires at the nearest thing you can see, or cannot."],
  beat: ["Beat it off", "No rounds left: hit it with the rifle butt on the mark."],
  listen: ["Hull plating", "Below the waterline. Whatever is knocking on the other side of it is close enough to touch."],
  shore: ["Frames", "Brace a timber prop here before it strikes, and the plating will hold."],
  seal: ["Hold hatch", "Batten it and shore the bulkheads. The hold is lost; the ship need not be."],
  torn: ["Torn plating", "A hole the size of a door. Nothing you carry will close it."],
  peer: ["Porthole", "A small round window in the ship's side. Look out to see the sea around and under her."],
  "look-sounder": ["Echo sounder", "Pings the sea under her and flashes at the depth the echo comes back from. Out here it should find nothing."],
  "safety-valve": ["Safety valve", "Lets steam out when the pressure gets too high. Stuck shut, the boiler bursts at 255 psi."],
};

export function stationInfo(action) {
  if (!action) return null;
  const id = action.id;
  for (const key of Object.keys(STATION_INFO).sort((a, b) => b.length - a.length)) if (id === key || id.startsWith(`${key}-`)) return STATION_INFO[key];
  return null;
}
