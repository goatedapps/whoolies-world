import test from "node:test";
import assert from "node:assert/strict";
import {
  moveDirection,
  shortestAngle,
  turnToward,
} from "../public/controls.js";

const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-8);
test("WASD follows a consistent view direction on both sides of the net", () => {
  for (const yaw of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    const forward = moveDirection(0, 1, yaw),
      back = moveDirection(0, -1, yaw),
      right = moveDirection(1, 0, yaw),
      left = moveDirection(-1, 0, yaw);
    near(forward.x, Math.sin(yaw));
    near(forward.z, -Math.cos(yaw));
    near(right.x, Math.cos(yaw));
    near(right.z, Math.sin(yaw));
    near(forward.x + back.x, 0);
    near(forward.z + back.z, 0);
    near(right.x + left.x, 0);
    near(right.z + left.z, 0);
    const diagonal = moveDirection(1, 1, yaw);
    near(Math.hypot(diagonal.x, diagonal.z), 1);
  }
});
test("turning is capped and uses the shortest direction", () => {
  near(turnToward(0, Math.PI, 0.1, 4.8), 0.48);
  near(turnToward(0, -Math.PI / 2, 0.1, 4.8), -0.48);
  near(shortestAngle(Math.PI - 0.1, -Math.PI + 0.1), 0.2);
});
