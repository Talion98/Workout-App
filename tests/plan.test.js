import test from "node:test";
import assert from "node:assert/strict";
import { COOLDOWN, DAYS, GYM_NOTE, SAFETY, WARMUP, findExercise, formatPrescription } from "../js/plan.js";

const EXPECTED = {
  sun: [
    ["Goblet squat", "3 × 8", "90 s rest"],
    ["Romanian deadlift", "3 × 8", "90 s rest"],
    ["Reverse lunge", "3 × 8 each", "75 s rest"],
    ["Hip thrust", "3 × 10", "60 s rest"],
    ["Step-ups", "2 × 10 each", "60 s rest"],
    ["Incline treadmill walk", "8–10 min", "Steady"],
  ],
  mon: [
    ["Dumbbell or barbell bench press", "3 × 8", "90 s rest"],
    ["One-arm dumbbell row", "3 × 8–10 each", "75 s rest"],
    ["Dumbbell overhead press", "3 × 8", "90 s rest"],
    ["Lat pulldown", "3 × 10", "75 s rest"],
    ["Pallof press", "3 × 8–10 each", "45 s rest"],
    ["Cable woodchop, high to low", "3 × 8 each", "45 s rest"],
  ],
  wed: [
    ["Trap-bar deadlift", "3 × 5", "2 min rest"],
    ["Incline dumbbell press", "3 × 8–12", "75 s rest"],
    ["Chest-supported or cable row", "3 × 10", "75 s rest"],
    ["Walking lunges", "2 × 8–10 each", "75 s rest"],
    ["Farmer carry", "3 × 30–40 m", "60 s rest"],
    ["Incline walk intervals", "10 min", "Steady"],
  ],
  thu: [
    ["Hip thrust", "3 × 8–10", "75 s rest"],
    ["Single-leg Romanian deadlift", "3 × 8 each", "60 s rest"],
    ["Kettlebell or dumbbell swing", "3 × 10", "75 s rest"],
    ["Landmine or cable rotation", "3 × 8 each", "45 s rest"],
    ["Side plank", "3 × 20–30 s each", "45 s rest"],
    ["Bird dog", "2 × 8 each", "30 s rest"],
    ["90/90 hip switches and open-book rotations", "2 × 8 each", "Easy"],
  ],
};

test("week matches the coach sheet", () => {
  assert.deepEqual(
    DAYS.map((day) => [day.name, day.session]),
    [
      ["Sunday", "Lower body and hiking legs"],
      ["Monday", "Upper body and golf power"],
      ["Tuesday", "Off — walk 7,000–10,000 steps"],
      ["Wednesday", "Full body and conditioning"],
      ["Thursday", "Glutes, stability, and mobility"],
      ["Friday", "Off — golf, a walk, or a hike with the kids"],
      ["Saturday", "Off — golf, a family hike, or 7,000–10,000 steps"],
    ],
  );
  for (const day of DAYS) {
    if (day.kind === "off") assert.equal(day.exercises, undefined);
    else assert.equal(day.duration, "About 60 min, including the warm-up and cooldown");
  }
});

test("exercises, sets, and rest are copied, not invented", () => {
  for (const [dayId, rows] of Object.entries(EXPECTED)) {
    const day = DAYS.find((item) => item.id === dayId);
    assert.equal(day.exercises.length, rows.length, dayId);
    rows.forEach(([name, prescription, rest], index) => {
      const exercise = day.exercises[index];
      assert.equal(exercise.name, name);
      assert.equal(formatPrescription(exercise), prescription);
      assert.equal(exercise.restLabel, rest);
      assert.ok(exercise.detail.length > 10);
    });
  }
  const ids = DAYS.flatMap((day) => (day.exercises || []).map((exercise) => exercise.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 25);
});

test("warm-up, cooldown, and safety text", () => {
  assert.deepEqual(
    WARMUP.steps.map((step) => step.title),
    [
      "Easy cardio, 3 min",
      "World’s greatest stretch, 5 each side",
      "Open-book rotations, 6 each side",
      "Glute bridges, 10",
      "Bodyweight squats, 10",
      "Band pull-aparts, 15",
    ],
  );
  assert.match(WARMUP.note, /1 or 2 light sets of your first lift/);
  assert.deepEqual(
    COOLDOWN.steps.map((step) => step.title),
    [
      "Easy walk, 2 min",
      "Hip flexor stretch, 30 s each side",
      "Figure-4 stretch, 30 s each side",
      "Child’s pose or a kneeling lat stretch, 30 s",
    ],
  );
  assert.match(SAFETY, /sharp pain/);
  assert.match(GYM_NOTE, /golf or a hike/);
  assert.equal(findExercise("sun-goblet-squat").exercise.detail, "Or a barbell squat. Sit back, knees track over the toes.");
  assert.equal(
    findExercise("wed-intervals").exercise.detail,
    "1 min brisk, 1 min easy, on a 5–8% grade. An easy bike works too.",
  );
});

test("load rules follow the lift, not a guess", () => {
  const progress = (id) => findExercise(id).exercise.progress;
  assert.equal(progress("sun-rdl"), "lower");
  assert.equal(progress("sun-reverse-lunge"), "lower");
  assert.equal(progress("wed-lunges"), "lower");
  assert.equal(progress("wed-deadlift"), "lower");
  assert.equal(progress("mon-bench"), "upper");
  assert.equal(progress("mon-pulldown"), "upper");
  assert.equal(progress("wed-row"), "upper");
  assert.equal(progress("sun-goblet-squat"), "dumbbell");
  assert.equal(progress("mon-ohp"), "dumbbell");
  assert.equal(progress("wed-carry"), "dumbbell");
  assert.equal(progress("sun-incline-walk"), "conditioning");
  assert.equal(progress("thu-side-plank"), "hold");
  assert.equal(progress("thu-bird-dog"), "mobility");
  assert.equal(progress("thu-9090"), "mobility");
});
