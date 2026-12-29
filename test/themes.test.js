import test from "node:test";
import assert from "node:assert/strict";
import { CAR_COLORS, MENU_THEMES, normalizeCarColor, normalizeMenuTheme } from "../public/themes.js";

test("menu and car themes retain valid preferences and safely default old or invalid data", () => {
  for (const key of Object.keys(MENU_THEMES)) assert.equal(normalizeMenuTheme(key), key);
  for (const key of Object.keys(CAR_COLORS)) assert.equal(normalizeCarColor(key), key);
  assert.equal(normalizeMenuTheme(undefined), "pink");
  assert.equal(normalizeCarColor(undefined), "teal");
  assert.equal(normalizeMenuTheme("constructor"), "pink");
  assert.equal(normalizeCarColor("#ff0000"), "teal");
});
