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
