import test from "node:test";
import assert from "node:assert/strict";
import {
  PLAYGROUND,
  SWING_PIVOT,
  SWING_LENGTH,
  swingPosition,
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
  }
  for (const kind of SLIDES) {
    const start = slidePosition(kind, 0),
      end = slidePosition(kind, 1);
    assert.equal(playgroundPlatformHeight(start.x, start.z), start.y);
    assert.ok(end.y < 0.3);
    assert.ok(Math.hypot(end.x - start.x, end.z - start.z) > 12);
  }
});
test("passive recovery restores exactly three percent of maximum energy", () => {
  assert.equal(ENERGY_RECOVERY / MAX_ENERGY, 0.03);
});
