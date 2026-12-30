import test from "node:test";
import assert from "node:assert/strict";
import {
  PLAYGROUND,
  SWING_PIVOT,
  SWING_LENGTH,
  swingPosition,
  EXTRA_RIDES,
  ZIP_CLIMB_TIME,
  ZIP_TOTAL_TIME,
  ridePose,
  sharedRidePose,
  freeRideSeat,
  advanceSharedRide,
  CLIMBS,
  SLIDES,
  slidePosition,
  playgroundPlatformHeight,
} from "../public/playground.js";
import { MAX_ENERGY, ENERGY_RECOVERY } from "../public/campus.js";
test("swing rider stays on the moving seat and all climb routes reach slide platforms", () => {
  for (const angle of [-0.76, 0, 0.76]) {
    const seat = swingPosition(angle);
    assert.ok(
      Math.abs(
        Math.hypot(seat.y - 0.085 - SWING_PIVOT, seat.z - PLAYGROUND.swing.z) -
          SWING_LENGTH,
      ) < 1e-8,
    );
  }
  for (const kind of CLIMBS) {
    const p = PLAYGROUND[kind];
    assert.equal(playgroundPlatformHeight(p.x, p.landingZ), p.height);
    assert.ok(p.z > p.landingZ && p.z < 134);
  }
  for (const kind of SLIDES) {
    const start = slidePosition(kind, 0),
      end = slidePosition(kind, 1);
    assert.equal(playgroundPlatformHeight(start.x, start.z), start.y);
    assert.ok(end.y < 0.3);
    assert.ok(end.z < start.z && end.z >= 109 && end.z <= 113);
    assert.ok(Math.hypot(end.x - start.x, end.z - start.z) > 12);
  }
});
test("passive recovery restores exactly three percent of maximum energy", () => {
  assert.equal(ENERGY_RECOVERY / MAX_ENERGY, 0.03);
});

test("new rides stay inside the enlarged playground and the zip line travels across it", () => {
  for (const kind of EXTRA_RIDES) {
    for (const time of [0, 1, 3, 6, 9]) {
      const p = ridePose(kind, time);
      assert.ok(p.x >= -115 && p.x <= -48);
      assert.ok(p.z >= 92 && p.z <= 137);
      assert.ok(p.y >= 0);
    }
  }
  const start = ridePose("zipline", ZIP_CLIMB_TIME), end = ridePose("zipline", ZIP_TOTAL_TIME);
  assert.ok(end.x - start.x >= 50);
  assert.ok(end.y < start.y);
  assert.ok(start.hanging && end.hanging);
});

test("rocking boat rider follows the rotating seat and faces the bow", () => {
  for (const t of [0, 0.3, 0.7, 1.2, 1.8]) {
    for (const seat of [0, 1]) {
      const pose = ridePose("boat", t, seat);
      const offset = seat === 0 ? -1.25 : 1.25;
      assert.ok(Math.abs(pose.z - PLAYGROUND.boat.z - offset * Math.cos(pose.angle) + 2.275 * Math.sin(pose.angle)) < 1e-8);
      assert.ok(Math.abs(pose.y - 3.8 + 2.275 * Math.cos(pose.angle) + offset * Math.sin(pose.angle)) < 1e-8);
      assert.equal(pose.yaw, 0);
    }
  }
  assert.equal(ridePose("spring", 0).yaw, 0);
  assert.equal(ridePose("seesaw", 0).yaw, -Math.PI / 2);
});

test("shared seesaw and carousel allocate distinct seats and update all riders from one motion", () => {
  const kind = "seesaw", p = PLAYGROUND[kind];
  let seat = freeRideSeat(kind, [], p.x + 2.7, p.z);
  assert.equal(seat, 0);
  const riders = [{ ride: kind, rideSeat: seat }];
  assert.equal(freeRideSeat(kind, riders, p.x + 2.7, p.z), 1);
  riders.push({ ride: kind, rideSeat: 1 });
  assert.equal(freeRideSeat(kind, riders, p.x, p.z), -1);
  const state = advanceSharedRide("carousel", {}, true, 0.25);
  const seats = Array.from({ length: 4 }, (_, n) => sharedRidePose("carousel", state, n));
  assert.equal(new Set(seats.map(p=>p.x.toFixed(3)+","+p.z.toFixed(3))).size, 4);
  assert.ok(state.angle > 0);
  assert.notEqual(sharedRidePose("swing", {angle: 0}).z, sharedRidePose("swingTwo", {angle: 0}).z);
});
