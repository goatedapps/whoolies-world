export const SWING_PIVOT = 4.8;
export const SWING_LENGTH = 3.55;
export const PLAYGROUND_BOUNDS = { minX: -115, maxX: -48, minZ: 92, maxZ: 137 };
export const PLAYGROUND = {
  seesaw: { x: -67, z: 101, height: 2.5, label: 'Seesaw' },
  spring: { x: -53, z: 101, height: 2.2, label: 'Spring rider' },
  springTwo: { x: -53, z: 118, height: 2.2, label: 'Spring rider' },
  boat: { x: -109, z: 123, height: 4.5, label: 'Rocking boat' },
  ship: { x: -101, z: 101, height: 2.1, label: 'Adventure ship' },
  zipline: { x: -109, z: 95, endX: -54, height: 7, label: 'Zip line' },
  swing: { x: -58, z: 110 },
  swingTwo: { x: -58, z: 117.5 },
  carousel: { x: -59, z: 129 },
  monkey: { x: -65, z: 119, endZ: 133, height: 4.5 },
  ladder: { x: -73, z: 130.2, height: 6.8, landingZ: 128.3 },
  rope: { x: -78, z: 130.2, height: 6.8, landingZ: 128.3 },
  ladderHigh: { x: -87, z: 130.2, height: 9.8, landingZ: 128.3 },
  ropeHigh: { x: -92, z: 130.2, height: 9.8, landingZ: 128.3 },
  slide: { x: -74, z: 123.8, height: 6.8 },
  cubeSlide: { x: -89, z: 123.8, height: 9.8 },
  curvedSlide: { x: -93, z: 126, height: 9.8 },
};
export const ZIP_CLIMB_TIME = 2;
export const ZIP_TRAVEL_TIME = 3;
export const ZIP_TOTAL_TIME = ZIP_CLIMB_TIME + ZIP_TRAVEL_TIME;
export function zipProgress(time) { return Math.max(0, Math.min(1, (time - ZIP_CLIMB_TIME) / ZIP_TRAVEL_TIME)); }
export const EXTRA_RIDES = ["seesaw", "spring", "springTwo", "boat", "ship", "zipline"];
export const SHARED_RIDE_CAPACITY = { seesaw: 2, carousel: 4, swing: 1, swingTwo: 1, boat: 2 };
export function ridePose(kind, time, seat = 0) {
  const p = PLAYGROUND[kind];
  const angle = Math.sin(time * 2.6) * (kind === "boat" ? 0.43 : 0.25);
  const pose = { x: p.x, z: p.z, y: 1.4, yaw: Math.PI, angle, hanging: false };
  if (kind === "seesaw") {
    const offset = seat === 1 ? -2.7 : 2.7;
    pose.x += offset * Math.cos(angle) - 0.27 * Math.sin(angle);
    pose.y = 1.15 + offset * Math.sin(angle) + 0.27 * Math.cos(angle);
    pose.yaw = seat === 1 ? Math.PI / 2 : -Math.PI / 2;
  } else if (kind === "boat") {
    const offset = seat === 1 ? 1.25 : -1.25;
    pose.z += offset * Math.cos(angle) - 2.275 * Math.sin(angle);
    pose.y = 3.8 - 2.275 * Math.cos(angle) - offset * Math.sin(angle);
    pose.yaw = 0;
  } else if (kind === "ship") {
    pose.y = 1.75;
    pose.yaw = Math.PI / 2;
    pose.angle = 0;
  } else if (kind === "zipline") {
    const travel = zipProgress(time);
    pose.x += (p.endX - p.x) * travel;
    pose.y = time < ZIP_CLIMB_TIME ? time * (3.36 / ZIP_CLIMB_TIME) : 3.36 - travel * 3.2;
    pose.yaw = Math.PI / 2;
    pose.hanging = time >= ZIP_CLIMB_TIME;
    pose.angle = 0;
  } else {
    pose.z += 0.45 * Math.sin(angle);
    pose.y = 1.3 + 0.45 * Math.cos(angle);
    pose.yaw = 0;
  }
  return pose;
}
export const CLIMBS = ["ladder", "rope", "ladderHigh", "ropeHigh"];
export const SLIDES = ["slide", "cubeSlide", "curvedSlide"];
export const SLIDE_PATHS = {
  slide: [
    [-74, 6.8, 123.8],
    [-74, 6.3, 121.9],
    [-74, 4.5, 117.7],
    [-74, 1.1, 112],
    [-74, 0.2, 109],
  ],
  cubeSlide: [
    [-89, 9.8, 123.8],
    [-89, 9.3, 121],
    [-89, 7.1, 117],
    [-84, 5.2, 115],
    [-80, 3, 113.5],
    [-80, 0.2, 109],
  ],
  curvedSlide: [
    [-93, 9.8, 126],
    [-97, 9.2, 126],
    [-100, 7.5, 123],
    [-100, 5.7, 118],
    [-97, 3.7, 114],
    [-93, 1.9, 113],
    [-90, 0.2, 109],
  ],
};
export function playgroundPlatformHeight(x, z) {
  if (z >= 123.5 && z <= 129) {
    if (x >= -79.7 && x <= -71.3) return 6.8;
    if (x >= -94.5 && x <= -85.5) return 9.8;
    if (x > -85.5 && x < -79.7 && z >= 125.1 && z <= 128)
      return 6.8 + ((-79.7 - x) / 5.8) * 3;
  }
  return 0;
}
export function slidePosition(kind, progress) {
  const points = SLIDE_PATHS[kind];
  const segments = points
    .slice(1)
    .map((p, i) => Math.hypot(...p.map((v, j) => v - points[i][j])));
  let distance =
    Math.max(0, Math.min(1, progress)) * segments.reduce((a, b) => a + b, 0);
  for (let i = 0; i < segments.length; i++) {
    if (distance <= segments[i] || i === segments.length - 1) {
      const a = points[i],
        b = points[i + 1],
        t = Math.min(1, distance / segments[i]);
      return {
        x: a[0] + (b[0] - a[0]) * t,
        y: a[1] + (b[1] - a[1]) * t,
        z: a[2] + (b[2] - a[2]) * t,
        yaw: Math.atan2(b[0] - a[0], a[2] - b[2]),
      };
    }
    distance -= segments[i];
  }
}
export function swingPosition(angle, kind = "swing") {
  const swing = PLAYGROUND[kind];
  return {
    x: swing.x,
    z: swing.z - SWING_LENGTH * Math.sin(angle),
    y: SWING_PIVOT - SWING_LENGTH * Math.cos(angle) + 0.085,
    yaw: Math.PI,
  };
}

export function sharedRidePose(kind, state, seat = 0) {
  if (kind === "swing" || kind === "swingTwo") return swingPosition(state.angle || 0, kind);
  if (kind === "carousel") {
    const angle = (state.angle || 0) + seat * Math.PI / 2;
    const p = PLAYGROUND.carousel;
    return { x: p.x + Math.sin(angle) * 1.9, z: p.z + Math.cos(angle) * 1.9, y: 0.77, yaw: Math.PI - angle };
  }
  return ridePose(kind, state.time || 0, seat);
}
export function freeRideSeat(kind, players, x, z, state = {}) {
  const occupied = new Set(players.filter(p => p.ride === kind).map(p => p.rideSeat));
  const options = Array.from({ length: SHARED_RIDE_CAPACITY[kind] || 0 }, (_, seat) => seat).filter(seat => !occupied.has(seat));
  return options.sort((a,b) => {
    const pa = sharedRidePose(kind,state,a), pb = sharedRidePose(kind,state,b);
    return Math.hypot(pa.x-x,pa.z-z)-Math.hypot(pb.x-x,pb.z-z);
  })[0] ?? -1;
}
export function advanceSharedRide(kind, state, active, dt) {
  if (kind === "carousel") {
    if (active) state.angle = ((state.angle || 0) + dt * 2) % (Math.PI * 2);
  } else if (kind === "swing" || kind === "swingTwo") {
    state.time = (state.time || 0) + dt * 2.6;
    state.amplitude = Math.max(0, Math.min(0.76, (state.amplitude || 0) + dt * (active ? 0.65 : -0.18)));
    state.angle = Math.sin(state.time) * state.amplitude;
  } else if (active) state.time = (state.time || 0) + dt;
  return state;
}
