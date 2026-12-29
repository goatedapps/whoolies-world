export const inParkourArea = (x, z) => x >= 3 && x <= 94 && z >= -82 && z <= -53;
export const COURSE_LANES = 4;
export const COURSE_STRAIGHT = 90;
export const COURSE_TURN = 18;
export const COURSE_LENGTH = COURSE_STRAIGHT * 2 + COURSE_TURN;
const START_X = 7;
const TURN_Z = -67.2;
export const COURSE_CLIMBS = [
  [22, 40],
  [139, 157],
];
export const HURDLES = [8, 18, 44, 67, 84, 119, 135, 166, 182, 193].map(
  (at, i) => ({ at, height: i % 2 ? 0.85 : 0.65 }),
);
export const COURSE_GAPS = [
  [49, 52],
  [58, 61],
  [73, 76],
  [123, 126],
  [130, 133],
  [161, 164],
  [174, 177],
  [186, 189],
];
export const COURSE_HEIGHTS = [
  [0, 0],
  [13, 0],
  [22, 2.4],
  [40, 10.4],
  [139, 10.4],
  [157, 2.4],
  [181, 2.4],
  [185, 0],
  [COURSE_LENGTH, 0],
];
export function courseHeight(distance) {
  for (let i = 1; i < COURSE_HEIGHTS.length; i++) {
    const [end, height] = COURSE_HEIGHTS[i];
    const [start, low] = COURSE_HEIGHTS[i - 1];
    if (distance <= end)
      return (
        low + (height - low) * Math.max(0, (distance - start) / (end - start))
      );
  }
  return 0;
}
const span = (d, start, end) => Math.max(0, Math.min(end - start, d - start));
export function coursePosition(lane, distance) {
  const radius = 10.4 - lane * 2.9;
  const turnStart = COURSE_STRAIGHT;
  const turnEnd = turnStart + COURSE_TURN;
  const t = Math.max(0, Math.min(1, (distance - turnStart) / COURSE_TURN));
  const turnX = START_X + 72;
  let x = START_X + Math.min(distance, turnStart) - span(distance, 22, 40);
  let z = TURN_Z - radius,
    yaw = Math.PI / 2;
  if (distance >= turnStart && distance <= turnEnd) {
    x = turnX + radius * Math.sin(Math.PI * t);
    z = TURN_Z - radius * Math.cos(Math.PI * t);
    yaw = Math.PI / 2 + Math.PI * t;
  } else if (distance > turnEnd) {
    x = turnX - (distance - turnEnd) + span(distance, 139, 157);
    z = TURN_Z + radius;
    yaw = -Math.PI / 2;
  }
  return { x, z, yaw, groundY: courseHeight(distance) };
}
export const isClimbing = (distance) =>
  COURSE_CLIMBS.some(([a, b]) => distance >= a && distance < b);
export const isCourseGap = (distance) =>
  COURSE_GAPS.some(([a, b]) => distance > a && distance < b);
export function advanceCourse(distance, step, jumpHeight, scaleClimb = true) {
  let next = Math.min(
    COURSE_LENGTH,
    distance +
      Math.max(0, step) * (scaleClimb && isClimbing(distance) ? 0.42 : 1),
  );
  for (const hurdle of HURDLES) {
    const edge = hurdle.at - 0.65;
    if (distance <= edge && next > edge && jumpHeight < hurdle.height)
      next = edge;
  }
  for (const [start, end] of COURSE_GAPS) {
    if (distance > start && distance < end && jumpHeight < 0.08) return -1;
    if (distance <= start && next > start && jumpHeight < 0.28)
      next = Math.max(distance, start - 0.04);
  }
  return next;
}
export function courseInstruction(distance) {
  if (isClimbing(distance))
    return distance < 40
      ? "Hold forward to climb the vertical rope"
      : "Hold forward to descend the rope";
  if (COURSE_GAPS.some(([a, b]) => distance >= a - 4 && distance < b))
    return "Jump + forward across the gap";
  return distance >= 181
    ? "Final jumps to the finish!"
    : "Run forward and jump the barriers";
}
