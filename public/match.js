import { actorObstacles, constrainSolidMove } from "./collision.js";
export const COURTS = { stadium: -43, practice: 43 };
export const HALF_LENGTH = 10.05;
export const HALF_WIDTH = 4.575;
export const SINGLES_WIDTH = 3.885;
const SHORT_SERVICE = 2.97;
const DOUBLES_LONG = 8.91;
export const QUALIFYING_WINS = 10;
export const isQualified = (wins) => Number(wins) >= QUALIFYING_WINS;
export const sideOf = (match, team) =>
  (team === 0 ? 1 : -1) * (match?.ends || 1);

export function createMatch(court = "stadium", format = {}) {
  const practice = court === "practice";
  return {
    court,
    scores: [0, 0],
    games: [0, 0],
    server: 0,
    phase: "serve",
    shuttle: null,
    winner: null,
    message: "Ready to serve",
    delay: 0,
    ends: 1,
    serviceSerial: 0,
    servicePositions: {},
    servingId: null,
    receiverId: null,
    swappedDecider: false,
    intervalTaken: false,
    target:
      practice && [7, 11, 21].includes(format.target) ? format.target : 21,
    gamesToWin:
      practice && [1, 2].includes(format.gamesToWin) ? format.gamesToWin : 2,
    practice,
    hitCounts: {},
    flightSerial: 0,
    audioEvents: [],
    audioSerial: 0,
  };
}

function audioEvent(match, type, team, playerId) {
  match.audioEvents.push({ id: ++match.audioSerial, type, team, playerId });
  if (match.audioEvents.length > 12) match.audioEvents.shift();
}

export function spawnOnCourt(player, court, slot = 0, count = 1) {
  player.x = COURTS[court] + (count === 2 ? (slot === 0 ? -2.6 : 2.6) : 0);
  player.z = player.team === 0 ? 6.5 : -6.5;
  player.y = 0;
  player.yaw = player.team === 0 ? 0 : Math.PI;
}

export function servePosition(match, players) {
  const p =
    players.find((p) => p.id === match.servingId) ||
    players.find((p) => p.team === match.server);
  return p ? { x: p.x, y: 1.55, z: p.z - sideOf(match, p.team) * 0.65 } : null;
}

export function prepareServe(match, players) {
  const center = COURTS[match.court];
  const serverSign = sideOf(match, match.server);
  const serverRight = match.scores[match.server] % 2 === 0;
  const serverXSign = (serverRight ? 1 : -1) * serverSign;
  const teams = [0, 1].map((team) => players.filter((p) => p.team === team));
  for (const members of teams)
    members.forEach((p, i) => {
      if (p.serviceRight === undefined) p.serviceRight = i === 0;
    });
  const serving =
    teams[match.server].find((p) => p.serviceRight === serverRight) ||
    teams[match.server][0];
  const receiver =
    teams[1 - match.server].find((p) => p.serviceRight === serverRight) ||
    teams[1 - match.server][0];
  match.servingId = serving?.id;
  match.receiverId = receiver?.id;
  match.serviceSerial++;
  match.serveWait = match.serviceSerial > 1 ? 0.65 : 0;
  match.servicePositions = {};
  for (const p of players) {
    const sign = sideOf(match, p.team),
      primary = p.id === match.servingId || p.id === match.receiverId;
    const xSign = primary
      ? p.team === match.server
        ? serverXSign
        : -serverXSign
      : p.team === match.server
        ? -serverXSign
        : serverXSign;
    const position = {
      x: center + xSign * (primary ? 1.95 : 2.6),
      z: sign * (primary ? 4.35 : 7.1),
      y: 0,
      yaw: sign === 1 ? 0 : Math.PI,
    };
    Object.assign(p, position);
    p.moving = false;
    match.servicePositions[p.id] = position;
  }
  match.shuttle = servePosition(match, players);
  match.message = `${serving?.avatar?.name || "Team " + (match.server === 0 ? "A" : "B")} to serve`;
}

export function swing(
  match,
  player,
  players,
  targetX = player.x,
  shot = 0.32,
  smash = false,
  serveAim = 0,
) {
  if (
    match.phase === "finished" ||
    match.phase === "pause" ||
    match.phase === "countdown"
  )
    return false;
  const serving = match.phase === "serve";
  if (smash && (serving || (match.hitCounts[player.id] || 0) < 3)) return false;
  if (serving && match.serveWait > 0) return false;
  if (
    serving &&
    (player.team !== match.server ||
      (match.servingId && player.id !== match.servingId))
  )
    return false;
  const shuttle =
    match.phase === "serve" ? servePosition(match, players) : match.shuttle;
  if (
    !shuttle ||
    Math.hypot(player.x - shuttle.x, player.z - shuttle.z) > 3.1 ||
    shuttle.y > player.y + 4.3
  ) {
    if (
      shuttle &&
      match.phase === "rally" &&
      shuttle.lastTeam !== player.team &&
      shuttle.z * sideOf(match, player.team) >= 0
    )
      audioEvent(match, "miss", player.team, player.id);
    return false;
  }
  if (match.phase === "rally" && match.shuttle.lastTeam === player.team) {
    point(match, 1 - player.team, players, "Double hit");
    return false;
  }
  if (match.phase === "rally" && shuttle.z * sideOf(match, player.team) < 0) {
    point(match, 1 - player.team, players, "Over the net fault");
    return false;
  }
  if (
    match.phase === "rally" &&
    shuttle.service &&
    match.receiverId &&
    player.id !== match.receiverId
  ) {
    point(match, 1 - player.team, players, "Service receiver fault");
    return false;
  }
  const center = COURTS[match.court];
  const direction = -sideOf(match, player.team);
  const doubles = players.filter((p) => p.team === player.team).length === 2;
  const width = doubles ? HALF_WIDTH : SINGLES_WIDTH;
  if (serving) {
    const right = match.scores[player.team] % 2 === 0;
    const sign = (right ? 1 : -1) * sideOf(match, player.team);
    if (
      (player.x - center) * sign <= 0 ||
      Math.abs(player.x - center) > width ||
      Math.abs(player.z) < SHORT_SERVICE ||
      Math.abs(player.z) > (doubles ? DOUBLES_LONG : HALF_LENGTH) ||
      player.y > 0.15
    ) {
      point(match, 1 - player.team, players, "Service fault");
      return false;
    }
  }
  const endX = serving
    ? center -
      (match.scores[player.team] % 2 === 0 ? 1 : -1) *
        sideOf(match, player.team) *
        1.8
    : Math.max(center - width - 0.7, Math.min(center + width + 0.7, targetX));
  const lowShot = Math.max(0, Math.min(1, (shot + 0.12) / 0.97));
  const endZ =
    direction *
    (serving
      ? 5.6
      : smash
        ? 7.5
        : 3.3 + (1 - lowShot) * 8.2 + Math.random() * 0.4);
  const duration = serving ? 1.7 : smash ? 0.82 : 2.05 - lowShot * 0.65;
  const poorServe = serving && (Math.abs(serveAim) > 0.24 || shot > 0.73);
  const arc = serving
    ? poorServe
      ? 4.5
      : 16
    : smash
      ? 9.8
      : Math.max(3, 23 - lowShot * 21);
  match.shuttle = {
    x: shuttle.x,
    y: shuttle.y,
    z: shuttle.z,
    startX: shuttle.x,
    startY: shuttle.y,
    startZ: shuttle.z,
    endX,
    endZ,
    duration,
    arc,
    elapsed: 0,
    lastTeam: player.team,
    service: serving,
    flightId: ++match.flightSerial,
    smash,
    aiMiss: {},
  };
  if (smash) {
    match.hitCounts[player.id] = Math.max(
      0,
      (match.hitCounts[player.id] || 0) - 3,
    );
    player.smashSwing = Date.now();
  } else
    match.hitCounts[player.id] = Math.min(
      3,
      (match.hitCounts[player.id] || 0) + 1,
    );
  match.phase = "rally";
  match.message = smash ? "Smash!" : "Rally in play";
  audioEvent(match, "hit", player.team, player.id);
  return true;
}

function point(match, team, players = [], reason = "") {
  const served = match.server === team;
  match.scores[team]++;
  audioEvent(match, "point", team);
  if (match.court === "stadium" && (match.competition || match.finals))
    audioEvent(match, "cheer", team);
  if (served)
    for (const p of players.filter((p) => p.team === team))
      p.serviceRight = !p.serviceRight;
  match.server = team;
  match.delay = 1.5;
  const own = match.scores[team],
    opponent = match.scores[1 - team];
  const target = match.target || 21;
  if (own >= target && (own - opponent >= 2 || own === target + 9)) {
    match.games[team]++;
    if (match.games[team] === (match.gamesToWin || 2)) {
      match.phase = "finished";
      match.winner = team;
      match.message = `Team ${team === 0 ? "A" : "B"} wins the match!`;
      return;
    }
    match.scores = [0, 0];
    match.ends *= -1;
    match.intervalTaken = false;
    match.swappedDecider = false;
    for (const p of players) p.serviceRight = undefined;
    match.delay = 0;
    match.message = `Game to Team ${team === 0 ? "A" : "B"}`;
  } else {
    match.message = `${reason ? reason + " · " : ""}Point to Team ${team === 0 ? "A" : "B"}`;
    if (own === 11 && !match.intervalTaken && !match.practice) {
      match.intervalTaken = true;
      match.delay = 0;
      if (
        match.games[0] === 1 &&
        match.games[1] === 1 &&
        !match.swappedDecider
      ) {
        match.ends *= -1;
        match.swappedDecider = true;
      }
    }
  }
  match.phase = "pause";
}

export function updateMatch(match, dt, players) {
  if (match.phase === "countdown") {
    match.delay = Math.max(0, match.delay - dt);
    match.message =
      match.delay > 0
        ? `Get ready · ${Math.ceil(match.delay)}`
        : "Ready to serve";
    if (match.delay > 0) return;
    match.phase = "serve";
  }
  if (match.phase === "serve") {
    if (!match.servingId) prepareServe(match, players);
    match.serveWait = Math.max(0, (match.serveWait || 0) - dt);
    match.shuttle = servePosition(match, players);
  }
  if (match.phase === "pause") {
    match.delay -= dt;
    if (match.delay <= 0) {
      match.phase = "serve";
      prepareServe(match, players);
    }
  }
  if (match.phase !== "rally") return;
  const s = match.shuttle;
  const previousZ = s.z,
    previousY = s.y;
  s.elapsed += dt;
  const t = Math.min(1, s.elapsed / s.duration);
  s.x = s.startX + (s.endX - s.startX) * t;
  s.z = s.startZ + (s.endZ - s.startZ) * t;
  s.y = s.startY * (1 - t) + (s.arc || 20) * t * (1 - t);
  if (previousZ * s.z <= 0 && previousZ !== s.z) {
    const fraction = previousZ / (previousZ - s.z);
    const crossingY = previousY + (s.y - previousY) * fraction;
    if (crossingY < 2.28) {
      point(match, 1 - s.lastTeam, players, "Net fault");
      return;
    }
  }
  if (t >= 1) {
    const width =
      players.filter((p) => p.team === s.lastTeam).length === 2
        ? HALF_WIDTH
        : SINGLES_WIDTH;
    const out =
      Math.abs(s.endX - COURTS[match.court]) > width ||
      Math.abs(s.endZ) > HALF_LENGTH;
    point(
      match,
      out ? 1 - s.lastTeam : s.lastTeam,
      players,
      out ? "Out" : "Shuttle down",
    );
  }
}

export function updateAI(match, dt, players, level = "intermediate") {
  if (match.phase === "countdown") return;
  const finals = match.finals && level === "advanced";
  const speed =
    { beginner: 5.0, intermediate: 7.6, advanced: finals ? 9.5 : 10.0 }[level] || 7.6;
  const shuttle = match.shuttle;
  for (const p of players.filter((p) => p.npc)) {
    const teammates = players.filter((t) => t.team === p.team);
    const active =
      !shuttle ||
      (shuttle.service
        ? p.id === match.receiverId
        : teammates.every(
            (t) =>
              t === p ||
              Math.hypot(p.x - shuttle.endX, p.z - shuttle.endZ) <=
                Math.hypot(t.x - shuttle.endX, t.z - shuttle.endZ),
          ));
    const incoming = match.phase === "rally" && shuttle?.lastTeam !== p.team;
    if (incoming && active) {
      shuttle.aiMiss ??= {};
      if (shuttle.aiMiss[p.id] === undefined) {
        const missRate =
          { beginner: 0.32, intermediate: 0.14, advanced: finals ? 0.11 : 0.07 }[level] || 0.14;
        shuttle.aiMiss[p.id] =
          Math.random() < Math.min(0.9, missRate + (shuttle.smash ? 0.32 : 0));
      }
    }
    const sign = sideOf(match, p.team);
    const servicePosition =
      match.phase === "serve" ? match.servicePositions[p.id] : null;
    const targetX =
      servicePosition?.x ??
      (incoming && active
        ? shuttle.endX
        : COURTS[match.court] +
          (teammates.length > 1
            ? teammates.indexOf(p) === 0
              ? -2.4
              : 2.4
            : 0));
    const targetZ =
      servicePosition?.z ?? (incoming && active ? shuttle.endZ : sign * 6.6);
    const dx = targetX - p.x,
      dz = targetZ - p.z,
      distance = Math.hypot(dx, dz);
    p.moving = distance > 0.1;
    if (p.moving) {
      const step = Math.min(distance, speed * dt);
      const position = constrainSolidMove(
        p.x,
        p.z,
        p.x + (dx / distance) * step,
        p.z + (dz / distance) * step,
        actorObstacles(players, p.id),
      );
      p.x = position.x;
      p.z = position.z;
    }
    p.yaw = sign === 1 ? 0 : Math.PI;
    if (!match.aiTime) match.aiTime = 0;
    match.aiTime += dt;
    if (
      match.aiTime > 0.35 &&
      (active || (match.phase === "serve" && p.id === match.servingId)) &&
      ((incoming && (!shuttle.service || p.id === match.receiverId)) ||
        (match.phase === "serve" &&
          match.server === p.team &&
          p.id === match.servingId))
    ) {
      const delay =
        level === "beginner" ? 0.72 : level === "advanced" ? (finals ? 0.32 : 0.28) : 0.45;
      if (incoming && shuttle.aiMiss?.[p.id]) {
        if (
          shuttle.elapsed > shuttle.duration * 0.7 &&
          Math.hypot(p.x - shuttle.x, p.z - shuttle.z) < 3 &&
          !shuttle[`missSwing_${p.id}`]
        ) {
          p.swing = Date.now();
          shuttle[`missSwing_${p.id}`] = true;
        }
        continue;
      }
      if (
        (match.phase === "serve" && !p.moving) ||
        (match.phase === "rally" &&
          shuttle.elapsed > shuttle.duration * delay &&
          shuttle.z * sign > 0)
      ) {
        if (
          swing(
            match,
            p,
            players,
            COURTS[match.court] +
              (Math.random() - 0.5) *
                SINGLES_WIDTH *
                (level === "beginner" ? 1.2 : 1.9),
            0.08 + Math.random() * 0.2,
          )
        ) {
          p.swing = Date.now();
          match.aiTime = 0;
        }
      }
    }
  }
}
