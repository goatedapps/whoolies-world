import { COURTS } from "./match.js";

export const LAP = 2 * Math.PI;
export const TRACK_LANE_COUNT = 8;

export function laneRadii(lane) {
  const offset =
    (Math.max(0, Math.min(TRACK_LANE_COUNT - 1, lane)) + 0.5) * 1.1;
  return { x: 24.2 + offset, z: 47.2 + offset };
}

export function lanePosition(lane, angle) {
  const radius = laneRadii(lane);
  return {
    x: COURTS.practice + radius.x * Math.cos(angle),
    z: radius.z * Math.sin(angle),
    yaw: Math.atan2(-radius.x * Math.sin(angle), -radius.z * Math.cos(angle)),
  };
}

export function advanceLane(lane, angle, distance) {
  const radius = laneRadii(lane);
  const tangentLength = Math.hypot(
    radius.x * Math.sin(angle),
    radius.z * Math.cos(angle),
  );
  return Math.max(0, Math.min(LAP, angle + distance / tangentLength));
}
