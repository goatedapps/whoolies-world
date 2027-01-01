import {
  CLIMBS,
  SLIDES,
  slidePosition,
  swingPosition,
  EXTRA_RIDES,
  ZIP_TOTAL_TIME,
  ridePose,
  SHARED_RIDE_CAPACITY,
  sharedRidePose,
  freeRideSeat,
  advanceSharedRide,
  playgroundPlatformHeight,
} from "./public/playground.js";
import { normalizeVehicleColor } from "./public/themes.js";
import { VEHICLE_KINDS, vehicleSeatPose, skateboardTrickPose, seatedVehicle, acceptsPassenger } from "./public/controls.js";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { randomBytes } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import {
  COURSE_LENGTH,
  COURSE_LANES,
  coursePosition,
  advanceCourse,
  isClimbing,
} from "./public/obstacles.js";
import { LAP, lanePosition, createRaceNPCs, updateRaceNPCs, startRaceOnMovement } from "./public/race.js";
import { PET_BREEDS, PET_COLORS } from "./public/pets.js";
import {
  normalizeInventory,
  buyItem,
  collectFridgeDrink,
  freeSlot,
  refreshAllowance,
  takeFood,
  discardSquishy,
  selectSlot,
  equipForMatch,
  dropCard,
  pickUpCard,
} from "./public/inventory.js";
import { actorObstacles, constrainSolidMove } from "./public/collision.js";
import {
  MAX_ENERGY,
  ENERGY_RECOVERY,
  ENERGY_RECOVERY_INTERVAL,
  PLAYGROUND,
  COURTSIDE_SEATS,
  movementEnergy,
  DORMS,
  nearOwnBed,
  nearbyDormFridge,
  nearVending,
  vendingIndex,
  VENDING,
  constrainCampusMove,
  localDay,
  beginConsumption,
} from "./public/campus.js";
import {
  createMatch,
  spawnOnCourt,
  swing,
  updateMatch,
  updateAI,
  prepareServe,
  sideOf,
  HALF_WIDTH,
  HALF_LENGTH,
  COURTS,
  isQualified,
} from "./public/match.js";

const rooms = new Map();
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
};
const server = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (path === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ status: "ok" }));
    return;
  }
  const root = resolve(
    path.startsWith("/three/") ? "node_modules/three/build" : "public",
  );
  const file = resolve(
    root,
    "." +
      (path.startsWith("/three/")
        ? path.slice(6)
        : path === "/"
          ? "/index.html"
          : path),
  );
  if (
    file !== root &&
    !file.startsWith(root + (process.platform === "win32" ? "\\" : "/"))
  ) {
    res.writeHead(403).end();
    return;
  }
  try {
    const body = await readFile(file);
    res
      .writeHead(200, {
        "Content-Type": mime[extname(file)] || "application/octet-stream",
      })
      .end(body);
  } catch {
    if (!res.headersSent) res.writeHead(404);
    res.end("Not found");
  }
});
const wss = new WebSocketServer({ server, maxPayload: 8192 });
const send = (ws, data) => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
};
const roster = (room) => [...room.players.values()].map(({ ws, ...p }) => p);
function broadcast(room) {
  const data = {
    type: "state",
    code: room.code,
    host: room.host,
    players: roster(room),
    match: room.match,
    race: room.race || null,
    rideStates: room.rideStates || {},
    shipDriver: room.shipDriver || null,
  };
  for (const p of room.players.values()) if (p.ws) send(p.ws, data);
}
function settleMatch(room) {
  if (room.match?.phase !== "finished" || room.match.settled) return;
  room.match.settled = true;
  for (const p of room.players.values()) {
    if (p.team === room.match.winner) p.wins++;
  }
}
function drainEnergy(room, player, cost) {
  if (player.npc || player.resting || player.vehicle || player.passengerOf || cost <= 0) return;
  player.stamina = Math.max(0, player.stamina - cost);
}
function leave(ws) {
  const room = ws.room;
  if (!room) return;
  room.players.delete(ws.id);
  if (room.shipDriver === ws.id) room.shipDriver = null;
  ws.room = null;
  if (![...room.players.values()].some((p) => p.ws)) rooms.delete(room.code);
  else {
    if (room.host === ws.id)
      room.host = [...room.players.values()].find((p) => p.ws).id;
    if (room.match) {
      const counts = [0, 1].map(
        (team) => roster(room).filter((p) => p.team === team).length,
      );
      if (counts[0] !== counts[1]) room.match = null;
    }
    broadcast(room);
  }
}
function newCode() {
  let code;
  do {
    code = randomBytes(3).toString("hex").toUpperCase();
  } while (rooms.has(code));
  return code;
}
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const safeAvatar = (a) => ({
  name:
    String(a?.name || "Player")
      .trim()
      .slice(0, 18) || "Player",
  skin: Number.isInteger(a?.skin) ? clamp(a.skin, 0, 4) : 1,
  hair: Number.isInteger(a?.hair) ? clamp(a.hair, 0, 4) : 0,
  shirt: Number.isInteger(a?.shirt) ? clamp(a.shirt, 0, 5) : 0,
  shoes: Number.isInteger(a?.shoes) ? clamp(a.shoes, 0, 3) : 0,
  racket: Number.isInteger(a?.racket) ? clamp(a.racket, 0, 3) : 0,
  carColor: normalizeVehicleColor(a?.carColor),
  hairStyle: Number.isInteger(a?.hairStyle) ? clamp(a.hairStyle, 0, 2) : 0,
  jerseyStyle: Number.isInteger(a?.jerseyStyle)
    ? clamp(a.jerseyStyle, 0, 2)
    : 0,
  faceStyle: Number.isInteger(a?.faceStyle) ? clamp(a.faceStyle, 0, 2) : 0,
  petBreed: Number.isInteger(a?.petBreed)
    ? clamp(a.petBreed, 0, PET_BREEDS.length - 1)
    : 0,
  petColor: Number.isInteger(a?.petColor)
    ? clamp(a.petColor, 0, PET_COLORS.length - 1)
    : 0,
});
wss.on("connection", (ws) => {
  ws.id = randomBytes(8).toString("hex");
  send(ws, { type: "hello", id: ws.id });
  ws.on("message", (raw) => {
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    const error = (message) => send(ws, { type: "error", message });
    if (m.type === "host" || m.type === "join") {
      let room;
      if (m.type === "host") {
        const code = newCode();
        room = { code, host: ws.id, players: new Map(), match: null };
        rooms.set(code, room);
      } else {
        room = rooms.get(String(m.code).toUpperCase().trim());
        if (!room) return error("Room code not found.");
        if (room.players.size >= 4) return error("This room is full.");
        if (room.match) return error("This match is in progress.");
      }
      leave(ws);
      ws.room = room;
      const team =
        roster(room).filter((p) => p.team === 0).length <=
        roster(room).filter((p) => p.team === 1).length
          ? 0
          : 1;
      const usedDorms = new Set(
        roster(room)
          .filter((p) => !p.npc)
          .map((p) => p.dorm),
      );
      const dorm = DORMS.find((d) => !usedDorms.has(d.index)).index;
      room.players.set(ws.id, {
        ws,
        id: ws.id,
        avatar: safeAvatar(m.avatar),
        wins: Math.floor(clamp(Number(m.wins) || 0, 0, 9999)),
        inventory: normalizeInventory(m.inventory),
        stamina: clamp(
          Number.isFinite(m.stamina) ? m.stamina : MAX_ENERGY,
          0,
          MAX_ENERGY,
        ),
        day: typeof m.day === "string" ? m.day : localDay(),
        dorm,
        resting: false,
        team,
        ready: false,
        x: -4 + room.players.size * 2,
        y: 0,
        z: 15,
        yaw: 0,
        swing: 0,
      });
      const joined = room.players.get(ws.id);
      if (joined.stamina <= 0) drainEnergy(room, joined, 0.001);
      broadcast(room);
      return;
    }
    const room = ws.room,
      player = room?.players.get(ws.id);
    if (!player) return;
    if (m.type === "leave") {
      leave(ws);
      send(ws, { type: "left" });
    }
    if (m.type === "avatar") {
      player.avatar = safeAvatar(m.avatar);
      if (!player.avatar.petBreed) player.carryingPet = false;
    }
    if (
      m.type === "petAction" &&
      !room.match &&
      player.avatar.petBreed &&
      !player.resting
    ) {
      if (m.action === "carry") player.carryingPet = true;
      if (m.action === "putDown") player.carryingPet = false;
      if (m.action === "pet") player.petUntil = Date.now() + 1600;
      if (m.action === "sleep") {
        player.petSleeping = true;
        player.carryingPet = false;
      }
      if (["wake", "carry", "pet"].includes(m.action))
        player.petSleeping = false;
    }
    if (
      m.type === "newDay" &&
      typeof m.day === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(m.day) &&
      m.day !== player.day
    ) {
      player.day = m.day;
      player.stamina = MAX_ENERGY;
    }
    const racing =
      room.race &&
      room.race.lanes[player.id] !== undefined &&
      !room.race.withdrawn.includes(player.id) &&
      !room.race.results.some((p) => p.id === player.id);
    if (m.type === "rideJoin" && !room.match && !player.resting && !racing) {
      const kind = m.kind;
      if (!Object.hasOwn(SHARED_RIDE_CAPACITY, kind) || player.passengerOf || player.sharedRide) return;
      const place = PLAYGROUND[kind];
      if (Math.hypot(player.x - place.x, player.z - place.z) > 5) return error("Move closer to the ride.");
      room.rideStates ||= {};
      const state = room.rideStates[kind] ||= {};
      const seat = freeRideSeat(kind, [...room.players.values()], player.x, player.z, state);
      if (seat < 0) return error("All seats on this ride are occupied.");
      if (room.shipDriver === player.id) room.shipDriver = null;
      Object.assign(player, sharedRidePose(kind, state, seat), { ride: kind, rideSeat: seat, sharedRide: true, rideForward: false, sitting: true, vehicle: null, passengerOf: null, passengerVehicle: null });
    }
    if (m.type === "rideLeave") {
      player.sharedRide = false; player.ride = null; player.rideForward = false; player.sitting = false;
    }
    if (m.type === "shipMount" && !room.match && !player.resting && !racing && !player.passengerOf && !player.sharedRide) {
      if (room.shipDriver && room.shipDriver !== player.id) return error("The adventure ship is already being driven.");
      if (Math.hypot(player.x - PLAYGROUND.ship.x, player.z - PLAYGROUND.ship.z) > 5) return error("Move closer to the ship.");
      room.shipDriver = player.id;
      player.vehicle = "ship";
      Object.assign(player, { x: PLAYGROUND.ship.x, z: PLAYGROUND.ship.z, y: 0, yaw: Math.PI / 2 });
    }
    if (m.type === "passengerJoin" && !room.match && !player.resting && !racing && !player.vehicle && !player.sharedRide) {
      const driver = room.players.get(m.driver);
      if (!driver || !acceptsPassenger(driver.vehicle) || driver.id === player.id || Math.hypot(player.x - driver.x, player.z - driver.z) > 5) return error("Move closer to a vehicle with a free passenger seat.");
      if ([...room.players.values()].some(p => p.passengerOf === driver.id)) return error("That passenger seat is occupied.");
      player.passengerOf = driver.id; player.passengerVehicle = driver.vehicle; player.vehicle = null; player.ride = null; player.sharedRide = false; player.sitting = seatedVehicle(driver.vehicle);
      Object.assign(player, vehicleSeatPose(driver, 1));
    }
    if (m.type === "passengerLeave") { player.passengerOf = null; player.passengerVehicle = null; player.sitting = false; }
    if (m.type === "navigate" && !room.match && !player.resting && !racing) {
      const dorm = DORMS[player.dorm];
      const destinations = {
        stadium: { x: COURTS.stadium, z: 16, yaw: 0 },
        practice: { x: COURTS.practice, z: 17, yaw: 0 },
        coach: { x: 56, z: 16, yaw: 0 },
        dorm: { x: dorm.x, z: dorm.z - 13, yaw: Math.PI },
      };
      if (destinations[m.area])
        Object.assign(player, destinations[m.area], { y: 0 });
    }
    if (m.type === "buy") {
      if (room.match || player.resting || racing)
        return send(ws, { type: "purchaseResult", problem: "Finish your current activity first." });
      if (!nearVending(player.x, player.z))
        return send(ws, { type: "purchaseResult", problem: "Move closer to a vending machine first." });
      const machine = VENDING[vendingIndex(player.x, player.z)];
      const slot = freeSlot(player.inventory);
      const problem = buyItem(player.inventory, m.product, machine?.kind);
      send(ws, { type: "purchaseResult", problem, slot, inventory: player.inventory });
    }
    if (m.type === "fridgeDrink") {
      if (room.match || player.resting || racing || player.vehicle || player.passengerOf || player.ride)
        return send(ws, { type: "fridgeResult", problem: "Finish your current activity first." });
      if (!nearbyDormFridge(player.x, player.z))
        return send(ws, { type: "fridgeResult", problem: "Move closer to a dorm fridge first." });
      const slot = freeSlot(player.inventory);
      const problem = collectFridgeDrink(player.inventory, m.product);
      send(ws, { type: "fridgeResult", problem, slot, inventory: player.inventory });
    }
    if (m.type === "consume" && !room.match && !player.resting && !racing) {
      if (player.eatingUntil > Date.now())
        return error("Finish your snack or drink first.");
      const product = takeFood(player.inventory, m.slot);
      if (product === null)
        return error("Choose a food or drink from your inventory.");
      player.stamina = Math.min(MAX_ENERGY, player.stamina + 2);
      beginConsumption(player, product);
    }
    if (m.type === "squish" && !room.match && !player.resting && !racing) {
      if (player.inventory.slots[player.inventory.selected]?.kind === "squishy") player.squishUntil = Date.now() + 750;
    }
    if (m.type === "discardSquishy" && !room.match && !player.resting && !racing) discardSquishy(player.inventory);
    if (m.type === "selectSlot") selectSlot(player.inventory, m.slot);
    if (m.type === "dropCard" && !room.match && !player.resting && !racing) {
      if (!dropCard(player.inventory, player.x, player.z))
        return error("You do not have your credit card.");
    }
    if (m.type === "pickupCard" && !room.match && !player.resting && !racing) {
      if (!pickUpCard(player.inventory, player.x, player.z))
        return error(
          "Move closer to your card and make room in your inventory.",
        );
    }
    if (m.type === "restStart" && !room.match && !player.resting && !racing) {
      if (!nearOwnBed(player.x, player.z, player.dorm))
        return error("Rest in your own dorm bed.");
      const dorm = DORMS[player.dorm];
      Object.assign(player, {
        resting: true,
        restUntil: Date.now() + 4000,
        x: dorm.bedX,
        z: dorm.bedZ - 1.4,
        y: 0,
        yaw: Math.PI,
      });
    }
    if (m.type === "restCancel") {
      player.resting = false;
      player.restUntil = 0;
    }
    if (m.type === "team" && !room.match && [0, 1].includes(m.team)) {
      if (
        roster(room).filter((p) => p.id !== ws.id && p.team === m.team)
          .length >= 2
      )
        return error("That team already has two players.");
      player.team = m.team;
      player.ready = false;
    }
    if (m.type === "ready" && !room.match) player.ready = !player.ready;
    if (
      m.type === "addNPC" &&
      room.host === ws.id &&
      !room.match &&
      [0, 1].includes(m.team)
    ) {
      if (roster(room).some((p) => !p.npc && !isQualified(p.wins)))
        return error(
          "All players need ten wins before adding competition NPCs.",
        );
      if (roster(room).filter((p) => p.team === m.team).length >= 2)
        return error("That team already has two players.");
      const id = `npc-${randomBytes(3).toString("hex")}`;
      room.players.set(id, {
        id,
        npc: true,
        avatar: safeAvatar({
          name:
            ["Alex", "Jordan", "Sam", "Robin"][Math.floor(Math.random() * 4)] +
            " (NPC)",
          shirt: m.team === 0 ? 0 : 2,
        }),
        wins: 10,
        team: m.team,
        ready: true,
        x: 0,
        y: 0,
        z: 15,
        yaw: 0,
        swing: 0,
      });
    }
    if (
      m.type === "removeNPC" &&
      room.host === ws.id &&
      !room.match &&
      room.players.get(m.id)?.npc
    )
      room.players.delete(m.id);
    if (m.type === "start" && room.host === ws.id && (!room.match || room.match.phase === "finished")) {
      settleMatch(room);
      const players = roster(room);
      if (players.some((p) => !p.npc && p.resting))
        return error(
          "All players need stamina and must be awake before starting a match.",
        );
      const competition = Boolean(m.competition || m.finals);
      if (competition && players.some((p) => !p.npc && !isQualified(p.wins)))
        return error(
          "Every player needs ten match wins to enter competitions or finals.",
        );
      if (!competition) {
        for (const p of players) if (p.npc) room.players.delete(p.id);
        const humans = roster(room);
        if (humans.length < 2)
          return error("Invite at least one friend first.");
        const counts = [0, 1].map(
          (team) => humans.filter((p) => p.team === team).length,
        );
        const size = Math.max(...counts);
        for (const team of [0, 1])
          for (let i = counts[team]; i < size; i++) {
            const id = `npc-${randomBytes(3).toString("hex")}`;
            room.players.set(id, {
              id,
              npc: true,
              autoNPC: true,
              avatar: safeAvatar({
                name: `Partner ${i + 1} (NPC)`,
                shirt: team === 0 ? 0 : 2,
              }),
              wins: 0,
              team,
              ready: true,
              x: 0,
              y: 0,
              z: 15,
              yaw: 0,
              swing: 0,
            });
          }
      } else {
        for (const p of players) if (p.autoNPC) room.players.delete(p.id);
        const contestants = roster(room);
        const counts = [0, 1].map(team => contestants.filter(p => p.team === team).length);
        const size = Math.max(1, ...counts);
        for (const team of [0, 1]) for (let i = counts[team]; i < size; i++) {
          const id = "npc-" + randomBytes(3).toString("hex");
          room.players.set(id, { id, npc: true, autoNPC: true, avatar: safeAvatar({ name: "Finalist " + (i + 1) + " (NPC)", shirt: team === 0 ? 0 : 2 }), wins: 0, team, ready: true, x: 0, y: 0, z: 15, yaw: 0, swing: 0 });
        }
      }
      const court = competition ? "stadium" : "practice";
      room.match = createMatch(court, { target: 21, gamesToWin: 2 });
      room.match.server = Math.random() < 0.5 ? 0 : 1;
      room.race = null;
      room.shipDriver = null;
      room.match.id = randomBytes(8).toString("hex");
      room.match.finals = Boolean(m.finals);
      room.match.competition = competition;
      for (const team of [0, 1]) {
        const members = [...room.players.values()].filter(
          (p) => p.team === team,
        );
        members.forEach((p, i) => {
          p.serviceRight = undefined;
          p.moving = false;
          p.carryingPet = false;
          p.vehicle = null;
          p.passengerOf = null; p.passengerVehicle = null; p.sharedRide = false; p.ride = null;
          p.eatingUntil = 0;
          if (!p.npc) equipForMatch(p.inventory);
          spawnOnCourt(p, court, i, members.length);
        });
      }
      prepareServe(room.match, [...room.players.values()]);
      room.match.phase = "countdown";
      room.match.delay = 5;
      room.match.message = "Get ready · 5";
    }
    if (m.type === "end" && room.host === ws.id) {
      room.match = null;
      for (const p of room.players.values()) {
        p.ready = false;
        if (p.autoNPC) room.players.delete(p.id);
      }
    }
    if (m.type === "move" && [m.x, m.y, m.z, m.yaw].every(Number.isFinite)) {
      player.cartwheel = null;
      if (player.resting || player.passengerOf) return;
      if (player.sharedRide) { player.rideForward = Boolean(m.rideForward); return; }
      const before = {
        x: player.x,
        z: player.z,
        y: player.y,
        jump: player.raceJump || 0,
      };
      const now = Date.now();
      const dt = Math.max(
        0.045,
        Math.min(0.25, (now - (player.lastMove || now - 50)) / 1000),
      );
      player.lastMove = now;
      const center = COURTS[room.match?.court || "stadium"];
      const sign = sideOf(room.match, player.team);
      player.moving = Math.hypot(m.x - player.x, m.z - player.z) > 0.04;
      const lane = room.race?.lanes[player.id];
      if (
        lane !== undefined &&
        !room.race.withdrawn.includes(player.id) &&
        !room.race.results.some((p) => p.id === player.id)
      ) {
        if (room.race.kind === "obstacle") {
          const progress = room.race.progress[player.id] || 0;
          const requested =
            m.raceId === room.race.id && Date.now() >= room.race.startsAt
              ? clamp(Number(m.raceDistance) || 0, progress, COURSE_LENGTH)
              : progress;
          const jump = clamp(Number(m.raceJump) || 0, 0, 3.4);
          const distance = advanceCourse(
            progress,
            Math.min(
              requested - progress,
              25 * dt * (isClimbing(progress) ? 0.42 : 1),
            ),
            Math.max(jump, player.raceJump || 0),
            false,
          );
          if (distance === -1) {
            room.race.withdrawn.push(player.id);
            Object.assign(player, coursePosition(lane, 0), {
              y: 0,
              climbing: false,
              raceJump: 0,
            });
            broadcast(room);
            return;
          }
          room.race.progress[player.id] = distance;
          if (room.race.npcs?.length) startRaceOnMovement(room.race, distance, now, room.race.startsAt);
          const p = coursePosition(lane, distance);
          Object.assign(player, p, {
            y: p.groundY + jump,
            raceJump: jump,
            climbing: isClimbing(distance) && distance > progress,
          });
        } else {
          const angle =
            m.raceId === room.race.id &&
            Number.isFinite(m.raceAngle) &&
            Date.now() >= room.race.startsAt
              ? clamp(m.raceAngle, 0, LAP)
              : 0;
          Object.assign(player, lanePosition(lane, angle), { y: 0 });
          if (room.race.npcs?.length) startRaceOnMovement(room.race, angle, now, room.race.startsAt);
        }
        drainEnergy(
          room,
          player,
          movementEnergy(
            Math.hypot(
              player.x - before.x,
              player.z - before.z,
              player.climbing ? player.y - before.y : 0,
            ),
            dt,
            room.race.kind === "obstacle"
              ? before.jump < 0.02 && player.raceJump > 0.02
              : before.y < 0.02 && player.y > 0.02,
          ) * (player.climbing ? 2.8 : 1),
        );
        return;
      }
      const ridePlace =
        (!Object.hasOwn(SHARED_RIDE_CAPACITY, m.ride) && PLAYGROUND[m.ride]) ||
        (m.ride === "bench"
          ? COURTSIDE_SEATS.find(
              (seat) => Math.hypot(seat.x - m.x, seat.z - m.z) < 1,
            )
          : null);
      const sameRide = player.ride === m.ride;
      const closeRide =
        ridePlace &&
        (Math.hypot(player.x - ridePlace.x, player.z - ridePlace.z) < 5 ||
          (m.ride === "monkey" &&
            Math.abs(player.x - ridePlace.x) < 3 &&
            player.z >= ridePlace.z - 3 &&
            player.z <= ridePlace.endZ + 2));
      const nearPrevious = Math.hypot(player.x - m.x, player.z - m.z) < 3.5;
      if (!room.match && ridePlace && (sameRide ? nearPrevious : closeRide)) {
        if (
          SLIDES.includes(m.ride) &&
          !sameRide &&
          Math.abs(player.y - ridePlace.height) > 1.5
        )
          return;
        const swingAngle = Number.isFinite(m.swingAngle)
          ? clamp(m.swingAngle, -0.8, 0.8)
          : 0;
        const roundAngle = Number.isFinite(m.roundAngle)
          ? m.roundAngle % (Math.PI * 2)
          : 0;
        const pos =
          m.ride === "swing"
            ? swingPosition(swingAngle)
            : SLIDES.includes(m.ride)
              ? slidePosition(
                  m.ride,
                  clamp(
                    (Number(m.rideProgress) || 0) /
                      (m.ride === "slide" ? 2.6 : 3.7),
                    0,
                    1,
                  ),
                )
              : EXTRA_RIDES.includes(m.ride)
                ? ridePose(m.ride, clamp(Number(m.rideProgress) || 0, 0, m.ride === "zipline" ? ZIP_TOTAL_TIME : 100000))
              : {
                  x: m.x,
                  z: m.z,
                  y: clamp(m.y, 0, ridePlace.height || 4),
                  yaw: m.yaw,
                };
        Object.assign(player, pos, {
          sitting: Boolean(m.sitting),
          hanging: Boolean(m.hanging),
          climbing: Boolean(m.climbing),
          ride: m.ride,
          rideProgress: Number(m.rideProgress) || 0,
          swingAngle,
          roundAngle,
        });
        return;
      }
      const platform = playgroundPlatformHeight(m.x, m.z);
      if (
        !room.match &&
        m.onPlatform &&
        platform > 0 &&
        nearPrevious &&
        Math.abs(player.y - platform) < 2
      ) {
        Object.assign(player, {
          x: m.x,
          z: m.z,
          y: platform,
          yaw: m.yaw,
          ride: null,
          sitting: false,
          hanging: false,
          climbing: false,
        });
        return;
      }
      if (!room.match && SLIDES.includes(player.ride) && !m.ride) {
        const end = slidePosition(player.ride, 1);
        if (
          Math.hypot(m.x - end.x, m.z - end.z) < 2.5 &&
          Math.hypot(player.x - end.x, player.z - end.z) < 4
        ) {
          Object.assign(player, {
            x: m.x,
            z: m.z,
            y: clamp(m.y, 0, 1),
            yaw: m.yaw,
            ride: null,
            sitting: false,
          });
          return;
        }
      }
      if (room.shipDriver === player.id && m.vehicle !== "ship") room.shipDriver = null;
      player.vehicle = room.match || (m.vehicle === "ship" && room.shipDriver !== player.id)
        ? null
        : VEHICLE_KINDS.includes(m.vehicle)
          ? m.vehicle
          : null;
      player.sitting = false;
      player.hanging = false;
      player.climbing = false;
      player.ride = null;
      const actors = actorObstacles(
        [
          ...room.players.values(),
          ...(room.match
            ? []
            : [
                { id: "kai", x: 56, z: 13 },
                { id: "morgan", x: 34, z: 12 },
              ]),
        ],
        player.id,
      );
      if (player.stamina <= 0) {
        const distance = Math.hypot(m.x - player.x, m.z - player.z);
        const allowed = 4.4 * dt + 0.08;
        if (distance > allowed) {
          m.x = player.x + ((m.x - player.x) * allowed) / distance;
          m.z = player.z + ((m.z - player.z) * allowed) / distance;
        }
      }
      const campus = room.match
        ? constrainSolidMove(player.x, player.z, m.x, m.z, actors)
        : constrainCampusMove(player.x, player.z, m.x, m.z, actors);
      player.x = room.match
        ? clamp(campus.x, center - HALF_WIDTH - 1.5, center + HALF_WIDTH + 1.5)
        : campus.x;
      player.z = room.match
        ? clamp(
            campus.z,
            sign === 1 ? 0.8 : -HALF_LENGTH - 1.4,
            sign === 1 ? HALF_LENGTH + 1.4 : -0.8,
          )
        : campus.z;
      player.skateTrick = player.vehicle === "skateboard" && Number.isFinite(m.skateTrick) && m.skateTrick >= 0 && m.skateTrick < 1 ? m.skateTrick : null;
      player.skateTrickKind = player.skateTrick == null ? null : m.skateTrickKind === "kickflip" ? "kickflip" : "ollie";
      if (!room.match && !racing && !player.vehicle && !player.sitting && !player.carryingPet && Number.isFinite(m.cartwheel) && m.cartwheel >= 0 && m.cartwheel < 1 && m.y < 0.05) player.cartwheel = m.cartwheel;
      player.y = player.vehicle === "skateboard" ? skateboardTrickPose(player.skateTrick, player.skateTrickKind).lift : clamp(m.y, 0, 4);
      player.yaw = m.yaw;
      drainEnergy(
        room,
        player,
        movementEnergy(
          Math.hypot(player.x - before.x, player.z - before.z),
          dt,
          before.y < 0.02 && player.y > 0.02,
        ),
      );
    }
    if (m.type === "hit") {
      if (player.resting) return;
      if (!player.inventory.equipped)
        return error("Equip your badminton racket first.");
      player.swing = Date.now();
      drainEnergy(room, player, m.smash ? 0.035 : 0.012);
      if (room.match)
        swing(
          room.match,
          player,
          [...room.players.values()],
          player.x + (Number.isFinite(m.aim) ? clamp(m.aim, -5, 5) : 0),
          Number.isFinite(m.shot) ? clamp(m.shot, -0.12, 0.85) : 0.32,
          m.smash === true,
          Number.isFinite(m.serveAim)
            ? clamp(m.serveAim, -Math.PI, Math.PI)
            : 0,
        );
    }
    if (m.type === "raceStart") {
      if (room.host !== ws.id || (room.match && room.match.phase !== "finished")) return error("Finish the match before starting a race.");
      if (roster(room).some((p) => p.resting))
        return error("All players must be awake before racing.");
      if (room.match?.phase === "finished") {
        room.match = null;
        for (const p of room.players.values()) if (p.autoNPC) room.players.delete(p.id);
      }
      const kind = m.kind === "obstacle" ? "obstacle" : "track";
      const humans = [...room.players.values()].filter(p => !p.npc);
      room.race = {
        kind,
        progress: {},
        id: randomBytes(6).toString("hex"),
        startsAt: Date.now() + 4000,
        motionStartedAt: null,
        results: [],
        npcs: humans.length === 1 ? createRaceNPCs(kind) : [],
        lanes: Object.fromEntries(
          humans
            .slice(0, kind === "obstacle" ? COURSE_LANES : 8)
            .map((p, i) => [p.id, i]),
        ),
        withdrawn: [],
      };
      room.shipDriver = null;
      for (const [id, lane] of Object.entries(room.race.lanes)) {
        const p = room.players.get(id);
        Object.assign(p, { sharedRide: false, ride: null, sitting: false, vehicle: null, passengerOf: null, passengerVehicle: null, climbing: false, raceJump: 0 });
        Object.assign(
          p,
          kind === "obstacle" ? coursePosition(lane, 0) : lanePosition(lane, 0),
          { y: 0 },
        );
      }
    }
    if (m.type === "raceCancel" && room.host === ws.id) room.race = null;
    if (
      m.type === "raceWithdraw" &&
      room.race?.id === m.id &&
      !room.race.withdrawn.includes(player.id)
    ) {
      room.race.withdrawn.push(player.id);
      if (room.race.kind === "obstacle" && m.fallen) {
        Object.assign(player, coursePosition(room.race.lanes[player.id], 0), {
          y: 0,
          climbing: false,
          raceJump: 0,
        });
      }
    }
    if (
      m.type === "race" &&
      room.race &&
      m.id === room.race.id &&
      (room.race.kind === "obstacle"
        ? room.race.progress[player.id] >= COURSE_LENGTH - 0.85
        : Number.isFinite(m.angle) && m.angle >= LAP) &&
      room.race.lanes[player.id] !== undefined &&
      !room.race.withdrawn.includes(player.id) &&
      !room.race.results.some((p) => p.id === player.id)
    ) {
      const time = Math.max(
        0,
        Math.min(999, (Date.now() - (room.race.motionStartedAt ?? room.race.startsAt)) / 1000),
      );
      room.race.results.push({ id: player.id, name: player.avatar.name, time });
      room.race.results.sort((a, b) => a.time - b.time);
    }
    if (m.type !== "move") {
      settleMatch(room);
      broadcast(room);
    }
  });
  ws.on("close", () => leave(ws));
});
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.match) {
      const players = [...room.players.values()];
      for (const [kind, state] of Object.entries(room.rideStates || {})) {
        const riders = players.filter(p => p.sharedRide && p.ride === kind);
        advanceSharedRide(kind, state, riders.some(p => p.rideForward), 0.05);
        for (const p of riders) Object.assign(p, sharedRidePose(kind, state, p.rideSeat), { sitting: true });
      }
      for (const p of players) if (p.passengerOf) {
        const driver = room.players.get(p.passengerOf);
        if (driver && acceptsPassenger(driver.vehicle)) {
          p.passengerVehicle = driver.vehicle; p.sitting = seatedVehicle(driver.vehicle); Object.assign(p, vehicleSeatPose(driver, 1));
        } else { p.passengerOf = null; p.passengerVehicle = null; p.sitting = false; }
      }
    }
    for (const p of room.players.values()) {
      if (!p.npc) refreshAllowance(p.inventory);
      if (
        !p.npc &&
        !p.resting &&
        Date.now() - (p.lastRecovery || (p.lastRecovery = Date.now())) >=
          ENERGY_RECOVERY_INTERVAL
      ) {
        p.stamina = Math.min(MAX_ENERGY, p.stamina + ENERGY_RECOVERY);
        p.lastRecovery = Date.now();
      }
      if (p.resting && Date.now() >= p.restUntil) {
        p.resting = false;
        p.stamina = MAX_ENERGY;
        p.restUntil = 0;
        const dorm = DORMS[p.dorm];
        p.x = dorm.bedX - 2.4;
        p.z = dorm.bedZ;
      }
    }
    if (room.match) {
      updateMatch(room.match, 0.05, [...room.players.values()]);
      updateAI(
        room.match,
        0.05,
        [...room.players.values()],
        room.match.finals ? "advanced" : "intermediate",
      );
      settleMatch(room);
    }
    if (room.race?.npcs?.length && room.race.motionStartedAt != null) updateRaceNPCs(room.race.kind, room.race.npcs, room.race.results, 0.05, (Date.now() - room.race.motionStartedAt) / 1000);
    broadcast(room);
  }
}, 50).unref();
const port = Number(process.env.PORT || 3000);
server.listen(port, "0.0.0.0", () =>
  console.log(`Shuttle Grounds is open at http://localhost:${port}`),
);
