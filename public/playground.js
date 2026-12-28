export const SWING_PIVOT = 4.8;
export const SWING_LENGTH = 3.55;
export const PLAYGROUND = {
  swing: { x: -58, z: 110 },
  carousel: { x: -59, z: 129 },
  monkey: { x: -65, z: 119, endZ: 133, height: 4.5 },
  ladder: { x: -73, z: 114.8, height: 6.8, landingZ: 116.7 },
  rope: { x: -78, z: 114.8, height: 6.8, landingZ: 116.7 },
  ladderHigh: { x: -87, z: 114.8, height: 9.8, landingZ: 116.7 },
  ropeHigh: { x: -92, z: 114.8, height: 9.8, landingZ: 116.7 },
  slide: { x: -74, z: 121.2, height: 6.8 },
  cubeSlide: { x: -89, z: 121.2, height: 9.8 },
  curvedSlide: { x: -93, z: 119, height: 9.8 },
};
export const CLIMBS = ["ladder", "rope", "ladderHigh", "ropeHigh"];
export const SLIDES = ["slide", "cubeSlide", "curvedSlide"];
export const SLIDE_PATHS = {
  slide: [
    [-74, 6.8, 121.2],
    [-74, 6.3, 123.1],
    [-74, 4.5, 127.3],
    [-74, 1.1, 133],
    [-74, 0.2, 136],
  ],
  cubeSlide: [
    [-89, 9.8, 121.2],
    [-89, 9.3, 124],
    [-89, 7.1, 128],
    [-84, 5.2, 130],
    [-80, 3, 131.5],
    [-80, 0.2, 136],
  ],
  curvedSlide: [
    [-93, 9.8, 119],
    [-97, 9.2, 119],
    [-100, 7.5, 122],
    [-100, 5.7, 127],
    [-97, 3.7, 131],
    [-93, 1.9, 132],
    [-90, 0.2, 136],
  ],
};
export function playgroundPlatformHeight(x, z) {
  if (z >= 116 && z <= 121.5) {
    if (x >= -79.7 && x <= -71.3) return 6.8;
    if (x >= -94.5 && x <= -85.5) return 9.8;
    if (x > -85.5 && x < -79.7 && z >= 117 && z <= 119.9)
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
export function swingPosition(angle) {
  const swing = PLAYGROUND.swing;
  return {
    x: swing.x,
    z: swing.z - SWING_LENGTH * Math.sin(angle),
    y: SWING_PIVOT - SWING_LENGTH * Math.cos(angle) + 0.085,
    yaw: Math.PI,
  };
}
