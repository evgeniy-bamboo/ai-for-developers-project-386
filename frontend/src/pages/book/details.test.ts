import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDetails, toBookingInput } from "./details.ts";

const valid = { email: "ada@example.com", name: "Ada", notes: "" };

test("accepts an email and a name without notes", () => {
  assert.deepEqual(checkDetails(valid), {});
});

for (const email of ["", "ada", "ada@", "@example.com", "ada@@example.com", "a da@example.com"]) {
  test(`asks for a valid email: ${JSON.stringify(email)}`, () => {
    assert.deepEqual(checkDetails({ ...valid, email }), {
      email: "Enter a valid email address.",
    });
  });
}

test("accepts an email with spaces around it", () => {
  assert.deepEqual(checkDetails({ ...valid, email: " ada@example.com " }), {});
});

test("limits the email to 254 characters as typed", () => {
  const email = `${"a".repeat(242)}@example.com`;

  assert.deepEqual(checkDetails({ ...valid, email }), {});
  assert.deepEqual(checkDetails({ ...valid, email: `${email} ` }), {
    email: "Email must be at most 254 characters.",
  });
});

for (const name of ["", "  \t "]) {
  test(`asks for a name: ${JSON.stringify(name)}`, () => {
    assert.deepEqual(checkDetails({ ...valid, name }), { name: "Enter your name." });
  });
}

test("limits the name to 100 characters as typed", () => {
  assert.deepEqual(checkDetails({ ...valid, name: "a".repeat(100) }), {});
  assert.deepEqual(checkDetails({ ...valid, name: `${"a".repeat(100)} ` }), {
    name: "Name must be at most 100 characters.",
  });
});

test("limits the notes to 1000 characters as typed", () => {
  assert.deepEqual(checkDetails({ ...valid, notes: "a".repeat(1000) }), {});
  assert.deepEqual(checkDetails({ ...valid, notes: `${"a".repeat(1000)} ` }), {
    notes: "Notes must be at most 1000 characters.",
  });
});

test("reports every field at once", () => {
  assert.deepEqual(Object.keys(checkDetails({ email: "", name: "", notes: "a".repeat(1001) })), [
    "email",
    "name",
    "notes",
  ]);
});

// The schema checks the email format before the backend trims it.
test("sends the details as typed, the email trimmed and without blank notes", () => {
  assert.deepEqual(
    toBookingInput({
      eventTypeId: "t1",
      startsAt: "2026-06-02T10:30:00Z",
      details: { email: " Ada@Example.com ", name: " Ada ", notes: "  " },
    }),
    {
      eventTypeId: "t1",
      startsAt: "2026-06-02T10:30:00Z",
      email: "Ada@Example.com",
      name: " Ada ",
    },
  );
});

test("sends notes that are not blank", () => {
  const input = toBookingInput({
    eventTypeId: "t1",
    startsAt: "2026-06-02T10:30:00Z",
    details: { ...valid, notes: "About engines" },
  });

  assert.equal(input.notes, "About engines");
});
