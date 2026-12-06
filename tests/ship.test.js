import test from "node:test";
import assert from "node:assert/strict";
import { CONNECTORS, DOORS, FIXTURES, ROOMS, roomAt, walkableSpan } from "../src/game/ship.js";

test("room ids are unique and every room has a sane extent", () => {
  const ids = new Set();
  for (const room of ROOMS) {
    assert.ok(!ids.has(room.id), `duplicate room ${room.id}`);
    ids.add(room.id);
    assert.ok(room.x1 > room.x0, `${room.id} has no width`);
    assert.ok(room.ceil > room.y, `${room.id} has no height`);
  }
});

test("every ladder and stair ends on a walkable floor", () => {
  for (const c of CONNECTORS) {
    for (const end of [c.bottom, c.top]) {
      assert.ok(roomAt(end.x, end.y), `${c.id} end at ${end.x},${end.y} is not on a floor`);
      assert.ok(walkableSpan(roomAt(end.x, end.y).floor, end.x), `${c.id} end has no walkable span`);
    }
    assert.ok(c.top.y > c.bottom.y, `${c.id} must go upward`);
  }
});

test("doors sit on room boundaries", () => {
  for (const door of DOORS) {
    const touching = ROOMS.filter((r) => r.floor === door.floor && (Math.abs(r.x0 - door.x) < 0.01 || Math.abs(r.x1 - door.x) < 0.01));
    assert.ok(touching.length >= 2, `door at ${door.floor} ${door.x} does not join two rooms`);
  }
});

test("every room can be reached from the wheelhouse", () => {
  const spanKey = (floor, x) => {
    const span = walkableSpan(floor, x);
    return span ? `${floor}:${span.x0.toFixed(2)}` : null;
  };
  const start = ROOMS.find((r) => r.id === "wheelhouse");
  const seen = new Set([spanKey(start.floor, (start.x0 + start.x1) / 2)]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of CONNECTORS) {
      const a = spanKey(roomAt(c.bottom.x, c.bottom.y).floor, c.bottom.x);
      const b = spanKey(roomAt(c.top.x, c.top.y).floor, c.top.x);
      if (seen.has(a) !== seen.has(b)) {
        seen.add(a);
        seen.add(b);
        grew = true;
      }
    }
  }
  for (const room of ROOMS) {
    assert.ok(seen.has(spanKey(room.floor, (room.x0 + room.x1) / 2)), `${room.id} is unreachable`);
  }
});

test("fixtures are inside rooms", () => {
  for (const f of FIXTURES) {
    const room = ROOMS.find((r) => r.id === f.room);
    assert.ok(room, `fixture ${f.id} names unknown room ${f.room}`);
    assert.ok(f.x >= room.x0 && f.x <= room.x1, `fixture ${f.id} lies outside ${f.room}`);
  }
});
