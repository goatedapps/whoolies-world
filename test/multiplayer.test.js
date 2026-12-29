import test from "node:test";
import assert from "node:assert/strict";
import { websocketUrl } from "../public/multiplayer.js";

test("local multiplayer uses the local host, even from a subdirectory", () => {
  assert.equal(websocketUrl("http://localhost:3000/game/"), "ws://localhost:3000/");
});

test("GitHub Pages uses the configured secure Render server", () => {
  assert.equal(websocketUrl("https://rm.whoolie.space/", "https://whoolies-world-multiplayer.onrender.com/"), "wss://whoolies-world-multiplayer.onrender.com/");
  assert.throws(() => websocketUrl("https://rm.whoolie.space/", "ftp://example.com/"));
});
