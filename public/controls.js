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
export function vehicleSeatHeight(kind) { return ({ bicycle: 1.58, motorcycle: 1.45, car: 0.92, ship: 1.75, scooter: 0.44, skateboard: 0.35 })[kind] || 0; }
export function seatedVehicle(kind) { return ["bicycle", "motorcycle", "car", "ship"].includes(kind); }
export function travelSpeed(running, exhausted, riding = false) {
  if (exhausted) return 4.4;
  if (riding === "motorcycle") return running ? 58 : 35;
  if (riding === "car") return running ? 50 : 32;
  if (riding === "ship") return running ? 40 : 15;
  if (riding) return running ? 26 : 14;
  return running ? 23 : 7.2;
}

export function vehicleSeatPose(driver, seat) {
  const car = driver.vehicle === "car";
  const offsetX = car ? (seat === 0 ? -0.48 : 0.48) : 0;
  const offsetZ = car ? 0 : (seat === 0 ? -0.9 : 1.05);
  const cos = Math.cos(driver.yaw), sin = Math.sin(driver.yaw);
  return { x: driver.x + offsetX * cos - offsetZ * sin, z: driver.z + offsetX * sin + offsetZ * cos, y: driver.y || 0, yaw: driver.yaw };
}
