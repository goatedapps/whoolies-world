import test from "node:test";
import assert from "node:assert/strict";
import { prepareSlimeClip } from "../public/audio.js";

function makeBuffer(channels, length, sampleRate) {
  const samples = Array.from({ length: channels }, () => new Float32Array(length));
  return { numberOfChannels: channels, length, sampleRate, getChannelData: channel => samples[channel] };
}

test("slime audio skips silent introductions, amplifies quiet sounds and limits clip length", () => {
  const input = makeBuffer(1, 24000, 8000);
  input.getChannelData(0).fill(0.1, 12000, 18000);
  const clip = prepareSlimeClip({ createBuffer: makeBuffer }, input);
  assert.ok(clip.length <= 8800);
  assert.ok(clip.getChannelData(0)[0] > 0.8);
  assert.ok(clip.getChannelData(0).every(sample => Math.abs(sample) <= 1));
});
