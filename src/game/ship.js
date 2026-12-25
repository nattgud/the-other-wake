// The SS Merrow: a 1920s single-screw coal-fired cargo steamer, drawn in true scale.
// Ship-local coordinates are in metres: x runs from the stern (0) to the bow (96),
// y is up, and the still-water line is y = 0. A watchkeeper is 1.8 m tall.

export const SHIP_LENGTH = 96;
export const KEEL_Y = -6.4;
export const PLAYER_HEIGHT = 1.8;
export const PLAYER_RADIUS = 0.28;

export const FLOORS = {
  tank: -5.2,
  tween: -1.0,
  main: 2.6,
  upper: 5.4,
  bridge: 8.2,
};
export const BRIDGE_ROOF = 10.8;

// Rooms: one walkable floor span each. `open` rooms are under the sky.
// kind drives drawing, sounds and later the ship systems.
const R = (id, name, floor, x0, x1, kind, extra = {}) => ({ id, name, floor, x0, x1, kind, open: false, ...extra });

export const ROOMS = [
  // Bridge deck
  R("chartroom", "Chart Room", "bridge", 52, 55, "chartroom", { ceil: BRIDGE_ROOF }),
  R("wheelhouse", "Wheelhouse", "bridge", 55, 60, "wheelhouse", { ceil: BRIDGE_ROOF }),

  // Upper deck level: poop, boat deck, forecastle
  R("poop", "Poop Deck", "upper", 0.8, 13, "poop", { open: true }),
  R("boatdeck-aft", "Boat Deck", "upper", 33, 40, "boatdeck", { open: true }),
  R("radio", "Wireless Room", "upper", 40, 44, "radio", { ceil: FLOORS.upper + 2.6 }),
  R("boatdeck-mid", "Boat Deck · Funnel", "upper", 44, 50, "boatdeck", { open: true }),
  R("captain", "Captain's Quarters", "upper", 50, 56, "captain", { ceil: FLOORS.bridge }),
  R("officers-deck", "Officers' Deck", "upper", 56, 63, "boatdeck", { open: true, ceil: FLOORS.bridge, sheltered: true }),
  R("forecastle-deck", "Forecastle Head", "upper", 83, 96, "forecastle", { open: true }),

  // Main deck
  R("steering", "Steering Gear Room", "main", 1.5, 12, "steering"),
  R("aft-well", "Aft Well Deck", "main", 12, 34, "welldeck", { open: true }),
  R("mess", "Engineers' Mess", "main", 34, 39, "mess"),
  R("galley", "Galley", "main", 39, 44, "galley"),
  R("casing", "Engine Casing", "main", 44, 49, "casing"),
  R("saloon", "Saloon", "main", 49, 56, "saloon"),
  R("cabins", "Officers' Cabins", "main", 56, 62, "cabins"),
  R("fore-well", "Fore Well Deck", "main", 62, 84, "welldeck", { open: true }),
  R("focsle", "Crew Fo'c'sle", "main", 84, 95, "focsle"),

  // 'Tween deck
  R("hold4-tween", "Stern Hold · 'Tween", "tween", 6, 20, "hold"),
  R("hold3-tween", "Aft Hold · 'Tween", "tween", 20, 34, "hold"),
  R("engine-upper", "Engine Room · Upper Grating", "tween", 34, 44, "engine-upper"),
  R("boiler-top", "Boiler Tops", "tween", 44, 54, "boiler-top"),
  R("bunker-upper", "Cross Bunker", "tween", 54, 60, "bunker"),
  R("hold2-tween", "Fore Hold · 'Tween", "tween", 60, 72, "hold"),
  R("hold1-tween", "Bow Hold · 'Tween", "tween", 72, 84, "hold"),
  R("bosun", "Bosun's Store", "tween", 84, 93, "store"),

  // Tank top
  R("tunnel", "Shaft Tunnel", "tank", 6, 34, "tunnel", { ceil: -3.0 }),
  R("engine", "Engine Room", "tank", 34, 44, "engine"),
  R("stokehold", "Stokehold", "tank", 44, 54, "stokehold"),
  R("bunker-lower", "Cross Bunker · Lower", "tank", 54, 60, "bunker"),
  R("hold2", "Fore Hold", "tank", 60, 72, "hold"),
  R("hold1", "Bow Hold", "tank", 72, 84, "hold"),
  R("forepeak", "Chain Locker", "tank", 84, 90, "forepeak"),
];

const ROOM_BY_ID = new Map(ROOMS.map((room) => [room.id, room]));
for (const room of ROOMS) {
  room.y = FLOORS[room.floor];
  if (room.ceil === undefined) room.ceil = room.open ? room.y + 30 : ceilingAbove(room);
}

function ceilingAbove(room) {
  const order = ["tank", "tween", "main", "upper", "bridge"];
  const next = order[order.indexOf(room.floor) + 1];
  return next ? FLOORS[next] : BRIDGE_ROOF;
}

// Boundaries between rooms on the same floor. Anything not listed here is a solid bulkhead.
export const DOORS = [
  { floor: "main", x: 12, name: "steering gear door" },
  { floor: "main", x: 34, name: "mess door" },
  { floor: "main", x: 39 },
  { floor: "main", x: 44 },
  { floor: "main", x: 49 },
  { floor: "main", x: 56 },
  { floor: "main", x: 62, name: "cabin door" },
  { floor: "main", x: 84, name: "fo'c'sle door" },
  { floor: "upper", x: 40, name: "wireless room door" },
  { floor: "upper", x: 44 },
  { floor: "upper", x: 50, name: "captain's door" },
  { floor: "upper", x: 56 },
  { floor: "bridge", x: 55 },
  { floor: "tween", x: 44 },
  { floor: "tween", x: 54, name: "bunker door" },
  { floor: "tank", x: 34, name: "tunnel watertight door", watertight: true },
  { floor: "tank", x: 44 },
  { floor: "tank", x: 54, name: "bunker door" },
];

// Stairways between decks: steep steel ship's stairs, each a straight flight from bottom to top.
// Flights that share an end point chain together (switchbacks) so a long climb goes in one go.
const L = (id, kind, x0, f0, x1, f1, name) => ({ id, kind, bottom: { x: x0, y: FLOORS[f0] }, top: { x: x1, y: FLOORS[f1] }, name });
export const CONNECTORS = [
  L("poop-ladder", "stairs", 14.3, "main", 12.6, "upper", "poop deck stairs"),
  L("hatch4", "stairs", 17.2, "tween", 15, "main", "stern hatch stairs"),
  L("hatch3", "stairs", 30.2, "tween", 28, "main", "aft hatch stairs"),
  L("escape-low", "stairs", 10.5, "tank", 8, "tween", "escape stairs"),
  L("escape-high", "stairs", 8, "tween", 10.2, "main", "escape stairs"),
  L("boatdeck-ladder", "stairs", 31.9, "main", 33.6, "upper", "boat deck stairs"),
  L("engine-stairs", "stairs", 35.2, "tween", 37.8, "main", "engine room stairs"),
  L("engine-lower", "stairs", 41.6, "tank", 39.0, "tween", "engine room stairs"),
  L("fiddley", "stairs", 49.2, "tween", 47, "main", "fiddley stairs"),
  L("stokehold-ladder", "stairs", 50.1, "tank", 52.6, "tween", "stokehold stairs"),
  L("officers-stairs", "stairs", 57.0, "main", 59.6, "upper", "companionway"),
  L("bridge-ladder", "stairs", 61.0, "upper", 59.3, "bridge", "bridge stairs"),
  L("fore-well-ladder", "stairs", 64.4, "main", 62.6, "upper", "bridge deck stairs"),
  L("hatch2-low", "stairs", 70.5, "tank", 68, "tween", "fore hold stairs"),
  L("hatch2-high", "stairs", 68, "tween", 65.8, "main", "fore hold stairs"),
  L("hatch1-low", "stairs", 81.5, "tank", 79, "tween", "bow hold stairs"),
  L("hatch1-high", "stairs", 79, "tween", 76.8, "main", "bow hold stairs"),
  L("forecastle-ladder", "stairs", 81.7, "main", 83.4, "upper", "forecastle stairs"),
  L("bosun-ladder", "stairs", 88.8, "tween", 90.6, "main", "store stairs"),
  L("chain-ladder", "stairs", 89.5, "tank", 87, "tween", "chain locker stairs"),
];

// Cargo hatches on the weather deck (drawn as coamings; later they can be stove in).
export const HATCHES = [
  { id: "hatch4", x0: 14, x1: 20 },
  { id: "hatch3", x0: 26, x1: 32 },
  { id: "hatch2", x0: 65, x1: 71 },
  { id: "hatch1", x0: 76, x1: 82 },
];

// Things that can be examined now; in later rounds they become ship systems.
// Portholes (scuttles) in the cabin sides, by room. Their glass sits 1.55 m above the floor.
export const PORTHOLE_XS = {
  captain: [51.2, 54.8], mess: [35.4, 37.6], galley: [42.8], saloon: [50.6, 52.5, 54.4],
  cabins: [58.1, 60.6], focsle: [86, 88.2, 90.4, 92.6], radio: [43.2], steering: [3.2, 5.4],
};

export const FIXTURES = [
  { id: "wheel", room: "wheelhouse", x: 57.2, label: "Wheel", look: "The wheel kicks against your palms. She is holding west-sou'west." },
  { id: "telegraph", room: "wheelhouse", x: 58.8, label: "Engine telegraph", look: "The telegraph stands at HALF AHEAD." },
  { id: "binnacle", room: "wheelhouse", x: 56.2, label: "Compass", look: "The card swings and settles. Two hundred and forty degrees." },
  { id: "whistle", room: "wheelhouse", x: 59.5, label: "Whistle lanyard", look: "You pull the lanyard.", sound: "whistle" },
  { id: "sounder", room: "chartroom", x: 52.4, label: "Echo sounder", look: "" },
  { id: "chart", room: "chartroom", x: 53.5, label: "Chart table", look: "Pencilled noon positions march west across the chart. Somebody has circled an empty patch of sea and written nothing beside it." },
  { id: "wireless", room: "radio", x: 42.4, label: "Wireless set", look: "Static, and under it a slow, patient tapping that is not Morse." },
  { id: "logbook", room: "captain", x: 53, label: "Captain's log", look: "18:00 — Glass falling. Crew uneasy about the soundings." },
  { id: "stove", room: "galley", x: 41.5, label: "Galley range", look: "The range is still warm. A pot of tea slides in its fiddle rail." },
  { id: "engine", room: "engine", x: 39, label: "Triple-expansion engine", look: "The cranks turn over steadily. Seventy-two revolutions." },
  { id: "boilers", room: "stokehold", x: 49, label: "Boiler furnaces", look: "Three furnaces glare behind their doors. The gauge reads 180 pounds." },
  { id: "shaft", room: "tunnel", x: 20, label: "Propeller shaft", look: "The shaft turns in its bearings, warm and wet. You can hear the sea on the other side of the plating." },
  { id: "bell", room: "forecastle-deck", x: 92, label: "Ship's bell", look: "You ring the bell.", sound: "bell" },
  { id: "windlass", room: "forecastle-deck", x: 88.5, label: "Anchor windlass", look: "Both cables are stoppered and secure." },
  { id: "bunks", room: "focsle", x: 89, label: "Bunks", look: "The off-watch hands lie awake. Nobody is talking." },
  { id: "steering-engine", room: "steering", x: 6.5, label: "Steering engine", look: "The steering engine clanks each time the helm is put over." },
];

// Electric light fixtures. Offset from the room's ceiling in metres.
export const LAMPS = [];
for (const room of ROOMS) {
  if (room.open && !room.sheltered) continue;
  const width = room.x1 - room.x0;
  // Every room has its lights: the holds and bunkers sparse cargo clusters, the rest a bulb every few metres
  const spacing = room.kind === "hold" || room.kind === "bunker" || room.kind === "tunnel" ? 7 : 4.5;
  const count = Math.max(1, Math.round(width / spacing));
  for (let index = 0; index < count; index += 1) {
    LAMPS.push({
      id: `${room.id}-lamp-${index}`,
      room: room.id,
      x: room.x0 + (width * (index + 0.5)) / count,
      y: room.ceil - 0.25,
      warm: room.kind !== "engine" && room.kind !== "stokehold" && room.kind !== "tunnel" && room.kind !== "engine-upper",
      strength: room.kind === "tunnel" || room.kind === "hold" || room.kind === "bunker" ? 0.7 : room.kind === "saloon" || room.kind === "wheelhouse" ? 0.85 : 1,
      reach: Math.max(width / count, room.ceil - room.y) * 0.85 + 1.2,
    });
  }
}
// Deck lamps for the open working areas.
LAMPS.push(
  { id: "aft-mast-lamp", room: "aft-well", x: 24, y: 7.5, warm: true, strength: 1.3, deck: true },
  { id: "fore-mast-lamp", room: "fore-well", x: 74, y: 7.5, warm: true, strength: 1.3, deck: true },
);

export function getRoom(id) {
  return ROOM_BY_ID.get(id) ?? null;
}

export function floorNameAt(y) {
  return Object.keys(FLOORS).find((key) => Math.abs(FLOORS[key] - y) < 0.01) ?? null;
}

export function roomAt(x, y) {
  const floor = floorNameAt(y);
  if (!floor) return null;
  return ROOMS.find((room) => room.floor === floor && x >= room.x0 - 1e-6 && x <= room.x1 + 1e-6) ?? null;
}

// Room containing a point anywhere in its volume (for a climbing player or a light).
export function roomContaining(x, y) {
  let best = null;
  for (const room of ROOMS) {
    if (x < room.x0 || x > room.x1 || y < room.y - 0.05 || y > room.ceil) continue;
    if (!best || room.y > best.y) best = room;
  }
  return best;
}

function isDoor(floor, x) {
  return DOORS.some((door) => door.floor === floor && Math.abs(door.x - x) < 0.01);
}

// The span a walker can occupy on this floor starting from x, honouring bulkheads.
export function walkableSpan(floor, x) {
  const rooms = ROOMS.filter((room) => room.floor === floor).sort((a, b) => a.x0 - b.x0);
  let index = rooms.findIndex((room) => x >= room.x0 - 1e-6 && x <= room.x1 + 1e-6);
  if (index < 0) return null;
  let left = index;
  while (left > 0 && Math.abs(rooms[left - 1].x1 - rooms[left].x0) < 0.01 && isDoor(floor, rooms[left].x0)) left -= 1;
  let right = index;
  while (right < rooms.length - 1 && Math.abs(rooms[right].x1 - rooms[right + 1].x0) < 0.01 && isDoor(floor, rooms[right].x1)) right += 1;
  return { x0: rooms[left].x0 + PLAYER_RADIUS, x1: rooms[right].x1 - PLAYER_RADIUS };
}

export function connectorPoint(connector, t) {
  return {
    x: connector.bottom.x + (connector.top.x - connector.bottom.x) * t,
    y: connector.bottom.y + (connector.top.y - connector.bottom.y) * t,
  };
}

export function connectorLength(connector) {
  return Math.hypot(connector.top.x - connector.bottom.x, connector.top.y - connector.bottom.y);
}

// Ship outline (outer shell) as a polygon, stern to bow along the keel then back along the sheer.
export const HULL_OUTLINE = [
  [0.0, FLOORS.upper + 1.0],
  [0.2, 3.6], [0.8, 1.2], [2.2, -1.4], [4.0, -3.4], [5.4, -5.2], [6.6, -6.2], [8.0, KEEL_Y],
  [86, KEEL_Y], [89.5, -6.1], [92.5, -4.6], [94.6, -2.0], [95.7, 0.8], [96.4, 3.6], [96.9, FLOORS.upper + 1.0],
];
