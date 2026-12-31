export function shortestAngle(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function moveDirection(right, forward, yaw) {
  const length = Math.max(1, Math.hypot(right, forward));
  return {
    x: (right * Math.cos(yaw) + forward * Math.sin(yaw)) / length,
    z: (right * Math.sin(yaw) - forward * Math.cos(yaw)) / length,
  };
}

export function turnToward(current, target, dt, maxSpeed = 4.8) {
  const difference = shortestAngle(current, target);
  const step =
    Math.sign(difference) * Math.min(Math.abs(difference), maxSpeed * dt);
  return current + step;
}

export const VEHICLE_KINDS = ["scooter", "skateboard", "bicycle", "motorcycle", "car", "ship"];
export const VEHICLE_SEATS = {
  scooter: [{ x: 0, z: -0.65, height: 0.39 }, { x: 0, z: 0.85, height: 0.39 }],
  skateboard: [{ x: 0, z: 0, height: 0.30 }],
  bicycle: [{ x: 0, z: -0.15, height: 1.58 }, { x: 0, z: 1.15, height: 1.58 }],
  motorcycle: [{ x: 0, z: -0.25, height: 1.45 }, { x: 0, z: 1.05, height: 1.45 }],
  car: [{ x: -0.48, z: 0, height: 0.92 }, { x: 0.48, z: 0, height: 0.92 }],
  ship: [{ x: 0, z: -0.9, height: 1.75 }, { x: 0, z: 1.05, height: 1.75 }],
};
export function vehicleSeatHeight(kind, seat = 0) {
  return VEHICLE_SEATS[kind]?.[seat]?.height || 0;
}
export function acceptsPassenger(kind) { return (VEHICLE_SEATS[kind]?.length || 0) > 1; }
export function seatedVehicle(kind) { return ["bicycle", "motorcycle", "car", "ship"].includes(kind); }
export function travelSpeed(running, exhausted, riding = false) {
  if (exhausted) return 4.4;
  if (riding === "motorcycle") return running ? 58 : 35;
  if (riding === "car") return running ? 50 : 32;
  if (riding === "ship") return running ? 40 : 15;
  if (riding) return running ? 26 : 14;
  return running ? 23 : 7.2;
}

export const SKATE_TRICK_DURATION = 0.85;
export const CARTWHEEL_DURATION = 1.05;
export const CARTWHEEL_DISTANCE = 3.4;
export function cartwheelPose(progress) {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 1)
    return { roll: 0, spread: 0 };
  return { roll: -Math.PI * 2 * progress, spread: Math.sin(Math.PI * progress) };
}
export function skateboardTrickPose(progress, kind = "ollie") {
  if (!Number.isFinite(progress) || progress <= 0 || progress >= 1)
    return { lift: 0, pitch: 0, roll: 0, riderLift: 0 };
  if (kind === "kickflip") {
    const airborne = Math.sin(Math.PI * progress);
    const turn = Math.max(0, Math.min(1, (progress - 0.15) / 0.7));
    return {
      lift: 1.55 * airborne,
      pitch: 0.12 * Math.sin(Math.PI * 2 * progress),
      roll: Math.PI * 2 * turn * turn * (3 - 2 * turn),
      riderLift: 0.55 * airborne,
    };
  }
  return {
    lift: 1.45 * Math.sin(Math.PI * progress),
    pitch: 0.32 * Math.sin(Math.PI * 2 * progress),
    roll: 0,
    riderLift: 0,
  };
}
export function vehicleSeatPose(driver, seat) {
  const { x: offsetX, z: offsetZ, height } = VEHICLE_SEATS[driver.vehicle]?.[seat] || { x: 0, z: 0, height: 0 };
  const trick = driver.vehicle === "skateboard" ? skateboardTrickPose(driver.skateTrick, driver.skateTrickKind) : null;
  const pitch = trick?.pitch || 0;
  const depth = offsetZ * Math.cos(pitch) + height * Math.sin(pitch);
  const lift = height * (Math.cos(pitch) - 1) - offsetZ * Math.sin(pitch) + (trick?.riderLift || 0);
  const cos = Math.cos(driver.yaw), sin = Math.sin(driver.yaw);
  return { x: driver.x + offsetX * cos - depth * sin, z: driver.z + offsetX * sin + depth * cos, y: (driver.y || 0) + lift, yaw: driver.yaw };
}
