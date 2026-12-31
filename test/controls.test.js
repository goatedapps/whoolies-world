import test from "node:test";
import assert from "node:assert/strict";
import {
  moveDirection,
  shortestAngle,
  turnToward,
  travelSpeed,
  vehicleSeatPose,
  skateboardTrickPose,
  vehicleSeatHeight,
  VEHICLE_KINDS,
  seatedVehicle,
  acceptsPassenger,
  cartwheelPose,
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

test("all mounted transport uses the same normal and Shift-toggle speeds", () => {
  assert.equal(travelSpeed(false, false, true), 14);
  assert.equal(travelSpeed(true, false, true), 26);
  assert.equal(travelSpeed(true, true, true), 4.4);
  assert.ok(travelSpeed(true, false, true) > travelSpeed(false, false, true));
});

test("motorcycle and car are quicker than light transport and ship has a strong boost", () => {
  for (const kind of ["motorcycle", "car"]) {
    assert.ok(travelSpeed(false, false, kind) > travelSpeed(false, false, "bicycle"));
    assert.ok(travelSpeed(true, false, kind) > travelSpeed(true, false, "bicycle"));
  }
  assert.ok(travelSpeed(true, false, "ship") > travelSpeed(false, false, "ship") * 2);
});

test("all vehicle rider positions stay separate while turning", () => {
  for (const vehicle of VEHICLE_KINDS) {
    assert.equal(seatedVehicle(vehicle), !["skateboard", "scooter"].includes(vehicle));
    assert.ok(vehicleSeatHeight(vehicle, 0) > 0);
    assert.equal(acceptsPassenger(vehicle), vehicle !== "skateboard");
    if (!acceptsPassenger(vehicle)) {
      assert.equal(vehicleSeatHeight(vehicle, 1), 0);
      continue;
    }
    assert.ok(vehicleSeatHeight(vehicle, 1) > 0);
    const driver = { x: 10, z: 15, y: 0, yaw: Math.PI / 3, vehicle };
    const front = vehicleSeatPose(driver, 0), rear = vehicleSeatPose(driver, 1);
    assert.ok(Math.hypot(front.x-rear.x,front.z-rear.z) >= 0.95);
    assert.equal(front.yaw, rear.yaw);
  }
});

test("skateboard ollie lifts and tilts the deck, keeping the solo rider on it", () => {
  assert.deepEqual(skateboardTrickPose(null), {lift: 0, pitch: 0, roll: 0, riderLift: 0});
  assert.deepEqual(skateboardTrickPose(1), {lift: 0, pitch: 0, roll: 0, riderLift: 0});
  const pose = skateboardTrickPose(0.25);
  assert.ok(pose.lift > 1 && pose.pitch > 0);
  assert.ok(skateboardTrickPose(0.75).pitch < 0);
  const driver = {vehicle: "skateboard", x: 3, z: 4, y: pose.lift, yaw: 0, skateTrick: 0.25};
  const rider = vehicleSeatPose(driver, 0);
  near(rider.y + vehicleSeatHeight("skateboard"), pose.lift + 0.30 * Math.cos(pose.pitch));
  near(rider.z, driver.z + 0.30 * Math.sin(pose.pitch));
});

test("kickflip rotates the board beneath an upright airborne rider and lands level", () => {
  const pose = skateboardTrickPose(0.5, "kickflip");
  near(pose.roll, Math.PI);
  assert.ok(pose.riderLift > 0.5);
  const rider = vehicleSeatPose({vehicle: "skateboard", x: 0, z: 0, y: pose.lift, yaw: 0, skateTrick: 0.5, skateTrickKind: "kickflip"}, 0);
  near(rider.y, pose.lift + pose.riderLift);
  near(skateboardTrickPose(0.9, "kickflip").roll, Math.PI * 2);
  assert.deepEqual(skateboardTrickPose(1, "kickflip"), {lift: 0, pitch: 0, roll: 0, riderLift: 0});
});

test("cartwheel rotates sideways through a handstand and returns to standing", () => {
  assert.deepEqual(cartwheelPose(0), { roll: 0, spread: 0 });
  near(cartwheelPose(0.25).roll, -Math.PI / 2);
  near(cartwheelPose(0.5).roll, -Math.PI);
  near(cartwheelPose(0.5).spread, 1);
  near(cartwheelPose(0.75).roll, -Math.PI * 1.5);
  assert.deepEqual(cartwheelPose(1), { roll: 0, spread: 0 });
});
