import { MENU_THEMES, VEHICLE_COLORS, normalizeMenuTheme, normalizeVehicleColor } from "./themes.js";
import { websocketUrl } from "./multiplayer.js";
import {
  EXTRA_RIDES,
  ZIP_CLIMB_TIME,
  ZIP_TOTAL_TIME,
  ridePose,
  SHARED_RIDE_CAPACITY,
  sharedRidePose,
  freeRideSeat,
  advanceSharedRide,
  CLIMBS,
  SLIDES,
  slidePosition,
  swingPosition,
  playgroundPlatformHeight,
} from "./playground.js";
import * as T from "three";
import {
  moveDirection,
  shortestAngle,
  turnToward,
  travelSpeed,
  vehicleSeatHeight,
  vehicleSeatPose,
  skateboardTrickPose,
  SKATE_TRICK_DURATION,
  CARTWHEEL_DURATION,
  CARTWHEEL_DISTANCE,
  seatedVehicle,
  acceptsPassenger,
  VEHICLE_KINDS,
} from "./controls.js";
import { createGameAudio } from "./audio.js";
import { createSlimeStudio } from "./slime.js";
import {
  COURSE_LENGTH,
  coursePosition,
  advanceCourse,
  isClimbing,
  courseInstruction,
} from "./obstacles.js";
import { LAP, lanePosition, advanceLane, createRaceNPCs, updateRaceNPCs, startRaceOnMovement } from "./race.js";
import {
  CAMPUS_BOUNDS,
  MAX_ENERGY,
  ENERGY_RECOVERY,
  ENERGY_RECOVERY_INTERVAL,
  PLAYGROUND,
  petBedPosition,
  COURTSIDE_SEATS,
  DORMS,
  constrainCampusMove,
  nearOwnBed,
  nearbyDormFridge,
  nearVending,
  vendingIndex,
  FOOD_PRODUCTS,
  FRIDGE_PRODUCTS,
  isDrinkProduct,
  VENDING,
  SQUISHY_PRODUCTS,
  vendingProducts,
  vendingProductImage,
  beginConsumption,
  DISPENSE_DELAY_MS,
  normalizeStamina,
  movementEnergy,
  spendEnergy,
  recharge,
  localDay,
} from "./campus.js";
import {
  buildWorld,
  createAvatar,
  createVehicle,
  createPet,
  palette,
  shuttleMesh,
} from "./world.js";
import { PET_BREEDS, PET_COLORS } from "./pets.js";
import {
  normalizeInventory,
  hasCard,
  freeSlot,
  buyItem,
  collectFridgeDrink,
  vendingPrice,
  refreshAllowance,
  DAILY_CARRYOVER_PERCENT,
  takeFood,
  discardSquishy,
  selectSlot,
  equipForMatch,
  dropCard,
  canPickUpCard,
  pickUpCard,
} from "./inventory.js";
import { actorObstacles, constrainSolidMove } from "./collision.js";
import {
  COURTS,
  HALF_WIDTH,
  HALF_LENGTH,
  createMatch,
  spawnOnCourt,
  swing,
  updateMatch,
  updateAI,
  prepareServe,
  sideOf,
  isQualified,
  QUALIFYING_WINS,
} from "./match.js";

const $ = (id) => document.getElementById(id);
const gameAudio = createGameAudio($("effectsToggle"), $("musicToggle"));
const slimeStudio = createSlimeStudio($("slimeCanvas"), $("slimeTitle"), $("slimeInstructions"), $("resetSlime"), gameAudio);
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const show = (id, value = true) => {
  $(id).hidden = !value;
  if (id === "menu")
    document.body.classList.toggle(
      "welcome-open",
      value && !$(id).classList.contains("in-game-menu"),
    );
};
const touchDevice = matchMedia("(pointer: coarse)").matches;
let noticeTimer;
function notice(message) {
  $("notice").textContent = message;
  if (!$("menu").hidden) {
    $("welcomeNotice").textContent = message;
    show("welcomeNotice");
  }
  $("notice").classList.add("visible");
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    $("notice").classList.remove("visible");
    show("welcomeNotice", false);
  }, 2600);
}
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
let appearance = load("shuttle.avatar", {
  name: "Player",
  skin: 1,
  hair: 0,
  shirt: 0,
  shoes: 0,
  racket: 0,
});
appearance.carColor = normalizeVehicleColor(appearance.carColor);
let menuTheme = normalizeMenuTheme(load("shuttle.menuTheme", "pink"));
document.documentElement.style.setProperty("--theme-hue-shift", MENU_THEMES[menuTheme].shift + "deg");
let wins = Math.max(0, Number(load("shuttle.wins", 0)) || 0);
let credited = new Set(load("shuttle.credited", []));
let inventory = normalizeInventory(load("shuttle.inventory", null));
let renderedInventory = "";
function renderInventory() {
  const signature = JSON.stringify(inventory);
  if (signature === renderedInventory) return;
  renderedInventory = signature;
  const balance = `$${inventory.balance.toFixed(Number.isInteger(inventory.balance) ? 0 : 2)}`;
  $("walletBalance").textContent = balance;
  $("vendingBalance").textContent = `Balance ${balance} · $100 daily · ${DAILY_CARRYOVER_PERCENT}% carries over`;
  const bar = $("hotbar");
  bar.replaceChildren();
  for (const [index, item] of inventory.slots.entries()) {
    const slot = document.createElement("button");
    const product = item?.kind === "squishy" ? SQUISHY_PRODUCTS[item.product] : item?.kind === "food" ? FOOD_PRODUCTS[item.product] : null;
    slot.className = `inventory-slot${inventory.selected === index ? " selected" : ""}`;
    slot.setAttribute(
      "aria-label",
      `Slot ${index + 1}: ${product?.name || item?.kind || "empty"}`,
    );
    const number = document.createElement("small");
    number.textContent = index + 1;
    slot.append(number);
    if (product) {
      const image = document.createElement("img");
      image.src = vendingProductImage(product, item.kind);
      image.alt = product.name;
      slot.append(image);
    } else {
      const icon = document.createElement("span");
      icon.textContent =
        item?.kind === "racket" ? "🏸" : item?.kind === "card" ? "💳" : "";
      slot.append(icon);
    }
    slot.onclick = () => chooseInventorySlot(index);
    bar.append(slot);
  }
  const item = inventory.slots[inventory.selected];
  show("inventoryAction", Boolean(item));
  show("discardSquishy", item?.kind === "squishy");
  $("inventoryAction").textContent =
    item?.kind === "racket"
      ? inventory.equipped
        ? "Unequip"
        : "Equip"
      : item?.kind === "card"
        ? "Drop card"
        : item?.kind === "squishy" ? productAction(item) : isDrinkProduct(item?.product)
          ? "Drink"
          : "Eat";
}
function productAction(item) { return SQUISHY_PRODUCTS[item.product]?.slime ? "Play with slime" : "Squeeze"; }
function saveInventory() {
  save("shuttle.inventory", inventory);
  renderInventory();
}
let stamina = normalizeStamina(load("shuttle.stamina", null));
function renderStamina() {
  $("staminaDisplay").textContent =
    `${Math.ceil((stamina.remaining / MAX_ENERGY) * 100)}%`;
  $("staminaMeter").value = stamina.remaining;
  $("staminaMeter").max = MAX_ENERGY;
  $("staminaDisplay").parentElement.classList.toggle(
    "exhausted",
    stamina.remaining === 0,
  );
}
function saveStamina() {
  save("shuttle.stamina", stamina);
  renderStamina();
}
function checkStaminaDay() {
  if (stamina.day !== localDay()) {
    stamina = normalizeStamina(stamina);
    saveStamina();
    if (room) send("newDay", { day: stamina.day });
  }
}
function renderWins() {
  const qualified = isQualified(wins);
  show("finalsToggle", qualified);
  $("winCount").textContent =
    `${Math.min(wins, QUALIFYING_WINS)}/${QUALIFYING_WINS} wins`;
  $("winProgress").value = Math.min(wins, QUALIFYING_WINS);
  for (const id of ["competition", "soloFinals"]) {
    $(id).disabled = !qualified;
    $(id).lastElementChild.textContent = qualified ? "🏆" : "🔒";
  }
  $("finalsStatus").textContent = qualified
    ? "Qualified for competitions and finals!"
    : `${QUALIFYING_WINS - wins} more coach or friendly match ${wins === QUALIFYING_WINS - 1 ? "win" : "wins"} to qualify.`;
}
function credit(match, team) {
  if (
    match?.phase !== "finished" ||
    match.winner !== team ||
    credited.has(match.id)
  )
    return;
  credited.add(match.id);
  wins++;
  save("shuttle.wins", wins);
  save("shuttle.credited", [...credited].slice(-100));
  renderWins();
  notice(
    wins === QUALIFYING_WINS
      ? "Competitions and finals unlocked!"
      : `Match won! ${wins} career wins.`,
  );
}
renderWins();
renderStamina();
saveInventory();
$("playerName").value = appearance.name;

let renderer;
try {
  renderer = new T.WebGLRenderer({
    antialias: !touchDevice,
    powerPreference: "high-performance",
  });
} catch {
  show("unsupported");
  throw new Error("WebGL 2 unavailable");
}
renderer.setPixelRatio(Math.min(devicePixelRatio, touchDevice ? 1.2 : 1.65));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = T.SRGBColorSpace;
$("game").append(renderer.domElement);
const cameraFov = () =>
  clamp(
    (2 * Math.atan(Math.tan(THREE_ANGLE) / (innerWidth / innerHeight)) * 180) /
      Math.PI,
    56,
    96,
  );
const THREE_ANGLE = (35 * Math.PI) / 180;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(
    cameraFov(),
    innerWidth / innerHeight,
    0.15,
    240,
  ),
  world = buildWorld(scene);
const shuttle = shuttleMesh(scene);
shuttle.visible = false;
const player = {
  id: "local",
  avatar: appearance,
  team: 0,
  x: 0,
  y: 0,
  z: 22,
  yaw: 1.05,
  swing: 0,
  dorm: 0,
  resting: false,
  inventory,
};
world.updateDorms([player]);
let localAvatar = createAvatar(scene, appearance, appearance.name, 0);
localAvatar.label.visible = false;
let localPet = createPet(scene, appearance, player),
  petSignature = `${appearance.petBreed || 0}:${appearance.petColor || 0}`;
const coachKai = {
  id: "kai",
  avatar: {
    name: "Coach Kai",
    skin: 2,
    hair: 3,
    shirt: 3,
    shoes: 0,
    racket: 1,
  },
  x: 56,
  y: 0,
  z: 13,
  yaw: -0.6,
  swing: 0,
};
const coachMorgan = {
  id: "morgan",
  npc: true,
  avatar: {
    name: "Coach Margaret",
    skin: 1,
    hair: 2,
    shirt: 1,
    shoes: 1,
    racket: 2,
  },
  x: 34,
  y: 0,
  z: 12,
  yaw: 0,
  team: 1,
  swing: 0,
};
const kaiAvatar = createAvatar(scene, coachKai.avatar, coachKai.avatar.name),
  morganAvatar = createAvatar(
    scene,
    coachMorgan.avatar,
    coachMorgan.avatar.name,
  );
let bot = coachMorgan,
  botModel = morganAvatar,
  solo = null,
  level = "intermediate",
  room = null,
  clientId = null,
  socket = null,
  connected = false;
const remoteModels = new Map();
const raceNPCModels = new Map();
let cameraDistance = 8.4;
let running = false;
let idleSwing = null;
let jumpsUsed = 0;
let passengerOf = null, passengerVehicle = null, passengerExitPending = false, sharedRideExitPending = false, shipPending = false;
const soloRideStates = {};
let vehicleKind = null,
  vehicleModel = null;
let ride = null,
  swingAngle = 0,
  roundAngle = 0;
let soloExtras = [],
  coachArrival = null;
let lastRecovery = performance.now();
let exhausted = false;
let cameraYaw = 1.05,
  viewYaw = 1.05,
  pitch = 0,
  viewPitch = 0,
  verticalSpeed = 0,
  drag = null,
  joystick = { x: 0, z: 0 },
  keys = new Set(),
  race = null,
  lastSend = 0,
  lastScore = "";
const visualPlayer = { ...player };
let changingServe = false;
let pendingRaceStart = null;
let restSession = null;
let ignoreMouseUntil = 0;
const location = () =>
  player.z > 80
    ? "Dormitory village"
    : player.x < -9
      ? "Indoor stadium"
      : player.x > 9
        ? "Training grounds"
        : "Campus walkway";
const panels = [
  "menu",
  "room",
  "finalsPanel",
  "customize",
  "coach",
  "difficulty",
  "vending",
  "slimePanel",
  "fridgePanel",
  "petPanel",
  "vehiclePanel",
];
const panelOpen = () => panels.some((id) => !$(id).hidden);
function closePanels() {
  slimeStudio.close();
  panels.forEach((id) => show(id, false));
}
function openPanel(id) {
  closePanels();
  if (id === "menu") $("menu").classList.add("in-game-menu");
  show(id);
  $(id).scrollTop = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  keys.clear();
  running = false;
  joystick = { x: 0, z: 0 };
  if (typeof resetMobileTouches === "function") resetMobileTouches();
  $("stick").style.transform = "translate(-50%,-50%)";
}
function teleport(x, z, yaw = 0, smooth = false) {
  player.cartwheel = null;
  player.sitting = false;
  jumpsUsed = 0;
  player.hanging = false;
  player.onPlatform = false;
  ride = null;
  player.x = x;
  player.z = z;
  player.y = 0;
  player.yaw = yaw;
  verticalSpeed = 0;
  cameraYaw = yaw;
  changingServe = smooth;
  if (!smooth) {
    Object.assign(visualPlayer, player);
    viewYaw = yaw;
  }
}
function activeMatch() {
  return room?.match || solo;
}
function currentPlayers() {
  return solo
    ? [player, bot, ...soloExtras.map((entry) => entry.actor)]
    : room?.players || [];
}

function connect() {
  socket = new WebSocket(websocketUrl(window.location.href));
  socket.addEventListener("open", () => {
    connected = true;
  });
  socket.addEventListener("close", () => {
    connected = false;
    pendingPurchase = null;
    fridgePending = null;
    rollbackRaceStart();
    if (room) {
      if (race?.id) cancelRace();
      room = null;
      passengerOf = null; passengerVehicle = null; shipPending = false;
      if (ride?.shared) ride = null;
      player.sitting = false;
      player.dorm = 0;
      world.updateDorms([player]);
      clearRemote();
      show("scoreboard", false);
      notice("Disconnected from the room.");
    }
    setTimeout(connect, 1700);
  });
  socket.addEventListener("message", (event) => {
    const data = JSON.parse(event.data);
    if (data.type === "hello") clientId = data.id;
    if (data.type === "error") { shipPending = false; rollbackRaceStart(); notice(data.message); }
    if (data.type === "left") {
      rollbackRaceStart();
      if (race?.id) cancelRace();
      pendingPurchase = null;
      fridgePending = null;
      room = null;
      passengerOf = null; passengerVehicle = null; shipPending = false;
      if (ride?.shared) ride = null;
      player.sitting = false;
      player.dorm = 0;
      world.updateDorms([player]);
      clearRemote();
      closePanels();
      notice("Left the room");
    }
    if (data.type === "purchaseResult" && pendingPurchase) {
      const purchase = pendingPurchase;
      pendingPurchase = null;
      if (data.inventory) {
        inventory = normalizeInventory(data.inventory);
        player.inventory = inventory;
        saveInventory();
      }
      if (data.problem) notice(data.problem);
      else dispensePurchase(purchase.machineIndex, purchase.index, data.slot);
    }
    if (data.type === "fridgeResult" && fridgePending !== null) {
      const index = fridgePending;
      fridgePending = null;
      if (data.inventory) {
        inventory = normalizeInventory(data.inventory);
        player.inventory = inventory;
        saveInventory();
      }
      finishFridgeDrink(index, data.problem, data.slot);
    }
    if (data.type === "state") {
      const newRoom = !room || room.code !== data.code;
      const oldMatch = room?.match;
      const previousRace = room?.race;
      room = data;
      const self = data.players.find((p) => p.id === clientId);
      if (!self) return;
      if (!self.sharedRide) sharedRideExitPending = false;
      if (self.sharedRide && !sharedRideExitPending && !data.match) {
        if (!ride?.shared || ride.kind !== self.ride) { mountVehicle(null); ride = { kind: self.ride, place: PLAYGROUND[self.ride], shared: true, seat: self.rideSeat }; }
      } else if (ride?.shared && !self.sharedRide) { ride = null; player.sitting = false; }
      if (!self.passengerOf) passengerExitPending = false;
      if (self.passengerOf && !passengerExitPending) {
        mountVehicle(null); passengerOf = self.passengerOf; passengerVehicle = self.passengerVehicle;
      } else { if (passengerOf) player.sitting = false; passengerOf = null; passengerVehicle = null; }
      if (shipPending && data.shipDriver === clientId && self.vehicle === "ship") { shipPending = false; mountVehicle("ship"); teleport(self.x, self.z, self.yaw); }
      player.team = self.team;
      player.id = self.id;
      if (self.inventory) {
        inventory = normalizeInventory(self.inventory);
        player.inventory = inventory;
        saveInventory();
      }
      player.smashSwing = self.smashSwing || 0;
      if (data.match) {
        mountVehicle(null);
        player.carryingPet = false;
        player.eatingUntil = 0;
      }
      player.dorm = self.dorm ?? 0;
      world.updateDorms(data.players.filter((p) => !p.npc));
      if (
        newRoom ||
        (data.match?.id !== oldMatch?.id && data.match) ||
        (data.match && data.match.serviceSerial !== oldMatch?.serviceSerial)
      ) {
        const position = data.match?.servicePositions?.[clientId] || self;
        const nextServe = Boolean(
          oldMatch && data.match && oldMatch.id === data.match.id,
        );
        teleport(position.x, position.z, position.yaw, nextServe);
        if (data.match && data.match.id !== oldMatch?.id) {
          closePanels();
          notice(
            data.match.finals ? "Finals match started!" : "Match started!",
          );
        }
      }
      if (newRoom) {
        stopSolo();
        openPanel("room");
        notice(`Room ${data.code} created or joined`);
      }
      if (oldMatch && !data.match) {
        openPanel("room");
      }
      if (data.match?.phase === "finished") {
        credit(data.match, player.team);
        if (!oldMatch || oldMatch.phase !== "finished") openPanel("room");
      }
      if (
        Number.isFinite(self.stamina) &&
        self.stamina !== stamina.remaining &&
        !restSession
      ) {
        stamina.remaining = self.stamina;
        saveStamina();
      }
      if (data.race && data.race.id !== previousRace?.id) {
        if (data.race.lanes?.[clientId] !== undefined)
          beginRace(
            data.race.startsAt - Date.now(),
            data.race.id,
            data.race.lanes[clientId],
            data.race.kind,
          );
      }
      if (data.race?.motionStartedAt != null && race?.id === data.race.id && !race.motionConfirmed) {
        race.motionStartedAt = performance.now() - Math.max(0, Date.now() - data.race.motionStartedAt);
        race.motionConfirmed = true;
      }
      if (previousRace && !data.race) cancelRace();
      if (self.resting && !restSession) forcedRest();

      if (
        data.race &&
        race?.kind === "obstacle" &&
        !race.finished &&
        race.id === data.race.id
      ) {
        if (data.race.withdrawn.includes(clientId)) {
          race.finished = true;
          const start = coursePosition(race.lane, 0);
          teleport(start.x, start.z, start.yaw);
          $("raceProgress").textContent = "Disqualified";
          notice("You are out of this competition.");
        }
        const authoritative = data.race.progress?.[clientId] ?? 0;
        if (!race.finished && race.distance - authoritative > 2) {
          race.distance = authoritative;
          Object.assign(player, coursePosition(race.lane, authoritative));
        }
      }
      if (data.race) renderRaceResults(data.race.results);
      updateRoom();
      syncRemotes();
    }
  });
}
function send(type, fields = {}) {
  if (connected && socket.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify({ type, ...fields }));
  else notice("Multiplayer server is connecting. Try again shortly.");
}
connect();
function clearRemote() {
  for (const model of remoteModels.values()) {
    model.view.remove();
    model.pet?.remove();
    if (model.vehicleModel) scene.remove(model.vehicleModel);
  }
  remoteModels.clear();
}
function syncRemotes() {
  const others = room?.players.filter((p) => p.id !== clientId) || [];
  for (const [id, model] of remoteModels)
    if (!others.some((p) => p.id === id)) {
      model.view.remove();
      model.pet?.remove();
      if (model.vehicleModel) scene.remove(model.vehicleModel);
      remoteModels.delete(id);
    }
  for (const p of others) {
    const signature = JSON.stringify(p.avatar);
    let item = remoteModels.get(p.id);
    if (!item || item.signature !== signature) {
      if (item?.vehicleModel) scene.remove(item.vehicleModel);
      item?.view.remove();
      item?.pet?.remove();
      item = {
        signature,
        view: createAvatar(scene, p.avatar, p.avatar.name, p.team),
        pet: createPet(scene, p.avatar, p),
        position: { ...p },
      };
      remoteModels.set(p.id, item);
    }
    item.target = p;
  }
}
function updateRoom() {
  if (!room) return;
  $("codeDisplay").textContent = room.code;
  const isHost = room.host === clientId,
    self = room.players.find((p) => p.id === clientId);
  for (const team of [0, 1]) {
    const container = $(team === 0 ? "teamA" : "teamB");
    container.replaceChildren();
    const players = room.players.filter((p) => p.team === team);
    for (const p of players) {
      const row = document.createElement("div");
      row.className = "member";
      row.textContent = p.avatar.name + (p.id === clientId ? " (you)" : "");
      const status = document.createElement("small");
      status.textContent = p.id === room.host ? " ★" : p.ready ? " ✓" : "";
      row.append(status);
      if (p.npc && isHost && !room.match) {
        const remove = document.createElement("button");
        remove.className = "quiet";
        remove.textContent = "×";
        remove.setAttribute("aria-label", `Remove ${p.avatar.name}`);
        remove.onclick = () => send("removeNPC", { id: p.id });
        row.append(remove);
      }
      container.append(row);
    }
    for (let i = players.length; i < 2; i++) {
      const row = document.createElement("div");
      row.className = "empty-slot";
      row.textContent = "Open slot";
      container.append(row);
    }
  }
  $("ready").textContent = self?.ready ? "Cancel ready" : "Ready up";
  show("ready", false);
  show("startMatch", isHost && !room.match);
  show("startCompetition", isHost && !room.match);
  show("startFinals", isHost && !room.match);
  show("roomQualification", !room.match);
  show("endMatch", isHost && Boolean(room.match));
  const qualified = room.players.every((p) => p.npc || isQualified(p.wins));
  const rested = room.players.every((p) => p.npc || !p.resting);
  $("startCompetition").disabled = !qualified || !rested;
  $("startFinals").disabled = !qualified || !rested;
  $("startMatch").disabled =
    !rested || room.players.filter((p) => !p.npc).length < 2;
  $("roomQualification").textContent = !rested
    ? "Everyone needs stamina and must be awake to start a match."
    : qualified
      ? "All players qualified for competitions and finals."
      : "Everyone needs 10 coach or friendly match wins to enter competitions and finals.";
  document
    .querySelectorAll(".team-join")
    .forEach((button) => (button.hidden = Boolean(room.match)));
  document
    .querySelectorAll(".add-npc")
    .forEach(
      (button) =>
        (button.hidden =
          !isHost ||
          Boolean(room.match) ||
          room.players.filter((p) => p.team === Number(button.dataset.team))
            .length >= 2),
    );
  document
    .querySelectorAll(".add-npc")
    .forEach((button) => (button.disabled = !qualified));
}
function updateName() {
  appearance.name = $("playerName").value.trim().slice(0, 18) || "Player";
  save("shuttle.avatar", appearance);
  refreshAvatar();
}
function refreshAvatar() {
  localAvatar.remove();
  localAvatar = createAvatar(scene, appearance, appearance.name, player.team);
  localAvatar.label.visible = false;
  player.avatar = appearance;
  const signature = `${appearance.petBreed || 0}:${appearance.petColor || 0}`;
  if (signature !== petSignature) {
    localPet?.remove();
    localPet = createPet(scene, appearance, player);
    petSignature = signature;
    player.carryingPet = false;
  }
  if (!room) world.updateDorms([player]);
}
$("playerName").addEventListener("change", () => {
  updateName();
  if (room) send("avatar", { avatar: appearance });
});
function selectWelcomeMode(mode) {
  show("friendRoomControls");
  $("friendsMode").setAttribute("aria-pressed", String(mode === "friends"));
  $("mixedMode").setAttribute("aria-pressed", String(mode === "mixed"));
  $("modeInfo").textContent =
    mode === "mixed"
      ? "Invite friends and add NPCs in the competition lobby after qualifying."
      : "Host a room or join a friend's room.";
}
$("friendsMode").onclick = () => selectWelcomeMode("friends");
$("mixedMode").onclick = () => selectWelcomeMode("mixed");
$("host").onclick = () => {
  updateName();
  checkStaminaDay();
  send("host", {
    avatar: appearance,
    wins,
    stamina: stamina.remaining,
    day: stamina.day,
    inventory,
  });
};
$("join").onclick = () => {
  updateName();
  const code = $("roomCode").value.trim();
  if (code.length !== 6) return notice("Enter the six-character room code.");
  checkStaminaDay();
  send("join", {
    code,
    avatar: appearance,
    wins,
    stamina: stamina.remaining,
    day: stamina.day,
    inventory,
  });
};
$("copyCode").onclick = async () => {
  try {
    await navigator.clipboard.writeText(room.code);
    notice("Room code copied!");
  } catch {
    notice(`Share this code: ${room.code}`);
  }
};
$("ready").onclick = () => send("ready");
$("startMatch").onclick = () => send("start");
$("startCompetition").onclick = () => send("start", { competition: true });
$("startFinals").onclick = () =>
  send("start", { competition: true, finals: true });
$("endMatch").onclick = () => send("end");
$("leaveRoom").onclick = () => send("leave");
document
  .querySelectorAll(".team-join")
  .forEach(
    (b) => (b.onclick = () => send("team", { team: Number(b.dataset.team) })),
  );
document
  .querySelectorAll(".add-npc")
  .forEach(
    (b) => (b.onclick = () => send("addNPC", { team: Number(b.dataset.team) })),
  );
$("menuToggle").onclick = () =>
  panelOpen() ? closePanels() : openPanel(room ? "room" : "menu");
function renderThemeSwatches(id, palette, selected, onSelect) {
  const container = $(id);
  container.replaceChildren();
  for (const [key, item] of Object.entries(palette)) {
    const button = document.createElement("button");
    button.className = "theme-swatch";
    button.type = "button";
    button.setAttribute("aria-pressed", String(key === selected));
    const dot = document.createElement("span");
    dot.className = "theme-dot";
    dot.style.backgroundColor = item.color;
    dot.setAttribute("aria-hidden", "true");
    button.append(dot, document.createTextNode(item.label));
    button.onclick = () => {
      onSelect(key);
      for (const choice of container.children)
        choice.setAttribute("aria-pressed", String(choice === button));
    };
    container.append(button);
  }
}
function showThemeSettings(visible) {
  show("themeSettings", visible);
  $("themeToggle").setAttribute("aria-expanded", String(visible));
}
$("themeToggle").onclick = () => showThemeSettings($("themeSettings").hidden);
$("themeDone").onclick = () => showThemeSettings(false);
renderThemeSwatches("menuThemeSwatches", MENU_THEMES, menuTheme, (key) => {
  menuTheme = key;
  document.documentElement.style.setProperty("--theme-hue-shift", MENU_THEMES[key].shift + "deg");
  save("shuttle.menuTheme", key);
});
renderThemeSwatches("vehicleColorSwatches", VEHICLE_COLORS, appearance.carColor, (key) => {
  appearance.carColor = key;
  save("shuttle.avatar", appearance);
  vehicleModel?.userData.setColor(key);
  if (room) send("avatar", { avatar: appearance });
});
$("closeMenu").onclick = closePanels;
$("minimizeRoom").onclick = closePanels;
$("explore").onclick = () => {
  updateName();
  closePanels();
};
$("avatarToggle").onclick = () => {
  buildSwatches();
  openPanel("customize");
};
$("closeAvatar").onclick = closePanels;
$("saveAvatar").onclick = () => {
  save("shuttle.avatar", appearance);
  if (room) send("avatar", { avatar: appearance });
  closePanels();
  notice("Avatar saved");
};
function buildSwatches() {
  const root = $("swatches");
  root.replaceChildren();
  for (const [key, colors] of Object.entries(palette)) {
    const row = document.createElement("div");
    row.className = "swatch-row";
    const label = document.createElement("label");
    label.textContent = key[0].toUpperCase() + key.slice(1);
    row.append(label);
    const group = document.createElement("div");
    group.className = "swatch-group";
    colors.forEach((color, i) => {
      const button = document.createElement("button");
      button.className = "swatch" + (appearance[key] === i ? " selected" : "");
      button.style.background = color;
      button.title = `${label.textContent} ${i + 1}`;
      button.setAttribute("aria-label", button.title);
      button.onclick = () => {
        appearance[key] = i;
        refreshAvatar();
        buildSwatches();
      };
      group.append(button);
    });
    row.append(group);
    root.append(row);
  }
  const styleOptions = {
    hairStyle: ["Crop", "Spikes", "Long"],
    jerseyStyle: ["Stripe", "Sport", "Collar"],
    faceStyle: ["Smile", "Glasses", "Focused"],
  };
  for (const [key, options] of Object.entries(styleOptions)) {
    const row = document.createElement("div");
    row.className = "swatch-row";
    const label = document.createElement("label");
    label.textContent = {
      hairStyle: "Hairstyle",
      jerseyStyle: "Jersey",
      faceStyle: "Face",
    }[key];
    const group = document.createElement("div");
    group.className = "swatch-group";
    for (const [i, option] of options.entries()) {
      const button = document.createElement("button");
      button.className = "secondary style-option";
      button.textContent = option;
      button.setAttribute("aria-pressed", String((appearance[key] || 0) === i));
      button.onclick = () => {
        appearance[key] = i;
        refreshAvatar();
        buildSwatches();
      };
      group.append(button);
    }
    row.append(label, group);
    root.append(row);
  }
  const petRow = document.createElement("div");
  petRow.className = "swatch-row";
  petRow.id = "petCustomization";
  const heading = document.createElement("label");
  heading.htmlFor = "breedSelect";
  heading.textContent = "Your pet";
  petRow.append(heading);
  const select = document.createElement("select");
  select.id = "breedSelect";
  for (const kind of ["none", "cat", "dog"]) {
    const group = kind === "none" ? select : document.createElement("optgroup");
    if (kind !== "none") {
      group.label = kind === "cat" ? "Cats" : "Dogs";
      select.append(group);
    }
    PET_BREEDS.forEach((breed, index) => {
      if (breed.kind !== kind) return;
      const option = document.createElement("option");
      option.value = index;
      option.textContent = breed.name;
      group.append(option);
    });
  }
  select.value = appearance.petBreed || 0;
  select.onchange = () => {
    appearance.petBreed = Number(select.value);
    appearance.petColor = PET_BREEDS[appearance.petBreed]?.color ?? 0;
    refreshAvatar();
    buildSwatches();
  };
  petRow.append(select);
  if (appearance.petBreed) {
    const preview = document.createElement("img");
    preview.className = "breed-preview";
    preview.src = `./pet-art/${PET_BREEDS[appearance.petBreed].asset}.jpg`;
    preview.alt = PET_BREEDS[appearance.petBreed].name;
    petRow.append(preview);
    const colorLabel = document.createElement("label");
    colorLabel.textContent = "Coat color";
    petRow.append(colorLabel);
    const colors = document.createElement("div");
    colors.className = "swatch-group";
    PET_COLORS.forEach((color, index) => {
      const button = document.createElement("button");
      button.className = `swatch${(appearance.petColor || 0) === index ? " selected" : ""}`;
      button.style.background = color;
      button.setAttribute("aria-label", `Pet coat color ${index + 1}`);
      button.onclick = () => {
        appearance.petColor = index;
        refreshAvatar();
        buildSwatches();
      };
      colors.append(button);
    });
    petRow.append(colors);
  }
  root.append(petRow);
}

function openPet() {
  if (activeMatch() || restSession || (race && !race.finished))
    return notice("Visit your pet between matches and races.");
  if (!localPet) {
    buildSwatches();
    openPanel("customize");
    $("petCustomization").scrollIntoView({ block: "nearest" });
    return;
  }
  const breed = PET_BREEDS[appearance.petBreed];
  $("petPanelTitle").textContent = breed.name;
  $("petMessage").textContent = player.carryingPet
    ? "Your pet is in your arms."
    : "Your companion is happy to see you.";
  $("petSleep").textContent = player.petSleeping
    ? "Wake pet"
    : "Sleep in pet bed";
  $("petPickUp").textContent = player.carryingPet ? "Put down" : "Pick up";
  openPanel("petPanel");
}
function petAction(action) {
  if (!localPet || activeMatch() || restSession || (race && !race.finished))
    return;
  if (action === "sleep") {
    const bed = petBedPosition(DORMS[player.dorm]);
    if (Math.hypot(player.x - bed.x, player.z - bed.z) > 5)
      return notice("Go near your pet bed first.");
    player.petSleeping = !player.petSleeping;
    player.carryingPet = false;
    if (room)
      send("petAction", { action: player.petSleeping ? "sleep" : "wake" });
    notice(
      player.petSleeping
        ? "Your pet is sleeping in its bed."
        : "Your pet is awake.",
    );
  } else if (action === "call") {
    player.petSleeping = false;
    if (room) send("petAction", { action: "wake" });
    localPet.call(player);
    notice("Your pet came over!");
  } else if (action === "pet") {
    player.petUntil = Date.now() + 1600;
    localPet.call(player);
    if (room) send("petAction", { action: "pet" });
    notice("Your pet is happy ♥");
  } else {
    player.petSleeping = false;
    player.carryingPet = !player.carryingPet;
    if (!player.carryingPet) localPet.call(player);
    if (room)
      send("petAction", { action: player.carryingPet ? "carry" : "putDown" });
    notice(
      player.carryingPet ? "You picked up your pet." : "You put down your pet.",
    );
  }
  closePanels();
}
$("interactToggle").onclick = interact;
$("closePet").onclick = closePanels;
$("petStroke").onclick = () => petAction("pet");
$("petPickUp").onclick = () => petAction("carry");
$("petCall").onclick = () => petAction("call");
$("petSleep").onclick = () => petAction("sleep");

function leavePassenger() {
  if (!passengerOf) return false;
  passengerExitPending = true;
  passengerOf = null; passengerVehicle = null; player.sitting = false;
  if (room) send("passengerLeave");
  return true;
}
function mountVehicle(kind) {
  if (vehicleKind === kind) return;
  player.cartwheel = null;
  if (vehicleKind === "skateboard") { player.skateTrick = null; player.skateTrickKind = null; player.y = 0; verticalSpeed = 0; }
  if (vehicleModel) scene.remove(vehicleModel);
  vehicleKind = kind;
  vehicleModel = kind ? createVehicle(scene, kind, appearance.carColor) : null;
  player.vehicle = kind;
  if (kind) {
    notice(`Mounted ${kind}. Q to change or dismount.`);
    if (kind === "car" || kind === "motorcycle") gameAudio.engine();
  }
}
function vehicleMenu() {
  if (
    activeMatch() ||
    restSession ||
    ride ||
    (race && !race.finished) ||
    player.onPlatform
  )
    return notice("Choose transport while exploring.");
  for (const kind of VEHICLE_KINDS.filter(kind => kind !== "ship"))
    $("mount-" + kind).disabled = Boolean(passengerOf);
  openPanel("vehiclePanel");
}
for (const kind of VEHICLE_KINDS.filter((kind) => kind !== "ship"))
  $("mount-" + kind).onclick = () => {
    if (passengerOf) return;
    mountVehicle(kind);
    closePanels();
  };
$("dismountVehicle").onclick = () => {
  leavePassenger();
  mountVehicle(null);
  closePanels();
};
$("closeVehicle").onclick = closePanels;
function nearby(point, range = 3.5) {
  return Math.hypot(player.x - point.x, player.z - point.z) < range;
}
function startRide(kind, seat = null) {
  if (activeMatch() || restSession || (race && !race.finished) || ride)
    return false;
  const place = seat || PLAYGROUND[kind];
  const monkeyReach =
    kind === "monkey" &&
    Math.abs(player.x - place.x) < 2.8 &&
    player.z >= place.z - 3 &&
    player.z <= place.endZ + 2;
  if (
    !place ||
    (!monkeyReach && !nearby(place, SLIDES.includes(kind) ? 4 : 3.8))
  )
    return false;
  if (SLIDES.includes(kind) && Math.abs(player.y - place.height) > 1.2)
    return false;
  if (CLIMBS.includes(kind) && player.y > 1) return false;
  if (kind === "ship") {
    if (room) {
      if (room.shipDriver) { notice("The adventure ship is already being driven."); return true; }
      shipPending = true; send("shipMount"); return true;
    }
    if (vehicleKind === "ship") return false;
    mountVehicle("ship");
    teleport(place.x, place.z, Math.PI / 2);
    return true;
  }

  if (Object.hasOwn(SHARED_RIDE_CAPACITY, kind)) {
    if (room) {
      if (freeRideSeat(kind, room.players, player.x, player.z, room.rideStates?.[kind]) < 0) { notice("That ride is full."); return false; }
      send("rideJoin", { kind }); return true;
    }
    const state = soloRideStates[kind] ||= {};
    const seatIndex = freeRideSeat(kind, [], player.x, player.z, state);
    mountVehicle(null); ride = { kind, place, shared: true, seat: seatIndex };
    player.sitting = true; player.onPlatform = false;
    notice("Hold W to move · Space to exit"); return true;
  }
  ride = {
    kind,
    place,
    time: 0,
    amplitude: kind === "swing" ? Math.abs(swingAngle) : 0,
  };
  if (kind === "monkey") {
    ride.monkeyStart = clamp(player.z, place.z, place.endZ - 0.3);
    ride.time = player.y >= place.height - 2.8 ? 2 : 0;
  }
  mountVehicle(null);
  player.onPlatform = false;
  player.sitting =
    SLIDES.includes(kind) || ["swing", "carousel", "bench", ...EXTRA_RIDES.filter((name) => name !== "zipline")].includes(kind);
  player.hanging = false;
  if (kind === "swing") {
    ride.time = idleSwing?.phase || 0;
    idleSwing = null;
  }
  notice(
    SLIDES.includes(kind)
      ? "Sliding!"
      : kind === "bench"
        ? "Sitting · Space to stand"
        : CLIMBS.includes(kind)
          ? "Hold W to climb · S to descend"
          : kind === "monkey"
            ? "Hold W to climb and cross the monkey bars"
            : "Hold W to move · Space to exit",
  );
  return true;
}
function startSlide() {
  if (ride) return;
  for (const kind of SLIDES) if (startRide(kind)) return;
  if (SLIDES.some((kind) => nearby(PLAYGROUND[kind], 7)))
    notice("Climb a ladder or rope to the platform, then press E.");
}
function interactRide() {
  if (ride) {
    exitRide();
    return true;
  }
  const nearbyShared = Object.keys(SHARED_RIDE_CAPACITY).filter(kind => nearby(PLAYGROUND[kind], 3.8)).sort((a,b) => Math.hypot(player.x-PLAYGROUND[a].x,player.z-PLAYGROUND[a].z)-Math.hypot(player.x-PLAYGROUND[b].x,player.z-PLAYGROUND[b].z));
  for (const kind of nearbyShared) if (startRide(kind)) return true;
  for (const kind of ["monkey", ...CLIMBS, ...EXTRA_RIDES.filter(kind => !Object.hasOwn(SHARED_RIDE_CAPACITY,kind))])
    if (startRide(kind)) return true;
  const seat = COURTSIDE_SEATS.filter((point) => nearby(point, 2.6)).sort(
    (a, b) =>
      Math.hypot(a.x - player.x, a.z - player.z) -
      Math.hypot(b.x - player.x, b.z - player.z),
  )[0];
  return seat ? startRide("bench", seat) : false;
}
function exitRide() {
  if (!ride) return;
  const { place, kind, time, shared } = ride;
  ride = null;
  if (shared) {
    if (room) { sharedRideExitPending = true; send("rideLeave"); }
    player.sitting = false; teleport(place.x, place.z - (kind === "carousel" ? 4 : 3.5), player.yaw); return;
  }
  player.sitting = false;
  player.hanging = false;
  player.climbing = false;
  if (EXTRA_RIDES.includes(kind)) {
    world.updateExtraRide(null, 0);
    if (kind === "zipline") verticalSpeed = 0;
    else teleport(place.x, place.z - (kind === "boat" || kind === "ship" ? 4 : 2.5), player.yaw);
  } else if (CLIMBS.includes(kind) || kind === "monkey" || SLIDES.includes(kind)) {
    player.onPlatform = false;
    verticalSpeed = 0;
  } else if (kind === "bench" && place.lounge)
    teleport(place.x, place.z + 1.65, place.yaw);
  else
    teleport(
      place.x + (kind === "carousel" ? 3.7 : kind === "bench" ? 3 : 3.5),
      place.z,
      player.yaw,
    );
  if (kind === "swing") {
    idleSwing = {
      phase: time || 0,
      amplitude: Math.max(0.3, Math.abs(swingAngle) + 0.1),
    };
  }
  if (room) send("ride", { kind: null });
}
function updateRide(dt) {
  const { kind, place } = ride;
  const forward = keys.has("KeyW") || keys.has("ArrowUp") || joystick.z < -0.1;
  const backward =
    keys.has("KeyS") || keys.has("ArrowDown") || joystick.z > 0.1;
  const direction = Number(forward) - Number(backward);
  if (ride.shared) {
    const state = room ? room.rideStates?.[kind] || {} : advanceSharedRide(kind, soloRideStates[kind] ||= {}, forward, dt);
    Object.assign(player, sharedRidePose(kind, state, ride.seat), { sitting: true });
    cameraYaw = player.yaw; return;
  }
  if (SLIDES.includes(kind)) {
    ride.time += dt;
    const progress = Math.min(1, ride.time / (kind === "slide" ? 2.6 : 3.7));
    Object.assign(player, slidePosition(kind, progress), { sitting: true });
    if (progress === 1) {
      ride = null;
      player.sitting = false;
      verticalSpeed = 0;
    }
  } else if (CLIMBS.includes(kind)) {
    ride.time = clamp(ride.time + direction * dt * 2.1, 0, place.height);
    Object.assign(player, {
      x: place.x,
      z: place.z + 0.35,
      y: ride.time,
      yaw: 0,
      sitting: false,
      climbing: true,
    });
    if (ride.time >= place.height) {
      player.z = place.landingZ;
      player.onPlatform = true;
      player.climbing = false;
      player.y = place.height;
      ride = null;
      notice("On the platform. Walk to a slide and press E.");
    }
  } else if (kind === "monkey") {
    ride.time = clamp(
      ride.time + direction * dt * 2.5,
      0,
      place.endZ - ride.monkeyStart + 2,
    );
    const lift = Math.min(2, ride.time);
    Object.assign(player, {
      x: place.x,
      z: ride.monkeyStart + Math.max(0, ride.time - 2),
      y: ((place.height - 2.72) * lift) / 2,
      yaw: Math.PI,
      hanging: lift >= 1.9,
      climbing: lift < 1.9,
      sitting: false,
    });
    if (ride.time >= place.endZ - ride.monkeyStart + 2) {
      ride = null;
      player.hanging = false;
      player.climbing = false;
      notice("Monkey bars complete!");
    }
  } else if (kind === "swing") {
    ride.time += dt * 2;
    ride.amplitude = clamp(
      ride.amplitude + dt * (forward ? 0.65 : -0.18),
      0,
      0.76,
    );
    swingAngle = Math.sin(ride.time) * ride.amplitude;
    Object.assign(player, swingPosition(swingAngle), { sitting: true });
  } else if (EXTRA_RIDES.includes(kind)) {
    if (kind === "zipline" || forward) ride.time += dt;
    const pose = ridePose(kind, ride.time);
    Object.assign(player, pose, { sitting: kind !== "zipline", climbing: kind === "zipline" && ride.time < ZIP_CLIMB_TIME });
    world.updateExtraRide(kind, ride.time);
    if (kind === "zipline" && ride.time >= ZIP_TOTAL_TIME) {
      ride = null;
      player.hanging = false;
      player.climbing = false;
      verticalSpeed = 0;
      world.updateExtraRide(null, 0);
      notice("Zip line complete!");
    }
  } else if (kind === "carousel") {
    if (forward) roundAngle += dt * 2.0;
    Object.assign(player, {
      x: place.x + Math.sin(roundAngle) * 1.9,
      z: place.z + Math.cos(roundAngle) * 1.9,
      y: 0.625,
      yaw: Math.PI - roundAngle,
      sitting: true,
    });
  } else
    Object.assign(player, {
      x: place.x,
      z: place.z,
      y: place.height ?? 0.99,
      yaw: place.yaw || 0,
      sitting: true,
    });
  cameraYaw = player.yaw;
  world.updatePlayground(swingAngle, roundAngle);
}
function goTo(area) {
  leavePassenger();
  if (ride) exitRide();
  if ((race && !race.finished) || restSession)
    return notice("Finish your race or rest first.");
  if (activeMatch() && activeMatch().phase !== "finished")
    return notice("Finish or end the match first.");
  if (solo?.phase === "finished") stopSolo();
  if (room?.match) return notice("Ask the host to return to the lobby first.");
  closePanels();
  if (room) send("navigate", { area });
  teleport(
    area === "stadium" ? COURTS.stadium : COURTS.practice,
    area === "stadium" ? 16 : 17,
    0,
  );
}
$("goStadium").onclick = () => goTo("stadium");
$("goTraining").onclick = () => goTo("practice");
function goDorm() {
  if (ride) exitRide();
  if (
    (activeMatch() && activeMatch().phase !== "finished") ||
    (race && !race.finished)
  )
    return notice("Finish your match or race first.");
  if (room?.match) return notice("Ask the host to return to the lobby first.");
  if (solo) stopSolo();
  if (restSession) return;
  closePanels();
  const dorm = DORMS[player.dorm];
  if (room) send("navigate", { area: "dorm" });
  teleport(dorm.x, dorm.z - 13, Math.PI);
  notice(
    `This is your dorm ${dorm.index + 1}. Enter and press E near the bed.`,
  );
}
$("goDorm").onclick = $("dormToggle").onclick = goDorm;
function forcedRest() {
  cancelRace();
  if (solo) stopSolo();
  closePanels();
  const dorm = DORMS[player.dorm];
  teleport(dorm.bedX, dorm.bedZ - 1.4, Math.PI);
  player.resting = true;
  restSession = { until: performance.now() + 4000, dorm };
  show("restHud");
  notice("Resting in your own dorm.");
}
function useEnergy(amount) {
  if (room || restSession || vehicleKind || passengerOf || amount <= 0) return;
  spendEnergy(stamina, amount);
  if (stamina.remaining <= 0 && !exhausted) {
    exhausted = true;
    notice("Energy empty. Slow walking until energy recovers.");
  }
}
function beginRest() {
  leavePassenger();
  if (ride) exitRide();
  mountVehicle(null);
  if (restSession) {
    wakeUp(false);
    return;
  }
  if (
    (activeMatch() && activeMatch().phase !== "finished") ||
    (race && !race.finished)
  )
    return notice("Finish your match or race first.");
  if (room?.match) return notice("Ask the host to return to the lobby first.");
  if (!nearOwnBed(player.x, player.z, player.dorm))
    return notice(`Rest in the bed in your own dorm ${player.dorm + 1}.`);
  if (solo) stopSolo();
  closePanels();
  if (room) send("restStart");
  const dorm = DORMS[player.dorm];
  teleport(dorm.bedX, dorm.bedZ - 1.4, Math.PI);
  player.resting = true;
  restSession = { until: performance.now() + 4000, dorm };
  show("restHud");
  notice("Resting…");
}
function wakeUp(completed) {
  if (!restSession) return;
  const dorm = restSession.dorm;
  restSession = null;
  player.resting = false;
  visualPlayer.resting = false;
  show("restHud", false);
  teleport(dorm.bedX - 2.4, dorm.bedZ, Math.PI);
  if (completed) {
    recharge(stamina, MAX_ENERGY);
    saveStamina();
    notice(`Fully rested! 100% energy.`);
  } else {
    if (room) send("restCancel");
    notice("You got up before recharging.");
  }
}
$("restToggle").onclick = beginRest;
$("wake").onclick = () => wakeUp(false);
function updateRest(now) {
  if (!restSession) return;
  $("restTimer").textContent = Math.max(
    0,
    Math.ceil((restSession.until - now) / 1000),
  );
  if (now >= restSession.until) wakeUp(true);
}
let vendingBusy = false,
  pendingPurchase = null,
  fridgePending = null,
  lastVendingNear = -1;
function openVending() {
  if (activeMatch() || (race && !race.finished) || restSession)
    return notice("Finish your current activity first.");
  if (!nearVending(player.x, player.z))
    return notice("Find a vending machine near the courts or dorms.");
  const machine = VENDING[vendingIndex(player.x, player.z)];
  const catalog = vendingProducts(machine);
  $("vendingTitle").textContent = machine.kind === "squishy" ? "Squishy vending machine" : "Vending machine";
  $("vendingDescription").textContent = machine.kind === "squishy" ? "Squishies cost $7 and slimes cost $8. Select a slot and press E to play." : "Snacks and drinks cost $10 each. Every item restores 40% energy.";
  renderVendingCatalog(machine);
  $("vendingDisplay").textContent = "Select 1–" + catalog.length;
  $("vendingTray").textContent = "Pick up";
  openPanel("vending");
}
function useVending(index) {
  const machineIndex = vendingIndex(player.x, player.z);
  const machine = VENDING[machineIndex];
  const product = vendingProducts(machine)[index];
  if (vendingBusy || pendingPurchase || !product || !machine) return;
  if (!nearVending(player.x, player.z) || activeMatch() || restSession) return;
  if (!hasCard(inventory))
    return notice("Pick up your credit card before buying anything.");
  if (room) {
    if (!connected || socket.readyState !== WebSocket.OPEN) return notice("Multiplayer server is connecting. Try again shortly.");
    pendingPurchase = { machineIndex, index };
    send("buy", { product: index });
    return;
  }
  const storedSlot = freeSlot(inventory);
  const problem = buyItem(inventory, index, machine.kind);
  saveInventory();
  if (problem) return notice(problem);
  dispensePurchase(machineIndex, index, storedSlot);
}
function dispensePurchase(machineIndex, index, storedSlot) {
  const machine = VENDING[machineIndex];
  const product = vendingProducts(machine)[index];
  vendingBusy = true;
  $("vendingDisplay").textContent = `${index + 1} · ${product.name}`;
  $("vendingTray").textContent = "Dispensing…";
  world.dispense(machineIndex, index);
  gameAudio.vending();
  setTimeout(() => {
    vendingBusy = false;
    $("vendingTray").replaceChildren();
    const img = document.createElement("img");
    img.src = vendingProductImage(product, machine.kind);
    img.alt = product.name;
    $("vendingTray").append(img, document.createTextNode("Collected!"));
    $("vendingDisplay").textContent = `Stored in slot ${storedSlot + 1}`;
    notice(`${product.name} stored in your inventory for $${vendingPrice(machine.kind, index)}.`);
  }, DISPENSE_DELAY_MS);
}
$("vendingToggle").onclick = openVending;
$("closeVending").onclick = closePanels;
$("closeSlime").onclick = closePanels;
$("closeFridge").onclick = closePanels;
function openFridge() {
  if (activeMatch() || restSession || (race && !race.finished) || vehicleKind || ride || passengerOf || player.cartwheel != null) return false;
  const dorm = nearbyDormFridge(player.x, player.z);
  if (!dorm) return false;
  $("fridgeTitle").textContent = `Dorm ${dorm.index + 1} fridge`;
  $("fridgeStatus").textContent = "";
  openPanel("fridgePanel");
  return true;
}
function finishFridgeDrink(index, problem, slot) {
  const message = problem || `${FRIDGE_PRODUCTS[index].name} stored in slot ${slot + 1}.`;
  $("fridgeStatus").textContent = message;
  notice(message);
}
function takeFridgeDrink(index) {
  if (fridgePending !== null || !nearbyDormFridge(player.x, player.z) || activeMatch() || restSession || (race && !race.finished)) return;
  if (room) {
    if (!connected || socket.readyState !== WebSocket.OPEN) return notice("Multiplayer server is connecting. Try again shortly.");
    fridgePending = index;
    send("fridgeDrink", { product: index });
    return;
  }
  const slot = freeSlot(inventory);
  const problem = collectFridgeDrink(inventory, index);
  if (!problem) saveInventory();
  finishFridgeDrink(index, problem, slot);
}
for (const [index, product] of FRIDGE_PRODUCTS.entries()) {
  const button = document.createElement("button");
  button.className = "secondary fridge-choice";
  const image = document.createElement("img");
  image.src = vendingProductImage(product, "food");
  image.alt = product.name;
  const name = document.createElement("span");
  name.textContent = product.name;
  button.append(image, name);
  button.onclick = () => takeFridgeDrink(index);
  $("fridgeChoices").append(button);
}
function chooseInventorySlot(index) {
  selectSlot(inventory, index);
  saveInventory();
  if (room) send("selectSlot", { slot: index });
}
function consumeSelected() {
  if (activeMatch() || restSession || (race && !race.finished))
    return notice("Enjoy your food between activities.");
  if (player.eatingUntil > Date.now())
    return notice("Finish your snack or drink first.");
  const index = inventory.selected,
    product = takeFood(inventory, index);
  if (product === null) return;
  if (player.carryingPet) localPet?.call(player);
  beginConsumption(player, product);
  gameAudio.consume(product, player.eatingUntil);
  saveInventory();
  if (room) send("consume", { slot: index });
  else {
    recharge(stamina, 2);
    saveStamina();
  }
  notice(
    `${isDrinkProduct(product) ? "Drinking" : "Eating"} ${FOOD_PRODUCTS[product].name}…`,
  );
}
function placeCard() {
  if (activeMatch() || restSession || (race && !race.finished))
    return notice("Drop your card while exploring.");
  if (inventory.slots[inventory.selected]?.kind !== "card")
    return notice("Select the credit card first.");
  if (dropCard(inventory, player.x, player.z)) {
    saveInventory();
    if (room) send("dropCard");
    notice("Credit card placed on the ground.");
  }
}
function collectCard() {
  if (activeMatch() || restSession || (race && !race.finished)) return;
  if (!pickUpCard(inventory, player.x, player.z))
    return notice("Move close to the card and make room in your inventory.");
  saveInventory();
  if (room) send("pickupCard");
  notice("Credit card picked up.");
}
$("inventoryAction").onclick = () => {
  const item = inventory.slots[inventory.selected];
  if (item?.kind === "racket") chooseInventorySlot(0);
  else if (item?.kind === "card") placeCard();
  else if (item?.kind === "food") consumeSelected();
  else if (item?.kind === "squishy") squeezeSelected();
};
$("pickupCard").onclick = collectCard;
$("discardSquishy").onclick = () => {
  if (activeMatch() || restSession || !discardSquishy(inventory)) return;
  saveInventory();
  if (room) send("discardSquishy");
};
function renderVendingCatalog(machine) {
  $("vendingGrid").replaceChildren();
  $("vendingKeypad").replaceChildren();
  for (const [i, product] of vendingProducts(machine).entries()) {
  const card = document.createElement("div");
  card.className = "vending-product";
  const image = document.createElement("img");
  image.src = vendingProductImage(product, machine.kind);
  image.alt = product.name;
  const label = document.createElement("span");
  label.textContent = `${i + 1} · ${product.name} · $${vendingPrice(machine.kind, i)}`;
  card.append(image, label);
  $("vendingGrid").append(card);
  const key = document.createElement("button");
  key.className = "vending-key";
  key.textContent = i + 1;
  key.setAttribute("aria-label", `Buy ${product.name} for $${vendingPrice(machine.kind, i)}`);
  key.onclick = () => useVending(i);
  $("vendingKeypad").append(key);
  }
}
function squeezeSelected() {
  if (activeMatch() || restSession || (race && !race.finished) || vehicleKind || ride) return;
  const item = inventory.slots[inventory.selected];
  if (item?.kind !== "squishy") return;
  const product = SQUISHY_PRODUCTS[item.product];
  if (product?.slime) {
    openPanel("slimePanel");
    slimeStudio.open(product);
    return;
  }
  if ((player.squishUntil || 0) > Date.now()) return;
  player.squishUntil = Date.now() + 750;
  gameAudio.squish();
  if (room) send("squish");
}
function interact() {
  if (panelOpen()) return;
  if (player.cartwheel != null) return;
  if (vehicleKind === "skateboard") return startSkateTrick("kickflip");
  if (passengerVehicle === "skateboard") return notice("Use Q or Ride to dismount.");
  if (leavePassenger()) return;
  if (room && !vehicleKind && !ride && !activeMatch()) {
    const driver = room.players.find(p => p.id !== clientId && acceptsPassenger(p.vehicle) && nearby(p, 4) && !room.players.some(r => r.passengerOf === p.id));
    if (driver) { send("passengerJoin", { driver: driver.id }); return; }
  }
  if (activeMatch()) return doHit();
  if (openFridge()) return;
  if (vehicleKind === "ship") { mountVehicle(null); return; }
  if (inventory.slots[inventory.selected]?.kind === "food")
    return consumeSelected();
  if (inventory.slots[inventory.selected]?.kind === "squishy")
    return squeezeSelected();
  if (ride) return exitRide();
  for (const kind of SLIDES) if (startRide(kind)) return;
  if (interactRide()) return;
  if (canPickUpCard(inventory, player.x, player.z)) return collectCard();
  if (nearVending(player.x, player.z)) return openVending();
  if (nearOwnBed(player.x, player.z, player.dorm)) return beginRest();
  if (Math.hypot(player.x - coachKai.x, player.z - coachKai.z) < 7)
    return chat();
  if (Math.hypot(player.x - coachMorgan.x, player.z - coachMorgan.z) < 7)
    return practiceMenu();
  if (
    localPet &&
    Math.hypot(
      player.x - localPet.group.position.x,
      player.z - localPet.group.position.z,
    ) < 3.6
  )
    return openPet();
  if (inventory.slots[inventory.selected]?.kind === "card") return placeCard();
  if (inventory.equipped) return doHit();
}
document.addEventListener("keydown", (event) => {
  if (!$("vending").hidden && /^[1-9]$/.test(event.key) && !event.repeat) {
    event.preventDefault();
    useVending(Number(event.key) - 1);
  }
});
function chat() {
  if (restSession || (race && !race.finished))
    return notice("Finish your current activity first.");
  if (activeMatch() && activeMatch().phase !== "finished")
    return notice("Finish the rally or match before visiting the coach.");
  if (room) send("navigate", { area: "coach" });
  teleport(56, 16, 0);
  openPanel("coach");
}
$("coachToggle").onclick = chat;
$("closeCoach").onclick = closePanels;
function message(text, type) {
  const node = document.createElement("div");
  node.className = `message ${type}-message`;
  node.textContent = text;
  $("chatLog").append(node);
  $("chatLog").scrollTop = $("chatLog").scrollHeight;
}
function answer(question) {
  const q = question.toLowerCase();
  if (/cartwheel/.test(q))
    return touchDevice ? "Tap Cartwheel while exploring on foot." : "Press V while exploring on foot to do a cartwheel. During badminton, V is your smash.";
  if (/stamina|tired|rest|dorm|sleep|vending|snack|drink/.test(q))
    return `Running, jumping and playing use energy. Rest in your dorm or eat a snack to recover 40% energy.`;
  if (/smash|charged/.test(q))
    return "Land three successful racket hits to charge Smash. Then press V or tap Smash when the shuttle is in reach.";
  if (/hit|racket|shuttle|swing|smash|drop/.test(q))
    return touchDevice
      ? "Tap Hit when the shuttle is close enough. Aim across the net using your movement."
      : "Left-click when the shuttle is within racket reach. Move toward its landing spot and time your swing.";
  if (/jump|space/.test(q))
    return touchDevice
      ? "Tap Jump to leap for high shots."
      : "Press Spacebar to jump for high shots.";
  if (/sprint|run|shift|fast/.test(q))
    return touchDevice
      ? "Tap Fast for a brisk walk, and hold Sprint for top speed while moving the joystick."
      : "Press Caps Lock for a brisk walk, and hold Shift while moving with WASD to sprint quickly.";
  if (/move|walk|control|wasd|look/.test(q))
    return touchDevice
      ? "Move with the joystick. Drag the game view to look around. Jump and Hit are on the right."
      : "WASD moves your player, move the mouse to look, Space jumps, Shift toggles running, E interacts with objects, and left-click swings your racket.";
  if (/score|win|points|rule/.test(q))
    return "A game is played to 21 points. At 20-all, win by two; at 29-all, the next rally wins. Win two games to win the match.";
  if (/final|qualif/.test(q))
    return `Win ten full matches against Coach Margaret or in friendly matches against other players. You have ${wins} wins so far. Competitions and finals unlock at ten wins.`;
  if (/practice|play|opponent|coach|train/.test(q))
    return "Coach Margaret is our practice opponent. Select Practice and choose your difficulty. I can help explain the controls.";
  if (/serve/.test(q))
    return "Stand in the designated service court. Swing to serve diagonally across the net. The rally winner serves next.";
  if (/thank|hello|hi\b/.test(q))
    return "Happy to help! Ask about controls, scoring, serving, or practice matches.";
  return "Try asking about movement, jumping, sprinting, hitting, serving, scoring, or qualifying for the finals.";
}
$("coachForm").onsubmit = (event) => {
  event.preventDefault();
  const q = $("coachInput").value.trim();
  if (!q) return;
  message(q, "player");
  message(answer(q), "coach");
  $("coachInput").value = "";
};
function hasFriendsInRoom() {
  return Boolean(room?.players.some((p) => !p.npc && p.id !== clientId));
}
function practiceMenu() {
  if (hasFriendsInRoom()) {
    if (room.host !== clientId)
      return notice("The host can start Play together.");
    if (!room.match) send("start");
    return;
  }
  if (room?.match) return notice("You are in a multiplayer match.");
  openPanel("difficulty");
}
$("practice").onclick = practiceMenu;
$("practiceToggle").onclick = practiceMenu;
$("closeDifficulty").onclick = closePanels;
function stopSolo() {
  if (!solo) return;
  solo = null;
  coachArrival = null;
  for (const entry of soloExtras) entry.model.remove();
  soloExtras = [];
  if (botModel !== morganAvatar) botModel.remove();
  bot = coachMorgan;
  botModel = morganAvatar;
  coachMorgan.x = 34;
  coachMorgan.z = 12;
  coachMorgan.y = 0;
  coachMorgan.yaw = 0;
  show("stopPractice", false);
}
function startSolo(court, selection, finals = false) {
  leavePassenger();
  checkStaminaDay();
  if (ride) exitRide();
  mountVehicle(null);
  if (restSession) return notice("Wake up before starting a match.");
  if (court === "stadium" && !isQualified(wins))
    return notice("Win ten coach or friendly matches first.");
  if (room?.match && room.match.phase !== "finished") return notice("Finish your multiplayer match first.");
  if (room) {
    send("leave");
    room = null;
    clearRemote();
  }
  stopSolo();
  cancelRace();
  level = selection;
  const [target, gamesToWin] = $("practiceFormat").value.split("-").map(Number);
  solo = createMatch(court, { target, gamesToWin });
  solo.id = crypto.randomUUID?.() || `solo-${Date.now()}-${Math.random()}`;
  solo.finals = finals;
  solo.competition = court === "stadium";
  player.team = 0;
  equipForMatch(inventory);
  saveInventory();
  player.eatingUntil = 0;
  player.carryingPet = false;
  if (court === "stadium") {
    bot = {
      ...coachMorgan,
      id: "stadium-npc",
      avatar: {
        ...coachMorgan.avatar,
        name: finals ? "Finalist Riley" : "Riley (NPC)",
        shirt: 2,
      },
      team: 1,
    };
    botModel = createAvatar(scene, bot.avatar, bot.avatar.name, 1);
  } else {
    bot = coachMorgan;
    botModel = morganAvatar;
  }
  const coachStart = { x: bot.x, z: bot.z };
  if ($("practiceTeams").value === "2") {
    soloExtras = [0, 1].map((team) => {
      const actor = {
        ...coachMorgan,
        id: "practice-npc-" + team,
        team,
        avatar: {
          ...coachMorgan.avatar,
          name: team === 0 ? "Alex" : "Jordan",
          shirt: team === 0 ? 0 : 2,
        },
        serviceRight: undefined,
      };
      return {
        actor,
        model: createAvatar(scene, actor.avatar, actor.avatar.name, team),
      };
    });
  }
  player.serviceRight = undefined;
  bot.serviceRight = undefined;
  spawnOnCourt(player, court);
  spawnOnCourt(bot, court);
  prepareServe(solo, currentPlayers());
  if (court === "practice") {
    coachArrival = [bot, ...soloExtras.map((e) => e.actor)].map(
      (actor, index) => {
        const target = { x: actor.x, z: actor.z, yaw: actor.yaw };
        Object.assign(actor, {
          x: coachStart.x - index * 1.7,
          z: coachStart.z + index * 1.7,
        });
        const waypoints =
          target.z < 0 ? [{ x: 35, z: target.z }, target] : [target];
        return { actor, target, waypoints };
      },
    );
  }
  teleport(player.x, player.z, player.yaw);
  closePanels();
  show("stopPractice");
  notice(
    finals ? "Finals · Best of three" : `Match against ${bot.avatar.name}`,
  );
}
document
  .querySelectorAll(".difficulty")
  .forEach((b) => (b.onclick = () => startSolo("practice", b.dataset.level)));
$("competition").onclick = () => startSolo("stadium", "intermediate");
function openFinals() {
  if (!isQualified(wins)) return notice("Win ten qualifying matches first.");
  const match = activeMatch();
  if ((match && match.phase !== "finished") || (race && !race.finished) || restSession)
    return notice("Finish your current activity first.");
  if (!room) return startSolo("stadium", "advanced", true);
  const host = room.host === clientId;
  const qualified = room.players.every(p => p.npc || isQualified(p.wins));
  const rested = room.players.every(p => p.npc || !p.resting);
  $("finalsRoom").disabled = !host || !qualified || !rested;
  $("finalsRoomInfo").textContent = !host
    ? "The host can start room finals. You can also leave the room to play solo."
    : !qualified ? "Everyone needs ten wins for room finals. You can leave the room to play solo."
      : !rested ? "Wake all players before starting room finals." : "Play together in the stadium or leave the room to play solo.";
  openPanel("finalsPanel");
}
$("soloFinals").onclick = $("finalsToggle").onclick = openFinals;
$("closeFinals").onclick = closePanels;
$("finalsSolo").onclick = () => startSolo("stadium", "advanced", true);
$("finalsRoom").onclick = () => send("start", { competition: true, finals: true });
$("stopPractice").onclick = () => {
  stopSolo();
  notice("Returned to free roam");
};

function startSkateTrick(kind) {
  if (panelOpen() || player.skateTrick != null) return;
  player.skateTrick = 0;
  player.skateTrickKind = kind;
  verticalSpeed = 0;
  notice(kind === "kickflip" ? "Kickflip! Q to dismount." : "Ollie! Q to dismount.");
}
function canCartwheel() {
  return !panelOpen() && !activeMatch() && !(race && !race.finished) && !restSession && !ride && !vehicleKind && !passengerOf && !player.onPlatform && !player.sitting && !player.carryingPet && !(player.eatingUntil > Date.now()) && player.y < 0.05 && player.cartwheel == null;
}
function startCartwheel() {
  if (!canCartwheel()) return;
  player.cartwheel = 0;
  verticalSpeed = 0;
  player.y = 0;
  notice("Cartwheel!");
}
function doJump() {
  if (player.cartwheel != null) return;
  if (passengerVehicle === "skateboard") return notice("Use Q or Ride to dismount.");
  if (leavePassenger()) return;
  if (vehicleKind === "skateboard") {
    startSkateTrick("ollie");
    return;
  }
  if (ride) {
    exitRide();
    return;
  }
  if (vehicleKind) {
    mountVehicle(null);
    return;
  }
  if (
    panelOpen() ||
    restSession ||
    changingServe ||
    (race && !race.finished && race.kind !== "obstacle")
  )
    return;
  if (race?.kind === "obstacle" && !race.finished && isClimbing(race.distance))
    return;
  if (jumpsUsed >= 2) return;
  jumpsUsed++;
  verticalSpeed = 7.5;
  useEnergy(0.012);
}
let queuedServe = null;
function doHit(smash = false) {
  if (activeMatch()?.phase === "countdown") return notice("Get ready!");
  if (coachArrival) return notice("Coach Margaret is walking to the court.");
  smash = smash === true;
  if (panelOpen() || restSession) return;
  const serving = activeMatch();
  if (
    serving?.phase === "serve" &&
    serving.servingId === player.id &&
    (changingServe || serving.serveWait > 0)
  ) {
    queuedServe = { id: serving.id, serial: serving.serviceSerial };
    notice("Ready to serve...");
    return;
  }
  if (changingServe) return;
  if (!inventory.equipped) {
    if (!activeMatch() && inventory.slots[inventory.selected]?.kind === "food")
      consumeSelected();
    else if (activeMatch()) notice("Equip the badminton racket in slot 1.");
    return;
  }
  const match = activeMatch();
  if (smash && (!match || (match.hitCounts?.[player.id] || 0) < 3))
    return notice("Land three hits to charge your smash.");
  if (smash && match.phase !== "rally")
    return notice("Smash is available during a rally.");
  queuedServe = null;
  const serveAim = match
    ? shortestAngle(sideOf(match, player.team) === 1 ? 0 : Math.PI, viewYaw)
    : 0;
  player.swing = Date.now();
  useEnergy(smash ? 0.035 : 0.012);
  const aim = clamp(
    Math.sin(viewYaw) * 5 +
      joystick.x * 3 +
      (keys.has("KeyD") ? 2 : keys.has("KeyA") ? -2 : 0),
    -5,
    5,
  );
  let hit = false;
  if (solo)
    hit = swing(
      solo,
      player,
      currentPlayers(),
      player.x + aim,
      clamp(0.32 + viewPitch * 0.65, -0.12, 0.85),
      smash,
      serveAim,
    );
  if (room)
    send("hit", {
      aim,
      shot: clamp(0.32 + viewPitch * 0.65, -0.12, 0.85),
      smash,
      serveAim,
    });
  if (solo && !hit && match?.phase === "serve" && match.servingId === player.id)
    notice("Stand inside your service court and face the net.");
  if (solo && hit) notice(smash ? "Smash!" : "Nice hit!");
  else if (smash && solo) notice("Get within reach of the shuttle to smash.");
}
const movementKeys = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ShiftLeft",
  "ShiftRight",
  "KeyC",
  "Space",
  "Enter",
];
const keypadCodes = {
  2: "ArrowUp",
  8: "ArrowDown",
  4: "ArrowLeft",
  6: "ArrowRight",
  5: "Enter",
  0: "Space",
  7: "ShiftLeft",
  1: "KeyQ",
  3: "KeyR",
};
const controlCode = (event) =>
  keypadCodes[event.key] || event.code || event.key;
document.addEventListener("keydown", (event) => {
  if (event.target.matches("input,textarea")) return;
  const code = controlCode(event);
  if (code === "Escape") {
    closePanels();
    return;
  }
  if (panelOpen()) return;
  if (/^Digit[1-5]$/.test(event.code) && !event.repeat) {
    event.preventDefault();
    chooseInventorySlot(Number(event.code.at(-1)) - 1);
    return;
  }
  if (event.code === "KeyG" && !event.repeat) {
    placeCard();
    return;
  }
  if (movementKeys.includes(code) || code === "KeyR") {
    event.preventDefault();
    keys.add(code);
  }
  if (code === "Space" && !event.repeat) doJump();
  if (code === "KeyQ" && !event.repeat) vehicleMenu();
  if (["ShiftLeft", "ShiftRight"].includes(code) && !event.repeat) {
    running = !running;
    $("touchTurbo").classList.toggle("active", running);
  }
  if (code === "KeyE" && !event.repeat && !activeMatch()) interact();
  if (code === "Enter" && !event.repeat) interact();
  if (code === "KeyV" && !event.repeat) {
    if (activeMatch() && activeMatch().phase !== "finished") doHit(true);
    else startCartwheel();
  }
});
document.addEventListener("keyup", (event) => keys.delete(controlCode(event)));
window.addEventListener("blur", () => {
  keys.clear();
  running = false;
});
const canvas = renderer.domElement;
canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    cameraDistance = clamp(
      cameraDistance + Math.sign(event.deltaY) * 0.85,
      0,
      12,
    );
  },
  { passive: false },
);

let pinchDistance = 0,
  joyId = null,
  joyOrigin = null;
const lookTouches = new Map();
function resetMobileTouches() {
  joyId = null;
  joyOrigin = null;
  lookTouches.clear();
  pinchDistance = 0;
  joystick = { x: 0, z: 0 };
  $("joystick").classList.remove("floating-active");
  $("stick").style.transform = "translate(-50%,-50%)";
}
function startMobileTouch(event) {
  if (panelOpen()) return;
  event.preventDefault();
  canvas.setPointerCapture(event.pointerId);
  if (event.clientX < innerWidth * 0.52 && joyId === null) {
    joyId = event.pointerId;
    joyOrigin = { x: event.clientX, y: event.clientY };
    const joystickElement = $("joystick");
    joystickElement.style.left = event.clientX + "px";
    joystickElement.style.top = event.clientY + "px";
    joystickElement.classList.add("floating-active");
    joystick = { x: 0, z: 0 };
  } else {
    lookTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    pinchDistance = 0;
  }
}
function moveMobileTouch(event) {
  if (panelOpen()) return;
  if (event.pointerId === joyId && joyOrigin) {
    const dx = event.clientX - joyOrigin.x,
      dy = event.clientY - joyOrigin.y;
    const radius = 42,
      length = Math.hypot(dx, dy);
    const magnitude = clamp((length - 5) / (radius - 5), 0, 1);
    joystick = length
      ? { x: (dx / length) * magnitude, z: (dy / length) * magnitude }
      : { x: 0, z: 0 };
    $("stick").style.transform =
      `translate(calc(-50% + ${joystick.x * radius}px),calc(-50% + ${joystick.z * radius}px))`;
  } else if (lookTouches.has(event.pointerId)) {
    const previous = lookTouches.get(event.pointerId);
    lookTouches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (lookTouches.size >= 2) {
      const [first, second] = [...lookTouches.values()];
      const distance = Math.hypot(first.x - second.x, first.y - second.y);
      if (pinchDistance)
        cameraDistance = clamp(
          cameraDistance - (distance - pinchDistance) * 0.045,
          0,
          12,
        );
      pinchDistance = distance;
    } else {
      turnView((event.clientX - previous.x) * 0.0085);
      pitch = clamp(pitch + (event.clientY - previous.y) * 0.006, -0.85, 0.85);
    }
  }
}
function endMobileTouch(event) {
  if (event.pointerId === joyId) {
    joyId = null;
    joyOrigin = null;
    joystick = { x: 0, z: 0 };
    $("joystick").classList.remove("floating-active");
    $("stick").style.transform = "translate(-50%,-50%)";
  }
  lookTouches.delete(event.pointerId);
  pinchDistance = 0;
}
function turnView(delta) {
  if (restSession || (race && !race.finished)) return;
  cameraYaw += delta;
  const match = activeMatch();
  if (match) {
    const base = sideOf(match, player.team) === 1 ? 0 : Math.PI;
    cameraYaw = base + clamp(shortestAngle(base, cameraYaw), -0.3, 0.3);
  }
}
document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement === canvas)
    ignoreMouseUntil = performance.now() + 100;
  else keys.clear();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys.clear();
    running = false;
    joystick = { x: 0, z: 0 };
  }
});
canvas.addEventListener("contextmenu", (event) => event.preventDefault());
const fridgeRay = new T.Raycaster();
function clickFridge(event) {
  const dorm = nearbyDormFridge(player.x, player.z);
  if (!dorm || event.button !== 0) return false;
  const bounds = canvas.getBoundingClientRect();
  const point = document.pointerLockElement === canvas
    ? new T.Vector2(0, 0)
    : new T.Vector2((event.clientX - bounds.left) / bounds.width * 2 - 1, -(event.clientY - bounds.top) / bounds.height * 2 + 1);
  fridgeRay.setFromCamera(point, camera);
  if (!fridgeRay.intersectObject(world.fridges[dorm.index], true).length) return false;
  return openFridge();
}
canvas.addEventListener("pointerdown", (event) => {
  if (panelOpen()) return;
  if (clickFridge(event)) { event.preventDefault(); return; }
  if (event.pointerType === "touch") {
    startMobileTouch(event);
    return;
  }
  if (event.pointerType === "mouse" && event.button === 0) {
    if (!ride && !vehicleKind && !passengerOf && (activeMatch() || inventory.equipped)) doHit();
    try {
      const request = canvas.requestPointerLock?.();
      request?.catch(() => {});
    } catch {}
  } else {
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  }
});
canvas.addEventListener("pointermove", (event) => {
  if (panelOpen()) return;
  if (event.pointerType === "touch") {
    moveMobileTouch(event);
    return;
  }
  if (document.pointerLockElement === canvas) {
    if (performance.now() < ignoreMouseUntil) return;
    turnView(clamp(event.movementX, -80, 80) * 0.0017);
    pitch = clamp(
      pitch + clamp(event.movementY, -65, 65) * 0.0013,
      -0.85,
      0.85,
    );
  } else if (drag?.id === event.pointerId) {
    turnView((event.clientX - drag.x) * 0.0035);
    pitch = clamp(pitch + (event.clientY - drag.y) * 0.0025, -0.85, 0.85);
    drag.x = event.clientX;
    drag.y = event.clientY;
  }
});
document.addEventListener("mousemove", (event) => {
  if (
    document.pointerLockElement === canvas &&
    event.target !== canvas &&
    !panelOpen()
  ) {
    if (performance.now() < ignoreMouseUntil) return;
    turnView(clamp(event.movementX, -80, 80) * 0.0017);
    pitch = clamp(
      pitch + clamp(event.movementY, -65, 65) * 0.0013,
      -0.85,
      0.85,
    );
  }
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(type, (event) => {
    if (event.pointerType === "touch") endMobileTouch(event);
    else drag = null;
  });
window.addEventListener("blur", resetMobileTouches);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetMobileTouches();
});
function bindTouchAction(id, action) {
  const button = $(id);
  button.onpointerdown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    action();
  };
  button.onclick = (event) => {
    if (event.detail === 0) action();
  };
}
bindTouchAction("touchJump", doJump);
bindTouchAction("touchHit", interact);
bindTouchAction("touchCartwheel", startCartwheel);
bindTouchAction("touchVehicle", vehicleMenu);
bindTouchAction("touchTurbo", () => {
  running = !running;
  $("touchTurbo").classList.toggle("active", running);
});
$("smashButton").onclick = () => doHit(true);

const marker = new T.Mesh(
  new T.CylinderGeometry(0.43, 0.43, 0.12, 24),
  new T.MeshBasicMaterial({
    color: "#ffce70",
    transparent: true,
    opacity: 0.75,
  }),
);
scene.add(marker);
marker.visible = false;
function startRace(kind = "track") {
  if (pendingRaceStart) return;
  leavePassenger();
  if (ride) exitRide();
  mountVehicle(null);
  if (race && !race.finished) return notice("Finish your current race first.");
  if (restSession) return notice("Wake up before starting a race.");
  if (activeMatch() && activeMatch().phase !== "finished")
    return notice("End the match to race.");
  if (room) {
    if (room.host !== clientId)
      return notice("Ask the room host to start a race.");
    if (room.players.some(p => p.resting)) return notice("All players must be awake before racing.");
    if (!connected || socket.readyState !== WebSocket.OPEN) return notice("Multiplayer server is connecting. Try again shortly.");
    const lane = room.players.filter(p => !p.npc).findIndex(p => p.id === clientId);
    if (lane < 0) return;
    pendingRaceStart = { x: player.x, z: player.z, yaw: player.yaw };
    const start = kind === "obstacle" ? coursePosition(lane, 0) : lanePosition(lane, 0);
    closePanels();
    teleport(start.x, start.z, start.yaw);
    updateCamera(0);
    send("raceStart", { kind });
    return;
  }
  beginRace(3000, null, 0, kind);
}
function rollbackRaceStart() {
  if (!pendingRaceStart) return;
  const origin = pendingRaceStart;
  pendingRaceStart = null;
  teleport(origin.x, origin.z, origin.yaw);
  updateCamera(0);
}
function beginRace(countdown, id = null, lane = 0, kind = "track") {
  pendingRaceStart = null;
  clearRaceNPCs();
  mountVehicle(null); passengerOf = null; passengerVehicle = null;
  closePanels();
  if (solo?.phase === "finished") stopSolo();
  const start =
    kind === "obstacle" ? coursePosition(lane, 0) : lanePosition(lane, 0);
  teleport(start.x, start.z, start.yaw);
  updateCamera(0);
  race = {
    id,
    lane,
    kind,
    angle: 0,
    distance: 0,
    jumpY: 0,
    npcs: id ? [] : createRaceNPCs(kind, lane),
    results: [],
    start: performance.now() + Math.max(0, countdown),
    waitForPlayer: !id || Boolean(room?.race?.npcs?.length),
    motionStartedAt: null,
  };
  $("raceTitle").textContent =
    kind === "obstacle" ? "Obstacle challenge" : "Track lap";
  show("raceHud");
  $("raceProgress").textContent = `Lane ${lane + 1} · Get ready!`;
  $("raceResults").replaceChildren();
  marker.visible = false;
}
function cancelRace() {
  clearRaceNPCs();
  player.climbing = false;
  if (race?.kind === "obstacle" && !race.finished) {
    const start = coursePosition(race.lane, 0);
    teleport(start.x, start.z, start.yaw);
  }
  race = null;
  show("raceHud", false);
  marker.visible = false;
}
function clearRaceNPCs() {
  for (const model of raceNPCModels.values()) model.remove();
  raceNPCModels.clear();
}
function renderRaceNPCs(dt) {
  const npcs = room?.race?.npcs || race?.npcs || [];
  const ids = new Set(npcs.map(npc => npc.id));
  for (const [id, model] of raceNPCModels) {
    if (ids.has(id)) continue;
    model.remove();
    raceNPCModels.delete(id);
  }
  for (const npc of npcs) {
    if (!raceNPCModels.has(npc.id)) raceNPCModels.set(npc.id, createAvatar(scene, npc.avatar, npc.name));
    raceNPCModels.get(npc.id).update(npc, dt, Date.now());
  }
}
$("serveAction").onclick = () => doHit();
$("raceToggle").onclick = () => startRace("track");
$("obstacleToggle").onclick = () => startRace("obstacle");
$("closeRestHud").onclick = () => $("wake").click();
$("closeRaceHud").onclick = () => race?.finished ? cancelRace() : $("cancelRace").click();
$("cancelRace").onclick = () => {
  if (room && room.host === clientId) send("raceCancel");
  else if (room && race?.id) send("raceWithdraw", { id: race.id });
  cancelRace();
};
function renderRaceResults(results) {
  const list = $("raceResults");
  list.replaceChildren();
  for (const [i, result] of results.entries()) {
    const row = document.createElement("div");
    row.textContent = `${i + 1}. ${result.name} · ${result.time.toFixed(2)}s`;
    list.append(row);
  }
}
function recordSoloRaceResult(elapsed) {
  if (race.id) return;
  race.results.push({ id: player.id, name: appearance.name, time: elapsed });
  race.results.sort((a, b) => a.time - b.time);
  renderRaceResults(race.results);
}
function updateRace(now, dt) {
  if (!race) return;
  const countdown = (now - race.start) / 1000;
  if (countdown < 0) {
    $("raceTime").textContent = Math.ceil(-countdown);
    return;
  }
  const start = race.waitForPlayer ? startRaceOnMovement(race, race.kind === "obstacle" ? race.distance : race.angle, now, race.start) : race.start;
  if (start == null) {
    $("raceTime").textContent = "0.00";
    $("raceProgress").textContent = `Lane ${race.lane + 1} · Move forward to start!`;
    return;
  }
  const elapsed = (now - start) / 1000;
  if (!race.id && updateRaceNPCs(race.kind, race.npcs, race.results, dt, elapsed)) renderRaceResults(race.results);
  if (race.finished) return;
  $("raceTime").textContent = elapsed.toFixed(2);
  if (!race.started) {
    race.started = true;
    marker.visible = race.kind !== "obstacle";
    notice(
      race.kind === "obstacle"
        ? "Go! Hold forward to climb ropes. Jump across the gaps."
        : "Go! Complete one lap.",
    );
  }
  if (race.kind === "obstacle") {
    marker.visible = false;
    $("raceProgress").textContent =
      `Lane ${race.lane + 1} · ${Math.floor((race.distance / COURSE_LENGTH) * 100)}% · ${courseInstruction(race.distance)}`;
    if (race.distance >= COURSE_LENGTH) {
      const best = Math.min(load("shuttle.bestParkour.198", elapsed), elapsed);
      save("shuttle.bestParkour.198", best);
      if (room && race.id) {
        send("move", {
          x: player.x,
          y: player.y,
          z: player.z,
          yaw: player.yaw,
          raceId: race.id,
          raceDistance: race.distance,
          raceJump: race.jumpY,
        });
        send("race", { id: race.id, time: elapsed, distance: race.distance });
      }
      race.finished = true;
      recordSoloRaceResult(elapsed);
      $("raceProgress").textContent = `Finished · Best ${best.toFixed(2)}s`;
      notice(`Obstacle course complete! ${elapsed.toFixed(2)} seconds.`);
    }
    return;
  }
  const checkpoint = Math.min(8, Math.floor(race.angle / (Math.PI / 4)) + 1);
  const next = lanePosition(race.lane, (checkpoint * Math.PI) / 4);
  marker.position.set(next.x, 0.12, next.z);
  $("raceProgress").textContent =
    `Lane ${race.lane + 1} · ${Math.floor((race.angle / LAP) * 100)}%`;
  if (race.angle >= LAP) {
    const old = load("shuttle.bestLap", null);
    if (old === null || elapsed < old) save("shuttle.bestLap", elapsed);
    notice(`Lap complete! ${elapsed.toFixed(2)} seconds`);
    if (room && race.id)
      send("race", { id: race.id, time: elapsed, angle: race.angle });
    race.finished = true;
    recordSoloRaceResult(elapsed);
    marker.visible = false;
    $("raceProgress").textContent =
      `Finished · Best ${Math.min(old ?? elapsed, elapsed).toFixed(2)}s`;
  }
}

let lastEnergySave = 0;
function movement(dt) {
  if (stamina.remaining <= 0) exhausted = true;
  if (stamina.remaining >= ENERGY_RECOVERY) exhausted = false;
  if (restSession || pendingRaceStart) return;
  if (passengerOf && room) {
    const driver = room.players.find(p => p.id === passengerOf);
    if (driver) Object.assign(player, vehicleSeatPose(driver, 1), { sitting: seatedVehicle(driver.vehicle) });
    return;
  }
  if (ride) {
    const before = { x: player.x, y: player.y, z: player.z };
    updateRide(dt);
    if (player.climbing || player.hanging)
      useEnergy(
        movementEnergy(
          Math.hypot(
            player.x - before.x,
            player.y - before.y,
            player.z - before.z,
          ),
          dt,
        ) * 2,
      );
    return;
  }
  player.moving = false;
  const oldX = player.x,
    oldZ = player.z,
    oldY = player.y;
  const match = activeMatch();
  const courtYaw = match && (sideOf(match, player.team) === 1 ? 0 : Math.PI);
  if (player.cartwheel != null) {
    const progress = Math.min(1, player.cartwheel + dt / CARTWHEEL_DURATION);
    const distance = (progress - player.cartwheel) * CARTWHEEL_DISTANCE;
    player.x += Math.cos(player.yaw) * distance;
    player.z += Math.sin(player.yaw) * distance;
    player.moving = true;
    player.cartwheel = progress < 1 ? progress : null;
  } else if (
    !panelOpen() &&
    !changingServe &&
    match?.phase !== "countdown" &&
    !(race && performance.now() < race.start)
  ) {
    if (keys.has("KeyR")) turnView(dt * 1.5);
    const right =
      (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) -
      (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) +
      joystick.x;
    const forward =
      (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) -
      (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) -
      joystick.z;
    const speed = travelSpeed(running, exhausted, vehicleKind);
    if (race && !race.finished) {
      if (race.kind === "obstacle") {
        race.distance = advanceCourse(
          race.distance,
          Math.max(0, Math.min(1, forward)) * speed * dt,
          race.jumpY,
        );
        if (race.distance === -1) {
          const lane = race.lane;
          if (room && race.id) {
            send("raceWithdraw", { id: race.id, fallen: true });
            race.finished = true;
            $("raceProgress").textContent =
              "Disqualified · Fell from the course";
            const start = coursePosition(lane, 0);
            teleport(start.x, start.z, start.yaw);
            notice("Disqualified! You fell from the parkour course.");
          } else {
            beginRace(3000, null, lane, "obstacle");
            notice("You fell! Restarting the entire course.");
          }
          return;
        }
        Object.assign(player, coursePosition(race.lane, race.distance));
        cameraYaw = player.yaw;
        player.moving = forward > 0.05;
      } else {
        race.angle = advanceLane(
          race.lane,
          race.angle,
          Math.max(0, Math.min(1, forward)) * speed * dt,
        );
        const lane = lanePosition(race.lane, race.angle);
        player.x = lane.x;
        player.z = lane.z;
        player.yaw = turnToward(player.yaw, lane.yaw, dt, 5);
        cameraYaw = lane.yaw;
        player.moving = forward > 0.05;
      }
    } else {
      const direction = moveDirection(
        right,
        forward,
        match ? courtYaw : viewYaw,
      );
      if (Math.hypot(direction.x, direction.z) > 0.05) {
        player.moving = true;
        player.x += direction.x * speed * dt;
        player.z += direction.z * speed * dt;
        const targetYaw = match
          ? courtYaw
          : Math.atan2(direction.x, -direction.z);
        player.yaw = turnToward(player.yaw, targetYaw, dt, 8);
      }
    }
  }
  if (race?.kind === "obstacle" && !race.finished) {
    verticalSpeed -= 18 * dt;
    race.jumpY = Math.max(0, race.jumpY + verticalSpeed * dt);
    if (race.jumpY === 0) {
      verticalSpeed = 0;
      jumpsUsed = 0;
    }
    player.y = coursePosition(race.lane, race.distance).groundY + race.jumpY;
    player.climbing = isClimbing(race.distance) && player.moving;
    useEnergy(
      movementEnergy(
        Math.hypot(
          player.x - oldX,
          player.z - oldZ,
          player.climbing ? player.y - oldY : 0,
        ),
        dt,
      ) * (player.climbing ? 2.8 : 1),
    );
    return;
  }
  player.climbing = false;
  if (player.onPlatform && !match) {
    const height = playgroundPlatformHeight(player.x, player.z);
    if (height > 0) {
      verticalSpeed -= 18 * dt;
      player.y = Math.max(height, player.y + verticalSpeed * dt);
      if (player.y <= height) {
        verticalSpeed = 0;
        jumpsUsed = 0;
      }
      useEnergy(
        movementEnergy(Math.hypot(player.x - oldX, player.z - oldZ), dt),
      );
      return;
    }
    player.x = oldX;
    player.z = oldZ;
    return;
  }
  if (match) player.yaw = turnToward(player.yaw, courtYaw, dt, 8);
  if (vehicleKind === "skateboard" && player.skateTrick != null) {
    player.skateTrick += dt / SKATE_TRICK_DURATION;
    if (player.skateTrick >= 1) { player.skateTrick = null; player.skateTrickKind = null; }
    player.y = skateboardTrickPose(player.skateTrick, player.skateTrickKind).lift;
    verticalSpeed = 0;
  } else {
    verticalSpeed -= 18 * dt;
    player.y = Math.max(0, player.y + verticalSpeed * dt);
  }
  if (player.y === 0) {
    verticalSpeed = 0;
    jumpsUsed = 0;
  }
  if (match) {
    const cx = COURTS[match.court],
      sign = sideOf(match, player.team);
    player.x = clamp(player.x, cx - HALF_WIDTH - 1.5, cx + HALF_WIDTH + 1.5);
    player.z = clamp(
      player.z,
      sign === 1 ? 0.8 : -HALF_LENGTH - 1.4,
      sign === 1 ? HALF_LENGTH + 1.4 : -0.8,
    );
    const legal = constrainSolidMove(
      oldX,
      oldZ,
      player.x,
      player.z,
      actorObstacles(currentPlayers(), player.id),
    );
    player.x = legal.x;
    player.z = legal.z;
  } else {
    if (race && !race.finished) {
      useEnergy(
        movementEnergy(Math.hypot(player.x - oldX, player.z - oldZ), dt),
      );
      return;
    }
    const target = constrainCampusMove(
      oldX,
      oldZ,
      player.x,
      player.z,
      actorObstacles(
        [coachKai, coachMorgan, ...(room?.players || [])],
        player.id,
      ),
    );
    player.x = target.x;
    player.z = target.z;
  }
  useEnergy(movementEnergy(Math.hypot(player.x - oldX, player.z - oldZ), dt));
}
function updateCamera(dt) {
  if (restSession) {
    localAvatar.group.visible = true;
    const dorm = restSession.dorm;
    camera.position.set(dorm.bedX - 5.2, 5.3, dorm.bedZ - 2.7);
    camera.lookAt(dorm.bedX, 1.05, dorm.bedZ);
    return;
  }
  viewYaw = turnToward(viewYaw, cameraYaw, dt, 4.8);
  viewPitch += (pitch - viewPitch) * (1 - Math.exp(-dt * 13));
  const distance = cameraDistance;
  localAvatar.group.visible = distance > 0.5 || Boolean(restSession);
  if (distance <= 0.5) {
    camera.position.set(
      visualPlayer.x,
      visualPlayer.y + (visualPlayer.sitting ? 1.35 : 2.4),
      visualPlayer.z,
    );
    camera.lookAt(
      visualPlayer.x + Math.sin(viewYaw) * 10,
      visualPlayer.y + (visualPlayer.sitting ? 1.35 : 2.4) - viewPitch * 3,
      visualPlayer.z - Math.cos(viewYaw) * 10,
    );
    return;
  }
  camera.position.set(
    visualPlayer.x - Math.sin(viewYaw) * distance,
    visualPlayer.y +
      (visualPlayer.sitting ? 1.35 : 2.4) +
      ((1.5 + viewPitch * 4) * distance) / 8.4,
    visualPlayer.z + Math.cos(viewYaw) * distance,
  );
  camera.lookAt(
    visualPlayer.x + Math.sin(viewYaw) * 3,
    visualPlayer.y + 1.7 - viewPitch * 1.7,
    visualPlayer.z - Math.cos(viewYaw) * 3,
  );
}
function updateHud(match) {
  checkStaminaDay();
  if (!room && refreshAllowance(inventory)) saveInventory();
  $("location").textContent = location();
  $("touchTurbo").disabled = exhausted;
  $("touchHit").textContent = match && match.phase !== "finished" ? "Hit" : vehicleKind === "skateboard" ? "Flip" : "Inter";
  $("touchCartwheel").disabled = !canCartwheel();
  $("finalsToggle").disabled = Boolean((match && match.phase !== "finished") || (race && !race.finished) || restSession);
  $("mapDot").style.left =
    `${clamp(((player.x - CAMPUS_BOUNDS.minX) / (CAMPUS_BOUNDS.maxX - CAMPUS_BOUNDS.minX)) * 100, 3, 97)}%`;
  $("mapDot").style.top =
    `${clamp(((player.z - CAMPUS_BOUNDS.minZ) / (CAMPUS_BOUNDS.maxZ - CAMPUS_BOUNDS.minZ)) * 100, 3, 97)}%`;
  show(
    "restToggle",
    nearOwnBed(player.x, player.z, player.dorm) || Boolean(restSession),
  );
  $("restToggle").textContent = restSession ? "Wake up" : "Rest (E)";
  show("vendingToggle", nearVending(player.x, player.z) && !match);
  $("vendingToggle").textContent = VENDING[vendingIndex(player.x, player.z)]?.kind === "squishy" ? "🧸 Squishies" : "🥤 Vending";
  show("pickupCard", !match && canPickUpCard(inventory, player.x, player.z));
  show("interactToggle", !restSession);
  const nearbyVending = vendingIndex(player.x, player.z);
  if (nearbyVending < 0 && !$("vending").hidden) closePanels();
  if (!nearbyDormFridge(player.x, player.z) && !$("fridgePanel").hidden) closePanels();
  show("scoreboard", Boolean(match));
  show("smashButton", Boolean(match));
  const charge = match?.hitCounts?.[player.id] || 0;
  $("smashCharge").textContent = `${charge}/3`;
  $("smashButton").disabled = charge < 3 || match?.phase !== "rally";
  if (match) {
    $("matchFormat").textContent = match.practice
      ? `${match.gamesToWin === 1 ? "1 GAME" : "FIRST TO 2"} · ${match.target} PTS`
      : "BEST OF 3";
    $("scoreA").textContent = match.scores[0];
    $("scoreB").textContent = match.scores[1];
    $("gamesA").textContent = `${match.games[0]} games`;
    $("gamesB").textContent = `${match.games[1]} games`;
    $("phaseLabel").textContent =
      match.phase === "pause" && match.delay > 2
        ? `Interval · ${Math.ceil(match.delay)}s`
        : match.message;
    const score = JSON.stringify([match.scores, match.games, match.finals]);
    if (score !== lastScore) {
      world.updateScore(match);
      lastScore = score;
    }
  } else if (lastScore) {
    world.updateScore(null);
    lastScore = "";
  }
  let hint = touchDevice
    ? "Use the joystick to move"
    : "WASD to move · E to interact · Q for transport · V for cartwheel";
  show(
    "serveAction",
    Boolean(match?.phase === "serve" && match.servingId === player.id),
  );
  if (match?.phase === "serve")
    hint =
      match.servingId === player.id
        ? (touchDevice ? "Face the net · Tap Hit to serve" : "Face the net · Left-click to serve")
        : match.server === player.team
          ? "Your teammate is serving"
          : "Opponent to serve";
  else if (match?.phase === "rally")
    hint = touchDevice ? "Move to the shuttle · Tap Hit" : "Move to the shuttle · Left-click to hit";
  else if (nearOwnBed(player.x, player.z, player.dorm))
    hint = "Press E to rest in your bed";
  else if (nearbyDormFridge(player.x, player.z))
    hint = "Click or tap the fridge · E to open";
  else if (nearVending(player.x, player.z))
    hint = VENDING[vendingIndex(player.x, player.z)]?.kind === "squishy" ? "Press E to shop for squishies" : "Press E for a snack or drink · +40% energy";
  else if (Math.hypot(player.x - coachKai.x, player.z - coachKai.z) < 7)
    hint = "Talk to Coach Kai · E";
  else if (Math.hypot(player.x - coachMorgan.x, player.z - coachMorgan.z) < 7)
    hint = "Challenge Coach Margaret · E";
  if (!activeMatch() && !ride) {
    if (passengerVehicle === "skateboard") hint = "Skateboard passenger · Q or Ride to dismount";
    else if (vehicleKind === "skateboard") hint = "Space / Jump · Ollie · E / Flip · Kickflip · Q / Ride · Dismount";
    else if (passengerOf) hint = "Passenger · Space or E to exit";
    else if (room?.players.some(p => p.id !== clientId && acceptsPassenger(p.vehicle) && nearby(p, 4) && !room.players.some(r => r.passengerOf === p.id))) hint = "E · Ride as passenger";
    else if (
      SLIDES.some(
        (kind) =>
          nearby(PLAYGROUND[kind], 4) &&
          Math.abs(player.y - PLAYGROUND[kind].height) < 1.2,
      )
    )
      hint = "E · Slide";
    else if (
      CLIMBS.some((kind) => nearby(PLAYGROUND[kind], 3.8)) &&
      player.y < 1
    )
      hint = "E · Climb ladder or rope";
    else if (nearby(PLAYGROUND.monkey, 3.8)) hint = "E · Monkey bars";
    else if (EXTRA_RIDES.some((kind) => nearby(PLAYGROUND[kind], 3.8)))
      hint = "E · " + PLAYGROUND[EXTRA_RIDES.find((kind) => nearby(PLAYGROUND[kind], 3.8))].label;
    else if (
      nearby(PLAYGROUND.swing, 4) || nearby(PLAYGROUND.swingTwo, 4) ||
      nearby(PLAYGROUND.carousel, 4) ||
      COURTSIDE_SEATS.some((p) => nearby(p, 2.6))
    )
      hint = "E · Sit / ride";
  }
  if (ride)
    hint =
      ride.kind === "slide"
        ? "Sliding · Space to exit"
        : ride.kind === "bench"
          ? "Space to stand"
          : "W to move · Space to exit";
  $("hint").textContent = hint;
  show(
    "activityExit",
    Boolean(ride || activeMatch() || (race && !race.finished)),
  );
  $("practiceToggle").textContent = hasFriendsInRoom() ? "🏸 Play together" : "🏸 Practice";
  $("activityExit").onclick = () => {
    if (ride) exitRide();
    else if (activeMatch()) {
      if (room) {
        if (room.host === clientId) send("end");
        else send("leave");
      } else stopSolo();
    } else if (race) $("cancelRace").click();
  };
}
let previous = performance.now(),
  lastHud = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  movement(dt);
  if (idleSwing && !ride) {
    idleSwing.phase += 3.3 * dt;
    idleSwing.amplitude = Math.max(0, idleSwing.amplitude - dt * 0.16);
    swingAngle = Math.sin(idleSwing.phase) * idleSwing.amplitude;
    world.updatePlayground(swingAngle, roundAngle);
    if (idleSwing.amplitude === 0) idleSwing = null;
  }
  const readyServe = activeMatch();
  if (
    queuedServe &&
    readyServe?.id === queuedServe.id &&
    readyServe.serviceSerial === queuedServe.serial &&
    readyServe.phase === "serve" &&
    readyServe.serveWait <= 0 &&
    !changingServe
  )
    doHit();
  if (!room && now - lastRecovery >= ENERGY_RECOVERY_INTERVAL) {
    recharge(stamina, ENERGY_RECOVERY);
    lastRecovery = now;
    saveStamina();
  }
  if (!room && now - lastEnergySave > 1000) {
    saveStamina();
    lastEnergySave = now;
  }
  if (solo && coachArrival) {
    let arrived = true;
    for (const entry of coachArrival) {
      const { actor, target, waypoints } = entry;
      const next = waypoints[0] || target;
      const dx = next.x - actor.x,
        dz = next.z - actor.z,
        distance = Math.hypot(dx, dz);
      if (distance > 0.08) {
        arrived = false;
        const step = Math.min(distance, dt * 5);
        actor.x += (dx / distance) * step;
        actor.z += (dz / distance) * step;
        actor.yaw = Math.atan2(dx, -dz);
      } else {
        waypoints.shift();
        if (waypoints.length) arrived = false;
        else Object.assign(actor, target);
      }
    }
    if (arrived) {
      coachArrival = null;
      notice("Ready to play!");
    }
  } else if (solo) {
    const serial = solo.serviceSerial;
    updateMatch(solo, dt, currentPlayers());
    if (serial !== solo.serviceSerial)
      teleport(player.x, player.z, player.yaw, true);
    updateAI(solo, dt, currentPlayers(), level);

    credit(solo, player.team);
  }
  if (room && !shipPending && !pendingRaceStart && now - lastSend > 45) {
    send("move", {
      x: player.x,
      y: player.y,
      z: player.z,
      yaw: player.yaw,
      raceId: race?.id,
      raceAngle: race?.angle,
      raceDistance: race?.distance,
      raceJump: race?.jumpY,
      sitting: player.sitting,
      hanging: player.hanging,
      climbing: player.climbing,
      onPlatform: player.onPlatform,
      rideProgress: ride?.time,
      rideForward: keys.has("KeyW") || keys.has("ArrowUp") || joystick.z < -0.1,
      ride: ride?.kind,
      vehicle: vehicleKind,
      skateTrick: player.skateTrick,
      skateTrickKind: player.skateTrickKind,
      cartwheel: player.cartwheel,
      swingAngle,
      roundAngle,
    });
    lastSend = now;
  }
  if (changingServe) {
    const distance = Math.hypot(
      player.x - visualPlayer.x,
      player.z - visualPlayer.z,
    );
    const step = Math.min(distance, Math.max(8, distance * 5) * dt);
    if (distance > 0.025) {
      visualPlayer.x += ((player.x - visualPlayer.x) * step) / distance;
      visualPlayer.z += ((player.z - visualPlayer.z) * step) / distance;
    } else changingServe = false;
  }
  if (!changingServe) {
    visualPlayer.x = player.x;
    visualPlayer.z = player.z;
  }
  visualPlayer.y = player.y;
  visualPlayer.climbing = player.climbing;
  visualPlayer.yaw = player.yaw;
  visualPlayer.swing = player.swing;
  visualPlayer.smashSwing = player.smashSwing;
  visualPlayer.resting = player.resting;
  visualPlayer.carryingPet = player.carryingPet;
  visualPlayer.petSleeping = player.petSleeping;
  visualPlayer.sitting = player.sitting;
  visualPlayer.vehicle = passengerVehicle || vehicleKind;
  visualPlayer.skateTrick = player.skateTrick;
  visualPlayer.skateTrickKind = player.skateTrickKind;
  visualPlayer.cartwheel = player.cartwheel;
  visualPlayer.passenger = Boolean(passengerOf);
  if (passengerVehicle) { visualPlayer.y = player.y + vehicleSeatHeight(passengerVehicle, 1); visualPlayer.sitting = seatedVehicle(passengerVehicle); }
  if (vehicleModel) {
    vehicleModel.userData.moveTo(player);
    if (VEHICLE_KINDS.includes(vehicleKind)) Object.assign(visualPlayer, vehicleSeatPose({ ...player, vehicle: vehicleKind }, 0));
    visualPlayer.y =
      visualPlayer.y + vehicleSeatHeight(vehicleKind);
    visualPlayer.sitting = seatedVehicle(vehicleKind);
  }
  visualPlayer.hanging = player.hanging;
  visualPlayer.petUntil = player.petUntil;
  visualPlayer.squishUntil = player.squishUntil;
  visualPlayer.eatingUntil = player.eatingUntil;
  visualPlayer.eatingStart = player.eatingStart;
  visualPlayer.eatingProduct = player.eatingProduct;
  visualPlayer.inventory = inventory;
  world.showDockedShip(vehicleKind !== "ship" && !room?.shipDriver);
  if (!room) for (const [kind, state] of Object.entries(soloRideStates)) if (ride?.kind !== kind) advanceSharedRide(kind, state, false, dt);
  localAvatar.update(visualPlayer, dt, Date.now());
  localPet?.update(
    visualPlayer,
    dt,
    !activeMatch() && !(race && !race.finished),
  );
  kaiAvatar.update(coachKai, dt, Date.now());
  morganAvatar.update(coachMorgan, dt, Date.now());
  if (botModel !== morganAvatar) botModel.update(bot, dt, Date.now());
  for (const { actor, model } of soloExtras)
    model.update(actor, dt, Date.now());
  if (!ride && room) {
    const extraRider = room.players.find(p => EXTRA_RIDES.includes(p.ride) && !p.sharedRide);
    world.updateExtraRide(extraRider?.ride, extraRider?.rideProgress || 0);
  }
  world.updateSharedRides(room?.rideStates || soloRideStates);
  for (const remote of remoteModels.values()) {
    const { view, pet, target, position } = remote;
    if (remote.vehicleKind !== target.vehicle) {
      if (remote.vehicleModel) scene.remove(remote.vehicleModel);
      remote.vehicleKind = target.vehicle;
      remote.vehicleModel = target.vehicle
        ? createVehicle(scene, target.vehicle, target.avatar.carColor)
        : null;
    }
    const blend = (target.sharedRide || target.passengerOf || VEHICLE_KINDS.includes(target.vehicle) || EXTRA_RIDES.includes(target.ride)) ? 1 : Math.min(1, dt * 17);
    position.x += (target.x - position.x) * blend;
    position.z += (target.z - position.z) * blend;
    position.y = target.y;
    position.climbing = target.climbing;
    position.petSleeping = target.petSleeping;
    position.sitting = target.sitting;
    position.vehicle = target.passengerVehicle || target.vehicle;
    position.skateTrick = target.skateTrick;
    position.skateTrickKind = target.skateTrickKind;
    position.cartwheel = target.cartwheel;
    position.passenger = Boolean(target.passengerOf);
    if (target.passengerVehicle) {
      if (target.passengerOf === clientId && vehicleKind) Object.assign(position, vehicleSeatPose({ ...player, vehicle: vehicleKind }, 1));
      position.y += vehicleSeatHeight(target.passengerVehicle, 1); position.sitting = seatedVehicle(target.passengerVehicle);
    }
    position.hanging = target.hanging;
    position.dorm = target.dorm;
    position.yaw = target.passengerOf === clientId && vehicleKind ? player.yaw : target.yaw;
    position.swing = target.swing;
    position.smashSwing = target.smashSwing;
    position.resting = target.resting;
    position.carryingPet = target.carryingPet;
    position.petUntil = target.petUntil;
    position.squishUntil = target.squishUntil;
    position.eatingUntil = target.eatingUntil;
    position.eatingStart = target.eatingStart;
    position.eatingProduct = target.eatingProduct;
    position.inventory = target.inventory;
    if (remote.vehicleModel) {
      remote.vehicleModel.userData.moveTo(position);
      position.y += vehicleSeatHeight(target.vehicle);
      position.sitting = seatedVehicle(target.vehicle);
    }
    const display = VEHICLE_KINDS.includes(target.vehicle) ? { ...position, ...vehicleSeatPose({ ...position, vehicle: target.vehicle }, 0) } : position;
    view.update(display, dt, Date.now());
    pet?.update(position, dt, !room?.match && !room?.race);
  }
  const match = activeMatch(),
    s = match?.shuttle;
  gameAudio.observe(match, player.team, player.id);
  world.observeCrowd(match, player.team);
  world.updateCards(
    room
      ? room.players.map((p) => (p.id === player.id ? player : p))
      : [player],
  );
  shuttle.visible = Boolean(s && match.phase !== "finished");
  if (s) {
    shuttle.position.set(s.x, s.y, s.z);
    shuttle.rotation.x = s.lastTeam === 0 ? -0.5 : 0.5;
  }
  updateRace(now, dt);
  renderRaceNPCs(dt);
  updateRest(now);
  world.update(dt);
  updateCamera(dt);
  if (now - lastHud > 100) {
    if (!room) renderStamina();
    updateHud(match);
    lastHud = now;
  }
  renderer.render(scene, camera);
}
window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = cameraFov();
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
requestAnimationFrame(animate);
