import assert from "node:assert/strict";
import { test } from "node:test";
import { scenarioDate } from "./dates.ts";

// 2026-12-02 is a Wednesday, so the Booking window is 2026-12-03 through 2026-12-16.
const wednesday = new Date("2026-12-02T12:00:00Z");

test("the first scenario date is the first weekday from the day after tomorrow", () => {
  assert.equal(scenarioDate(1, wednesday), "2026-12-04");
});

test("scenario dates skip weekends", () => {
  assert.equal(scenarioDate(2, wednesday), "2026-12-07");
  assert.equal(scenarioDate(1, new Date("2026-12-04T12:00:00Z")), "2026-12-07");
});

test("days are counted by the UTC calendar date", () => {
  assert.equal(scenarioDate(1, new Date("2026-12-02T23:59:59Z")), "2026-12-04");
  assert.equal(scenarioDate(1, new Date("2026-12-03T00:00:00Z")), "2026-12-07");
});

test("the last weekday of the Booking window is a scenario date", () => {
  assert.equal(scenarioDate(9, wednesday), "2026-12-16");
});

test("a weekday past the Booking window is refused", () => {
  assert.throws(() => scenarioDate(10, wednesday), RangeError);
  assert.throws(() => scenarioDate(0, wednesday), RangeError);
});
