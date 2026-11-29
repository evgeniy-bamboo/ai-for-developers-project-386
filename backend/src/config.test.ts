import assert from "node:assert/strict";
import { test } from "node:test";
import { parseConfig } from "./config.ts";

test("defaults to port 3000 and UTC", () => {
  assert.deepEqual(parseConfig({}), { port: 3000, timeZone: "UTC" });
});

test("reads PORT", () => {
  assert.equal(parseConfig({ PORT: "8080" }).port, 8080);
});

for (const port of ["abc", "-1", "0", "65536", "80.5", "1e3", " 80"]) {
  test(`rejects PORT ${JSON.stringify(port)}`, () => {
    assert.throws(() => parseConfig({ PORT: port }), /PORT/);
  });
}

test("reads an IANA ADMIN_TZ", () => {
  assert.equal(parseConfig({ ADMIN_TZ: "Europe/Moscow" }).timeZone, "Europe/Moscow");
});

test("treats an empty ADMIN_TZ as unset", () => {
  assert.equal(parseConfig({ ADMIN_TZ: "" }).timeZone, "UTC");
});

for (const timeZone of ["Mars/Olympus", "+03:00", "-05:00", "+0300", "not a zone"]) {
  test(`rejects ADMIN_TZ ${JSON.stringify(timeZone)}`, () => {
    assert.throws(() => parseConfig({ ADMIN_TZ: timeZone }), /ADMIN_TZ/);
  });
}
