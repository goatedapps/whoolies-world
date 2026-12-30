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
  scooter: [{ x: 0, z: -0.65, height: 1.26 }, { x: 0, z: 0.85, height: 1.26 }],
  skateboard: [{ x: 0, z: -0.78, height: 0.87 }, { x: 0, z: 0.88, height: 0.87 }],
  bicycle: [{ x: 0, z: -0.15, height: 1.58 }, { x: 0, z: 1.15, height: 1.58 }],
  motorcycle: [{ x: 0, z: -0.25, height: 1.45 }, { x: 0, z: 1.05, height: 1.45 }],
  car: [{ x: -0.48, z: 0, height: 0.92 }, { x: 0.48, z: 0, height: 0.92 }],
  ship: [{ x: 0, z: -0.9, height: 1.75 }, { x: 0, z: 1.05, height: 1.75 }],
};
export function vehicleSeatHeight(kind, seat = 0) {
  return VEHICLE_SEATS[kind]?.[seat]?.height || 0;
}
export function seatedVehicle(kind) { return VEHICLE_KINDS.includes(kind); }
export function travelSpeed(running, exhausted, riding = false) {
  if (exhausted) return 4.4;
  if (riding === "motorcycle") return running ? 58 : 35;
  if (riding === "car") return running ? 50 : 32;
  if (riding === "ship") return running ? 40 : 15;
  if (riding) return running ? 26 : 14;
  return running ? 23 : 7.2;
}

export function vehicleSeatPose(driver, seat) {
  const { x: offsetX, z: offsetZ } = VEHICLE_SEATS[driver.vehicle]?.[seat] || { x: 0, z: 0 };
  const cos = Math.cos(driver.yaw), sin = Math.sin(driver.yaw);
  return { x: driver.x + offsetX * cos - offsetZ * sin, z: driver.z + offsetX * sin + offsetZ * cos, y: driver.y || 0, yaw: driver.yaw };
}
