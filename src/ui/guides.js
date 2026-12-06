// The first time each kind of trouble turns up, a short card says what to do about it.
// Keyed by the alert's guide (story events) or the start of its id (ship systems).
export const GUIDES = {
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
    steps: ["Hatches are the big openings in the deck down into the cargo holds.", "Go to it on the main deck and hold E to fasten the cover.", "A torn cover lets every wave pour into the hold below."],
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
  choked: { title: "A strainer choked", steps: ["The pump draws nothing from that compartment.", "Clear it at the pump valves in the Engine Room (hold E)."] },
};

const BY_ID = { breach: "leak", fire: "fire", water: "water", hatch: "hatch", heading: "heading", bow: "bow", steam: "steam", furnace: "steam", power: "steam", coal: "coal", breaker: "breaker", steering: "steering", bearing: "bearing", safety: "safety", overload: "overload" };

export function guideKeyOf(alert) {
  if (alert.guide) return GUIDES[alert.guide] ? alert.guide : null;
  return BY_ID[alert.id.split("-")[0]] ?? null;
}

// Plain words for the ship's words, shown in the ship's report
export const GLOSSARY = [
  ["Deck above sea", "How high the main deck stands above the waves (sailors say freeboard). Water inside her pushes her lower. At 0 m she sinks."],
  ["Steam (psi)", "Pressure in the boilers. It drives the engine, the pumps, the lights and the fire hose. Keep it up with coal."],
  ["Knots", "Speed. Seven knots is a steady cruise for her; ten is all she has."],
  ["Engine telegraph", "The speed lever in the wheelhouse: STOP, SLOW, HALF or FULL. The engine room obeys it."],
  ["Bow, stern", "The front and the back of the ship. Forward means towards the front, aft towards the back."],
  ["Bow into the waves", "Meeting the waves front first, the safe way. Side-on, they roll her and break over the deck."],
  ["Wheelhouse", "The room at the top of the bridge with the wheel and the telegraph."],
  ["Hold, section", "The hull is split into watertight sections (cargo holds, engine rooms). A leak floods only its own section."],
  ["Pump valve", "In the Engine Room. Open the valve for a flooded section and the main pump empties it."],
  ["Hatch cover", "The big openings in the deck down to the cargo holds, closed with boards and canvas."],
  ["Timber prop, wedges", "How a leak is plugged: a timber jammed against the hole, then wedges hammered in to hold it."],
  ["Stokehold", "The boiler room at the bottom middle of the ship, with three coal furnaces."],
  ["Cross Bunker", "The coal store next to the stokehold."],
  ["Shaft Tunnel", "The tunnel behind the engine room where the propeller shaft runs."],
  ["Switchboard, fuse", "The ship's electrics, on the Engine Room's upper walkway."],
  ["Safety valve", "Lets steam out when the pressure gets too high. If it sticks, the boiler can burst."],
  ["Bosun's Store, Forecastle", "Store room and raised deck at the very front of the ship."],
  ["Wireless", "The radio: messages in Morse code from other ships and the shore."],
];
