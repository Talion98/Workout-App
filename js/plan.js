/**
 * Four-day plan copied from the coach's sheet.
 * Edit this file to change the program. Do not add exercises that are not listed there.
 */

function ex(spec) {
  return {
    perSide: false,
    restSec: 60,
    restLabel: "60 s rest",
    entry: "weight-reps",
    progress: "lower",
    metricUnit: "reps",
    metricLabel: "Reps",
    loadLabel: "Weight",
    loadMin: null,
    loadMax: null,
    ...spec,
  };
}

export const SAFETY =
  "Stop a movement that causes sharp pain; a dull burn in the working muscle is normal. Start lighter than you think you need, and don’t add weight until your form is solid. If you have a health condition or you’re returning from an injury, check with a doctor before you begin.";

export const GYM_NOTE =
  "This plan uses a typical gym: dumbbells, a barbell or cables, a bench, and a treadmill or bike. Off days are for moving, not for another hard workout. A round of golf or a hike with the kids counts.";

export const WARMUP = {
  duration: "about 8 min",
  note: "Do this warm-up before every gym session, about 8 min, then 1 or 2 light sets of your first lift.",
  steps: [
    { title: "Easy cardio, 3 min", detail: "Walk, bike, or row until you feel warm." },
    {
      title: "World’s greatest stretch, 5 each side",
      detail: "A long lunge with a reach toward the floor, then toward the ceiling.",
    },
    {
      title: "Open-book rotations, 6 each side",
      detail: "Lie on your side and open the top arm to the floor behind you.",
    },
    { title: "Glute bridges, 10", detail: "Squeeze at the top, then lower slowly." },
    { title: "Bodyweight squats, 10", detail: "Sit back, chest up." },
    { title: "Band pull-aparts, 15", detail: "Or light face pulls, if you have a cable." },
  ],
};

export const COOLDOWN = {
  duration: "about 5 min",
  note: "Finish every session with this cooldown, about 5 min.",
  steps: [
    { title: "Easy walk, 2 min", detail: "Let your breathing settle." },
    {
      title: "Hip flexor stretch, 30 s each side",
      detail: "Useful after a desk day and before you stand over a golf ball.",
    },
    {
      title: "Figure-4 stretch, 30 s each side",
      detail: "Lie on your back and cross one ankle over the other knee.",
    },
    {
      title: "Child’s pose or a kneeling lat stretch, 30 s",
      detail: "Reach long and breathe into your upper back.",
    },
  ],
};

const SESSION_LENGTH = "About 60 min, including the warm-up and cooldown";

export const DAYS = [
  {
    id: "sun",
    weekday: 0,
    name: "Sunday",
    kind: "gym",
    session: "Lower body and hiking legs",
    duration: SESSION_LENGTH,
    exercises: [
      ex({
        id: "sun-goblet-squat",
        name: "Goblet squat",
        detail: "Or a barbell squat. Sit back, knees track over the toes.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        restSec: 90,
        restLabel: "90 s rest",
        progress: "dumbbell",
      }),
      ex({
        id: "sun-rdl",
        name: "Romanian deadlift",
        detail: "Push the hips back, soft knees, a flat back.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        restSec: 90,
        restLabel: "90 s rest",
        progress: "lower",
      }),
      ex({
        id: "sun-reverse-lunge",
        name: "Reverse lunge",
        detail: "Or a Bulgarian split squat. Tall torso, front heel down.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        perSide: true,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "lower",
      }),
      ex({
        id: "sun-hip-thrust",
        name: "Hip thrust",
        detail: "Or a weighted glute bridge. Squeeze at the top.",
        sets: 3,
        metricMin: 10,
        metricMax: 10,
        restSec: 60,
        restLabel: "60 s rest",
        progress: "lower",
      }),
      ex({
        id: "sun-step-ups",
        name: "Step-ups",
        detail: "Use a stable bench or box. Control the way down.",
        sets: 2,
        metricMin: 10,
        metricMax: 10,
        perSide: true,
        restSec: 60,
        restLabel: "60 s rest",
        progress: "lower",
      }),
      ex({
        id: "sun-incline-walk",
        name: "Incline treadmill walk",
        detail: "A 5–8% grade at an easy to moderate pace. A hill walk works if there is no treadmill.",
        sets: 1,
        metricMin: 8,
        metricMax: 10,
        metricUnit: "min",
        metricLabel: "Minutes",
        loadLabel: "Incline",
        loadMin: 5,
        loadMax: 8,
        restSec: null,
        restLabel: "Steady",
        entry: "conditioning",
        progress: "conditioning",
      }),
    ],
  },
  {
    id: "mon",
    weekday: 1,
    name: "Monday",
    kind: "gym",
    session: "Upper body and golf power",
    duration: SESSION_LENGTH,
    exercises: [
      ex({
        id: "mon-bench",
        name: "Dumbbell or barbell bench press",
        detail: "Lower for two counts, then press up.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        restSec: 90,
        restLabel: "90 s rest",
        progress: "upper",
      }),
      ex({
        id: "mon-db-row",
        name: "One-arm dumbbell row",
        detail: "Pull to the hip, not the chest. Keep your back still.",
        sets: 3,
        metricMin: 8,
        metricMax: 10,
        perSide: true,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "dumbbell",
      }),
      ex({
        id: "mon-ohp",
        name: "Dumbbell overhead press",
        detail: "Squeeze the glutes and keep a tall ribcage, without a big arch.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        restSec: 90,
        restLabel: "90 s rest",
        progress: "dumbbell",
      }),
      ex({
        id: "mon-pulldown",
        name: "Lat pulldown",
        detail: "Or an assisted pull-up. Pull your elbows down and in.",
        sets: 3,
        metricMin: 10,
        metricMax: 10,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "upper",
      }),
      ex({
        id: "mon-pallof",
        name: "Pallof press",
        detail: "Stand sideways to a cable or band and press out without rotating.",
        sets: 3,
        metricMin: 8,
        metricMax: 10,
        perSide: true,
        restSec: 45,
        restLabel: "45 s rest",
        progress: "upper",
      }),
      ex({
        id: "mon-woodchop",
        name: "Cable woodchop, high to low",
        detail: "Or a band chop. Rotate through the hips, not the lower back.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        perSide: true,
        restSec: 45,
        restLabel: "45 s rest",
        progress: "upper",
      }),
    ],
  },
  {
    id: "tue",
    weekday: 2,
    name: "Tuesday",
    kind: "off",
    session: "Off — walk 7,000–10,000 steps",
  },
  {
    id: "wed",
    weekday: 3,
    name: "Wednesday",
    kind: "gym",
    session: "Full body and conditioning",
    duration: SESSION_LENGTH,
    exercises: [
      ex({
        id: "wed-deadlift",
        name: "Trap-bar deadlift",
        detail: "Or a conventional deadlift. Start light, keep a flat back, and drive through the floor.",
        sets: 3,
        metricMin: 5,
        metricMax: 5,
        restSec: 120,
        restLabel: "2 min rest",
        progress: "lower",
      }),
      ex({
        id: "wed-incline-press",
        name: "Incline dumbbell press",
        detail: "Or push-ups. Lower with control.",
        sets: 3,
        metricMin: 8,
        metricMax: 12,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "dumbbell",
      }),
      ex({
        id: "wed-row",
        name: "Chest-supported or cable row",
        detail: "Squeeze the shoulder blades, then let the arms go long.",
        sets: 3,
        metricMin: 10,
        metricMax: 10,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "upper",
      }),
      ex({
        id: "wed-lunges",
        name: "Walking lunges",
        detail: "Short, steady steps. Front knee stacked over the mid-foot.",
        sets: 2,
        metricMin: 8,
        metricMax: 10,
        perSide: true,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "lower",
      }),
      ex({
        id: "wed-carry",
        name: "Farmer carry",
        detail: "Heavy dumbbells or kettlebells at your sides. Tall posture, as if you were carrying a child.",
        sets: 3,
        metricMin: 30,
        metricMax: 40,
        metricUnit: "m",
        metricLabel: "Distance",
        loadLabel: "Weight (each hand)",
        restSec: 60,
        restLabel: "60 s rest",
        entry: "distance",
        progress: "dumbbell",
      }),
      ex({
        id: "wed-intervals",
        name: "Incline walk intervals",
        detail: "1 min brisk, 1 min easy, on a 5–8% grade. An easy bike works too.",
        sets: 1,
        metricMin: 10,
        metricMax: 10,
        metricUnit: "min",
        metricLabel: "Minutes",
        loadLabel: "Incline",
        loadMin: 5,
        loadMax: 8,
        restSec: null,
        restLabel: "Steady",
        entry: "conditioning",
        progress: "conditioning",
      }),
    ],
  },
  {
    id: "thu",
    weekday: 4,
    name: "Thursday",
    kind: "gym",
    session: "Glutes, stability, and mobility",
    duration: SESSION_LENGTH,
    exercises: [
      ex({
        id: "thu-hip-thrust",
        name: "Hip thrust",
        detail: "Heavier than Sunday if your form stays solid. Pause at the top.",
        sets: 3,
        metricMin: 8,
        metricMax: 10,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "lower",
      }),
      ex({
        id: "thu-sl-rdl",
        name: "Single-leg Romanian deadlift",
        detail: "Soft knee, hips square, a slight reach toward the floor.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        perSide: true,
        restSec: 60,
        restLabel: "60 s rest",
        progress: "dumbbell",
      }),
      ex({
        id: "thu-swing",
        name: "Kettlebell or dumbbell swing",
        detail: "Snap the hips, keep the arms loose, and stop the bell at about chest height.",
        sets: 3,
        metricMin: 10,
        metricMax: 10,
        restSec: 75,
        restLabel: "75 s rest",
        progress: "dumbbell",
      }),
      ex({
        id: "thu-rotation",
        name: "Landmine or cable rotation",
        detail: "Turn the belt buckle, keep the ribs quiet, and finish tall.",
        sets: 3,
        metricMin: 8,
        metricMax: 8,
        perSide: true,
        restSec: 45,
        restLabel: "45 s rest",
        progress: "upper",
      }),
      ex({
        id: "thu-side-plank",
        name: "Side plank",
        detail: "A straight line from shoulder to ankles. Drop to a knee if you need to.",
        sets: 3,
        metricMin: 20,
        metricMax: 30,
        metricUnit: "s",
        metricLabel: "Seconds",
        loadLabel: "Added weight",
        perSide: true,
        restSec: 45,
        restLabel: "45 s rest",
        entry: "time",
        progress: "hold",
      }),
      ex({
        id: "thu-bird-dog",
        name: "Bird dog",
        detail: "Reach long, keep the hips level, and don’t rush.",
        sets: 2,
        metricMin: 8,
        metricMax: 8,
        perSide: true,
        restSec: 30,
        restLabel: "30 s rest",
        entry: "reps",
        progress: "mobility",
      }),
      ex({
        id: "thu-9090",
        name: "90/90 hip switches and open-book rotations",
        detail: "Move slowly. This is mobility work, not a race.",
        sets: 2,
        metricMin: 8,
        metricMax: 8,
        perSide: true,
        restSec: null,
        restLabel: "Easy",
        entry: "reps",
        progress: "mobility",
      }),
    ],
  },
  {
    id: "fri",
    weekday: 5,
    name: "Friday",
    kind: "off",
    session: "Off — golf, a walk, or a hike with the kids",
  },
  {
    id: "sat",
    weekday: 6,
    name: "Saturday",
    kind: "off",
    session: "Off — golf, a family hike, or 7,000–10,000 steps",
  },
];

export function weekdayIndex(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

export function dayPlan(iso) {
  return DAYS.find((day) => day.weekday === weekdayIndex(iso));
}

export function findExercise(id) {
  for (const day of DAYS) {
    const exercise = day.exercises?.find((item) => item.id === id);
    if (exercise) return { day, exercise };
  }
  return null;
}

export function allExercises() {
  return DAYS.flatMap((day) => (day.exercises || []).map((exercise) => ({ day, exercise })));
}

export function formatPrescription(exercise) {
  if (exercise.entry === "conditioning") {
    if (exercise.metricMin === exercise.metricMax) return `${exercise.metricMin} min`;
    return `${exercise.metricMin}–${exercise.metricMax} min`;
  }
  const amount =
    exercise.metricMin === exercise.metricMax
      ? `${exercise.metricMin}`
      : `${exercise.metricMin}–${exercise.metricMax}`;
  const unit = exercise.metricUnit === "reps" ? "" : ` ${exercise.metricUnit}`;
  const each = exercise.perSide ? " each" : "";
  return `${exercise.sets} × ${amount}${unit}${each}`;
}

export function formatDayHeading(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });
}
