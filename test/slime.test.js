import test from "node:test";
import assert from "node:assert/strict";
import { createSlimeStudio } from "../public/slime.js";
import { SQUISHY_PRODUCTS } from "../public/campus.js";

function studioFixture() {
  const calls = [], sounds = [], handlers = new Map();
  const imageData = (w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(140) });
  const context = new Proxy({}, {
    get(target, key) {
      if (key === "createRadialGradient") return () => ({ addColorStop() {} });
      if (key === "getImageData") return (_, __, w, h) => imageData(w, h);
      if (key === "createImageData") return imageData;
      if (!(key in target)) target[key] = (...args) => calls.push([key, ...args]);
      return target[key];
    },
  });
  globalThis.devicePixelRatio = 1;
  globalThis.ResizeObserver = class { observe() {} };
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
  globalThis.Image = class {
    complete = true;
    naturalWidth = 720;
    naturalHeight = 1024;
    set src(value) {
      this.asset = value;
      if (value.includes("blob")) { this.naturalWidth = 1024; this.naturalHeight = 491; }
    }
  };
  const canvas = {
    width: 0, height: 0, clientWidth: 600, clientHeight: 440,
    getContext: () => context,
    addEventListener: (event, handler) => handlers.set(event, handler),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture() {}, hasPointerCapture: () => false,
  };
  const instructions = {};
  let reset;
  const studio = createSlimeStudio(canvas, {}, instructions, { addEventListener: (_, fn) => reset = fn }, {
    slime: (...args) => sounds.push(args), stopSlime() {},
  });
  const pointer = (type, x, y) => handlers.get(type)({ button: 0, pointerId: 1, clientX: x, clientY: y, preventDefault() {} });
  return { calls, sounds, instructions, studio, pointer, reset: () => reset() };
}

test("milk and cookies can be pulled vertically after a side stretch and colours mix", () => {
  const { calls, studio, pointer, reset } = studioFixture();
  studio.open(SQUISHY_PRODUCTS[7]);
  pointer("pointerdown", 300, 160);
  pointer("pointermove", 510, 160);
  pointer("pointerup", 510, 160);
  calls.length = 0;
  pointer("pointerdown", 300, 220);
  pointer("pointermove", 300, 390);
  pointer("pointerup", 300, 390);
  assert.ok(calls.some(call => call[0] === "rotate" && Math.abs(call[1] - Math.PI / 2) < 0.05));
  assert.ok(calls.some(call => call[0] === "putImageData"));
  assert.ok(!calls.some(call => call[0] === "drawImage" && call[1]?.asset?.includes("cookies-slime")));
  reset();
  assert.ok(calls.at(-1)[1]?.asset?.includes("cookies-slime"));
  studio.close();
});

test("rainbow wax develops smaller cracks, then becomes squishable soft slime", () => {
  const { calls, sounds, instructions, studio, pointer, reset } = studioFixture();
  studio.open(SQUISHY_PRODUCTS[8]);
  calls.length = 0;
  pointer("pointerdown", 300, 210);
  const segments = calls.filter(call => call[0] === "lineTo");
  assert.ok(segments.length > 0);
  assert.ok(segments.every(call => Math.hypot(call[1] - 300, call[2] - 210) < 80));
  assert.ok(calls.some(call => call[0] === "scale" && call[2] < 1));
  pointer("pointerup", 300, 210);
  for (let i = 1; i < 12; i++) {
    pointer("pointerdown", 300, 210);
    pointer("pointerup", 300, 210);
  }
  assert.match(instructions.textContent, /Wax broken/);
  pointer("pointerdown", 300, 210);
  assert.equal(sounds.at(-1)[0], "stretch");
  pointer("pointerup", 300, 210);
  reset();
  assert.match(instructions.textContent, /crack and squish the wax/);
  studio.close();
});
