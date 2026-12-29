import test from "node:test";
import assert from "node:assert/strict";
import {
  MAX_ENERGY,
  DORMS,
  constrainCampusMove,
  nearOwnBed,
  normalizeStamina,
  movementEnergy,
  spendEnergy,
  recharge,
  nearVending,
  VENDING,
  clearOfVending,
} from "../public/campus.js";
import { LAP, lanePosition, laneRadii, advanceLane } from "../public/race.js";
import { COURTS } from "../public/match.js";
import { actorObstacles, constrainSolidMove } from "../public/collision.js";

test("campus boundary blocks fences and allows the open gate", () => {
  const blocked = constrainCampusMove(10, 79, 10, 82);
  assert.ok(blocked.z < 80);
  const gate = constrainCampusMove(0, 79, 0, 82);
  assert.equal(gate.z, 82);
  const side = constrainCampusMove(89, 5, 93, 5);
  assert.ok(side.x < 90);
});
test("dorms have accessible doorways and separate beds", () => {
  assert.equal(DORMS.length, 4);
  for (const dorm of DORMS) {
    const inside = constrainCampusMove(dorm.x, dorm.z - 11, dorm.x, dorm.z - 8);
    assert.equal(inside.z, dorm.z - 8);
    assert.ok(nearOwnBed(dorm.bedX, dorm.bedZ, dorm.index));
    assert.equal(nearOwnBed(dorm.bedX, dorm.bedZ, (dorm.index + 1) % 4), false);
  }
  assert.equal(nearVending(-5, 42), true);
});

test("solid furniture, vending machines and players stop the player crossing them", () => {
  const dorm = DORMS[0];
  const bed = constrainCampusMove(
    dorm.bedX - 3,
    dorm.bedZ,
    dorm.bedX + 3,
    dorm.bedZ,
  );
  assert.ok(bed.x < dorm.bedX - 1.35);
  const vending = constrainCampusMove(-3, 105.3, 3, 105.3);
  assert.ok(vending.x < -1.475);
  const fellow = constrainSolidMove(
    0,
    0,
    3,
    0,
    actorObstacles([{ id: "other", x: 2, z: 0 }], "self"),
  );
  assert.ok(fellow.x < 2);
});
test("walking, sprinting and jumping spend energy; snacks and rest restore it", () => {
  const stamina = normalizeStamina(null, "2026-12-27");
  const walking = movementEnergy(8, 2);
  const sprinting = movementEnergy(8, 0.7);
  assert.ok(sprinting > walking);
  assert.ok(movementEnergy(0, 1, true) > 0);
  assert.equal(movementEnergy(0, 1), 0);
  spendEnergy(stamina, walking);
  assert.ok(stamina.remaining < MAX_ENERGY);
  spendEnergy(stamina, 50);
  assert.equal(stamina.remaining, 0);
  assert.equal(recharge(stamina, 2), 2);
  assert.equal(recharge(stamina, MAX_ENERGY), MAX_ENERGY);
});
test("a runner remains on the assigned ellipse for the complete lap", () => {
  for (let lane = 0; lane < 8; lane++) {
    let angle = 0;
    const radius = laneRadii(lane);
    for (let i = 0; i < 4000 && angle < LAP; i++) {
      angle = advanceLane(lane, angle, 0.2);
      const p = lanePosition(lane, angle);
      const normalized =
        ((p.x - COURTS.practice) / radius.x) ** 2 + (p.z / radius.z) ** 2;
      assert.ok(Math.abs(normalized - 1) < 1e-8);
    }
    assert.equal(angle, LAP);
  }
  assert.ok(lanePosition(1, 0).x > lanePosition(0, 0).x);
});

test("every vending machine has a clear front approach", () => {
  for (const machine of VENDING) {
    const dx = Math.sin(machine.yaw),
      dz = Math.cos(machine.yaw);
    const start = { x: machine.x + dx * 5, z: machine.z + dz * 5 };
    const target = { x: machine.x + dx * 2, z: machine.z + dz * 2 };
    const position = constrainCampusMove(start.x, start.z, target.x, target.z);
    assert.ok(Math.hypot(position.x - target.x, position.z - target.z) < 0.01);
    assert.ok(nearVending(position.x, position.z));
    assert.equal(clearOfVending(start.x, start.z), false);
  }
});

test("stadium opens toward the central walkway and lounge has a side entrance", () => {
  assert.equal(constrainCampusMove(-6, 34, -12, 34).x, -12);
  assert.ok(constrainCampusMove(-6, 24, -12, 24).x > -9);
  assert.equal(constrainCampusMove(-13.5, -35, -13.5, -39).z, -39);
  assert.ok(constrainCampusMove(-43, -35, -43, -39).z > -37);
  assert.equal(constrainCampusMove(-43, -40, -43, -43).z, -43);
});
