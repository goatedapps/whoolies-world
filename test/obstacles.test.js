import test from "node:test";
import assert from "node:assert/strict";
import {
  HURDLES,
  COURSE_LENGTH,
  COURSE_LANES,
  coursePosition,
  advanceCourse,
} from "../public/obstacles.js";
test("four distinct lanes have jump-gated hurdles and a finish line", () => {
  assert.equal(COURSE_LANES, 4);
  assert.equal(
    new Set([0, 1, 2, 3].map((lane) => coursePosition(lane, 0).z)).size,
    4,
  );
  for (const hurdle of HURDLES) {
    assert.equal(advanceCourse(hurdle.at - 1, 2, 0), hurdle.at - 0.65);
    assert.equal(advanceCourse(hurdle.at - 1, 2, hurdle.height), hurdle.at + 1);
  }
  assert.equal(advanceCourse(COURSE_LENGTH - 1, 2, 0), COURSE_LENGTH);
});

test("parkour climbs, turns, crosses gaps and descends to the finish", async () => {
  const {
    COURSE_GAPS,
    courseHeight,
    isClimbing,
    COURSE_STRAIGHT,
    COURSE_TURN,
  } = await import("../public/obstacles.js");
  assert.ok(COURSE_LENGTH >= 190);
  assert.equal(coursePosition(0, 22).x, coursePosition(0, 40).x);
  assert.ok(courseHeight(40) > 10);
  assert.equal(courseHeight(COURSE_LENGTH), 0);
  assert.equal(isClimbing(25), true);
  assert.ok(advanceCourse(25, 1, 0) - 25 < 0.5);
  assert.ok(
    coursePosition(0, COURSE_STRAIGHT + COURSE_TURN).z > coursePosition(0, 0).z,
  );
  for (const [start, end] of COURSE_GAPS) {
    assert.ok(advanceCourse(start - 0.1, 1, 0) < start);
    assert.equal(advanceCourse(start + 0.2, 1, 0), -1);
    assert.ok(advanceCourse(start - 0.1, end - start + 0.3, 0.8) >= end);
  }
});
