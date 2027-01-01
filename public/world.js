import {
  EXTRA_RIDES,
  zipProgress,
  ridePose,
  CLIMBS,
  SLIDES,
  SLIDE_PATHS,
  SWING_PIVOT,
  SWING_LENGTH,
} from "./playground.js";
import * as T from "three";
import { VEHICLE_SEATS, skateboardTrickPose, cartwheelPose } from "./controls.js";
import { vendingPrice } from "./inventory.js";
import { VEHICLE_COLORS, normalizeVehicleColor } from "./themes.js";
import { COURTS, HALF_LENGTH, HALF_WIDTH, SINGLES_WIDTH } from "./match.js";
import {
  inParkourArea,
  COURSE_LENGTH,
  COURSE_LANES,
  COURSE_GAPS,
  COURSE_CLIMBS,
  COURSE_HEIGHTS,
  COURSE_STRAIGHT,
  COURSE_TURN,
  isClimbing,
  isCourseGap,
  HURDLES,
  coursePosition,
} from "./obstacles.js";
import {
  DORMS,
  REAR_STADIUM_SEATS,
  VENDING,
  VENDING_PRODUCTS,
  FOOD_PRODUCTS,
  FRIDGE_PRODUCTS,
  isDrinkProduct,
  DORM_FRIDGE_SIZE,
  dormFridgePosition,
  SQUISHY_PRODUCTS,
  vendingProducts,
  vendingProductImage,
  GATE,
  PLAYGROUND,
  petBedPosition,
  clearOfVending,
  STADIUM_WALLS,
} from "./campus.js";
import { PET_BREEDS, PET_COLORS } from "./pets.js";

export const palette = {
  skin: ["#f5ceaa", "#c99265", "#875437", "#563826", "#eab58e"],
  hair: ["#332723", "#85613e", "#d3a948", "#212d39", "#a14730"],
  shirt: ["#20a6ac", "#ecb748", "#e56c62", "#776bd4", "#e6e9db", "#28435d"],
  shoes: ["#e3e7db", "#222d3a", "#e78d41", "#70c2aa"],
  racket: ["#eabe6a", "#c7f2ee", "#e77b72", "#a798ec"],
};
const mats = new Map();
const textures = new Map();
const textureLoader = new T.TextureLoader();
function bitmap(path, repeatX = 1, repeatY = 1) {
  const key = `${path}|${repeatX}|${repeatY}`;
  if (!textures.has(key)) {
    const texture = textureLoader.load(path);
    texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = 4;
    textures.set(key, texture);
  }
  return textures.get(key);
}
function texturedMaterial(name, color = "#ffffff", repeatX = 1, repeatY = 1) {
  const key = `${name}|${color}|${repeatX}|${repeatY}`;
  if (!mats.has(key))
    mats.set(
      key,
      new T.MeshLambertMaterial({
        color,
        map: bitmap(`./textures/${name}.jpg`, repeatX, repeatY),
      }),
    );
  return mats.get(key);
}
function surface(scene, x, z, w, d, name, y, color = "#ffffff", tile = 2.5) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d),
    texturedMaterial(name, color, w / tile, d / tile),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  scene.add(mesh);
  return mesh;
}
function textureBox(
  parent,
  x,
  y,
  z,
  w,
  h,
  d,
  name,
  color = "#ffffff",
  repeatX = 1,
  repeatY = 1,
) {
  const mesh =
    Math.max(w, h, d) > 5 && Math.min(w, h, d) < 0.7
      ? box(parent, x, y, z, w, h, d, color)
      : softBox(parent, x, y, z, w, h, d, color);
  mesh.material = texturedMaterial(name, color, repeatX, repeatY);
  return mesh;
}
const material = (color) => {
  if (!mats.has(color)) mats.set(color, new T.MeshLambertMaterial({ color }));
  return mats.get(color);
};
const cube = new T.BoxGeometry(1, 1, 1);
function roundedGeometry(segments) {
  const geometry = new T.BoxGeometry(1, 1, 1, segments, segments, segments);
  const positions = geometry.attributes.position,
    normals = geometry.attributes.normal;
  const corner = new T.Vector3(),
    normal = new T.Vector3();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i),
      y = positions.getY(i),
      z = positions.getZ(i);
    corner.set(
      T.MathUtils.clamp(x, -0.3, 0.3),
      T.MathUtils.clamp(y, -0.3, 0.3),
      T.MathUtils.clamp(z, -0.3, 0.3),
    );
    normal.set(x - corner.x, y - corner.y, z - corner.z).normalize();
    positions.setXYZ(
      i,
      corner.x + normal.x * 0.2,
      corner.y + normal.y * 0.2,
      corner.z + normal.z * 0.2,
    );
    normals.setXYZ(i, normal.x, normal.y, normal.z);
  }
  geometry.computeBoundingSphere();
  return geometry;
}
const roundedCube = roundedGeometry(5),
  crowdGeometry = roundedGeometry(2);
const sphereGeometry = new T.SphereGeometry(1, 12, 8);
function softBox(parent, x, y, z, w, h, d, color) {
  const mesh = new T.Mesh(roundedCube, material(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  parent.add(mesh);
  return mesh;
}
function foliage(parent, x, y, z, w, h, d, color) {
  const mesh = new T.Mesh(sphereGeometry, material(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(w / 2, h / 2, d / 2);
  parent.add(mesh);
  return mesh;
}
function box(parent, x, y, z, w, h, d, color) {
  const mesh = new T.Mesh(cube, material(color));
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function flat(parent, x, z, w, d, color, y = 0.025) {
  return box(parent, x, y, z, w, 0.05, d, color);
}
function stripe(parent, x, z, w, d, color = "#f6f6d9", y = 0.14) {
  return flat(parent, x, z, w, d, color, y);
}
function cylinder(parent, x, y, z, r, h, color, segments = 12) {
  const mesh = new T.Mesh(
    new T.CylinderGeometry(r, r, h, segments),
    material(color),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function textTexture(lines, options = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = options.width || 512;
  canvas.height = options.height || 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = options.background || "#173b49";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = options.color || "#eef7ed";
  lines.forEach((line, i) => {
    ctx.font = `bold ${options.fontSize || 44}px system-ui`;
    ctx.fillText(
      line,
      canvas.width / 2,
      (canvas.height * (i + 0.5)) / lines.length,
    );
  });
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return { texture, canvas, ctx };
}
function sign(parent, text, x, y, z, w, h, rotation = 0) {
  const { texture } = textTexture([text]);
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: texture }),
  );
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotation;
  parent.add(mesh);
  const back = mesh.clone();
  back.rotation.y += Math.PI;
  parent.add(back);
  return mesh;
}
function court(scene, cx, cz = 0, indoor = false) {
  flat(scene, cx, cz, 18, 28, indoor ? "#275c65" : "#296666", 0.065);
  flat(scene, cx, cz, HALF_WIDTH * 2, HALF_LENGTH * 2, "#62a78d", 0.105);
  for (const x of [-HALF_WIDTH, HALF_WIDTH, -SINGLES_WIDTH, SINGLES_WIDTH])
    stripe(scene, cx + x, cz, 0.065, HALF_LENGTH * 2);
  for (const z of [-HALF_LENGTH, HALF_LENGTH, -8.91, 8.91, -2.97, 2.97])
    stripe(scene, cx, cz + z, HALF_WIDTH * 2, 0.065);
  for (const z of [-1, 1]) stripe(scene, cx, cz + z * 6.45, 0.065, 7);
  for (const x of [-HALF_WIDTH - 0.15, HALF_WIDTH + 0.15]) {
    box(scene, cx + x, 1.13, cz, 0.13, 2.26, 0.13, "#e5c97c");
    box(scene, cx + x, 0.11, cz, 0.5, 0.22, 0.5, "#25414b");
  }
  const net = new T.Mesh(
    new T.PlaneGeometry(HALF_WIDTH * 2 + 0.3, 1.45),
    new T.MeshBasicMaterial({
      color: "#d1e1d5",
      transparent: true,
      opacity: 0.21,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  net.position.set(cx, 1.5, cz);
  scene.add(net);
  for (let x = -HALF_WIDTH; x <= HALF_WIDTH; x += 0.3)
    box(scene, cx + x, 1.5, cz, 0.018, 1.45, 0.025, "#6c8886");
  for (let y = 0.8; y < 2.25; y += 0.16)
    box(scene, cx, y, cz, HALF_WIDTH * 2, 0.015, 0.025, "#718f8e");
  box(scene, cx, 2.25, cz, HALF_WIDTH * 2 + 0.3, 0.08, 0.08, "#faf3d3");
}
function instancedCubes(
  scene,
  entries,
  geometry = cube,
  customMaterial = null,
) {
  const mesh = new T.InstancedMesh(
    geometry,
    customMaterial || new T.MeshLambertMaterial({ color: "#ffffff" }),
    entries.length,
  );
  const object = new T.Object3D();
  entries.forEach((p, i) => {
    object.position.set(p[0], p[1], p[2]);
    object.scale.set(p[3], p[4], p[5]);
    object.updateMatrix();
    mesh.setMatrixAt(i, object.matrix);
    mesh.setColorAt(i, new T.Color(p[6]));
  });
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
  return mesh;
}
function ellipseRing(scene, cx, cz, outerX, outerZ, innerX, innerZ, color, y) {
  const shape = new T.Shape();
  shape.absellipse(0, 0, outerX, outerZ, 0, Math.PI * 2, false, 0);
  const hole = new T.Path();
  hole.absellipse(0, 0, innerX, innerZ, 0, Math.PI * 2, true, 0);
  shape.holes.push(hole);
  const m = new T.Mesh(new T.ShapeGeometry(shape, 96), material(color));
  m.rotation.x = -Math.PI / 2;
  m.position.set(cx, y, cz);
  scene.add(m);
}
function tree(scene, x, z, scale = 1) {
  if (!clearOfVending(x, z) || (inParkourArea(x, z) || (x > -116 && x < -47 && z > 91 && z <= 137)))
    return;
  const forest = scene.userData.forest;
  forest.trunks.push([
    x,
    1.7 * scale,
    z,
    0.55 * scale,
    3.4 * scale,
    0.55 * scale,
    "#856646",
  ]);
  forest.leaves.push(
    [x, 4 * scale, z, 1.6 * scale, 1.55 * scale, 1.6 * scale, "#397c5a"],
    [
      x - 0.9 * scale,
      3.6 * scale,
      z + 0.3,
      0.85 * scale,
      0.8 * scale,
      0.85 * scale,
      "#4c9363",
    ],
    [
      x + 0.6 * scale,
      5.1 * scale,
      z - 0.3,
      0.85 * scale,
      0.7 * scale,
      0.85 * scale,
      "#67a965",
    ],
  );
}

function islandSurface(scene) {
  flat(scene, 0, 0, 650, 650, "#76c6cf", -1.35);
  const outline = [
    [-127, -86],
    [-122, -105],
    [-100, -114],
    [103, -114],
    [124, -98],
    [131, -75],
    [131, 127],
    [115, 145],
    [86, 153],
    [-101, 153],
    [-130, 132],
    [-134, 92],
  ];
  function island(scale, depth, y, color) {
    const shape = new T.Shape();
    outline.forEach(([x, z], i) => {
      const px = x * scale,
        pz = -z * scale;
      if (i === 0) shape.moveTo(px, pz);
      else shape.lineTo(px, pz);
    });
    shape.closePath();
    const mesh = new T.Mesh(
      new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }),
      color === "#9ac58a"
        ? texturedMaterial("grass", "#d7e6b9", 0.65, 0.65)
        : material(color),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    scene.add(mesh);
  }
  island(1.045, 0.65, -1.2, "#dfcd96");
  island(1, 1.1, -1.21, "#9ac58a");
  const waves = [];
  for (let i = 0; i < 34; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    waves.push([
      side * (139 + (i % 5) * 2.7),
      -1.26,
      -100 + i * 7.5,
      7 + (i % 3) * 3,
      0.025,
      0.34,
      "#a9dade",
    ]);
  }
  instancedCubes(scene, waves);
}

function fenceSegment(scene, x1, z1, x2, z2) {
  const horizontal = Math.abs(x2 - x1) > Math.abs(z2 - z1),
    length = Math.hypot(x2 - x1, z2 - z1),
    cx = (x1 + x2) / 2,
    cz = (z1 + z2) / 2;
  for (const y of [0.58, 2.03])
    box(
      scene,
      cx,
      y,
      cz,
      horizontal ? length : 0.11,
      0.13,
      horizontal ? 0.11 : length,
      "#6c877e",
    );
  const posts = [],
    bars = [];
  for (let distance = 0; distance <= length + 0.01; distance += 1.15) {
    const t = distance / length,
      x = x1 + (x2 - x1) * t,
      z = z1 + (z2 - z1) * t;
    bars.push([x, 1.25, z, 0.065, 1.62, 0.065, "#9bafa1"]);
  }
  for (let distance = 0; distance <= length + 0.01; distance += 3.45) {
    const t = distance / length;
    posts.push([
      x1 + (x2 - x1) * t,
      1.25,
      z1 + (z2 - z1) * t,
      0.24,
      2.5,
      0.24,
      "#466b63",
    ]);
  }
  instancedCubes(scene, bars);
  instancedCubes(scene, posts);
}

function pottedPlant(scene, x, z) {
  const pot = new T.Mesh(
    new T.CylinderGeometry(0.45, 0.33, 0.65, 12),
    material("#e6a18b"),
  );
  pot.position.set(x, 0.33, z);
  scene.add(pot);
  cylinder(scene, x, 0.92, z, 0.055, 0.9, "#638453", 8);
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;
    const mesh = foliage(
      scene,
      x + Math.cos(angle) * 0.35,
      1.02 + i * 0.09,
      z + Math.sin(angle) * 0.35,
      0.58,
      0.25,
      0.42,
      "#4e9252",
    );
    mesh.rotation.y = angle;
    mesh.material = texturedMaterial("leaves", "#abc495");
  }
}

function dormGable(scene, x, z, wallColor) {
  const shape = new T.Shape();
  shape.moveTo(-8.05, 0);
  shape.lineTo(8.05, 0);
  shape.lineTo(0, 2.55);
  shape.closePath();
  const mesh = new T.Mesh(
    new T.ShapeGeometry(shape),
    new T.MeshLambertMaterial({
      map: bitmap("./textures/oak.jpg", 0.3, 0.3),
      color: wallColor,
      side: T.DoubleSide,
    }),
  );
  mesh.position.set(x, 5.18, z);
  scene.add(mesh);
}
function vendingMachine(parent, machine) {
  const scene = new T.Group();
  scene.position.set(machine.x, 0, machine.z);
  scene.rotation.y = machine.yaw || 0;
  parent.add(scene);
  const x = 0,
    z = 0;
  const front = z + 0.8;
  const catalog = vendingProducts(machine);
  const isSquishy = machine.kind === "squishy";
  textureBox(scene, x, 2.12, z, 2.95, 4.24, 1.6, "metal", isSquishy ? "#ecacd0" : "#e2d6d9");
  softBox(scene, x - 0.28, 2.37, front, 2.15, 2.95, 0.07, "#171b21");
  for (let row = 0; row < 3; row++) {
    const y = 3.35 - row * 0.86;
    box(scene, x - 0.28, y - 0.37, front + 0.04, 2.08, 0.1, 0.6, "#aab2b7");
    for (let col = 0; col < 3; col++) {
      const number = row * 3 + col,
        product = catalog[number],
        px = x - 0.28 + (col - 1) * 0.67;
      if (!product) continue;
      const packageMesh = new T.Mesh(
        new T.PlaneGeometry(0.62, 0.68),
        new T.MeshBasicMaterial({
          map: bitmap(vendingProductImage(product, machine.kind)),
          transparent: isSquishy,
          alphaTest: isSquishy ? 0.02 : 0,
        }),
      );
      packageMesh.position.set(px, y, front + 0.055);
      scene.add(packageMesh);
      sign(scene, `${number + 1} · $${vendingPrice(machine.kind, number)}`, px, y - 0.36, front + 0.12, 0.60, 0.15);
    }
  }
  const glass = new T.Mesh(
    new T.PlaneGeometry(2.16, 2.98),
    new T.MeshPhysicalMaterial({
      color: "#daeef7",
      transparent: true,
      opacity: 0.09,
      roughness: 0.12,
      metalness: 0.1,
      depthWrite: false,
    }),
  );
  glass.position.set(x - 0.28, 2.38, front + 0.14);
  scene.add(glass);
  box(scene, x - 0.28, 3.87, front + 0.15, 2.18, 0.09, 0.06, "#fafff2");
  for (const dx of [-1.35, 0.8])
    textureBox(scene, x + dx, 2.4, front + 0.15, 0.11, 3, 0.11, "metal");
  softBox(scene, x + 1.05, 2.85, front + 0.1, 0.6, 0.35, 0.15, "#243a40");
  sign(scene, "CHOOSE", x + 1.05, 2.85, front + 0.19, 0.55, 0.2);
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      const px = x + 0.87 + col * 0.18,
        y = 2.37 - row * 0.19;
      softBox(scene, px, y, front + 0.16, 0.15, 0.15, 0.08, "#323941");
      sign(scene, `${row * 3 + col + 1}`, px, y, front + 0.21, 0.12, 0.12);
    }
  softBox(scene, x - 0.28, 0.47, front + 0.1, 1.8, 0.6, 0.2, "#20242b");
  sign(scene, "PICK UP", x - 0.28, 0.47, front + 0.24, 1.45, 0.27);
  sign(scene, isSquishy ? "SQUISHY SHOP" : "SNACKS & DRINKS", x, 4.04, front + 0.1, 2.75, 0.34);
  const dropped = new T.Mesh(
    new T.PlaneGeometry(0.55, 0.59),
    new T.MeshBasicMaterial({
      map: bitmap("./products/water.jpg"),
      transparent: true,
    }),
  );
  dropped.visible = false;
  scene.add(dropped);
  return {
    dropped,
    remaining: 0,
    dispense(index) {
      dropped.material.map = bitmap(
        vendingProductImage(catalog[index], machine.kind),
      );
      dropped.position.set(
        x - 0.28 + ((index % 3) - 1) * 0.67,
        3.35 - Math.floor(index / 3) * 0.86,
        front + 0.27,
      );
      dropped.visible = true;
      this.remaining = 1.25;
    },
    update(dt) {
      if (this.remaining <= 0) return;
      this.remaining -= dt;
      dropped.position.y = Math.max(0.5, dropped.position.y - dt * 4.6);
      dropped.rotation.z += dt * 2;
      if (this.remaining <= 0) {
        dropped.visible = false;
        dropped.rotation.z = 0;
      }
    },
  };
}

function buildDormFridge(scene, dorm) {
  const group = new T.Group();
  const position = dormFridgePosition(dorm);
  const { width: depth, depth: width } = DORM_FRIDGE_SIZE;
  group.position.set(position.x, 0, position.z);
  group.rotation.y = -Math.PI / 2;
  scene.add(group);
  const height = 3.1, front = depth / 2;
  textureBox(group, 0, height / 2, -front + 0.09, width, height, 0.18, "metal", "#d9e3e5");
  for (const side of [-1, 1]) textureBox(group, side * (width / 2 - 0.10), height / 2, 0, 0.2, height, depth, "metal", "#e2e9eb");
  textureBox(group, 0, 0.15, 0, width, 0.3, depth, "metal", "#bcc9cf");
  textureBox(group, 0, height - 0.12, 0, width, 0.24, depth, "metal", "#e7edef");
  box(group, 0, 1.48, 0, width - 0.25, 0.11, depth - 0.18, "#d7e1e2");
  for (const shelf of [0.3, 1.55]) for (let i = 0; i < FRIDGE_PRODUCTS.length; i++) {
    const bottle = new T.Mesh(new T.PlaneGeometry(0.42, 1.13), new T.MeshBasicMaterial({ map: bitmap(vendingProductImage(FRIDGE_PRODUCTS[i], "food")), transparent: true, alphaTest: 0.02 }));
    bottle.position.set(i === 0 ? -0.45 : 0.45, shelf + 0.56, front - 0.22);
    group.add(bottle);
  }
  for (const side of [-1, 1]) box(group, side * (width / 2 - 0.10), height / 2, front, 0.2, height, 0.13, "#91a7b0");
  const glass = new T.Mesh(new T.PlaneGeometry(width - 0.33, height - 0.53), new T.MeshPhysicalMaterial({ color: "#d6eff4", transparent: true, opacity: 0.16, roughness: 0.09, side: T.DoubleSide, depthWrite: false }));
  glass.position.set(0, height / 2, front + 0.025);
  group.add(glass);
  softBox(group, width / 2 - 0.17, 1.65, front + 0.14, 0.11, 0.86, 0.19, "#6d8b94");
  box(group, 0, height - 0.19, front + 0.07, width - 0.35, 0.08, 0.12, "#ecffff");
  group.userData.dormIndex = dorm.index;
  return group;
}

function buildIslandVillage(scene) {
  for (const [x1, z1, x2, z2] of [
    [-90, -80, 90, -80],
    [-90, -80, -90, 80],
    [90, -80, 90, 80],
    [-90, 80, -GATE.halfWidth, 80],
    [GATE.halfWidth, 80, 90, 80],
  ])
    fenceSegment(scene, x1, z1, x2, z2);
  for (const side of [-1, 1]) {
    softBox(scene, side * GATE.halfWidth, 2, 80, 0.75, 4, 0.75, "#3b665b");
    fenceSegment(scene, side * GATE.halfWidth, 80, side * GATE.halfWidth, 75);
    foliage(scene, side * 8.1, 1.5, 81.5, 2.3, 2.8, 2.3, "#60a16d");
  }
  box(scene, 0, 4.1, 80, 14.1, 0.55, 0.7, "#3b665b");

  flat(scene, 0, 90, 11, 24, "#ded5b4", 0.025);
  flat(scene, 0, 102, 106, 5, "#e3d9bd", 0.035);
  flat(scene, 0, 133, 105, 4.5, "#d7d0ad", 0.025);
  const dormLabels = [];
  const fish = [];
  const fridges = [];
  for (const dorm of DORMS) {
    const { x, z, bedX, bedZ } = dorm,
      front = z - 10,
      back = z + 10;
    const wallColor = ["#b8d6ed", "#b9d6c9", "#cfbee9", "#efd3ad"][dorm.index];
    flat(scene, x, z, 16, 20, "#c1aa83", 0.06);
    surface(scene, x, z, 14.9, 19, "oak", 0.145, "#e7dbc0", 3.3);
    flat(scene, x, 104, 4, 5, "#d6c8a9", 0.045);
    for (const side of [-1, 1]) {
      textureBox(
        scene,
        x + side * 8,
        2.6,
        z,
        0.45,
        5.2,
        20,
        "oak",
        wallColor,
        4,
        3,
      );
      const paneX = x + side * 5.3;
      const windowWall = (cx, cy, w, h) =>
        textureBox(scene, cx, cy, front, w, h, 0.45, "oak", wallColor, 2, 2);
      windowWall(x + side * 5.15, 1.1, 5.6, 2.2);
      windowWall(x + side * 5.15, 4.7, 5.6, 1);
      windowWall(paneX - side * 2.03, 3.2, 1.25, 2);
      windowWall(paneX + side * 2.05, 3.2, 1.3, 2);
    }
    textureBox(scene, x, 2.6, back, 16, 5.2, 0.45, "oak", wallColor, 4, 3);
    dormGable(scene, x, front, wallColor);
    dormGable(scene, x, back, wallColor);
    textureBox(scene, x, 4.64, front, 4.6, 0.94, 0.45, "oak", wallColor);
    for (const side of [-1, 1])
      box(
        scene,
        x + side * 2.12,
        2.15,
        front - 0.25,
        0.18,
        4.3,
        0.23,
        "#785e48",
      );
    for (const side of [-1, 1]) {
      const roof = textureBox(
        scene,
        x + side * 4.15,
        6.55,
        z,
        9.2,
        0.42,
        21.7,
        "roof",
        "#e8c5af",
        3,
        6,
      );
      roof.rotation.z = -side * 0.29;
    }
    box(scene, x, 5.3, front, 4.5, 0.5, 0.55, "#547d7c");
    for (const side of [-1, 1]) {
      const glass = new T.Mesh(
        new T.BoxGeometry(2.8, 2, 0.065),
        new T.MeshPhysicalMaterial({
          color: "#c2e7f2",
          map: bitmap("./textures/window-glass.jpg"),
          transparent: true,
          opacity: 0.2,
          roughness: 0.08,
          depthWrite: false,
        }),
      );
      glass.position.set(x + side * 5.3, 3.2, front - 0.24);
      scene.add(glass);
      box(scene, x + side * 5.3, 3.2, front - 0.3, 0.06, 2, 0.08, "#eef0df");
      box(scene, x + side * 5.3, 3.2, front - 0.3, 2.8, 0.06, 0.08, "#eef0df");
    }
    const ceilingLight = new T.PointLight("#ffe5be", 14, 14, 2);
    ceilingLight.position.set(x, 4.8, z);
    scene.add(ceilingLight);
    const fixture = box(scene, x, 4.95, z, 2.2, 0.16, 0.75, "#fff2ca");
    fixture.material = new T.MeshBasicMaterial({ color: "#fff1c9" });
    const label = textTexture([`DORM ${dorm.index + 1}`, "Private room"], {
      width: 512,
      height: 128,
      fontSize: 38,
      background: "#24544e",
    });
    const labelMesh = new T.Mesh(
      new T.PlaneGeometry(6.2, 1.55),
      new T.MeshBasicMaterial({ map: label.texture }),
    );
    labelMesh.rotation.y = Math.PI;
    labelMesh.position.set(x, 5.1, front - 0.3);
    scene.add(labelMesh);
    dormLabels.push({ label, index: dorm.index, owner: null });
    softBox(scene, bedX, 0.35, bedZ, 2.7, 0.55, 4.7, "#8e6b56");
    textureBox(
      scene,
      bedX,
      0.82,
      bedZ,
      2.55,
      0.45,
      4.5,
      "linen",
      "#f4fff3",
      2,
      2,
    );
    textureBox(
      scene,
      bedX,
      0.99,
      bedZ - 0.45,
      2.47,
      0.22,
      3.2,
      "quilt",
      ["#74a6bd", "#9abe88", "#b18ace", "#d6ab72"][dorm.index],
    );
    softBox(scene, bedX, 1.06, bedZ + 1.5, 1.95, 0.28, 0.85, "#fffbed");
    softBox(scene, bedX, 0.98, bedZ + 2.25, 2.65, 1.36, 0.22, "#85654e");
    softBox(scene, x - 4, 0.65, z + 5, 2.65, 1.3, 0.85, "#95775b");
    softBox(scene, x - 4, 1.45, z + 5, 2.9, 0.18, 1.15, "#bd9c77");
    box(scene, x - 4, 1.95, z + 5, 0.09, 0.8, 0.09, "#576d66");
    foliage(scene, x - 4, 2.45, z + 5, 0.78, 0.45, 0.78, "#f9dfa5");
    textureBox(
      scene,
      bedX,
      1.06,
      bedZ + 1.5,
      1.95,
      0.28,
      0.85,
      "linen",
      "#fffbed",
    );
    surface(
      scene,
      x,
      z + 1,
      5.1,
      7.3,
      "patterned-rug",
      0.18,
      ["#b1d5eb", "#b8d8b2", "#d6c1e9", "#f4d4ac"][dorm.index],
      7.3,
    );
    pottedPlant(scene, x + 6.3, z - 6.8);
    pottedPlant(scene, x - 6.3, z + 6.8);
    fridges.push(buildDormFridge(scene, dorm));
    textureBox(scene, x - 5.6, 0.95, z - 3.4, 3.1, 1.9, 1.1, "oak", "#d1b7a0");
    const books = new T.Mesh(
      new T.PlaneGeometry(2.9, 1.75),
      new T.MeshBasicMaterial({ map: bitmap("./textures/bookshelf.jpg") }),
    );
    books.position.set(x - 5.6, 0.95, z - 2.82);
    scene.add(books);
    softBox(
      scene,
      x - 3,
      0.55,
      z + 1,
      1.55,
      0.45,
      1.45,
      ["#85b9d7", "#83b88e", "#aa8bce", "#dcb181"][dorm.index],
    );
    softBox(
      scene,
      x - 3,
      1.05,
      z + 1.67,
      1.55,
      1.2,
      0.28,
      ["#85b9d7", "#83b88e", "#aa8bce", "#dcb181"][dorm.index],
    );
    for (const dx of [-0.58, 0.58])
      for (const dz of [-0.52, 0.52])
        box(scene, x - 3 + dx, 0.23, z + 1 + dz, 0.12, 0.46, 0.12, "#775e50");
    const picture = new T.Mesh(
      new T.PlaneGeometry(2.5, 1.6),
      new T.MeshBasicMaterial({ map: bitmap("./textures/botanical-art.jpg") }),
    );
    picture.rotation.y = Math.PI;
    picture.position.set(x - 3.7, 3.4, back - 0.24);
    scene.add(picture);
    const petBed = new T.Group();
    const bedPosition = petBedPosition(dorm);
    petBed.position.set(bedPosition.x, 0, bedPosition.z);
    scene.add(petBed);
    petOval(
      petBed,
      0,
      0.17,
      0,
      2.15,
      0.34,
      1.65,
      material(["#608da9", "#668b6a", "#9676ad", "#b38a55"][dorm.index]),
    );
    petOval(
      petBed,
      0,
      0.33,
      0,
      1.65,
      0.24,
      1.15,
      texturedMaterial(
        "linen",
        ["#cbe9fb", "#d1efcd", "#e8dbf9", "#f9e7c9"][dorm.index],
      ),
    );
    const rim = new T.Mesh(
      new T.TorusGeometry(0.75, 0.15, 16, 48),
      texturedMaterial(
        "linen",
        ["#98cade", "#a3cba1", "#bb9ed6", "#e4c198"][dorm.index],
      ),
    );
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(1.3, 0.92, 1);
    rim.position.y = 0.34;
    petBed.add(rim);

    const tx = x,
      tz = z + 8.65;
    textureBox(scene, tx, 0.8, tz, 2.6, 1.6, 1.32, "oak", "#cfab83");
    textureBox(scene, tx, 1.65, tz, 2.55, 0.14, 1.25, "oak", "#454b46");
    box(scene, tx, 1.78, tz, 2.4, 0.16, 1.12, "#cbb894");
    const water = new T.Mesh(
      new T.BoxGeometry(2.42, 1.35, 1.15),
      new T.MeshPhysicalMaterial({
        color: "#8ad9df",
        transparent: true,
        opacity: 0.17,
        roughness: 0.12,
        depthWrite: false,
      }),
    );
    water.position.set(tx, 2.46, tz);
    scene.add(water);
    box(scene, tx, 3.17, tz, 2.55, 0.13, 1.25, "#36494a");
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        box(
          scene,
          tx + sx * 1.23,
          2.46,
          tz + sz * 0.57,
          0.035,
          1.39,
          0.035,
          "#b1dad8",
        );
    for (let j = 0; j < 11; j++) {
      const px = tx - 1.05 + (j % 6) * 0.37,
        pz = tz + (j < 6 ? -0.37 : 0.39);
      foliage(
        scene,
        px,
        1.9 + (j % 3) * 0.15,
        pz,
        0.13,
        0.44 + (j % 3) * 0.3,
        0.12,
        j % 2 ? "#397e50" : "#69a45e",
      );
      foliage(scene, px, 1.86, pz, 0.25, 0.13, 0.2, "#8d8576");
      const leaf = foliage(
        scene,
        px + 0.08,
        2.02 + (j % 3) * 0.15,
        pz,
        0.32,
        0.13,
        0.065,
        "#67a854",
      );
      leaf.rotation.z = 0.65;
    }
    for (let j = 0; j < 3; j++) {
      const f = new T.Group();
      scene.add(f);
      petOval(
        f,
        0,
        0,
        0,
        0.32,
        0.2,
        0.15,
        material(j === 1 ? "#ffb95b" : "#f47c22"),
      );
      const fin = petOval(f, -0.2, 0, 0, 0.2, 0.25, 0.045, material("#ffb255"));
      fin.rotation.z = 0.2;
      petOval(f, 0.1, 0.035, -0.065, 0.035, 0.035, 0.025, material("#272e32"));
      petOval(f, 0.1, 0.035, 0.065, 0.035, 0.035, 0.025, material("#272e32"));
      fish.push({ f, tx, tz, phase: j * 2.1 + dorm.index });
    }
    sign(scene, "REST  ·  L", bedX, 1.4, bedZ + 2.11, 2.1, 0.32);
  }
  const vending = VENDING.map((machine) => vendingMachine(scene, machine));
  const flowers = [],
    stems = [];
  let seed = 7;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const beds = [
    [-44, 96, 34, 5],
    [44, 96, 34, 5],
    [-83, 116, 8, 22],
    [62, 116, 12, 22],
    [-108, 22, 14, 122],
    [108, 22, 14, 122],
    [-50, 84, 65, 4],
    [50, 84, 65, 4],
  ];
  for (const [cx, cz, w, d] of beds) {
    surface(scene, cx, cz, w, d, "flowers", 0.018, "#dce8ca", 2.1);
    for (let i = 0; i < Math.round(w * d * 0.16); i++) {
      const x = cx + (random() - 0.5) * w,
        z = cz + (random() - 0.5) * d,
        height = 0.27 + random() * 0.32;
      if (!clearOfVending(x, z) || (inParkourArea(x, z) || (x > -116 && x < -47 && z > 91 && z <= 137)))
        continue;
      const color = ["#f5b6c4", "#ffe27f", "#fff1c5", "#bb9fe1", "#ed9978"][
        i % 5
      ];
      stems.push([x, height / 2, z, 0.055, height, 0.055, "#4b8c57"]);
      for (let petal = 0; petal < 4; petal++) {
        const angle = (petal * Math.PI) / 2;
        flowers.push([
          x + Math.cos(angle) * 0.105,
          height,
          z + Math.sin(angle) * 0.105,
          0.1,
          0.047,
          0.1,
          color,
        ]);
      }
      flowers.push([x, height + 0.045, z, 0.075, 0.05, 0.075, "#f8df74"]);
    }
  }
  instancedCubes(scene, stems);
  instancedCubes(scene, flowers, sphereGeometry);
  for (const side of [-1, 1])
    for (let z = -96; z < 141; z += 17)
      tree(scene, side * (109 + ((z + 96) % 3) * 2), z, 1.05);
  for (let x = -100; x <= 100; x += 14) {
    tree(scene, x, -95, 1.05);
    if (Math.abs(x) > 51) tree(scene, x, 137, 0.9);
  }
  for (const x of [-57, -24, 24, 57]) tree(scene, x, 95, 0.9);
  return {
    fridges,
    dispense: (machine, product) => vending[machine]?.dispense(product),
    update(dt) {
      vending.forEach((machine) => machine.update(dt));
      for (const item of fish) {
        item.phase += dt * 0.9;
        item.f.position.set(
          item.tx + Math.cos(item.phase) * 0.84,
          2.4 + Math.sin(item.phase * 1.7) * 0.24,
          item.tz + Math.sin(item.phase) * 0.36,
        );
        item.f.rotation.y = Math.atan2(
          -Math.cos(item.phase) * 0.36,
          -Math.sin(item.phase) * 0.84,
        );
      }
    },
    updateDorms(occupants) {
      for (const entry of dormLabels) {
        const owner =
          occupants.find((p) => p.dorm === entry.index)?.avatar?.name ||
          "Available";
        if (owner === entry.owner) continue;
        entry.owner = owner;
        const { ctx, canvas, texture } = entry.label;
        ctx.fillStyle = "#24544e";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#eff6e8";
        ctx.font = "bold 39px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`DORM ${entry.index + 1}`, 256, 34);
        ctx.font = "bold 30px system-ui";
        ctx.fillText(owner, 256, 93);
        texture.needsUpdate = true;
      }
    },
  };
}

function buildObstacleCourse(scene) {
  const cuts = new Set([
    0,
    COURSE_LENGTH,
    COURSE_STRAIGHT,
    COURSE_STRAIGHT + COURSE_TURN,
  ]);
  for (const [start, end] of COURSE_GAPS) {
    cuts.add(start);
    cuts.add(end);
  }
  for (const [at] of COURSE_HEIGHTS) cuts.add(at);
  for (let d = 0; d < COURSE_LENGTH; d += 2) cuts.add(d);
  const steps = [...cuts].sort((a, b) => a - b);
  function position(lane, d) {
    const p = coursePosition(lane, d);
    return new T.Vector3(p.x, p.groundY, p.z);
  }
  function beam(start, end, width, depth, texture) {
    const delta = end.clone().sub(start);
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const mesh = box(
      scene,
      mid.x,
      mid.y,
      mid.z,
      delta.length() + 0.025,
      depth,
      width,
      "#ffffff",
    );
    mesh.material = texturedMaterial(
      texture,
      "#ffffff",
      Math.max(1, delta.length() / 2),
      Math.max(1, width / 2),
    );
    mesh.quaternion.setFromUnitVectors(
      new T.Vector3(1, 0, 0),
      delta.normalize(),
    );
    return mesh;
  }
  for (let lane = 0; lane < COURSE_LANES; lane++) {
    for (let i = 1; i < steps.length; i++) {
      const a = steps[i - 1],
        b = steps[i],
        center = (a + b) / 2;
      if (isCourseGap(center)) continue;
      const climbing = isClimbing(center);
      if (climbing) continue;
      const start = position(lane, a),
        end = position(lane, b);
      const width = center >= 62 && center < 67 ? 1.45 : 2.85;
      const materialName =
        center < 13 || center >= 185 ? "obstacle-rubber" : "obstacle-wood";
      const baseOffset = new T.Vector3(0, -0.04, 0);
      beam(
        start.clone().add(baseOffset),
        end.clone().add(baseOffset),
        width,
        0.25,
        materialName,
      );
      if (start.y > 2.5 && !climbing && center >= 90 && center < 120) {
        for (const side of [-1, 1]) {
          const da = coursePosition(lane, a),
            db = coursePosition(lane, b);
          const ra = start
            .clone()
            .addScaledVector(
              new T.Vector3(Math.cos(da.yaw), 0, Math.sin(da.yaw)),
              side * 1.38,
            );
          const rb = end
            .clone()
            .addScaledVector(
              new T.Vector3(Math.cos(db.yaw), 0, Math.sin(db.yaw)),
              side * 1.38,
            );
          ra.y += 0.86;
          rb.y += 0.86;
          beam(ra, rb, 0.12, 0.13, "obstacle-wood");
          if (i % 2 === 0)
            box(scene, ra.x, ra.y - 0.43, ra.z, 0.15, 0.86, 0.15, "#785d42");
        }
      }
      if (i % 3 === 0 && start.y > 0.8) {
        for (const side of [-1, 1]) {
          const d = coursePosition(lane, a),
            p = start
              .clone()
              .addScaledVector(
                new T.Vector3(Math.cos(d.yaw), 0, Math.sin(d.yaw)),
                side * Math.min(1.15, width * 0.4),
              );
          textureBox(
            scene,
            p.x,
            p.y / 2,
            p.z,
            0.24,
            p.y,
            0.24,
            "obstacle-wood",
          );
        }
      }
    }
    for (const [start, end] of COURSE_CLIMBS) {
      const lower = coursePosition(lane, start),
        upper = coursePosition(lane, end);
      const low = Math.min(lower.groundY, upper.groundY);
      const high = Math.max(lower.groundY, upper.groundY);
      const ropeX = lower.x + Math.sin(lower.yaw) * 0.42;
      const rope = new T.Mesh(
        new T.CylinderGeometry(0.075, 0.075, high - low + 1.9, 14),
        texturedMaterial("obstacle-rope", "#ffffff", 1, 6),
      );
      rope.position.set(ropeX, (high + low + 1.9) / 2, lower.z);
      scene.add(rope);
      for (const side of [-1, 1]) {
        textureBox(
          scene,
          lower.x,
          (high + 2) / 2,
          lower.z + side * 1.3,
          0.3,
          high + 2,
          0.3,
          "obstacle-wood",
        );
      }
      textureBox(
        scene,
        lower.x,
        high + 2,
        lower.z,
        0.35,
        0.32,
        2.9,
        "obstacle-wood",
      );
      box(scene, ropeX, high + 1.94, lower.z, 0.23, 0.16, 0.23, "#40504d");
    }
    for (const [start, end] of COURSE_GAPS) {
      const p = coursePosition(lane, (start + end) / 2);
      textureBox(
        scene,
        p.x,
        0.12,
        p.z,
        end - start + 0.9,
        0.23,
        2.7,
        "obstacle-padding",
      );
    }
    for (const hurdle of HURDLES) {
      const p = coursePosition(lane, hurdle.at);
      const height = p.groundY + hurdle.height;
      for (const side of [-1, 1]) {
        textureBox(
          scene,
          p.x,
          p.groundY + hurdle.height / 2,
          p.z + side * 1.22,
          0.25,
          hurdle.height + 0.12,
          0.24,
          "obstacle-wood",
        );
        box(
          scene,
          p.x,
          p.groundY + 0.07,
          p.z + side * 1.22,
          0.72,
          0.14,
          0.45,
          "#435657",
        );
      }
      textureBox(
        scene,
        p.x,
        height - 0.12,
        p.z,
        0.26,
        0.24,
        2.7,
        "obstacle-padding",
      );
    }
    for (const distance of [0, COURSE_LENGTH]) {
      const p = coursePosition(lane, distance);
      flat(scene, p.x, p.z, 0.2, 2.9, "#fff6df", p.groundY + 0.02);
    }
  }

}
function buildAdventurePlayground(scene) {
  const play = new T.Group();
  scene.add(play);
  surface(play, -81.5, 114.5, 67, 45, "playground-floor", 0.07, "#ffffff", 4);
  fenceSegment(play, -115, 92, -115, 137);
  fenceSegment(play, -115, 137, -48, 137);
  fenceSegment(play, -48, 137, -48, 92);
  const steel = texturedMaterial("playground-steel", "#98a6aa", 1, 3);
  const ropeMaterial = texturedMaterial("playground-rope", "#e5d2af", 1, 5);
  const panelMaterial = texturedMaterial("playground-slide", "#ffffff", 1, 2);
  function tube(a, b, radius, mat = steel) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      delta = end.clone().sub(start);
    const mesh = new T.Mesh(
      new T.CylinderGeometry(radius, radius, delta.length(), 12),
      mat,
    );
    mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      delta.normalize(),
    );
    play.add(mesh);
    return mesh;
  }
  function slab(x, y, z, w, h, d, mat = steel) {
    const mesh = box(play, x, y, z, w, h, d, "#ffffff");
    mesh.material = mat;
    return mesh;
  }
  function deck(x, z, w, d, height) {
    slab(x, height - 0.13, z, w, 0.26, d, steel);
    for (const side of [-1, 1])
      for (const edge of [-1, 1]) {
        const px = x + side * (w / 2 - 0.22),
          pz = z + edge * (d / 2 - 0.22);
        tube([px, 0.1, pz], [px, height + 1.45, pz], 0.14);
      }
    const outer = x < -80 ? x - w / 2 + 0.15 : x + w / 2 - 0.15;
    tube(
      [outer, height + 1.25, z - d / 2 + 0.15],
      [outer, height + 1.25, z + d / 2 - 0.15],
      0.075,
    );
  }
  deck(-75.5, 126.25, 8.4, 5.5, 6.8);
  deck(-90, 126.25, 9, 5.5, 9.8);
  const bridge = slab(-82.6, 8.17, 126.55, 6.55, 0.28, 2.9, steel);
  bridge.rotation.z = -Math.atan2(3, 5.8);
  for (const side of [-1, 1])
    tube(
      [-79.7, 8.0, 126.55 + side * 1.43],
      [-85.5, 11, 126.55 + side * 1.43],
      0.09,
    );
  for (const kind of CLIMBS) {
    const p = PLAYGROUND[kind],
      isRope = kind.startsWith("rope");
    if (isRope) {
      tube([p.x, 0.15, p.z], [p.x, p.height + 2, p.z], 0.085, ropeMaterial);
      tube(
        [p.x - 1.3, p.height + 2, p.z],
        [p.x + 1.3, p.height + 2, p.z],
        0.12,
      );
      for (const side of [-1, 1])
        tube(
          [p.x + side * 1.3, 0.1, p.z],
          [p.x + side * 1.3, p.height + 2, p.z],
          0.13,
        );
    } else {
      for (const side of [-1, 1])
        tube(
          [p.x + side * 0.65, 0.08, p.z],
          [p.x + side * 0.65, p.height + 1.5, p.z],
          0.085,
        );
      for (let y = 0.35; y <= p.height; y += 0.42)
        tube([p.x - 0.65, y, p.z], [p.x + 0.65, y, p.z], 0.065);
    }
    slab(
      p.x,
      p.height - 0.12,
      (p.z + p.landingZ) / 2,
      1.5,
      0.2,
      Math.abs(p.landingZ - p.z),
      steel,
    );
  }
  for (const kind of SLIDES) {
    const points = SLIDE_PATHS[kind].map((p) => new T.Vector3(...p));
    const closed = kind === "cubeSlide",
      radius = closed ? 1.45 : 1.24;
    const ringCount = closed ? 32 : 18,
      vertices = [],
      uv = [],
      indices = [];
    for (let i = 0; i < points.length; i++) {
      const current = points[i];
      const tangent = points[Math.min(i + 1, points.length - 1)]
        .clone()
        .sub(points[Math.max(i - 1, 0)]);
      const side = new T.Vector3(tangent.z, 0, -tangent.x).normalize();
      for (let j = 0; j <= ringCount; j++) {
        const angle = closed
          ? -Math.PI / 2 + (j / ringCount) * Math.PI * 2
          : -Math.PI / 2 - Math.PI * 0.48 + (j / ringCount) * Math.PI * 0.96;
        const offset = side.clone().multiplyScalar(radius * Math.cos(angle));
        vertices.push(
          current.x + offset.x,
          current.y + radius + radius * Math.sin(angle),
          current.z + offset.z,
        );
        uv.push(j / ringCount, i);
        if (i > 0 && j > 0) {
          const a = i * (ringCount + 1) + j,
            b = a - 1,
            c = a - (ringCount + 1),
            d = c - 1;
          indices.push(a, b, c, b, d, c);
        }
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(vertices, 3),
    );
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const slideMat = texturedMaterial(
      "playground-curved",
      "#ffffff",
      1,
      1,
    ).clone();
    slideMat.side = T.DoubleSide;
    play.add(new T.Mesh(geometry, slideMat));
    for (let i = 1; i < points.length; i++) {
      const mid = points[i - 1].clone().add(points[i]).multiplyScalar(0.5);
      tube(
        [mid.x, 0.1, mid.z],
        [mid.x, Math.max(0.2, mid.y - 0.15), mid.z],
        0.12,
      );
    }
    // Reinforced rectangular join plates and continuous rounded shell at every bend.
    for (let i = 1; i < points.length - 1; i++) {
      const point = points[i];
      const brace = box(
        play,
        point.x,
        point.y - 0.12,
        point.z,
        1.6,
        0.22,
        0.38,
        "#ffffff",
      );
      brace.material = steel;
    }
  }
  const swingSeats = {};
  for (const kind of ["swing", "swingTwo"]) {
    const swing = PLAYGROUND[kind];
    for (const side of [-1, 1]) {
      for (const edge of [-1, 1])
        tube(
          [swing.x + side * 2.8, 0.12, swing.z + edge * 2.45],
          [swing.x + side * 2.8, SWING_PIVOT, swing.z],
          0.14,
        );
      tube(
        [swing.x + side * 2.8, 2.6, swing.z - 1.12],
        [swing.x + side * 2.8, 2.6, swing.z + 1.12],
        0.09,
      );
    }
    tube(
      [swing.x - 3.1, SWING_PIVOT, swing.z],
      [swing.x + 3.1, SWING_PIVOT, swing.z],
      0.17,
    );
    const swingSeat = new T.Group();
    swingSeats[kind] = swingSeat;
    swingSeat.position.set(swing.x, SWING_PIVOT, swing.z);
    play.add(swingSeat);
    for (const side of [-1, 1]) {
      const chain = box(
        swingSeat,
        side * 0.72,
        -SWING_LENGTH / 2,
        0,
        0.07,
        SWING_LENGTH,
        0.07,
        "#ffffff",
      );
      chain.material = steel;
    }
    const seat = softBox(
      swingSeat,
      0,
      -SWING_LENGTH,
      0,
      1.68,
      0.17,
      0.85,
      "#263947",
    );
    seat.material = panelMaterial;
  }
  const monkey = PLAYGROUND.monkey;
  for (const side of [-1, 1]) {
    const x = monkey.x + side * 1.35;
    for (const z of [monkey.z, monkey.endZ])
      tube([x, 0.1, z], [x, monkey.height, z], 0.13);
    tube([x, monkey.height, monkey.z], [x, monkey.height, monkey.endZ], 0.09);
  }
  for (let y = 0.45; y < monkey.height - 1.7; y += 0.45)
    tube([monkey.x - 1.35, y, monkey.z], [monkey.x + 1.35, y, monkey.z], 0.055);
  for (let z = monkey.z; z <= monkey.endZ; z += 0.58)
    tube(
      [monkey.x - 1.35, monkey.height, z],
      [monkey.x + 1.35, monkey.height, z],
      0.055,
    );
  const carousel = PLAYGROUND.carousel,
    roundabout = new T.Group();
  roundabout.position.set(carousel.x, 0.5, carousel.z);
  play.add(roundabout);
  const disc = new T.Mesh(
    new T.CylinderGeometry(2.9, 2.9, 0.25, 48),
    panelMaterial,
  );
  roundabout.add(disc);
  for (let n = 0; n < 4; n++) {
    const rail = new T.Group();
    rail.rotation.y = (n * Math.PI) / 2;
    roundabout.add(rail);
    const cushion = softBox(rail, 0, 0.15, 1.9, 1.18, 0.24, 0.86, "#327f93");
    cushion.material = panelMaterial;
    const bar = box(rail, 0, 0.72, 1.48, 1.2, 0.15, 0.16, "#fff");
    bar.material = steel;
    for (const side of [-1, 1])
      box(rail, side * 0.52, 0.38, 1.9, 0.14, 0.75, 0.14, "#647984");
  }
  const timber = texturedMaterial("nautical-timber", "#ffffff", 2, 2);
  const marine = texturedMaterial("nautical-metal", "#ffffff", 2, 1);
  const coral = texturedMaterial("ride-coral", "#ffffff", 1, 1);
  const rubber = texturedMaterial("ride-rubber", "#ffffff", 1, 1);
  const extras = {};
  function part(parent, x, y, z, w, h, d, material) {
    const model = softBox(parent, x, y, z, w, h, d, "#ffffff");
    model.material = material;
    return model;
  }
  function beam(a, b, radius = 0.12) { return tube(a, b, radius, coral); }
  function hull(parent, w, h, d) {
    const mesh = new T.Mesh(new T.SphereGeometry(1, 32, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), marine);
    mesh.scale.set(w / 2, h, d / 2);
    parent.add(mesh);
    part(parent, 0, 0, 0, w, 0.16, d, timber);
    for (const side of [-1, 1]) {
      part(parent, 0, 0.45, side * (d / 2 - 0.12), w * 0.83, 0.8, 0.22, marine);
      part(parent, side * (w / 2 - 0.3), 0.45, 0, 0.22, 0.8, d * 0.7, marine);
    }
  }
  for (const kind of EXTRA_RIDES) {
    const p = PLAYGROUND[kind], group = new T.Group();
    play.add(group);
    extras[kind] = group;
    if (kind === "seesaw") {
      group.position.set(p.x, 1.15, p.z);
      beam([p.x, 0.1, p.z - 0.75], [p.x, 1.15, p.z], 0.22);
      beam([p.x, 0.1, p.z + 0.75], [p.x, 1.15, p.z], 0.22);
      part(group, 0, 0, 0, 6.4, 0.22, 0.38, coral);
      for (const side of [-1, 1]) {
        part(group, side * 2.7, 0.16, 0, 0.9, 0.22, 0.84, rubber);
        part(group, side * 2.15, 0.53, 0, 0.16, 0.9, 0.16, steel);
        part(group, side * 2.15, 0.97, 0, 0.15, 0.13, 0.85, steel);
      }
    } else if (kind === "spring" || kind === "springTwo") {
      group.position.set(p.x, 1.3, p.z);
      const coil = [];
      for (let i = 0; i <= 96; i++) {
        const angle = i / 96 * Math.PI * 14;
        coil.push(new T.Vector3(p.x + Math.cos(angle) * 0.33, 0.15 + i / 96 * 1.15, p.z + Math.sin(angle) * 0.33));
      }
      play.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 100, 0.078, 8, false), steel));
      part(group, 0, 0.13, 0, 1.15, 0.42, 1.85, kind === "spring" ? coral : marine);
      part(group, 0, 0.36, 0, 0.84, 0.18, 0.8, rubber);
      part(group, 0, 0.53, -0.68, 0.3, 0.95, 0.48, marine);
      part(group, 0, 0.98, -0.68, 1.05, 0.13, 0.14, steel);
    } else if (kind === "boat") {
      group.position.set(p.x, 3.8, p.z);
      for (const side of [-1, 1]) {
        for (const end of [-1, 1])
          beam([p.x + side * 2.3, 0.1, p.z + end * 2.8], [p.x + side * 2.3, 3.8, p.z], 0.19);
        part(group, side * 1.5, -1.2, 0, 0.16, 2.5, 0.16, steel);
      }
      tube([p.x - 2.4, 3.8, p.z], [p.x + 2.4, 3.8, p.z], 0.18);
      const shipBody = new T.Group();
      shipBody.position.y = -2.55;
      group.add(shipBody);
      hull(shipBody, 3.6, 0.65, 5.5);
      for (const z of [-1.25, 1.25]) part(shipBody, 0, 0.15, z, 2.6, 0.25, 0.9, rubber);
    } else if (kind === "ship") {
      group.position.set(p.x, 1.45, p.z);
      hull(group, 6.5, 1.0, 3.6);
      part(group, 0, 0.15, 0, 1.9, 0.3, 1.2, timber);
      part(group, -1.8, 1.2, 0, 0.22, 2.4, 0.22, timber);
      part(group, -1.8, 2.4, 0, 0.18, 1.4, 1.5, coral);
      part(group, 1.8, 0.6, 0, 0.14, 1.2, 0.14, steel);
      const wheel = new T.Mesh(new T.TorusGeometry(0.52, 0.075, 10, 24), timber);
      wheel.rotation.y = Math.PI / 2;
      wheel.position.set(1.8, 1.3, 0);
      group.add(wheel);
      for (let rung = 0; rung < 4; rung++)
        part(group, 0, -0.95 + rung * 0.32, 2.1, 1.3, 0.13, 0.55, timber);
    } else if (kind === "zipline") {
      for (const [x, h] of [[p.x, 7], [p.endX, 3.8]]) {
        beam([x, 0.1, p.z], [x, h, p.z], 0.22);
        beam([x, 0.1, p.z + 2.6], [x, h, p.z], 0.14);
      }
      tube([p.x, 7, p.z], [p.endX, 3.8, p.z], 0.055, steel);
      for (let y = 0.4; y < 6.5; y += 0.45)
        tube([p.x, y, p.z], [p.x, y, p.z + 1.4], 0.06, steel);
      part(group, 0, 0, 0, 0.4, 0.22, 0.34, steel);
      part(group, 0, -0.48, 0, 0.12, 0.86, 0.12, steel);
      part(group, 0, -0.92, 0, 1.0, 0.14, 0.15, rubber);
      group.position.set(p.x, 7, p.z);
    }
  }
  return { swingSeats, roundabout, extras };
}
function stadiumWindowWall(scene, wall, glassMaterial) {
  const group = new T.Group();
  const length = wall.max - wall.min;
  const center = (wall.min + wall.max) / 2;
  if (wall.axis === "x") {
    group.position.set(wall.at, 0, center);
    group.rotation.y = Math.PI / 2;
  } else group.position.set(center, 0, wall.at);
  scene.add(group);
  const count = Math.ceil(length / 12);
  const bay = length / count;
  const bottom = 1.05, top = 7.15, roof = 19;
  const opening = top - bottom;
  const middle = (top + bottom) / 2;
  const frame = "#315466", wallColor = "#6d8d97";
  const pieces = [
    [0, bottom / 2, 0, length, bottom, 0.8, wallColor],
    [0, (top + roof) / 2, 0, length, roof - top, 0.8, wallColor],
    [0, bottom, 0, length, 0.18, 0.96, frame],
    [0, top, 0, length, 0.18, 0.96, frame],
  ];
  for (let i = 0; i <= count; i++) {
    const x = -length / 2 + bay * i;
    pieces.push([x, middle, 0, 0.75, opening, 0.8, wallColor]);
    pieces.push([x, roof / 2, 0, 0.22, roof, 0.98, frame]);
  }
  const paneGeometry = new T.PlaneGeometry(bay - 0.75, opening);
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + bay * (i + 0.5);
    const pane = new T.Mesh(paneGeometry, glassMaterial);
    pane.position.set(x, middle, 0);
    group.add(pane);
    pieces.push([x, middle, 0, 0.14, opening, 0.32, frame]);
    pieces.push([x, 4.1, 0, bay - 0.75, 0.14, 0.32, frame]);
  }
  instancedCubes(group, pieces);
}

export function buildWorld(scene) {
  scene.userData.forest = { trunks: [], leaves: [] };
  const sky = new T.Color("#b4ddd7");
  scene.background = sky;
  scene.fog = new T.Fog(sky, 125, 265);
  scene.add(new T.HemisphereLight("#e7f6f0", "#687a5c", 2.0));
  const sun = new T.DirectionalLight("#fff0d3", 2.4);
  sun.position.set(-30, 80, 35);
  scene.add(sun);
  islandSurface(scene);
  flat(scene, 0, 0, 180, 160, "#7aa876", -0.08);
  surface(scene, 0, 0, 180, 160, "grass", -0.035, "#d7e6bc", 2.8);
  flat(scene, -43, 0, 78, 150, "#b4beb1", -0.025);
  flat(scene, 43, 0, 78, 150, "#9bc484", -0.025);
  surface(scene, 43, 0, 78, 150, "grass", 0.017, "#dceac5", 2.8);
  flat(scene, 0, 0, 12, 154, "#e3d8b7", 0);
  for (let z = -72; z < 76; z += 8)
    stripe(scene, 0, z, 0.15, 4, "#eee7d0", 0.04);
  for (let x = -86; x < 89; x += 8) {
    if (Math.abs(x) > 8) {
      tree(scene, x, -77, 0.75 + (x % 3) * 0.08);
      tree(scene, x, 77, 0.8);
    }
  }
  for (let z = -64; z < 69; z += 12) {
    tree(scene, 86, z, 0.9);
    tree(scene, -86, z, 0.8);
  }
  for (const z of [-32, 34]) flat(scene, 0, z, 172, 5, "#c6c9aa", 0.01);
  const cx = COURTS.stadium;
  flat(scene, cx, 0, 68, 138, "#647e82", 0.035);
  flat(scene, cx, 53, 65, 28, "#91a5a5", 0.065);
  for (const p of REAR_STADIUM_SEATS) {
    softBox(scene, p.x, 0.48, p.z, 1.85, 0.85, 1.5, "#36556b");
    softBox(scene, p.x, 0.98, p.z, 1.8, 0.22, 1.4, "#4f9da5");
    softBox(scene, p.x, 1.42, p.z + 0.6, 1.8, 0.8, 0.26, "#638d99");
  }
  court(scene, cx, 0, true);
  const crowd = [],
    crowdSeats = [],
    crowdDetails = [],
    cheeringArms = [],
    spectators = [];
  const colors = [
    "#e8b15e",
    "#7bc9c0",
    "#d67e70",
    "#6d83b8",
    "#ddd5b9",
    "#417a67",
    "#a0b4c1",
  ];
  for (const side of [-1, 1])
    for (let row = 0; row < 5; row++) {
      const x = cx + side * (12 + row * 3.4),
        height = 0.65 + row * 0.8;
      box(scene, x, height / 2, 0, 3.4, height, 43, "#36556b");
      for (let z = -20; z <= 20; z += 2.04) {
        crowdSeats.push([
          x,
          height + 0.17,
          z,
          1.8,
          0.34,
          1.7,
          row % 2 === 0 ? "#4f9da5" : "#638d99",
        ]);
        const i = Math.abs(Math.floor(z * 7 + row * 31 + side * 13));
        const color = colors[i % colors.length];
        const skin = palette.skin[i % 5],
          hair = palette.hair[(i + row) % 5];
        const face = x - side * 0.29;
        const spectator = {
          bodyIndex: crowd.length,
          detailIndex: crowdDetails.length,
          x,
          z,
          height,
          side,
          row,
          delay: (i % 9) * 0.15 + row * 0.12,
          duration: 4.6 + Math.abs(28 - z) / 10 + row * 0.24,
          arrived: false,
        };
        spectators.push(spectator);
        crowd.push(
          [x, height + 0.79, z, 0.48, 0.86, 0.73, color],
          [x, height + 1.42, z, 0.53, 0.66, 0.57, skin],
          [x + side * 0.03, height + 1.69, z, 0.59, 0.25, 0.62, hair],
          [
            x - side * 0.34,
            height + 0.46,
            z - 0.19,
            0.65,
            0.32,
            0.3,
            "#364d57",
          ],
          [
            x - side * 0.34,
            height + 0.46,
            z + 0.19,
            0.65,
            0.32,
            0.3,
            "#364d57",
          ],
        );
        for (const zz of [-0.44, 0.44]) {
          const armIndex = crowd.length;
          crowd.push(
            [x - side * 0.08, height + 0.82, z + zz, 0.27, 0.53, 0.24, color],
            [x - side * 0.29, height + 0.62, z + zz, 0.25, 0.24, 0.22, skin],
          );
          if (i % 3 !== 0)
            cheeringArms.push({
              armIndex,
              side,
              x: x - side * 0.08,
              y: height + 1.08,
              z: z + zz,
              phase: i * 0.61 + zz,
              spectator,
            });
        }
        crowdDetails.push(
          [face, height + 1.46, z - 0.12, 0.025, 0.07, 0.065, "#233c3f"],
          [face, height + 1.46, z + 0.12, 0.025, 0.07, 0.065, "#233c3f"],
          [face - side * 0.015, height + 1.3, z, 0.025, 0.035, 0.13, "#a46e52"],
        );
      }
    }
  instancedCubes(scene, crowdSeats);
  const crowdMesh = instancedCubes(scene, crowd, crowdGeometry);
  const crowdFaceMesh = instancedCubes(scene, crowdDetails);
  crowdMesh.visible = crowdFaceMesh.visible = false;
  const cheerDummy = new T.Object3D();
  let crowdMatchId = null,
    crowdEvent = 0,
    cheerTime = -1,
    entryTime = -1;
  function crowdPart(mesh, index, base, x, y, z, rotation = 0, scale = 1) {
    cheerDummy.position.set(x, y, z);
    cheerDummy.rotation.set(0, rotation, 0);
    cheerDummy.scale.set(base[3] * scale, base[4] * scale, base[5] * scale);
    cheerDummy.updateMatrix();
    mesh.setMatrixAt(index, cheerDummy.matrix);
  }
  function walkSpectator(s, time) {
    const progress = T.MathUtils.clamp((time - s.delay) / s.duration, 0, 1);
    const startX = cx + s.side * 30.8,
      startZ = 31 + s.row * 2;
    const aisle = Math.min(1, progress / 0.64),
      seat = Math.max(0, (progress - 0.64) / 0.36);
    const x = T.MathUtils.lerp(startX, s.x, seat),
      z = T.MathUtils.lerp(startZ, s.z, aisle),
      height = s.height * seat;
    const facing = seat > 0 ? (-s.side * Math.PI) / 2 : 0,
      rotation = (-s.side * Math.PI) / 2 - facing;
    const c = Math.cos(rotation),
      sin = Math.sin(rotation),
      visible = time >= s.delay ? 1 : 0;
    for (let j = 0; j < 9; j++) {
      const index = s.bodyIndex + j,
        base = crowd[index];
      if (progress >= 1) {
        crowdPart(crowdMesh, index, base, base[0], base[1], base[2]);
        continue;
      }
      let rx = base[0] - s.x,
        rz = base[2] - s.z,
        y = base[1] - s.height + 0.22;
      if (j === 3 || j === 4) {
        rx = -s.side * 0.06;
        rz = j === 3 ? -0.17 : 0.17;
        y = 0.35;
        const step =
          Math.sin(time * 11 + (j === 3 ? 0 : Math.PI) + s.delay) * 0.18;
        rx += s.side * step;
      }
      if (j >= 5) y += Math.sin(time * 10 + j + s.delay) * 0.11;
      crowdPart(
        crowdMesh,
        index,
        base,
        x + c * rx + sin * rz,
        height + y,
        z - sin * rx + c * rz,
        rotation,
        visible,
      );
    }
    for (let j = 0; j < 3; j++) {
      const index = s.detailIndex + j,
        base = crowdDetails[index],
        rx = base[0] - s.x,
        rz = base[2] - s.z;
      crowdPart(
        crowdFaceMesh,
        index,
        base,
        progress >= 1 ? base[0] : x + c * rx + sin * rz,
        progress >= 1 ? base[1] : height + base[1] - s.height + 0.22,
        progress >= 1 ? base[2] : z - sin * rx + c * rz,
        progress >= 1 ? 0 : rotation,
        visible,
      );
    }
    s.arrived = progress >= 1;
  }
  function animateCrowd(dt) {
    if (!crowdMesh.visible) return;
    if (entryTime >= 0) {
      entryTime += dt;
      for (const s of spectators) if (!s.arrived) walkSpectator(s, entryTime);
      crowdMesh.instanceMatrix.needsUpdate = true;
      crowdFaceMesh.instanceMatrix.needsUpdate = true;
      if (spectators.every((s) => s.arrived)) entryTime = -1;
    }
    if (cheerTime < 0) return;
    cheerTime += dt;
    const duration = 2.9;
    const envelope =
      Math.min(1, cheerTime / 0.2) *
      Math.max(0, Math.min(1, (duration - cheerTime) / 0.55));
    for (const arm of cheeringArms) {
      if (!arm.spectator.arrived) continue;
      const angle =
        (Math.PI * 0.86 + 0.2 * Math.sin(cheerTime * 7 + arm.phase)) * envelope;
      const dx = -arm.side * Math.sin(angle),
        dy = -Math.cos(angle),
        wave = Math.sin(cheerTime * 9 + arm.phase) * 0.17 * envelope;
      for (const [offset, distance] of [
        [0, 0.27],
        [1, 0.59],
      ]) {
        const index = arm.armIndex + offset,
          base = crowd[index];
        cheerDummy.position.set(
          T.MathUtils.lerp(base[0], arm.x + dx * distance, envelope),
          T.MathUtils.lerp(base[1], arm.y + dy * distance, envelope),
          base[2] + wave,
        );
        cheerDummy.rotation.set(0, 0, -arm.side * angle);
        cheerDummy.scale.set(base[3], base[4], base[5]);
        cheerDummy.updateMatrix();
        crowdMesh.setMatrixAt(index, cheerDummy.matrix);
      }
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    if (cheerTime >= duration) cheerTime = -1;
  }
  const stadiumGlass = new T.MeshPhysicalMaterial({ color: "#c8e5ef", transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false, side: T.DoubleSide });
  for (const wall of STADIUM_WALLS) stadiumWindowWall(scene, wall, stadiumGlass);
  box(scene, cx + 34, 13.5, 34.5, 0.8, 11, 13, "#6d8d97");
  surface(scene, cx, -53, 65, 30, "oak", 0.075, "#e5d2b4", 4);
  for (const side of [-1, 1]) {
    for (const z of [-47, -60]) {
      const x = cx + side * 16;
      softBox(scene, x, 0.6, z, 6, 0.85, 2.1, "#416775");
      softBox(scene, x, 1.35, z - 0.8, 6, 1.45, 0.5, "#416775");
      for (const dx of [-2.8, 2.8])
        softBox(scene, x + dx, 1, z, 0.45, 0.9, 2.1, "#648f8e");
      for (const dx of [-1.95, 0, 1.95])
        softBox(scene, x + dx, 1.0, z, 1.8, 0.22, 1.5, "#9bbab7");
      textureBox(scene, x, 0.62, z + 3.1, 3.3, 0.22, 1.8, "oak", "#d3b99a");
      for (const dx of [-1.3, 1.3])
        for (const dz of [-0.6, 0.6])
          box(scene, x + dx, 0.31, z + 3.1 + dz, 0.17, 0.62, 0.17, "#6a5b4b");
    }
    pottedPlant(scene, cx + side * 28, -64);
    const lampX = cx + side * 24;
    box(scene, lampX, 1.65, -67.9, 0.22, 3.3, 0.22, "#8c7257");
    softBox(scene, lampX, 3.25, -67.9, 1.25, 0.7, 1.05, "#f3d9af");
    const lamp = new T.PointLight("#ffe6bd", 40, 19, 2);
    lamp.position.set(lampX, 3.1, -67.5);
    scene.add(lamp);
  }
  textureBox(scene, -47.5, 5, -37, 59, 10, 0.55, "oak", "#d7c6ad", 6, 2);
  textureBox(scene, -13.5, 7.5, -37, 9, 5, 0.55, "oak", "#d7c6ad");
  sign(scene, "PLAYERS LOUNGE", -13.5, 6.1, -36.65, 7.2, 0.65);
  const loungeTV = textTexture(["SHUTTLE GROUNDS", "PLAYERS LOUNGE"], {
    width: 768,
    height: 432,
    fontSize: 49,
    background: "#142a32",
  });
  for (const side of [-1, 1]) {
    const x = cx + side * 16;
    const back = softBox(scene, x, 5.25, -37.49, 7.4, 4.25, 0.24, "#182125");
    const screen = new T.Mesh(
      new T.PlaneGeometry(7.15, 4),
      new T.MeshBasicMaterial({ map: loungeTV.texture }),
    );
    screen.rotation.y = Math.PI;
    screen.position.set(x, 5.25, -37.64);
    scene.add(screen);
    box(scene, x, 3.14, -37.68, 0.13, 0.05, 0.06, "#8ce4b5");
  }

  surface(scene, cx - 16, -52, 10, 11, "patterned-rug", 0.11, "#d6ddec", 6);
  surface(scene, cx + 16, -52, 10, 11, "patterned-rug", 0.11, "#d6ddec", 6);

  for (const x of [cx - 31, cx + 31])
    box(scene, x, 18, 0, 4, 1.2, 139, "#31566a");
  for (let z = -65; z <= 65; z += 13) {
    box(scene, cx, 18.5, z, 66, 0.7, 0.75, "#3e6074");
    for (const x of [cx - 15, cx, cx + 15])
      box(scene, x, 18, z, 5, 0.25, 0.65, "#f3e8b1");
  }
  box(scene, cx, 19, 0, 68, 0.55, 139, "#698b99");
  sign(scene, "SHUTTLE ARENA", -8.45, 10.5, 34.5, 12, 2.7, Math.PI / 2);
  flat(scene, -4.5, 34.5, 9, 12.6, "#d2c1a3", 0.08);
  const score = textTexture(
    ["TEAM A    00     00    TEAM B", "BEST OF THREE"],
    {
      width: 1024,
      height: 256,
      fontSize: 62,
      background: "#102f3a",
      color: "#b8f2a3",
    },
  );
  for (const z of [-29, 29]) {
    box(scene, cx - 10, 5, z, 0.45, 10, 0.45, "#426273");
    box(scene, cx + 10, 5, z, 0.45, 10, 0.45, "#426273");
    box(scene, cx, 10, z, 22.5, 5.8, 0.45, "#315566");
  }
  const scoreboard = new T.Mesh(
    new T.PlaneGeometry(22, 5.5),
    new T.MeshBasicMaterial({ map: score.texture }),
  );
  scoreboard.position.set(cx, 10, -28.7);
  scene.add(scoreboard);
  const scoreboardBack = scoreboard.clone();
  scoreboardBack.position.z = 28.7;
  scoreboardBack.rotation.y = Math.PI;
  scene.add(scoreboardBack);
  buildObstacleCourse(scene);
  const trackX = COURTS.practice;
  ellipseRing(scene, trackX, 0, 33, 56, 24.2, 47.2, "#bd6d4e", 0.045);
  for (let i = 0; i <= 8; i++) {
    const x = 24.2 + i * 1.1,
      z = 47.2 + i * 1.1;
    ellipseRing(
      scene,
      trackX,
      0,
      x + 0.036,
      z + 0.036,
      x - 0.036,
      z - 0.036,
      "#fde9c5",
      0.065,
    );
  }
  for (let i = 0; i < 8; i++) {
    stripe(scene, trackX + 24.75 + i * 1.1, 0, 1.06, 0.15, "#f6e8c8", 0.08);
  }
  court(scene, trackX);
  court(scene, trackX, -28);
  court(scene, trackX, 28);
  for (const x of [trackX - 12, trackX + 12])
    for (const z of [-21, 21]) {
      box(scene, x, 0.45, z, 3, 0.9, 1, "#537e70");
      box(scene, x, 0.91, z, 3, 0.14, 1, "#d8c6a1");
    }
  const village = buildIslandVillage(scene);
  const { swingSeats, roundabout, extras } = buildAdventurePlayground(scene);
  const cardModels = new Map();
  function updateCards(players) {
    const dropped = players.filter((p) => p.inventory?.droppedCard);
    for (const [id, model] of cardModels)
      if (!dropped.some((p) => p.id === id)) {
        scene.remove(model);
        cardModels.delete(id);
      }
    for (const p of dropped) {
      let card = cardModels.get(p.id);
      if (!card) {
        card = new T.Group();
        softBox(card, 0, 0.055, 0, 0.64, 0.065, 0.4, "#ea86b6");
        box(card, -0.14, 0.096, 0.015, 0.16, 0.012, 0.13, "#edcb72");
        box(card, 0.12, 0.096, -0.09, 0.27, 0.01, 0.04, "#fbe0ee");
        scene.add(card);
        cardModels.set(p.id, card);
      }
      card.position.set(
        p.inventory.droppedCard.x,
        0,
        p.inventory.droppedCard.z,
      );
    }
  }
  instancedCubes(
    scene,
    scene.userData.forest.trunks,
    new T.CylinderGeometry(0.45, 0.62, 1, 10),
    texturedMaterial("oak", "#b39377"),
  );
  instancedCubes(
    scene,
    scene.userData.forest.leaves,
    sphereGeometry,
    texturedMaterial("leaves", "#d6efc3", 2, 2),
  );
  delete scene.userData.forest;
  return {
    ...village,
    updatePlayground(swingAngle, roundAngle) {
      swingSeats.swing.rotation.x = swingAngle;
      roundabout.rotation.y = roundAngle;
    },
    updateSharedRides(states) {
      for (const [kind, group] of Object.entries(swingSeats)) group.rotation.x = states[kind]?.angle || 0;
      roundabout.rotation.y = states.carousel?.angle || 0;
      extras.seesaw.rotation.z = ridePose("seesaw", states.seesaw?.time || 0).angle;
      extras.boat.rotation.x = ridePose("boat", states.boat?.time || 0).angle;
    },
    showDockedShip(visible) { extras.ship.visible = visible; },
    updateExtraRide(kind, time) {
      for (const [name, group] of Object.entries(extras)) {
        if (name === "ship") continue;
        const active = name === kind;
        const pose = ridePose(name, active ? time : 0);
        if (name === "zipline") {
          const p = PLAYGROUND.zipline;
          const travel = active ? zipProgress(time) : 0;
          group.position.set(pose.x, 7 - 3.2 * travel, p.z);
        } else if (name === "seesaw") group.rotation.z = pose.angle;
        else group.rotation.x = pose.angle;
      }
    },
    updateCards,
    update(dt) {
      village.update(dt);
      animateCrowd(dt);
    },
    observeCrowd(match, team) {
      if (
        !match ||
        !(match.competition || match.finals) ||
        match.court !== "stadium"
      ) {
        crowdMatchId = null;
        crowdEvent = 0;
        entryTime = cheerTime = -1;
        crowdMesh.visible = crowdFaceMesh.visible = false;
        return;
      }
      if (crowdMatchId !== match.id) {
        crowdMatchId = match.id;
        crowdEvent = 0;
        entryTime = 0;
        cheerTime = -1;
        crowdMesh.visible = crowdFaceMesh.visible = true;
        for (const spectator of spectators) spectator.arrived = false;
      }
      for (const event of match.audioEvents || []) {
        if (event.id <= crowdEvent) continue;
        crowdEvent = event.id;
        if (event.type === "cheer" && event.team === team) cheerTime = 0;
      }
    },
    updateScore(match) {
      const tv = loungeTV.ctx,
        tw = loungeTV.canvas.width,
        th = loungeTV.canvas.height;
      tv.fillStyle = "#142a32";
      tv.fillRect(0, 0, tw, th);
      tv.textAlign = "center";
      tv.fillStyle = "#9ce8bb";
      tv.font = "bold 34px system-ui";
      tv.fillText(match ? "LIVE BADMINTON" : "SHUTTLE GROUNDS", tw / 2, 75);
      tv.fillStyle = "#f5f8f6";
      tv.font = "bold 66px system-ui";
      tv.fillText(
        match ? `${match.scores[0]}  :  ${match.scores[1]}` : "Players lounge",
        tw / 2,
        225,
      );
      tv.font = "bold 30px system-ui";
      tv.fillText(
        match ? "TEAM A             TEAM B" : "Welcome to the arena",
        tw / 2,
        320,
      );
      loungeTV.texture.needsUpdate = true;

      const ctx = score.ctx,
        w = score.canvas.width,
        h = score.canvas.height;
      ctx.fillStyle = "#102f3a";
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = "center";
      ctx.fillStyle = "#b8f2a3";
      ctx.font = "bold 75px system-ui";
      ctx.fillText(
        `A   ${match?.scores[0] ?? 0}   :   ${match?.scores[1] ?? 0}   B`,
        w / 2,
        h * 0.43,
      );
      ctx.fillStyle = "#e6eee0";
      ctx.font = "bold 34px system-ui";
      ctx.fillText(
        match?.finals
          ? "FINALS"
          : match
            ? `GAMES  ${match.games[0]} - ${match.games[1]}`
            : "BEST OF THREE",
        w / 2,
        h * 0.77,
      );
      score.texture.needsUpdate = true;
    },
  };
}

export function createVehicle(scene, kind, vehicleColor) {
  const group = new T.Group();
  scene.add(group);
  const frame = new T.MeshStandardMaterial({
    color: VEHICLE_COLORS[normalizeVehicleColor(vehicleColor)].color,
    metalness: 0.45,
    roughness: 0.34,
  });
  const alloy = new T.MeshStandardMaterial({
    map: bitmap("./textures/vehicle-alloy.jpg"),
    metalness: 0.65,
    roughness: 0.31,
  });
  const grip = texturedMaterial("vehicle-grip", "#ffffff", 1, 2);
  const wood = texturedMaterial("skate-maple", "#ffffff", 1, 2);
  const rubber = texturedMaterial("vehicle-tread", "#ffffff", 2, 1);
  const wheels = [];
  function body(x, y, z, w, h, d, mat = frame) {
    const part = softBox(group, x, y, z, w, h, d, "#ffffff");
    part.material = mat;
    return part;
  }
  function rod(parent, a, b, r, mat) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      delta = end.clone().sub(start);
    const mesh = new T.Mesh(
      new T.CylinderGeometry(r, r, delta.length(), 16),
      mat,
    );
    mesh.position.copy(start.add(end).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      delta.normalize(),
    );
    parent.add(mesh);
    return mesh;
  }
  function bar(a, b, r = 0.055, mat = frame) {
    return rod(group, a, b, r, mat);
  }
  function wheel(x, y, z, radius, spokes = false) {
    const wheelGroup = new T.Group();
    wheelGroup.position.set(x, y, z);
    group.add(wheelGroup);
    const thickness = radius > 0.4 ? 0.062 : 0.075;
    const tire = new T.Mesh(
      new T.TorusGeometry(radius - thickness, thickness, 14, 44),
      rubber,
    );
    tire.rotation.y = Math.PI / 2;
    wheelGroup.add(tire);
    const rim = new T.Mesh(
      new T.TorusGeometry(radius - thickness * 1.45, 0.023, 8, 40),
      alloy,
    );
    rim.rotation.y = Math.PI / 2;
    wheelGroup.add(rim);
    const hub = new T.Mesh(
      new T.CylinderGeometry(
        spokes ? 0.085 : radius * 0.72,
        spokes ? 0.085 : radius * 0.72,
        spokes ? 0.13 : 0.11,
        24,
      ),
      alloy,
    );
    hub.rotation.z = Math.PI / 2;
    wheelGroup.add(hub);
    if (spokes)
      for (let i = 0; i < 14; i++) {
        const a = (i * Math.PI * 2) / 14;
        rod(
          wheelGroup,
          [i % 2 ? 0.06 : -0.06, 0, 0],
          [0, Math.cos(a) * (radius - 0.09), Math.sin(a) * (radius - 0.09)],
          0.012,
          alloy,
        );
      }
    wheels.push({ group: wheelGroup, radius });
  }
  function tandemSeats(width, depth, baseHeight) {
    for (const seat of VEHICLE_SEATS[kind]) {
      body(seat.x, seat.height - 0.09, seat.z, width, 0.18, depth, grip);
      if (seat.height - 0.18 > baseHeight)
        bar([seat.x, baseHeight, seat.z], [seat.x, seat.height - 0.17, seat.z], 0.095, alloy);
    }
  }
  if (kind === "skateboard") {
    body(0, 0.23, 0, 0.76, 0.04, 1.95, wood);
    body(0, 0.27, 0, 0.87, 0.09, 2.05, frame);
    body(0, 0.325, 0, 0.65, 0.045, 1.78, grip);
    for (const side of [-1, 1]) {
      const tail = body(0, 0.38, side * 1.03, 0.8, 0.085, 0.42, frame);
      tail.rotation.x = -side * 0.27;
      const top = body(0, 0.43, side * 1.03, 0.6, 0.035, 0.32, grip);
      top.rotation.x = -side * 0.27;
      body(0, 0.235, side * 0.65, 0.38, 0.1, 0.2, alloy);
      bar([-0.47, 0.14, side * 0.65], [0.47, 0.14, side * 0.65], 0.045, alloy);
      for (const x of [-0.44, 0.44]) wheel(x, 0.14, side * 0.65, 0.14);
    }

  } else if (kind === "scooter") {
    body(0, 0.32, 0, 0.72, 0.16, 3.2, frame);
    body(0, 0.415, 0, 0.66, 0.045, 3.05, grip);
    wheel(0, 0.29, -1.72, 0.29);
    wheel(0, 0.29, 1.67, 0.29);
    for (const side of [-1, 1]) {
      bar([side * 0.13, 0.29, -1.72], [side * 0.09, 0.66, -1.65], 0.055, alloy);
      bar([side * 0.13, 0.29, 1.67], [side * 0.13, 0.4, 1.38], 0.055, alloy);
    }
    bar([0, 0.58, -1.67], [0, 1.96, -1.41], 0.078);
    bar([-0.47, 1.96, -1.41], [0.47, 1.96, -1.41], 0.045, alloy);
    for (const side of [-1, 1])
      bar([side * 0.29, 1.96, -1.41], [side * 0.47, 1.96, -1.41], 0.065, grip);
    body(0, 0.56, 1.62, 0.24, 0.11, 0.22, frame);
    body(0, 1.54, -1.47, 0.18, 0.14, 0.08, material("#f8e4af"));

  } else if (kind === "motorcycle") {
    wheel(0, 0.61, -1.45, 0.61);
    wheel(0, 0.61, 1.72, 0.61);
    body(0, 0.82, 0.28, 0.65, 0.66, 1.95, alloy);
    body(0, 1.2, -0.65, 0.7, 0.56, 0.85, frame);
    body(0, 1.15, 0.55, 0.65, 0.24, 1.85, frame);
    tandemSeats(0.62, 0.87, 1.27);
    for (const side of [-1, 1]) {
      bar([side * 0.19, 0.61, -1.45], [side * 0.19, 1.68, -0.95], 0.09, alloy);
      bar([side * 0.19, 0.61, 1.72], [side * 0.19, 1.12, 0.3], 0.09, alloy);
      bar([side * 0.4, 0.63, 0.2], [side * 0.4, 0.63, 1.52], 0.08, alloy);
      bar([side * 0.20, 1.3, 1.42], [side * 0.39, 1.48, 1.42], 0.06, grip);
    }
    bar([-0.55, 1.75, -0.94], [0.55, 1.75, -0.94], 0.07, grip);
    body(0, 1.51, -1.15, 0.48, 0.38, 0.24, material("#fff3ba"));
    body(0, 1.14, 1.68, 0.47, 0.18, 0.1, material("#b93f48"));
  } else if (kind === "car") {
    for (const x of [-1.12, 1.12])
      for (const z of [-1.65, 1.65]) wheel(x, 0.5, z, 0.5);
    body(0, 0.56, 0, 2.35, 0.55, 4.55, frame);
    body(0, 0.93, -1.35, 2.2, 0.45, 1.65, frame);
    body(0, 0.95, 1.45, 2.22, 0.48, 1.32, frame);
    for (const side of [-1, 1]) {
      body(side * 1.05, 1.01, 0.05, 0.2, 0.64, 1.55, frame);
      body(side * 0.67, 0.93, -2.19, 0.65, 0.21, 0.12, material("#fff2c2"));
      body(side * 0.7, 0.96, 2.15, 0.61, 0.21, 0.12, material("#c84045"));
    }
    for (const x of [-0.48, 0.48]) {
      body(x, 0.81, 0.15, 0.88, 0.25, 0.83, grip);
      body(x, 1.35, 0.56, 0.88, 0.86, 0.22, grip);
    }
    body(-0.48, 1.23, -0.65, 0.55, 0.15, 0.15, alloy);
    const steering = new T.Mesh(new T.TorusGeometry(0.3, 0.06, 10, 24), grip);
    steering.position.set(-0.48, 1.38, -0.65);
    steering.rotation.x = -0.45;
    group.add(steering);
    const glass = new T.Mesh(new T.BoxGeometry(2.1, 0.73, 0.08), new T.MeshPhysicalMaterial({ color: "#add7e9", transparent: true, opacity: 0.36, roughness: 0.12 }));
    glass.position.set(0, 1.56, -0.93);
    glass.rotation.x = -0.26;
    group.add(glass);
  } else if (kind === "ship") {
    const timber = texturedMaterial("nautical-timber", "#ffffff", 2, 2);
    const hull = new T.Mesh(new T.SphereGeometry(1, 32, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), frame);
    hull.scale.set(1.8, 1.1, 3.25);
    hull.position.y = 1.45;
    group.add(hull);
    body(0, 1.45, 0, 3.6, 0.18, 6.5, timber);
    for (const z of [-0.9, 1.05]) body(0, 1.62, z, 1.6, 0.26, 0.9, timber);
    for (const side of [-1, 1]) {
      body(side * 1.57, 1.9, 0, 0.19, 0.8, 5.3, frame);
      for (const z of [-1.65, 1.65]) wheel(side * 1.2, 0.48, z, 0.48);
    }
    body(0, 2.0, -1.65, 0.17, 1.1, 0.17, alloy);
    const steering = new T.Mesh(new T.TorusGeometry(0.45, 0.07, 10, 32), timber);
    steering.position.set(0, 2.38, -1.65);
    group.add(steering);
    body(0, 2.7, 2.0, 0.18, 2.4, 0.18, timber);
    body(0, 3.65, 2.0, 1.4, 0.85, 0.17, texturedMaterial("ride-coral"));
  } else {
    wheel(0, 0.57, -1.15, 0.57, true);
    wheel(0, 0.57, 1.85, 0.57, true);
    const crank = [0, 0.62, 0.04],
      seat = [0, 1.4, -0.15],
      stem = [0, 1.43, -0.7];
    bar(seat, stem, 0.085);
    bar(stem, crank, 0.085);
    bar(crank, seat, 0.072);
    for (const side of [-1, 1]) {
      bar([side * 0.13, 0.57, -1.15], stem, 0.055, alloy);
      bar([side * 0.13, 0.57, 1.85], seat, 0.052);
      bar([side * 0.13, 0.57, 1.85], crank, 0.052);
      bar(crank, [side * 0.32, 0.63, 0.04], 0.05, alloy);
      body(side * 0.35, 0.63, 0.04, 0.2, 0.07, 0.31, grip);
    }
    for (const side of [-1, 1]) {
      bar([side * 0.13, 0.57, 1.85], [side * 0.13, 1.39, 1.15], 0.07, alloy);
      bar([side * 0.13, 1.39, 1.15], [side * 0.13, 1.39, -0.15], 0.07);
      body(side * 0.34, 0.69, 1.0, 0.25, 0.09, 0.42, grip);
    }
    tandemSeats(0.55, 0.70, 1.39);
    bar(stem, [0, 1.8, -0.83], 0.055, alloy);
    bar([-0.5, 1.82, -0.83], [0.5, 1.82, -0.83], 0.05, alloy);
    for (const side of [-1, 1])
      bar([side * 0.31, 1.82, -0.83], [side * 0.51, 1.82, -0.83], 0.072, grip);
    const chainring = new T.Mesh(
      new T.CylinderGeometry(0.18, 0.18, 0.045, 28),
      alloy,
    );
    chainring.rotation.z = Math.PI / 2;
    chainring.position.set(0.12, 0.63, 0.04);
    group.add(chainring);
    body(0, 1.47, -0.85, 0.22, 0.19, 0.18, material("#f8dfa0"));
    body(0, 1.22, 1.82, 0.26, 0.11, 0.08, material("#c84045"));
  }
  group.userData.setColor = (key) => frame.color.set(VEHICLE_COLORS[normalizeVehicleColor(key)].color);
  let lastPosition = null;
  group.userData.moveTo = (position) => {
    const distance = lastPosition
      ? Math.hypot(position.x - lastPosition.x, position.z - lastPosition.z)
      : 0;
    if (distance < 5)
      for (const wheel of wheels)
        wheel.group.rotation.x -= distance / wheel.radius;
    lastPosition = { x: position.x, z: position.z };
    group.position.set(position.x, position.y, position.z);
    const trick = kind === "skateboard" ? skateboardTrickPose(position.skateTrick, position.skateTrickKind) : null;
    group.rotation.set(trick?.pitch || 0, -position.yaw, trick?.roll || 0, "YXZ");
  };
  return group;
}
export function createAvatar(scene, appearance, name, team) {
  const group = new T.Group();
  scene.add(group);
  const limb = new T.Group();
  group.add(limb);
  const skin = palette.skin[appearance.skin] || palette.skin[1],
    hair = palette.hair[appearance.hair] || palette.hair[0],
    shirt = palette.shirt[appearance.shirt] || palette.shirt[0],
    shoe = palette.shoes[appearance.shoes] || palette.shoes[0];
  textureBox(limb, 0, 1.55, 0, 0.74, 0.97, 0.49, "linen", shirt, 2, 2);
  if (appearance.jerseyStyle === 1) {
    box(limb, 0, 1.55, -0.25, 0.18, 0.94, 0.025, "#e6e7d3");
    box(limb, 0, 1.94, 0.25, 0.7, 0.17, 0.025, "#e6e7d3");
  } else if (appearance.jerseyStyle === 2) {
    box(limb, 0, 1.97, -0.25, 0.46, 0.15, 0.025, "#e6e7d3");
    box(limb, 0, 1.76, -0.25, 0.1, 0.24, 0.025, "#314b55");
  } else softBox(limb, 0, 1.22, -0.25, 0.65, 0.1, 0.025, "#e6e7d3");
  softBox(limb, 0, 2.03, 0, 0.31, 0.25, 0.32, skin);
  foliage(limb, 0, 2.34, 0, 0.68, 0.72, 0.64, skin);
  foliage(limb, 0, 2.64, 0.03, 0.71, 0.29, 0.68, hair);
  softBox(limb, 0, 2.48, 0.28, 0.71, 0.42, 0.18, hair);
  softBox(limb, -0.27, 2.52, -0.13, 0.17, 0.26, 0.4, hair);
  for (const side of [-1, 1])
    softBox(limb, side * 0.34, 2.32, 0.01, 0.13, 0.23, 0.18, skin);
  if (appearance.hairStyle === 1) {
    for (let i = 0; i < 3; i++)
      softBox(
        limb,
        -0.24 + i * 0.24,
        2.85 + (i === 1 ? 0.13 : 0),
        -0.03,
        0.19,
        0.25 + (i === 1 ? 0.2 : 0),
        0.52,
        hair,
      );
  }
  if (appearance.hairStyle === 2) {
    for (const x of [-0.34, 0.34])
      softBox(limb, x, 2.23, 0.11, 0.18, 0.65, 0.62, hair);
    softBox(limb, 0, 2.13, 0.3, 0.73, 0.76, 0.17, hair);
  }
  for (const x of [-0.15, 0.15]) {
    softBox(limb, x, 2.39, -0.319, 0.14, 0.105, 0.024, "#faf8eb");
    softBox(limb, x, 2.39, -0.337, 0.06, 0.09, 0.025, "#233d44");
  }
  softBox(limb, 0, 2.28, -0.32, 0.11, 0.13, 0.1, skin);
  const mouth = softBox(limb, 0, 2.17, -0.325, 0.17, 0.04, 0.018, "#9b624f");
  if (appearance.faceStyle === 1) {
    for (const x of [-0.17, 0.17])
      softBox(limb, x, 2.38, -0.35, 0.24, 0.18, 0.035, "#2d4751");
    softBox(limb, 0, 2.4, -0.37, 0.12, 0.04, 0.035, "#2d4751");
  }
  if (appearance.faceStyle === 2) {
    for (const x of [-0.17, 0.17])
      softBox(limb, x, 2.52, -0.323, 0.16, 0.045, 0.025, hair);
  }
  const arms = [],
    legs = [];
  for (const x of [-0.47, 0.47]) {
    const arm = new T.Group();
    arm.position.set(x, 1.96, 0);
    limb.add(arm);
    softBox(arm, 0, -0.2, 0, 0.29, 0.42, 0.32, shirt);
    softBox(arm, 0, -0.56, 0, 0.22, 0.4, 0.25, skin);
    softBox(arm, 0, -0.77, -0.02, 0.25, 0.21, 0.27, skin);
    arms.push(arm);
  }
  for (const x of [-0.19, 0.19]) {
    const leg = new T.Group();
    leg.position.set(x, 1.1, 0);
    limb.add(leg);
    softBox(leg, 0, -0.21, 0, 0.33, 0.46, 0.35, "#314b55");
    softBox(leg, 0, -0.63, 0, 0.25, 0.4, 0.27, skin);
    softBox(leg, 0, -0.92, -0.09, 0.34, 0.22, 0.49, shoe);
    softBox(leg, 0, -1.01, -0.1, 0.35, 0.075, 0.5, "#e6e7df");
    legs.push(leg);
  }
  const racketColor = palette.racket[appearance.racket] || palette.racket[0];
  const racket = new T.Group();
  racket.position.set(0, -0.7, -0.15);
  racket.rotation.x = 0.8;
  arms[1].add(racket);
  const snack = new T.Group();
  snack.position.set(0, -0.81, -0.11);
  arms[1].add(snack);
  snack.visible = false;
  const handCard = softBox(
    arms[1],
    0,
    -0.82,
    -0.15,
    0.35,
    0.22,
    0.045,
    "#e68cbd",
  );
  handCard.visible = false;
  const packet = softBox(snack, 0, -0.06, 0, 0.29, 0.36, 0.12, "#edba6e");
  const bottle = cylinder(snack, 0, -0.02, 0, 0.112, 0.35, "#9dd2e5", 12);
  const cap = cylinder(snack, 0, 0.19, 0, 0.075, 0.075, "#e9edef", 12);
  const productLabel = new T.Mesh(
    new T.PlaneGeometry(0.27, 0.3),
    new T.MeshBasicMaterial({
      map: bitmap("./products/water.jpg"),
      side: T.DoubleSide,
      transparent: true,
    }),
  );
  productLabel.rotation.y = Math.PI;
  productLabel.position.set(0, -0.035, -0.123);
  snack.add(productLabel);
  const squishyToy = new T.Mesh(new T.SphereGeometry(0.26, 24, 16), new T.MeshStandardMaterial({ color: "#edb4cb", roughness: 0.42 }));
  squishyToy.position.set(0, -0.78, -0.16);
  arms[1].add(squishyToy);
  squishyToy.visible = false;
  let displayedProduct = -1;
  box(racket, 0, -0.28, 0, 0.09, 0.62, 0.09, racketColor);
  const hoop = new T.Mesh(
    new T.TorusGeometry(0.33, 0.045, 6, 20),
    material(racketColor),
  );
  hoop.position.y = -0.89;
  hoop.scale.y = 1.22;
  racket.add(hoop);
  for (let x = -0.2; x <= 0.21; x += 0.1)
    box(racket, x, -0.89, 0, 0.014, 0.58, 0.014, "#dedecb");
  for (let y = -1.12; y <= -0.65; y += 0.12)
    box(racket, 0, y, 0, 0.46, 0.014, 0.014, "#dedecb");
  const shadow = new T.Mesh(
    new T.CircleGeometry(0.56, 16),
    new T.MeshBasicMaterial({
      color: "#182c2c",
      transparent: true,
      opacity: 0.21,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);
  const texture = textTexture([name], {
    width: 256,
    height: 64,
    fontSize: 30,
    background: "#173c46",
  }).texture;
  const label = new T.Sprite(
    new T.SpriteMaterial({ map: texture, depthTest: true }),
  );
  label.scale.set(2.45, 0.61, 1);
  label.position.y = 3.15;
  group.add(label);
  label.visible = false;
  let lastX = 0,
    lastZ = 0,
    walk = 0;
  return {
    group,
    label,
    update(p, dt, now) {
      group.position.set(p.x, 0, p.z);
      if (p.resting) {
        limb.position.set(0, 1.18, 0);
        limb.rotation.set(Math.PI / 2, 0, 0);
        racket.visible = false;
        snack.visible = false;
        squishyToy.visible = false;
        handCard.visible = false;
        shadow.visible = false;
        label.position.y = 2;
        for (const part of [...arms, ...legs]) part.rotation.set(0, 0, 0);
        lastX = p.x;
        lastZ = p.z;
        return;
      }
      limb.rotation.set(0, -p.yaw, 0, "YXZ");
      racket.visible = p.inventory?.equipped !== false;
      snack.visible = false;
      squishyToy.visible = false;
      handCard.visible = false;
      mouth.scale.y = 0.04;
      arms[0].rotation.z = arms[1].rotation.z = 0;
      legs[0].rotation.z = legs[1].rotation.z = 0;
      shadow.visible = true;
      limb.position.set(0, (p.y || 0) - (p.sitting ? 1.05 : 0), 0);
      label.position.y = 3.15 + (p.y || 0);
      const speed = Math.hypot(p.x - lastX, p.z - lastZ) / Math.max(dt, 0.001);
      walk += Math.min(speed, 12) * dt * 1.8;
      const a = Math.min(speed / 4, 1) * 0.53;
      legs[0].rotation.x = Math.sin(walk) * a;
      legs[1].rotation.x = -Math.sin(walk) * a;
      arms[0].rotation.x = -Math.sin(walk) * a * 0.8;
      const elapsed = (now - (p.swing || 0)) / 420;
      const smashElapsed = (now - (p.smashSwing || 0)) / 540;
      arms[1].rotation.x =
        smashElapsed >= 0 && smashElapsed < 1
          ? 0.48 + Math.sin(smashElapsed * Math.PI) * 2.4
          : elapsed >= 0 && elapsed < 1
            ? 0.48 + Math.sin(elapsed * Math.PI) * 1.8
            : 0.48 + Math.sin(walk) * a * 0.42;
      if (p.cartwheel != null && !p.vehicle && !p.sitting && !p.hanging && !p.climbing) {
        const { roll, spread } = cartwheelPose(p.cartwheel);
        const pivot = 1.52;
        const side = pivot * Math.sin(roll);
        limb.rotation.z = roll;
        limb.position.x = side * Math.cos(p.yaw);
        limb.position.z = side * Math.sin(p.yaw);
        limb.position.y += pivot * (1 - Math.cos(roll));
        arms[0].rotation.x = arms[1].rotation.x = 0;
        arms[0].rotation.z = -Math.PI * 0.92 * spread;
        arms[1].rotation.z = Math.PI * 0.92 * spread;
        legs[0].rotation.x = legs[1].rotation.x = 0;
        legs[0].rotation.z = -0.63 * spread;
        legs[1].rotation.z = 0.63 * spread;
        racket.visible = false;
      } else if (p.hanging) {
        racket.visible = false;
        arms[0].rotation.x = arms[1].rotation.x = Math.PI * 0.93;
      } else if (p.vehicle) {
        racket.visible = false;
        if (p.vehicle === "skateboard") {
          const lift = skateboardTrickPose(p.skateTrick, p.skateTrickKind).riderLift;
          arms[0].rotation.x = arms[1].rotation.x = 0.35 + lift;
          arms[0].rotation.z = -0.48 - lift;
          arms[1].rotation.z = 0.48 + lift;
          legs[0].rotation.x = -lift * 0.8;
          legs[1].rotation.x = lift * 0.8;
        } else if (p.vehicle === "scooter") {
          arms[0].rotation.x = arms[1].rotation.x = p.passenger ? 0.9 : 1.2;
          legs[0].rotation.x = legs[1].rotation.x = 0;
        } else {
          arms[0].rotation.x = arms[1].rotation.x = p.passenger ? 0.9 : p.vehicle === "ship" ? 1.15 : 0.9;
          legs[0].rotation.x = legs[1].rotation.x = p.vehicle === "bicycle" || p.vehicle === "motorcycle" ? 0.55 : Math.PI / 2;
        }
      } else if (p.sitting) {
        legs[0].rotation.x = legs[1].rotation.x = Math.PI / 2;
        arms[0].rotation.x = arms[1].rotation.x = 0.7;
        racket.visible = false;
      } else if (p.climbing) {
        racket.visible = false;
        arms[0].rotation.x = 1.65 + Math.sin(walk) * 0.6;
        arms[1].rotation.x = 1.65 - Math.sin(walk) * 0.6;
        limb.rotation.x = 0.16;
      } else if (p.inventory?.slots[p.inventory.selected]?.kind === "squishy") {
        const toy = SQUISHY_PRODUCTS[p.inventory.slots[p.inventory.selected].product];
        if (toy) {
          racket.visible = false;
          squishyToy.visible = true;
          squishyToy.material.color.set(toy.color);
          const squeeze = Math.max(0, Math.min(1, ((p.squishUntil || 0) - now) / 750));
          const amount = Math.sin(squeeze * Math.PI);
          squishyToy.scale.set(1 + amount * 0.35, 1 - amount * 0.55, 1 + amount * 0.25);
          arms[1].rotation.x = 0.95 + amount * 0.4;
          arms[0].rotation.x = 0.3 + amount * 0.85;
        }
      } else if (p.carryingPet) {
        racket.visible = false;
        arms[0].rotation.x = 1.02;
        arms[1].rotation.x = 1.02;
      } else if ((p.petUntil || 0) > now) {
        racket.visible = false;
        arms[1].rotation.x = 0.8 + Math.sin((p.petUntil - now) * 0.009) * 0.35;
      } else if ((p.eatingUntil || 0) > now && (p.eatingStart || 0) <= now) {
        racket.visible = false;
        const product = FOOD_PRODUCTS[p.eatingProduct] ? p.eatingProduct : 0;
        const drink = isDrinkProduct(product);
        const fridgeDrink = product >= VENDING_PRODUCTS.length;
        const progress = T.MathUtils.clamp(
          (now - p.eatingStart) / Math.max(1, p.eatingUntil - p.eatingStart),
          0,
          1,
        );
        const lift = Math.sin(progress * Math.PI * (drink ? 2 : 3)) ** 2;
        if (displayedProduct !== product) {
          displayedProduct = product;
          productLabel.material.map = bitmap(
            vendingProductImage(FOOD_PRODUCTS[product], "food"),
          );
          productLabel.scale.set(fridgeDrink ? 0.7 : 1, fridgeDrink ? 1.65 : 1, 1);
          packet.material = material(
            [
              "#90b9d7",
              "#55bdd3",
              "#f4b14f",
              "#eab347",
              "#608c4d",
              "#e6a57a",
              "#c0d28a",
              "#db87ad",
              "#a18acb",
            ][product],
          );
          bottle.material = material(
            ["#afd6e5", "#42c2d9", "#efbc56"][product] || "#aad1db",
          );
        }
        snack.visible = true;
        packet.visible = !drink;
        bottle.visible = cap.visible = drink && !fridgeDrink;
        snack.rotation.x = -0.75 - lift * 0.35;
        arms[1].rotation.x = 1.03 + 1.23 * lift;
        arms[1].rotation.z = -0.34 - 0.24 * lift;
        arms[0].rotation.x = 0.12;
        mouth.scale.y =
          0.04 *
          (1 +
            (drink ? 0.2 : 0.9) * Math.abs(Math.sin(progress * Math.PI * 10)));
      } else if (p.inventory?.slots[p.inventory.selected]?.kind === "card") {
        racket.visible = false;
        handCard.visible = true;
        arms[1].rotation.x = 0.78;
      }
      lastX = p.x;
      lastZ = p.z;
    },
    remove() {
      scene.remove(group);
      texture.dispose();
    },
  };
}

const petSphere = new T.SphereGeometry(1, 32, 24);
function petOval(parent, x, y, z, w, h, d, mat) {
  const mesh = new T.Mesh(petSphere, mat);
  mesh.position.set(x, y, z);
  mesh.scale.set(w / 2, h / 2, d / 2);
  parent.add(mesh);
  return mesh;
}
const petProportions = {
  short: [0.95, 0.88, 1],
  persian: [1.07, 0.76, 0.98],
  siamese: [0.78, 1.08, 1.05],
  maine: [1.22, 1.16, 1.2],
  ragdoll: [1.12, 1.03, 1.12],
  bengal: [0.83, 1.05, 1.08],
  british: [1.1, 0.91, 0.94],
  fold: [1.02, 0.83, 0.93],
  floppy: [1.16, 1.27, 1.22],
  corgi: [1.03, 0.78, 1.05],
  shiba: [0.9, 1.07, 0.98],
  poodle: [0.92, 1.32, 0.98],
  labrador: [1.18, 1.22, 1.24],
  shepherd: [1.12, 1.32, 1.26],
  husky: [1.12, 1.18, 1.18],
  dachshund: [0.82, 0.68, 1.08],
};
export function createPet(scene, appearance, owner) {
  const breed = PET_BREEDS[appearance.petBreed || 0];
  if (!breed || breed.kind === "none") return null;
  const color = PET_COLORS[appearance.petColor || 0] || PET_COLORS[0],
    cat = breed.kind === "cat",
    small = cat || ["corgi", "dachshund"].includes(breed.shape),
    fluffy = ["persian", "maine", "ragdoll", "poodle", "husky"].includes(
      breed.shape,
    );
  const group = new T.Group();
  scene.add(group);
  group.scale.set(...petProportions[breed.shape]);
  group.position.set(owner.x + 1.2, 0, owner.z + 1.4);
  const fur =
      appearance.petColor === breed.color
        ? new T.MeshLambertMaterial({
            map: bitmap(`./pet-art/${breed.asset}-fur.jpg`, 2, 2),
            color: "#ffffff",
          })
        : texturedMaterial("fur", color, 1.5, 1.5),
    accent = ["siamese", "ragdoll", "shepherd", "husky"].includes(breed.shape)
      ? "#615047"
      : color;
  function orb(x, y, z, w, h, d, shade = color, coat = true) {
    const mesh = petOval(group, x, y, z, w, h, d, material(shade));
    if (coat)
      mesh.material =
        shade === color ? fur : texturedMaterial("fur", shade, 1, 1);
    return mesh;
  }
  const height =
      breed.shape === "dachshund"
        ? 0.43
        : breed.shape === "maine"
          ? 0.68
          : small
            ? 0.55
            : ["shepherd", "husky", "labrador"].includes(breed.shape)
              ? 0.86
              : 0.73,
    bodyLength =
      breed.shape === "dachshund"
        ? 1.4
        : breed.shape === "corgi"
          ? 1.18
          : breed.shape === "maine"
            ? 1.18
            : cat
              ? 0.91
              : 1.23;
  const bodyWidth = ["siamese", "bengal", "dachshund"].includes(breed.shape)
    ? 0.48
    : ["british", "persian", "fold"].includes(breed.shape)
      ? 0.74
      : cat
        ? 0.63
        : 0.73;
  orb(0, height, 0, bodyWidth, fluffy ? 0.78 : 0.59, bodyLength);
  orb(
    0,
    height + 0.015,
    -bodyLength * 0.27,
    bodyWidth * 0.94,
    0.62,
    bodyLength * 0.48,
  );
  orb(
    0,
    height - 0.015,
    bodyLength * 0.28,
    bodyWidth * 0.87,
    0.58,
    bodyLength * 0.48,
  );
  const neck = orb(
    0,
    height + 0.17,
    -bodyLength * 0.35,
    bodyWidth * 0.68,
    0.53,
    0.52,
  );
  neck.rotation.x = -0.42;
  const headY = height + (cat ? 0.28 : 0.39),
    headZ = -bodyLength * 0.45;
  const headWidth = ["british", "persian", "fold"].includes(breed.shape)
    ? 0.67
    : ["siamese", "bengal"].includes(breed.shape)
      ? 0.48
      : cat
        ? 0.55
        : 0.62;
  orb(
    0,
    headY,
    headZ,
    headWidth,
    fluffy ? 0.67 : 0.59,
    breed.shape === "persian" ? 0.46 : 0.58,
  );
  if (!cat)
    orb(
      0,
      headY - 0.08,
      headZ - 0.28,
      0.4,
      0.27,
      ["shepherd", "dachshund", "husky"].includes(breed.shape) ? 0.43 : 0.31,
      accent,
      false,
    );
  else
    orb(
      0,
      headY - 0.11,
      headZ - 0.22,
      0.34,
      0.25,
      breed.shape === "persian" ? 0.1 : 0.2,
      accent,
      false,
    );
  if (["ragdoll", "husky", "corgi", "maine"].includes(breed.shape))
    orb(0, height + 0.03, headZ + 0.03, bodyWidth * 0.75, 0.6, 0.32, "#eee5d6");
  if (breed.shape === "bengal")
    for (const side of [-1, 1])
      for (let j = 0; j < 6; j++)
        orb(
          side * (bodyWidth / 2 - 0.02),
          height + Math.sin(j * 3) * 0.18,
          -0.38 + j * 0.14,
          0.08,
          0.12,
          0.14,
          "#5d392c",
          false,
        );
  for (const side of [-1, 1]) {
    if (breed.shape === "fold")
      orb(side * 0.24, headY + 0.21, headZ - 0.02, 0.23, 0.145, 0.24, accent);
    else if (
      cat ||
      ["shiba", "corgi", "shepherd", "husky"].includes(breed.shape)
    ) {
      const ear = new T.Mesh(
        new T.ConeGeometry(
          cat ? 0.14 : 0.17,
          breed.shape === "maine" ? 0.39 : fluffy ? 0.31 : 0.28,
          24,
        ),
        fur,
      );
      ear.position.set(side * 0.19, headY + 0.32, headZ);
      ear.rotation.z = -side * 0.18;
      group.add(ear);
      const inner = new T.Mesh(
        new T.ConeGeometry(0.08, 0.17, 24),
        material("#e4ada8"),
      );
      inner.position.set(side * 0.19, headY + 0.35, headZ - 0.071);
      inner.rotation.z = -side * 0.18;
      group.add(inner);
    } else {
      const ear = orb(
        side * 0.3,
        headY - 0.02,
        headZ + 0.03,
        0.2,
        breed.shape === "dachshund" ? 0.62 : 0.5,
        0.25,
        accent,
      );
      ear.rotation.z = side * (breed.shape === "poodle" ? 0.18 : 0.38);
      ear.rotation.x = breed.shape === "dachshund" ? 0.27 : 0.12;
    }
    orb(
      side * 0.13,
      headY + 0.06,
      headZ - 0.265,
      0.085,
      0.09,
      0.05,
      ["siamese", "ragdoll", "husky"].includes(breed.shape)
        ? "#6fa8ca"
        : "#263438",
      false,
    );
    orb(
      side * 0.12,
      headY + 0.075,
      headZ - 0.29,
      0.025,
      0.025,
      0.015,
      "#fdfcf0",
      false,
    );
  }
  orb(
    0,
    headY - 0.075,
    headZ - (cat ? 0.34 : 0.45),
    0.12,
    0.085,
    0.08,
    "#413339",
    false,
  );
  if (cat) {
    for (const side of [-1, 1]) {
      orb(
        side * 0.085,
        headY - 0.13,
        headZ - (breed.shape === "persian" ? 0.23 : 0.29),
        0.19,
        0.14,
        0.13,
        accent,
      );
      const pupil = petOval(
        group,
        side * 0.13,
        headY + 0.06,
        headZ - 0.297,
        0.026,
        0.069,
        0.018,
        material("#172326"),
      );
      pupil.rotation.z = side * 0.15;
    }
  } else {
    orb(0, headY - 0.19, headZ - 0.29, 0.31, 0.12, 0.26, accent);
  }
  if (cat)
    for (const side of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const whisker = box(
          group,
          side * 0.18,
          headY - 0.13 + j * 0.035,
          headZ - 0.315,
          0.26,
          0.009,
          0.009,
          "#e6ddd3",
        );
        whisker.rotation.z = side * (j - 1) * 0.17;
      }
  const feet = [];
  for (const side of [-1, 1])
    for (const zSign of [-1, 1]) {
      const pivot = new T.Group();
      pivot.position.set(side * 0.21, height - 0.19, zSign * bodyLength * 0.32);
      group.add(pivot);
      const legLength = height - 0.12;
      const upper = petOval(
        pivot,
        0,
        -legLength * 0.26,
        zSign > 0 ? 0.035 : 0,
        zSign > 0 ? 0.28 : 0.2,
        legLength * 0.63,
        0.24,
        fur,
      );
      upper.rotation.x = zSign > 0 ? -0.28 : 0.1;
      const lower = petOval(
        pivot,
        0,
        -legLength * 0.68,
        zSign > 0 ? 0.035 : 0,
        0.145,
        legLength * 0.65,
        0.15,
        fur,
      );
      lower.rotation.x = zSign > 0 ? 0.33 : -0.1;
      petOval(
        pivot,
        0,
        -legLength * 0.95,
        -0.055,
        0.22,
        0.14,
        0.3,
        material(accent),
      );
      feet.push(pivot);
    }
  const tail = new T.Group();
  tail.position.set(0, height + 0.05, bodyLength * 0.45);
  group.add(tail);
  const tailLength =
    breed.shape === "corgi"
      ? 0.22
      : cat
        ? breed.shape === "maine"
          ? 1.02
          : 0.8
        : breed.shape === "shiba"
          ? 0.47
          : 0.67;
  const tailCurve = new T.CatmullRomCurve3([
    new T.Vector3(0, 0, 0),
    new T.Vector3(0, 0.13, tailLength * 0.28),
    new T.Vector3(0.04, cat ? 0.43 : 0.24, tailLength * 0.63),
    new T.Vector3(0.08, cat ? 0.64 : 0.36, tailLength * 0.74),
    new T.Vector3(0.14, cat ? 0.72 : 0.41, tailLength * 0.68),
  ]);
  const tailShape = new T.Mesh(
    new T.TubeGeometry(tailCurve, 24, fluffy ? 0.085 : 0.047, 12, false),
    fur,
  );
  tail.add(tailShape);
  if (fluffy)
    for (const side of [-1, 1])
      orb(side * 0.23, headY - 0.15, headZ + 0.03, 0.27, 0.35, 0.35, color);
  let walk = 0;
  return {
    group,
    call(p) {
      group.position.set(
        p.x + Math.cos(p.yaw) * 0.85,
        0,
        p.z + Math.sin(p.yaw) * 0.85,
      );
    },
    update(p, dt, visible) {
      group.visible = visible;
      if (!visible) return;
      if (p.petSleeping && DORMS[p.dorm]) {
        const bed = petBedPosition(DORMS[p.dorm]);
        group.position.set(bed.x, 0.37, bed.z);
        group.rotation.set(0, Math.PI / 2, Math.PI / 2);
        return;
      }
      if (p.carryingPet) {
        group.position.set(
          p.x + Math.sin(p.yaw) * 0.69,
          p.y + 1.22,
          p.z - Math.cos(p.yaw) * 0.69,
        );
        group.rotation.set(0, -p.yaw + Math.PI / 2, 0.08);
        for (const foot of feet) foot.rotation.x = 0.25;
        return;
      }
      group.rotation.z = 0;
      const near = (p.petUntil || 0) > Date.now();
      const targetX =
          p.x +
          (near
            ? Math.sin(p.yaw) * 0.7
            : Math.cos(p.yaw) * 1.2 - Math.sin(p.yaw) * 1.1),
        targetZ =
          p.z +
          (near
            ? -Math.cos(p.yaw) * 0.7
            : Math.sin(p.yaw) * 1.2 + Math.cos(p.yaw) * 1.1);
      const dx = targetX - group.position.x,
        dz = targetZ - group.position.z,
        distance = Math.hypot(dx, dz);
      let moved = 0;
      if (distance > 14) {
        group.position.set(targetX, 0, targetZ);
      } else if (distance > 0.22) {
        moved = Math.min(distance, 12 * dt);
        group.position.x += (dx / distance) * moved;
        group.position.z += (dz / distance) * moved;
        group.rotation.y = -Math.atan2(dx, -dz);
      }
      group.position.y = 0;
      walk += moved * 3;
      for (const [i, foot] of feet.entries())
        foot.rotation.x =
          Math.sin(walk + (i % 2 === 0 ? 0 : Math.PI)) *
          Math.min(1, moved * 15) *
          0.52;
      tail.rotation.y =
        Math.sin(performance.now() * 0.009) * (near ? 0.65 : 0.35);
    },
    remove() {
      scene.remove(group);
    },
  };
}

export function shuttleMesh(scene) {
  const g = new T.Group();
  scene.add(g);
  const tip = new T.Mesh(
    new T.SphereGeometry(0.14, 10, 8),
    material("#e7b97b"),
  );
  g.add(tip);
  const skirt = new T.Mesh(
    new T.ConeGeometry(0.27, 0.37, 12, 1, true),
    new T.MeshLambertMaterial({ color: "#ffffff", side: T.DoubleSide }),
  );
  skirt.rotation.x = Math.PI;
  skirt.position.y = 0.23;
  g.add(skirt);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const feather = box(
      g,
      Math.cos(a) * 0.19,
      0.25,
      Math.sin(a) * 0.19,
      0.035,
      0.37,
      0.035,
      "#eff4e6",
    );
    feather.rotation.z = Math.sin(a) * 0.45;
    feather.rotation.x = Math.cos(a) * 0.45;
  }
  return g;
}
