import assert from "node:assert/strict";
import { test } from "node:test";
import { formatDuration } from "./duration.ts";

for (const [minutes, text] of [
  [15, "15 min"],
  [45, "45 min"],
  [60, "1 h"],
  [90, "1 h 30 min"],
  [240, "4 h"],
] as const) {
  test(`formats ${minutes} minutes as "${text}"`, () => {
    assert.equal(formatDuration(minutes), text);
  });
}
