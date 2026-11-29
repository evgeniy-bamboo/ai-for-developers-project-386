import assert from "node:assert/strict";
import { test } from "node:test";
import { recoverFrom } from "./booking-error.ts";

test("slot_taken reopens the date and time with its notice", () => {
  assert.deepEqual(recoverFrom({ code: "slot_taken", message: "Overlaps" }), {
    action: "reopen-date-time",
    notice: {
      code: "slot_taken",
      text: "Sorry, someone has just booked that time. Please pick another one.",
    },
  });
});

test("invalid_slot reopens the date and time with its notice", () => {
  assert.deepEqual(recoverFrom({ code: "invalid_slot", message: "Outside the window" }), {
    action: "reopen-date-time",
    notice: {
      code: "invalid_slot",
      text: "That time can no longer be booked. Please pick another one.",
    },
  });
});

test("event_type_not_found reopens the event types with its notice", () => {
  assert.deepEqual(recoverFrom({ code: "event_type_not_found", message: "Not found" }), {
    action: "reopen-event-types",
    notice: {
      code: "event_type_not_found",
      text: "This event type is no longer offered. Please choose another one.",
    },
  });
});

test("invalid_input keeps the form with the server's message", () => {
  assert.deepEqual(recoverFrom({ code: "invalid_input", message: "body/email must match" }), {
    action: "keep-form",
    formError: "Please check your details: body/email must match",
  });
});

const generic = {
  action: "keep-form",
  formError: "Something went wrong. Your details are kept, please try again.",
};

for (const [why, error] of [
  ["a network failure", new TypeError("Failed to fetch")],
  ["an internal error", { code: "internal_error", message: "Internal server error" }],
  ["a body without a code", "Bad Gateway"],
  ["nothing", undefined],
] as const) {
  test(`${why} keeps the form with a generic error`, () => {
    assert.deepEqual(recoverFrom(error), generic);
  });
}
