import test from "node:test";
import assert from "node:assert/strict";
import {
  createMatch,
  prepareServe,
  swing,
  updateMatch,
  updateAI,
  COURTS,
  sideOf,
  isQualified,
} from "../public/match.js";

function fixture(doubles = false) {
  const match = createMatch();
  const players = [
    { id: "a", team: 0 },
    { id: "b", team: 1 },
  ];
  if (doubles) players.push({ id: "a2", team: 0 }, { id: "b2", team: 1 });
  prepareServe(match, players);
  return { match, players };
}

function completeRally(match, players, team, hitX = COURTS.stadium) {
  match.phase = "rally";
  match.shuttle = {
    x: hitX,
    z: -sideOf(match, team) * 5,
    y: 0.02,
    startX: hitX,
    startY: 3,
    startZ: -sideOf(match, team) * 4,
    endX: hitX,
    endZ: -sideOf(match, team) * 7,
    duration: 1,
    elapsed: 0.99,
    lastTeam: team,
  };
  updateMatch(match, 0.02, players);
}

test("service is diagonal and starts from the right at zero", () => {
  const { match, players } = fixture();
  assert.ok(players[0].x > COURTS.stadium);
  assert.ok(players[1].x < COURTS.stadium);
  assert.equal(swing(match, players[0], players), true);
  assert.ok(match.shuttle.endX < COURTS.stadium);
  assert.ok(match.shuttle.endZ < 0);
  for (let i = 0; i < 50 && match.phase === "rally"; i++)
    updateMatch(match, 0.05, players);
  assert.equal(match.scores[0], 1);
  updateMatch(match, 2, players);
  assert.ok(players[0].x < COURTS.stadium);
});

test("at deuce a game requires two points or the 30-point cap", () => {
  const { match, players } = fixture();
  match.scores = [20, 20];
  completeRally(match, players, 0);
  assert.deepEqual(match.scores, [21, 20]);
  assert.deepEqual(match.games, [0, 0]);
  completeRally(match, players, 0);
  assert.deepEqual(match.games, [1, 0]);
  assert.equal(match.ends, -1);
  match.scores = [29, 29];
  completeRally(match, players, 0);
  assert.equal(match.winner, 0);
  assert.equal(match.phase, "finished");
  assert.deepEqual(match.games, [2, 0]);
});

test("singles and doubles sidelines differ", () => {
  const x = COURTS.stadium + 4.2;
  const one = fixture();
  completeRally(one.match, one.players, 0, x);
  assert.deepEqual(one.match.scores, [0, 1]);
  const two = fixture(true);
  completeRally(two.match, two.players, 0, x);
  assert.deepEqual(two.match.scores, [1, 0]);
});

test("in doubles only the designated server can serve and rotates on winning a rally", () => {
  const { match, players } = fixture(true);
  assert.equal(match.servingId, "a");
  assert.equal(match.receiverId, "b");
  assert.equal(swing(match, players[2], players), false);
  assert.equal(swing(match, players[0], players), true);
  completeRally(match, players, 0);
  updateMatch(match, 2, players);
  assert.equal(match.servingId, "a");
  assert.equal(match.receiverId, "b2");
  completeRally(match, players, 1);
  updateMatch(match, 2, players);
  assert.equal(match.servingId, "b2");
});

test("third game changes ends at 11 without an interval", () => {
  const { match, players } = fixture();
  match.games = [1, 1];
  match.scores = [10, 8];
  completeRally(match, players, 0);
  assert.equal(match.delay, 0);
  assert.equal(match.ends, -1);
  updateMatch(match, 60, players);
  assert.ok(players[0].z < 0);
});

test("an AI can serve and return a legal incoming shuttle", (t) => {
  t.mock.method(Math, "random", () => 0.99);
  const { match, players } = fixture();
  players[1].npc = true;
  match.server = 1;
  prepareServe(match, players);
  for (let i = 0; i < 30 && match.phase === "serve"; i++) {
    updateMatch(match, 0.05, players);
    updateAI(match, 0.05, players, "intermediate");
  }
  assert.equal(match.phase, "rally");
  assert.equal(match.shuttle.lastTeam, 1);
  match.server = 0;
  match.phase = "serve";
  prepareServe(match, players);
  updateMatch(match, 0.7, players);
  assert.ok(swing(match, players[0], players));
  for (
    let i = 0;
    i < 35 && match.shuttle.lastTeam === 0 && match.phase === "rally";
    i++
  ) {
    updateMatch(match, 0.05, players);
    updateAI(match, 0.05, players, "intermediate");
  }
  assert.equal(match.shuttle.lastTeam, 1);
});

test("a beginner coach sometimes misses an incoming shot", (t) => {
  t.mock.method(Math, "random", () => 0);
  const { match, players } = fixture();
  players[1].npc = true;
  assert.ok(swing(match, players[0], players));
  for (let i = 0; i < 50 && match.phase === "rally"; i++) {
    updateMatch(match, 0.05, players);
    updateAI(match, 0.05, players, "beginner");
  }
  assert.equal(match.scores[0], 1);
});

test("finals NPCs miss slightly more often than advanced practice NPCs", (t) => {
  t.mock.method(Math, "random", () => 0.09);
  for (const finals of [false, true]) {
    const { match, players } = fixture();
    match.finals = finals;
    players[1].npc = true;
    assert.ok(swing(match, players[0], players));
    updateAI(match, 0.05, players, "advanced");
    assert.equal(match.shuttle.aiMiss[players[1].id], finals);
  }
});

test("a smash requires three successful contacts and consumes the charge", () => {
  const { match, players } = fixture();
  const p = players[0];
  match.phase = "rally";
  match.shuttle = { x: p.x, z: p.z, y: 3, lastTeam: 1, service: false };
  match.hitCounts[p.id] = 2;
  assert.equal(swing(match, p, players, p.x, 0.32, true), false);
  assert.equal(match.hitCounts[p.id], 2);
  match.hitCounts[p.id] = 3;
  assert.ok(swing(match, p, players, p.x, 0.32, true));
  assert.equal(match.hitCounts[p.id], 0);
  assert.equal(match.shuttle.smash, true);
  assert.ok(match.shuttle.duration < 1);
});

test("selected one-game practice completes after seven points", () => {
  const match = createMatch("practice", { target: 7, gamesToWin: 1 });
  const players = [
    { id: "a", team: 0 },
    { id: "b", team: 1 },
  ];
  prepareServe(match, players);
  match.scores = [6, 0];
  completeRally(match, players, 0, COURTS.practice);
  assert.equal(match.winner, 0);
  assert.equal(match.phase, "finished");
});

test("competitions and finals remain locked until ten wins", () => {
  for (let wins = 0; wins < 10; wins++) assert.equal(isQualified(wins), false);
  assert.equal(isQualified(10), true);
  assert.equal(isQualified(11), true);
});

test("successful racket hits and rally results expose distinct audio events", () => {
  const { match, players } = fixture();
  assert.equal(swing(match, players[0], players), true);
  assert.equal(match.audioEvents.at(-1).type, "hit");
  completeRally(match, players, 0);
  assert.equal(match.audioEvents.at(-1).type, "point");
  assert.equal(match.audioEvents.at(-1).team, 0);
  assert.ok(match.audioEvents[1].id > match.audioEvents[0].id);
});

test("only stadium competitions and finals emit crowd cheers", () => {
  for (const flags of [{ competition: true }, { finals: true }, {}]) {
    const { match, players } = fixture();
    Object.assign(match, flags);
    completeRally(match, players, 0);
    assert.equal(
      match.audioEvents.some((e) => e.type === "cheer" && e.team === 0),
      Boolean(flags.competition || flags.finals),
    );
  }
  const match = createMatch("practice", { target: 7, gamesToWin: 1 });
  const players = [
    { id: "a", team: 0 },
    { id: "b", team: 1 },
  ];
  prepareServe(match, players);
  completeRally(match, players, 0, COURTS.practice);
  assert.equal(
    match.audioEvents.some((e) => e.type === "cheer"),
    false,
  );
});

test("poorly aimed service hits the net while a centered serve clears it", () => {
  const { match, players } = fixture();
  assert.equal(
    swing(match, players[0], players, players[0].x, 0.32, false, 0.29),
    true,
  );
  for (let i = 0; i < 50 && match.phase === "rally"; i++)
    updateMatch(match, 0.05, players);
  assert.equal(match.scores[1], 1);
  assert.match(match.message, /Net fault/);
});

test("intermediate coach returns most centered services and can win points", (t) => {
  t.mock.method(Math, "random", () => 0.5);
  const { match, players } = fixture();
  players[1].npc = true;
  assert.ok(swing(match, players[0], players));
  for (let i = 0; i < 150 && match.phase === "rally"; i++) {
    updateMatch(match, 0.05, players);
    updateAI(match, 0.05, players, "intermediate");
  }
  assert.equal(match.scores[1], 1);
});
