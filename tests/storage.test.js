import test from "node:test";
import assert from "node:assert/strict";
import { normalize } from "../js/storage.js";

test("backup import keeps sessions and rejects junk", () => {
  const state = normalize({
    settings: { startDate: "2026-11-01", theme: "dark", block: 2, alerts: true },
    sessions: [
      {
        exerciseId: "sun-rdl",
        date: "2026-11-02",
        sets: [{ load: 95, metric: 8 }, { load: 95, metric: 8 }],
        formGood: false,
      },
    ],
  }, "2026-12-01");
  assert.equal(state.settings.startDate, "2026-11-01");
  assert.equal(state.settings.theme, "dark");
  assert.equal(state.settings.block, 2);
  assert.equal(state.sessions[0].formGood, false);
  assert.equal(state.sessions[0].sets[1].load, 95);
  assert.ok(state.sessions[0].id);

  assert.throws(() => normalize({ sessions: [{ exerciseId: "x", date: "nope", sets: [] }] }), /date/);
  assert.throws(() => normalize({ hello: true }), /backup/i);
});
