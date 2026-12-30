import test from "node:test";
import assert from "node:assert/strict";
import { VEHICLE_COLORS, MENU_THEMES, normalizeVehicleColor, normalizeMenuTheme } from "../public/themes.js";

test("menu and vehicle themes retain valid preferences and safely default old or invalid data", () => {
  for (const key of Object.keys(MENU_THEMES)) assert.equal(normalizeMenuTheme(key), key);
  for (const key of Object.keys(VEHICLE_COLORS)) assert.equal(normalizeVehicleColor(key), key);
  assert.equal(normalizeMenuTheme(undefined), "pink");
  assert.equal(normalizeVehicleColor(undefined), "teal");
  assert.equal(normalizeMenuTheme("constructor"), "pink");
  assert.equal(normalizeVehicleColor("#ff0000"), "teal");
});
