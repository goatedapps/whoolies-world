import { COURTS } from "./match.js";
import { COURSE_LANES, COURSE_LENGTH, HURDLES, COURSE_GAPS, coursePosition, isClimbing, advanceCourse } from "./obstacles.js";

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

export function startRaceOnMovement(race, progress, now, readyAt) {
  if (race.motionStartedAt == null && progress > 0 && now >= readyAt)
    race.motionStartedAt = now;
  return race.motionStartedAt ?? null;
}

const opponents = [
  { name: "Alex (NPC)", skin: 2, hair: 0, shirt: 1, trackSpeed: 14.2, obstacleSpeed: 9.2 },
  { name: "Jamie (NPC)", skin: 0, hair: 3, shirt: 3, trackSpeed: 16.1, obstacleSpeed: 10.4 },
  { name: "Taylor (NPC)", skin: 4, hair: 1, shirt: 4, trackSpeed: 17.4, obstacleSpeed: 11.3 },
];

export function createRaceNPCs(kind, occupiedLane = 0) {
  const lanes = Array.from({ length: kind === "obstacle" ? COURSE_LANES : TRACK_LANE_COUNT }, (_, lane) => lane).filter(lane => lane !== occupiedLane);
  return opponents.map((opponent, index) => {
    const lane = lanes[index];
    const pose = kind === "obstacle" ? coursePosition(lane, 0) : lanePosition(lane, 0);
    const { name, skin, hair, shirt } = opponent;
    return {
      id: `race-npc-${index}`, name, lane, ...pose, y: 0,
      avatar: { name, skin, hair, shirt, shoes: index, racket: 0 },
      inventory: { equipped: false }, npc: true, angle: 0, distance: 0,
      speed: kind === "obstacle" ? opponent.obstacleSpeed : opponent.trackSpeed,
      finished: false, moving: false, climbing: false,
    };
  });
}

const jumps = [
  ...HURDLES.map(({ at, height }) => [at - 2.2, at + 2.3, height + 0.75]),
  ...COURSE_GAPS.map(([start, end]) => [start - 1.7, end + 1.6, 1.65]),
];

function raceJump(distance) {
  return jumps.reduce((height, [start, end, peak]) => {
    if (distance <= start || distance >= end) return height;
    return Math.max(height, peak * Math.sin(Math.PI * (distance - start) / (end - start)));
  }, 0);
}

export function updateRaceNPCs(kind, npcs, results, dt, elapsed) {
  if (elapsed <= 0) return false;
  let changed = false;
  for (const npc of npcs) {
    if (npc.finished) continue;
    const step = npc.speed * Math.min(dt, elapsed) * (1 + 0.035 * Math.sin(elapsed * 1.7 + npc.lane));
    npc.moving = true;
    if (kind === "obstacle") {
      const projected = Math.min(COURSE_LENGTH, npc.distance + step * (isClimbing(npc.distance) ? 0.42 : 1));
      const distance = advanceCourse(npc.distance, step, raceJump(projected));
      npc.distance = distance < 0 ? 0 : distance;
      const pose = coursePosition(npc.lane, npc.distance);
      Object.assign(npc, pose, { y: pose.groundY + raceJump(npc.distance), climbing: isClimbing(npc.distance) });
      npc.finished = npc.distance >= COURSE_LENGTH;
    } else {
      npc.angle = advanceLane(npc.lane, npc.angle, step);
      Object.assign(npc, lanePosition(npc.lane, npc.angle));
      npc.finished = npc.angle >= LAP;
    }
    if (npc.finished) {
      npc.moving = false;
      npc.climbing = false;
      results.push({ id: npc.id, name: npc.name, time: elapsed });
      changed = true;
    }
  }
  if (changed) results.sort((a, b) => a.time - b.time);
  return changed;
}
