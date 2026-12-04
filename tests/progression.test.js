import test from "node:test";
import assert from "node:assert/strict";
import { phaseFor, suggest } from "../js/progression.js";
import { weekNumber } from "../js/dates.js";

const lower = {
  id: "squat",
  progress: "lower",
  sets: 3,
  metricMin: 8,
  metricMax: 10,
  metricUnit: "reps",
  perSide: false,
  entry: "weight-reps",
};

const upper = { ...lower, id: "press", progress: "upper", metricMin: 8, metricMax: 8 };
const bell = { ...lower, id: "row", progress: "dumbbell", metricMin: 8, metricMax: 10, perSide: true };
const hold = {
  id: "plank",
  progress: "hold",
  sets: 3,
  metricMin: 20,
  metricMax: 30,
  metricUnit: "s",
  perSide: true,
  entry: "time",
};
const mobility = {
  id: "bird",
  progress: "mobility",
  sets: 2,
  metricMin: 8,
  metricMax: 8,
  metricUnit: "reps",
  perSide: true,
  entry: "reps",
};
const walk = {
  id: "walk",
  progress: "conditioning",
  sets: 1,
  metricMin: 8,
  metricMax: 10,
  metricUnit: "min",
  loadMin: 5,
  loadMax: 8,
  entry: "conditioning",
};

function logged(date, pairs, extra = {}) {
  return {
    exerciseId: extra.id || "squat",
    date,
    loggedAt: `${date}T15:00:00.000Z`,
    block: extra.block ?? 1,
    week: extra.week,
    formGood: extra.formGood,
    sets: pairs.map(([load, metric]) => ({ load, metric })),
  };
}

function run(exercise, sessions, week, extra = {}) {
  return suggest({
    exercise,
    sessions: sessions.map((session) => ({ ...session, exerciseId: exercise.id })),
    date: extra.date || "2026-12-08",
    week,
    block: extra.block ?? 1,
    startDate: extra.startDate || "2026-11-03",
    deloadMode: extra.deloadMode,
  });
}

test("week numbers and phase changes", () => {
  const start = "2026-12-01";
  assert.equal(weekNumber(start, start).week, 1);
  assert.equal(weekNumber(start, "2026-12-07").week, 1);
  assert.equal(weekNumber(start, "2026-12-08").week, 2);
  assert.equal(weekNumber(start, "2026-12-28").week, 4);
  assert.equal(weekNumber(start, "2026-12-29").week, 5);
  assert.equal(weekNumber(start, "2027-01-25").week, 8);
  assert.equal(weekNumber(start, "2027-01-26").week, 9);
  assert.equal(weekNumber(start, "2027-02-15").week, 11);
  assert.equal(weekNumber(start, "2027-02-16").week, 12);
  assert.equal(weekNumber(start, "2027-02-22").week, 12);
  assert.equal(weekNumber(start, "2027-02-23").week, 13);
  assert.equal(weekNumber(start, "2026-11-30").notStarted, true);

  assert.equal(phaseFor(1).id, "learn");
  assert.equal(phaseFor(4).id, "learn");
  assert.equal(phaseFor(4).name, "Learn the lifts");
  assert.equal(phaseFor(5).id, "build");
  assert.equal(phaseFor(5).name, "Add a little load");
  assert.equal(phaseFor(8).name, "Add a little load");
  assert.equal(phaseFor(9).id, "build");
  assert.equal(phaseFor(9).name, "Keep building");
  assert.equal(phaseFor(11).name, "Keep building");
  assert.equal(phaseFor(12).id, "deload");
  assert.equal(phaseFor(13).id, "complete");
});

test("weeks 1–4 keep the weight", () => {
  const result = run(lower, [logged("2026-12-01", [[100, 10], [100, 10], [100, 10]])], 3);
  assert.equal(result.code, "learn-hold");
  assert.equal(result.load, 100);
  assert.deepEqual(result.metrics, [8, 8, 8]);
  assert.match(result.detail, /2–3 reps in reserve/);
  assert.match(result.detail, /No increases/);
});

test("first session starts light", () => {
  const result = run(lower, [], 6);
  assert.equal(result.code, "first");
  assert.equal(result.load, null);
  assert.deepEqual(result.metrics, [8, 8, 8]);
});

test("build phase adds load only when every set hits the top", () => {
  const hit = [logged("2026-12-01", [[100, 10], [100, 10], [100, 10]])];
  const added = run(lower, hit, 6);
  assert.equal(added.code, "add-load");
  assert.equal(added.load, 105);
  assert.deepEqual(added.metrics, [8, 8, 8]);
  assert.match(added.detail, /Add 5 lb/);

  const week9 = run(lower, hit, 9);
  assert.equal(week9.code, "add-load");
  assert.match(week9.detail, /earned/);

  const upperHit = run(upper, [logged("2026-12-01", [[60, 8], [60, 8], [60, 8]])], 6);
  assert.equal(upperHit.load, 65);
  assert.match(upperHit.detail, /2\.5–5 lb/);

  const bells = run(bell, [logged("2026-12-01", [[30, 10], [30, 10], [30, 10]])], 7);
  assert.equal(bells.load, 35);
  assert.match(bells.detail, /next pair/);

  const sloppy = run(lower, [logged("2026-12-01", [[100, 10], [100, 10], [100, 10]], { formGood: false })], 6);
  assert.equal(sloppy.code, "bad-form");
  assert.equal(sloppy.load, 100);
});

test("in range but short of the top adds a rep, not weight", () => {
  const result = run(lower, [logged("2026-12-01", [[80, 8], [80, 9], [80, 10]])], 6);
  assert.equal(result.code, "add-rep");
  assert.equal(result.load, 80);
  assert.deepEqual(result.metrics, [9, 10, 10]);
});

test("missing the bottom twice cuts about 10%", () => {
  const sessions = [
    logged("2026-11-24", [[50, 7], [50, 7], [50, 7]]),
    logged("2026-12-01", [[50, 6], [50, 8], [50, 8]]),
  ];
  const result = run(lower, sessions, 6);
  assert.equal(result.code, "cut");
  assert.equal(result.load, 45);
  assert.match(result.detail, /10%/);

  const once = run(lower, [logged("2026-12-01", [[50, 7], [50, 8], [50, 8]])], 6);
  assert.equal(once.code, "miss-once");
  assert.equal(once.load, 50);

  const upperCut = run(upper, [
    logged("2026-11-24", [[40, 6], [40, 6], [40, 6]]),
    logged("2026-12-01", [[40, 7], [40, 7], [40, 7]]),
  ], 8);
  assert.equal(upperCut.code, "cut");
  assert.equal(upperCut.load, 35);
});

test("an unfinished session does not add load or count as a miss", () => {
  const result = run(lower, [logged("2026-12-01", [[90, 4], [90, 4]])], 6);
  assert.equal(result.code, "keep-incomplete");
  assert.equal(result.load, 90);
});

test("week 12 deloads and does not increase", () => {
  const sessions = [logged("2026-12-01", [[100, 10], [100, 10], [100, 10]])];
  const fewer = run(lower, sessions, 12);
  assert.equal(fewer.code, "deload-sets");
  assert.equal(fewer.sets, 2);
  assert.equal(fewer.load, 100);
  assert.equal(fewer.alternate.mode, "lighter");

  const lighter = run(lower, sessions, 12, { deloadMode: "lighter" });
  assert.equal(lighter.code, "deload-lighter");
  assert.equal(lighter.sets, 3);
  assert.equal(lighter.load, 85);
});

test("after week 12 the block holds the current weights", () => {
  const result = run(lower, [logged("2026-12-01", [[100, 10], [100, 10], [100, 10]])], 13);
  assert.equal(result.code, "block-hold");
  assert.equal(result.load, 100);
});

test("holds, mobility, and walks follow their own rules", () => {
  const top = run(hold, [logged("2026-12-01", [[0, 30], [0, 30], [0, 30]])], 6);
  assert.equal(top.code, "hold-top");
  assert.equal(top.load, 0);

  const short = run(hold, [logged("2026-12-01", [[0, 20], [0, 25], [0, 30]])], 6);
  assert.equal(short.code, "add-rep");
  assert.deepEqual(short.metrics, [21, 26, 30]);

  const easy = run(mobility, [], 12);
  assert.equal(easy.code, "mobility");
  assert.equal(easy.sets, 1);
  assert.equal(easy.hideLoad, true);

  const learnWalk = run(walk, [logged("2026-12-01", [[6, 9]])], 3);
  assert.equal(learnWalk.code, "conditioning-hold");
  assert.equal(learnWalk.load, 6);
  assert.deepEqual(learnWalk.metrics, [9]);

  const bump = run(walk, [logged("2026-12-01", [[6, 9]])], 6, { date: "2026-12-14" });
  assert.equal(bump.code, "conditioning-bump-incline");
  assert.equal(bump.load, 7);
  assert.deepEqual(bump.metrics, [9]);

  const sameWeek = run(walk, [logged("2026-12-08", [[6, 9]])], 6, { date: "2026-12-14" });
  assert.equal(sameWeek.code, "conditioning-hold");
  assert.equal(sameWeek.load, 6);

  const moreTime = run(walk, [logged("2026-12-01", [[12, 10]])], 10, { date: "2026-12-14" });
  assert.equal(moreTime.code, "conditioning-bump-time");
  assert.deepEqual(moreTime.metrics, [12]);
  assert.equal(moreTime.load, 12);

  const deloadWalk = run(walk, [logged("2026-12-01", [[6, 10]])], 12);
  assert.equal(deloadWalk.code, "conditioning-deload");
  assert.equal(deloadWalk.load, 5);
  assert.deepEqual(deloadWalk.metrics, [10]);
});
