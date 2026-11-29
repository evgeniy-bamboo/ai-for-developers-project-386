import assert from "node:assert/strict";
import { test } from "node:test";
import {
  defaultDurationMinutes,
  durationOptions,
  errorText,
  fieldErrors,
  isNotFound,
} from "./event-type-input.ts";

test("offers 15 minutes to 4 hours in 15-minute steps", () => {
  assert.deepEqual(
    durationOptions.map(({ value }) => value),
    [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180, 195, 210, 225, 240],
  );
});

test("labels each duration option", () => {
  assert.deepEqual(durationOptions.at(0), { value: 15, label: "15 min" });
  assert.deepEqual(durationOptions.at(5), { value: 90, label: "1 h 30 min" });
  assert.deepEqual(durationOptions.at(-1), { value: 240, label: "4 h" });
});

test("defaults to a 30-minute duration, one of the options", () => {
  assert.equal(defaultDurationMinutes, 30);
  assert.ok(durationOptions.some(({ value }) => value === defaultDurationMinutes));
});

test("accepts a valid Event type", () => {
  assert.deepEqual(fieldErrors({ title: "Call", description: "", durationMinutes: 30 }), {});
});

test("requires a title that is not blank", () => {
  for (const title of ["", "  \t "]) {
    assert.deepEqual(Object.keys(fieldErrors({ title, durationMinutes: 30 })), ["title"]);
  }
});

test("limits the title to 100 characters as typed", () => {
  assert.deepEqual(fieldErrors({ title: "a".repeat(100), durationMinutes: 30 }), {});
  assert.deepEqual(
    Object.keys(fieldErrors({ title: ` ${"a".repeat(100)}`, durationMinutes: 30 })),
    ["title"],
  );
});

test("limits the description to 1000 characters as typed", () => {
  assert.deepEqual(
    fieldErrors({ title: "Call", description: "a".repeat(1000), durationMinutes: 30 }),
    {},
  );
  assert.deepEqual(
    Object.keys(
      fieldErrors({ title: "Call", description: `${"a".repeat(1000)} `, durationMinutes: 30 }),
    ),
    ["description"],
  );
});

test("shows the server's message for invalid input", () => {
  assert.equal(
    errorText({ code: "invalid_input", message: "Title must not be blank" }),
    "Title must not be blank",
  );
});

test("says when the Event type no longer exists", () => {
  const error = { code: "event_type_not_found", message: "Event type not found" };

  assert.equal(isNotFound(error), true);
  assert.equal(errorText(error), "This event type no longer exists. It may have been deleted.");
});

test("shows a generic error for anything else", () => {
  for (const error of [new TypeError("Failed to fetch"), { code: "internal_error" }, null]) {
    assert.equal(isNotFound(error), false);
    assert.equal(errorText(error), "Something went wrong. Please try again.");
  }
});
