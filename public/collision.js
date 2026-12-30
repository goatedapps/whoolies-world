export const PLAYER_RADIUS = 0.42;
export const solidBox = (x, z, width, depth) => ({
  minX: x - width / 2,
  maxX: x + width / 2,
  minZ: z - depth / 2,
  maxZ: z + depth / 2,
});

export function actorObstacles(actors, selfId) {
  return actors
    .filter(
      (p) => p.id !== selfId && (!p.passengerOf || p.passengerOf !== selfId) && Number.isFinite(p.x) && Number.isFinite(p.z),
    )
    .map((p) => solidBox(p.x, p.z, 0.82, 0.82));
}

export function constrainSolidMove(
  x,
  z,
  nextX,
  nextZ,
  obstacles,
  radius = PLAYER_RADIUS,
) {
  function moveAxis(start, target, other, axis) {
    const a = axis === "x" ? "X" : "Z",
      b = axis === "x" ? "Z" : "X";
    let result = target;
    for (const obstacle of obstacles) {
      if (
        other < obstacle[`min${b}`] - radius ||
        other > obstacle[`max${b}`] + radius
      )
        continue;
      const min = obstacle[`min${a}`] - radius,
        max = obstacle[`max${a}`] + radius;
      if (result > start && start <= min && result > min) result = min;
      else if (result < start && start >= max && result < max) result = max;
      else if (start > min && start < max) {
        const center = (min + max) / 2;
        if (start < center && result > start) result = start;
        else if (start >= center && result < start) result = start;
      }
    }
    return result;
  }
  const resolvedX = moveAxis(x, nextX, z, "x");
  return { x: resolvedX, z: moveAxis(z, nextZ, resolvedX, "z") };
}
