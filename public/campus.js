import { PLAYGROUND, PLAYGROUND_BOUNDS, CLIMBS, SLIDES, SLIDE_PATHS } from "./playground.js";
export { PLAYGROUND } from "./playground.js";
import { COURSE_LANES, HURDLES, coursePosition, inParkourArea } from "./obstacles.js";
import { solidBox, constrainSolidMove } from "./collision.js";
export const CAMPUS_BOUNDS = { minX: -118, maxX: 118, minZ: -104, maxZ: 138 };
export const MAX_ENERGY = 5;
export const DISPENSE_DELAY_MS = 900;
export const EATING_DURATION_MS = 2400;
export const DORMS = Array.from({ length: 4 }, (_, index) => ({
  index,
  x: -36 + index * 24,
  z: 116,
  bedX: -36 + index * 24 + 3.7,
  bedZ: 123,
}));
export const VENDING = [
  { x: -7.5, z: 42, yaw: Math.PI / 2 },
  { x: 87.8, z: 33, yaw: -Math.PI / 2 },
  { x: 0, z: 105.3, yaw: Math.PI },
  { x: -7.5, z: 50, yaw: Math.PI / 2, kind: "squishy" },
  { x: 24, z: 105.3, yaw: Math.PI, kind: "squishy" },
];
export const clearOfVending = (x, z) =>
  VENDING.every((machine) => Math.hypot(x - machine.x, z - machine.z) > 5.5);
export const REAR_STADIUM_SEATS = [48, 54, 60].flatMap(z => [-68, -64, -60, -51, -47, -43, -34, -30, -26, -17].map(x => ({ x, z, yaw: 0, height: 1.04 })));
export const COURTSIDE_SEATS = [31, 55]
  .flatMap((x) => [-21, 21].map((z) => ({ x, z, yaw: 0 })))
  .concat(REAR_STADIUM_SEATS)
  .concat(
    [-59, -27].flatMap((x) =>
      [-47, -60].flatMap((z) =>
        [-1.95, 0, 1.95].map((offset) => ({
          x: x + offset,
          z,
          yaw: Math.PI,
          height: 1.11,
          lounge: true,
        })),
      ),
    ),
  );
export const ENERGY_RECOVERY = MAX_ENERGY * 0.03;
export const ENERGY_RECOVERY_INTERVAL = 5000;
export const petBedPosition = (dorm) => ({
  x: dorm.bedX + 2.75,
  z: dorm.bedZ - 0.8,
});
export const DORM_FRIDGE_SIZE = { width: 1.6, depth: 2.05 };
export const dormFridgePosition = (dorm) => ({ x: dorm.x + 6.55, z: dorm.z - 2.6 });
export function nearbyDormFridge(x, z) {
  return DORMS.find(dorm => {
    const fridge = dormFridgePosition(dorm);
    return x < fridge.x && x > dorm.x - 7.7 && Math.hypot(x - fridge.x, z - fridge.z) < 3.4;
  });
}
export const VENDING_PRODUCTS = [
  { name: "Water", asset: "water", drink: true },
  { name: "Sports drink", asset: "sports-drink", drink: true },
  { name: "Orange juice", asset: "orange-juice", drink: true },
  { name: "Potato chips", asset: "chips" },
  { name: "Trail mix", asset: "trail-mix" },
  { name: "Granola bar", asset: "granola" },
  { name: "Apple slices", asset: "apple" },
  { name: "Chocolate", asset: "chocolate" },
  { name: "Protein bar", asset: "protein" },
];
export const FRIDGE_PRODUCTS = [
  { name: "Strawberry milk", asset: "strawberry-milk", drink: true, imageExtension: "png", color: "#eda1b5" },
  { name: "Blue raspberry drink", asset: "blue-raspberry", drink: true, imageExtension: "png", color: "#48c5e4" },
];
export const FOOD_PRODUCTS = [...VENDING_PRODUCTS, ...FRIDGE_PRODUCTS];
export const isDrinkProduct = (index) => Boolean(FOOD_PRODUCTS[index]?.drink);
export const SQUISHY_PRODUCTS = [
  { name: "Pink seal", asset: "pink-seal", color: "#edb4cb" },
  { name: "Glitter ball", asset: "glitter-ball", color: "#7643bf" },
  { name: "Purple monster", asset: "purple-monster", color: "#a478d7" },
  { name: "Mochi animals", asset: "mochi-animals", color: "#f9d8dc" },
  { name: "Blue gumdrop", asset: "blue-gumdrop", color: "#69bddd" },
  { name: "White cat", asset: "white-cat", color: "#f4e8e2" },
  { name: "Glitter paw", asset: "glitter-paw", color: "#e5a7c9" },
  { name: "Milk and Cookies Slime", asset: "milk-cookies-slime", color: "#b6ddec", slime: "stretch" },
  { name: "Rainbow Crackle Slime", asset: "rainbow-crackle-slime", color: "#ecb4ba", slime: "crackle" },
];
export function vendingProducts(machine) {
  return machine?.kind === "squishy" ? SQUISHY_PRODUCTS : VENDING_PRODUCTS;
}
export function vendingProductImage(product, kind) {
  return kind === "squishy" ? "./squishies/" + product.asset + ".png" : "./products/" + product.asset + "." + (product.imageExtension || "jpg");
}
export function beginConsumption(player, index, now = Date.now()) {
  player.eatingProduct =
    Number.isInteger(index) && FOOD_PRODUCTS[index] ? index : 0;
  player.eatingStart = now;
  player.eatingUntil = player.eatingStart + EATING_DURATION_MS;
  player.carryingPet = false;
  player.petUntil = 0;
}
export const GATE = { z: 80, halfWidth: 6.5 };
export const STADIUM_WALLS = [
  { axis: "x", at: -77, min: -69, max: 69 },
  { axis: "x", at: -9, min: -69, max: 28 },
  { axis: "x", at: -9, min: 41, max: 69 },
  { axis: "z", at: -69, min: -77, max: -9 },
  { axis: "z", at: 69, min: -77, max: -9 },
];

const walls = [
  { axis: "x", at: -90, min: -80, max: 80 },
  { axis: "x", at: PLAYGROUND_BOUNDS.minX, min: 92, max: 137 },
  { axis: "x", at: PLAYGROUND_BOUNDS.maxX, min: 92, max: 137 },
  { axis: "z", at: 137, min: -115, max: -48 },
  { axis: "z", at: -37, min: -77, max: -18 },
  { axis: "x", at: 90, min: -80, max: 80 },
  { axis: "z", at: -80, min: -90, max: 90 },
  { axis: "z", at: 80, min: -90, max: -GATE.halfWidth },
  { axis: "z", at: 80, min: GATE.halfWidth, max: 90 },
];
export const CAMPUS_SOLIDS = [];
const solid = (x, z, w, d) => CAMPUS_SOLIDS.push(solidBox(x, z, w, d));
const treeSolid = (x, z, w, d) => {
  if (clearOfVending(x, z) && !inParkourArea(x, z) && !(x > -116 && x < -47 && z > 91 && z <= 137))
    solid(x, z, w, d);
};
for (let lane = 0; lane < COURSE_LANES; lane++)
  for (const hurdle of HURDLES) {
    const p = coursePosition(lane, hurdle.at);
    if (p.groundY < 0.5) solid(p.x, p.z, 0.55, 3.05);
  }
for (const machine of VENDING)
  solid(
    machine.x,
    machine.z,
    Math.abs(Math.sin(machine.yaw)) > 0.5 ? 1.6 : 2.95,
    Math.abs(Math.sin(machine.yaw)) > 0.5 ? 2.95 : 1.6,
  );
for (const side of [-1, 1]) {
  for (const kind of ["swing", "swingTwo"]) for (const dz of [-2.45, 2.45])
    solid(PLAYGROUND[kind].x + side * 2.8, PLAYGROUND[kind].z + dz, 0.38, 0.38);
  for (const z of [119, 133])
    solid(PLAYGROUND.monkey.x + side * 1.35, z, 0.32, 0.32);
}
for (const kind of CLIMBS) {
  const p = PLAYGROUND[kind];
  solid(p.x, p.z + 0.32, 0.35, 0.35);
}
solid(PLAYGROUND.carousel.x, PLAYGROUND.carousel.z, 4.6, 4.6);
for (const [kind, w, d] of [["seesaw", 6.4, 1.1], ["spring", 1.3, 1.6], ["springTwo", 1.3, 1.6], ["boat", 4.5, 6.6], ["ship", 6.4, 3.6]]) {
  const p = PLAYGROUND[kind];
  solid(p.x, p.z, w, d);
}
for (const x of [PLAYGROUND.zipline.x, PLAYGROUND.zipline.endX]) solid(x, PLAYGROUND.zipline.z, 0.7, 0.7);
for (const kind of SLIDES) {
  const points = SLIDE_PATHS[kind];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const x = (a[0] + b[0]) / 2,
      z = (a[2] + b[2]) / 2;
    solid(x, z, 0.35, 0.35);
    if (Math.min(a[1], b[1]) < 2.8)
      solid(x, z, Math.abs(b[0] - a[0]) + 2.5, Math.abs(b[2] - a[2]) + 2.5);
  }
}
for (const tower of [
  { x: -75.5, w: 8.4 },
  { x: -90, w: 9 },
])
  for (const side of [-1, 1])
    for (const edge of [-1, 1])
      solid(
        tower.x + side * (tower.w / 2 - 0.22),
        126.25 + edge * 2.53,
        0.35,
        0.35,
      );
for (const side of [-1, 1]) {
  for (const z of [-47, -60]) {
    solid(-43 + side * 16, z, 6, 2.1);
    solid(-43 + side * 16, z + 3.1, 3.3, 1.8);
  }
  solid(-43 + side * 28, -64, 0.9, 0.9);
  solid(-43 + side * 24, -67.9, 1.25, 1.05);
}
for (const dorm of DORMS) {
  const fridge = dormFridgePosition(dorm);
  solid(fridge.x, fridge.z, DORM_FRIDGE_SIZE.width, DORM_FRIDGE_SIZE.depth);
  solid(dorm.bedX, dorm.bedZ, 2.7, 4.7);
  solid(dorm.x, dorm.z + 8.65, 2.6, 1.32);
  solid(dorm.bedX + 2.75, dorm.bedZ - 0.8, 2.15, 1.65);
  solid(dorm.x - 4, dorm.z + 5, 2.9, 1.15);
  solid(dorm.x - 5.6, dorm.z - 3.4, 3.1, 1.1);
  solid(dorm.x - 3, dorm.z + 1, 1.55, 1.6);
  solid(dorm.x + 6.3, dorm.z - 6.8, 0.9, 0.9);
  solid(dorm.x - 6.3, dorm.z + 6.8, 0.9, 0.9);
}
for (const p of REAR_STADIUM_SEATS) solid(p.x, p.z, 1.85, 1.5);
for (const side of [-1, 1]) {
  solid(-43 + side * 19, 0, 17.4, 43);

  for (const z of [-29, 29]) solid(-43 + side * 10, z, 0.45, 0.45);
  for (const z of [-21, 21]) solid(43 + side * 12, z, 3, 1);
  for (let z = -96; z < 141; z += 17)
    treeSolid(side * (109 + ((z + 96) % 3) * 2), z, 0.65, 0.65);
  for (let z = -64; z < 69; z += 12) treeSolid(side * 86, z, 0.55, 0.55);
}
for (let x = -86; x < 89; x += 8) {
  if (Math.abs(x) > 8) treeSolid(x, -77, 0.55, 0.55);
  if (Math.abs(x) > 8) treeSolid(x, 77, 0.55, 0.55);
}
for (let x = -100; x <= 100; x += 14) {
  treeSolid(x, -95, 0.65, 0.65);
  if (Math.abs(x) > 51) treeSolid(x, 137, 0.55, 0.55);
}
for (const x of [-57, -24, 24, 57]) treeSolid(x, 95, 0.55, 0.55);
for (const [x, z] of [
  [-43, 0],
  [43, 0],
  [43, -28],
  [43, 28],
])
  solid(x, z, 9.6, 0.25);
for (const dorm of DORMS) {
  const left = dorm.x - 8,
    right = dorm.x + 8,
    front = dorm.z - 10,
    back = dorm.z + 10;
  walls.push(
    { axis: "x", at: left, min: front, max: back },
    { axis: "x", at: right, min: front, max: back },
    { axis: "z", at: back, min: left, max: right },
    { axis: "z", at: front, min: left, max: dorm.x - 2.1 },
    { axis: "z", at: front, min: dorm.x + 2.1, max: right },
  );
}
walls.push(...STADIUM_WALLS);

export function constrainCampusMove(x, z, nextX, nextZ, actors = []) {
  const target = {
    x: Math.max(CAMPUS_BOUNDS.minX, Math.min(CAMPUS_BOUNDS.maxX, nextX)),
    z: Math.max(CAMPUS_BOUNDS.minZ, Math.min(CAMPUS_BOUNDS.maxZ, nextZ)),
  };
  const start = { x, z };
  for (const wall of walls) {
    const crossAxis = wall.axis === "x" ? "z" : "x";
    const a = start[wall.axis],
      b = target[wall.axis];
    const direction = Math.sign(b - a);
    if (direction === 0) continue;
    const edge = wall.at - direction * 0.38;
    if ((a - edge) * direction <= 0 && (b - edge) * direction > 0) {
      const fraction = (edge - a) / (b - a);
      const cross =
        start[crossAxis] + (target[crossAxis] - start[crossAxis]) * fraction;
      if (cross >= wall.min - 0.38 && cross <= wall.max + 0.38)
        target[wall.axis] = edge;
    }
  }
  return constrainSolidMove(x, z, target.x, target.z, [
    ...CAMPUS_SOLIDS,
    ...actors,
  ]);
}

export function nearOwnBed(x, z, dormIndex) {
  const dorm = DORMS[dormIndex];
  return Boolean(dorm && Math.hypot(x - dorm.bedX, z - dorm.bedZ) < 3.9);
}

export function nearVending(x, z) {
  return VENDING.some(
    (machine) => Math.hypot(x - machine.x, z - machine.z) < 3.5,
  );
}
export function vendingIndex(x, z) {
  return VENDING.findIndex(
    (machine) => Math.hypot(x - machine.x, z - machine.z) < 3.5,
  );
}

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function normalizeStamina(data, day = localDay()) {
  if (!data || data.day !== day)
    return {
      day,
      remaining: MAX_ENERGY,
    };
  return {
    day,
    remaining: Math.max(0, Math.min(MAX_ENERGY, Number(data.remaining) || 0)),
  };
}

export function movementEnergy(distance, seconds, jumping = false) {
  const speed = seconds > 0 ? distance / seconds : 0;
  return (
    distance *
      (speed > 16 ? 0.005 : speed > 8 ? 0.002 : speed > 5 ? 0.0011 : 0.0007) +
    (jumping ? 0.025 : 0)
  );
}
export function spendEnergy(stamina, amount) {
  stamina.remaining = Math.max(0, stamina.remaining - Math.max(0, amount));
  return stamina.remaining;
}
export function recharge(stamina, amount) {
  stamina.remaining = Math.min(MAX_ENERGY, stamina.remaining + amount);
  return stamina.remaining;
}
