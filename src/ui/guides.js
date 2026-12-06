// The first time each kind of trouble turns up, a short card says what to do about it.
// Keyed by the alert's guide (story events) or the start of its id (ship systems).
export const GUIDES = {
  leak: {
    title: "A leak",
    steps: [
      "Fetch shoring timber: the Bosun's Store, forward, or the carpenter's bench, aft.",
      "Go to the leak (follow the arrow) and hold E to brace the shore against it.",
      "Then strike E each time the swinging needle is in the marked zone. Three good blows drive the wedges home.",
      "Pump out what came in: open that compartment's bilge suction in the Engine Room.",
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
      "Go to the bilge valves in the Engine Room, at the bottom of the ship amidships.",
      "Pick the flooded compartment and open its suction. The main pump draws from every open one.",
      "Keep steam up: the pump runs on it. The forward holds can also be pumped by hand on the fore well deck.",
      "Shore the leak too, or the water keeps coming.",
    ],
  },
  hatch: {
    title: "A hatch working loose",
    steps: ["Go to the hatch on the main deck.", "Hold E to re-wedge the battens and lash the tarpaulin.", "A torn hatch lets every sea into the hold below."],
  },
  heading: {
    title: "Off the sea",
    steps: ["Climb to the wheelhouse at the top of the bridge.", "Hold E at the wheel to bring her head back into the seas.", "Beam-on, seas sweep the deck, tear hatches and throw down lanterns."],
  },
  bow: {
    title: "Bow plating straining",
    steps: ["Go to the engine telegraph in the wheelhouse.", "Ring SLOW AHEAD. Driving hard into the seas springs the bow plates.", "The strain eases once she is slow. Ring HALF again when it is low."],
  },
  steam: {
    title: "Steam falling",
    steps: ["Go down to the stokehold, at the bottom amidships.", "Hold E at a furnace to shovel coal in.", "When the plates run out of coal, trim more from the Cross Bunker next door.", "Steam drives the engine, the pumps, the lights and the fire hose."],
  },
  coal: {
    title: "Coal running short",
    steps: ["Go to the Cross Bunker, lower level, next to the stokehold.", "Hold E to trim coal through to the stokehold plates."],
  },
  breaker: {
    title: "Lights out",
    steps: ["Go to the switchboard on the Engine Room's upper grating.", "Hold E to reset the breaker. Put out any fire there first."],
  },
  steering: {
    title: "Steering gear jammed",
    steps: ["Go right aft to the Steering Gear Room.", "Hold E to clear the jammed quadrant.", "Until it is free the helm will not answer."],
  },
  bearing: {
    title: "A bearing running hot",
    steps: ["Go to the Shaft Tunnel, aft of the engine room, through the watertight door.", "Hold E to oil it before the time runs out.", "Seized, it holds the engine to SLOW until it is freed."],
  },
  safety: {
    title: "Safety valve stuck",
    steps: ["Run to the stokehold. The valve lever is aft of the boilers.", "Strike E when the swinging needle is in the marked zone. Four good blows free it.", "At 255 psi the boiler bursts: fire, scalding steam and a hole in her."],
  },
  overload: {
    title: "Dynamo overloading",
    steps: ["Go to the switchboard on the Engine Room's upper grating.", "The card gives an order. Throw the switches in exactly that order (number keys, or tap them).", "A wrong switch starts it over and costs time. Run out of time and the lights go."],
  },
  rogue: {
    title: "A great sea",
    steps: ["Ring SLOW at the telegraph in the wheelhouse.", "Steer her head straight into it.", "Driving hard or beam-on, it will smash hatches and spring the bow."],
  },
  swell: { title: "The great swell", steps: ["Get to the wheel.", "Steer her head into it before it reaches her."] },
  squall: { title: "A squall", steps: ["It knocks her head off the sea.", "Hold E at the wheel in the wheelhouse to bring her back."] },
  compass: { title: "The compass spins", steps: ["She wanders off the sea faster and answers the helm slowly.", "Keep someone at the wheel until it settles."] },
  fog: { title: "Fog", steps: ["Ships cannot see her. Sound one long blast every half minute.", "Use the whistle lanyard in the wheelhouse (E)."] },
  wireless: {
    title: "The wireless is calling",
    steps: ["Go to the Wireless Room on the boat deck.", "Strike E as the needle crosses the marked zone to copy each letter.", "The message may warn you of what is coming."],
  },
  cargo: { title: "Cargo adrift", steps: ["Loose drums are battering a hatch.", "Go to them on the main deck and hold E to lash them down."] },
  vent: { title: "A ventilator carried away", steps: ["Seas are pouring down onto the boilers.", "Go up to the boat deck by the funnel and hold E to rig canvas over it."] },
  bell: { title: "The bell rings by itself", steps: ["While it rings, trouble comes faster.", "Go to the forecastle head and hold E to lash the clapper."] },
  strike: { title: "Something rising beneath her", steps: ["Ring STOP at the telegraph in the wheelhouse, now.", "A moving ship is holed far worse when it strikes."] },
  screw: { title: "Screw fouled", steps: ["Ring STOP in the wheelhouse.", "Keep the telegraph at STOP until the screw works itself free."] },
  choked: { title: "A strainer choked", steps: ["The pump draws nothing from that compartment.", "Clear it at the bilge valves in the Engine Room (hold E)."] },
};

const BY_ID = { breach: "leak", fire: "fire", water: "water", hatch: "hatch", heading: "heading", bow: "bow", steam: "steam", furnace: "steam", power: "steam", coal: "coal", breaker: "breaker", steering: "steering", bearing: "bearing", safety: "safety", overload: "overload" };

export function guideKeyOf(alert) {
  if (alert.guide) return GUIDES[alert.guide] ? alert.guide : null;
  return BY_ID[alert.id.split("-")[0]] ?? null;
}
