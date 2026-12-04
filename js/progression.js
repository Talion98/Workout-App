import { weekNumber } from "./dates.js";

/**
 * Suggestion for one programmed exercise, from the last time it was logged
 * on an earlier date. Phases change at the start of week 5 and week 9:
 *   1–4 learn, 5–8 and 9–11 build, 12 deload, then the block is done.
 */

export function phaseFor(week) {
  if (week <= 4) return { id: "learn", name: "Learn the lifts" };
  if (week <= 8) return { id: "build", name: "Add a little load" };
  if (week <= 11) return { id: "build", name: "Keep building" };
  if (week === 12) return { id: "deload", name: "Deload" };
  return { id: "complete", name: "Block complete" };
}

export function roundTo(value, step) {
  const steps = Math.round(value / step);
  return Math.round(steps * step * 1000) / 1000;
}

export function loadStep(exercise) {
  if (exercise.progress === "upper") return 2.5;
  if (exercise.progress === "conditioning") return 1;
  return 5;
}

function workingLoad(sets) {
  if (!sets?.length) return null;
  const load = Number(sets[sets.length - 1].load);
  return Number.isFinite(load) ? load : null;
}

function cutLoad(load, step) {
  if (!load) return 0;
  let next = roundTo(load * 0.9, step);
  if (next >= load) next = roundTo(load - step, step);
  if (next < 0) next = 0;
  return next;
}

function lighten(load, step) {
  if (!load) return 0;
  let next = roundTo(load * 0.85, step);
  if (next >= load) next = roundTo(load - step, step);
  if (next < 0) next = 0;
  return next;
}

function fill(count, value) {
  return Array.from({ length: count }, () => value);
}

function compareDesc(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  return (b.loggedAt || "").localeCompare(a.loggedAt || "");
}

function isComplete(session, exercise) {
  return session.sets.length >= exercise.sets;
}

function missedBottom(session, exercise) {
  return session.sets.slice(0, exercise.sets).some((set) => Number(set.metric) < exercise.metricMin);
}

function allAtTop(session, exercise) {
  return session.sets
    .slice(0, exercise.sets)
    .every((set) => Number(set.metric) >= exercise.metricMax);
}

function formOk(session) {
  return session.formGood !== false;
}

function bumpLoad(exercise, load) {
  const current = Number(load) || 0;
  if (exercise.progress === "lower" || exercise.progress === "dumbbell" || exercise.progress === "upper") {
    return current + 5;
  }
  return current;
}

function bumpCopy(exercise, nextLoad, metricMin) {
  const each = exercise.perSide ? " each" : "";
  const unit = exercise.metricUnit === "reps" ? "" : ` ${exercise.metricUnit}`;
  if (exercise.progress === "dumbbell") {
    return `You hit the top of every set with solid form. Take the next pair, about ${nextLoad} lb, and start back at ${metricMin}${unit}${each}.`;
  }
  if (exercise.progress === "upper") {
    return `You hit the top of every set with solid form. Add 2.5–5 lb (set up ${nextLoad} lb) and start back at ${metricMin}${unit}${each}.`;
  }
  return `You hit the top of every set with solid form. Add 5 lb, to ${nextLoad} lb, and start back at ${metricMin}${unit}${each}.`;
}

function addRepMetrics(exercise, last, count) {
  const metrics = [];
  for (let i = 0; i < count; i += 1) {
    const prev = last.sets[i];
    if (!prev) {
      metrics.push(exercise.metricMin);
      continue;
    }
    const done = Number(prev.metric);
    if (done >= exercise.metricMax) metrics.push(exercise.metricMax);
    else metrics.push(Math.min(exercise.metricMax, done + 1));
  }
  return metrics;
}

function sameBlockWeek(session, startDate, date, block, week) {
  if (session.block != null && session.block !== block) return false;
  if (!startDate) return session.week != null && session.week === week;
  const then = weekNumber(startDate, session.date);
  if (then.notStarted) return false;
  return then.week === week;
}

export function suggest(opts) {
  const { exercise, date, block, startDate } = opts;
  const week = opts.week;
  const phase = phaseFor(week);
  const deloadMode = opts.deloadMode === "lighter" ? "lighter" : "fewer-sets";
  const prior = (opts.sessions || [])
    .filter((session) => {
      if (session.exerciseId !== exercise.id || !session.sets?.length) return false;
      if (session.date < date) return true;
      return session.date === date && session.block != null && block != null && session.block < block;
    })
    .sort(compareDesc);
  const last = prior[0];
  const sets = prescribedSets(exercise, phase, deloadMode);

  if (exercise.progress === "conditioning") {
    return suggestConditioning({ exercise, phase, week, last, startDate, date, block, sets });
  }
  if (exercise.progress === "mobility") {
    return pack({
      exercise,
      phase,
      sets,
      load: 0,
      metrics: fill(sets, exercise.metricMin),
      hideLoad: true,
      code: "mobility",
      headline: "Move slowly",
      detail:
        sets < exercise.sets
          ? "Deload week. One fewer set. Move slowly, nothing to add."
          : "Mobility work, not a race. Same reps. Nothing to add.",
    });
  }

  if (!last) {
    return pack({
      exercise,
      phase,
      sets,
      load: exercise.progress === "hold" ? 0 : null,
      metrics: fill(sets, exercise.metricMin),
      code: phase.id === "deload" ? "deload-sets" : "first",
      headline: phase.id === "deload" ? "Deload" : "Start light",
      detail:
        phase.id === "deload"
          ? "Deload week, and this is a first time through. One fewer set. Start light, and don’t add weight."
          : "First time. Start lighter than you think you need, and leave 2–3 reps in reserve.",
    });
  }

  const load = workingLoad(last.sets);

  if (phase.id === "learn" || phase.id === "complete") {
    const holding = phase.id === "complete";
    let detail = holding
      ? "This block is finished, so nothing goes up. Start a new block when you want the next 12 weeks. The weights you have now carry over."
      : "Weeks 1–4 are for learning the lifts. Keep this weight and finish with 2–3 reps in reserve. No increases yet.";
    if (!holding && exercise.progress === "hold") {
      detail = "Weeks 1–4 stay at this hold. Leave a little in the tank. No increases yet.";
    }
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load,
      metrics: fill(exercise.sets, exercise.metricMin),
      code: holding ? "block-hold" : "learn-hold",
      headline: "Same weight",
      detail,
    });
  }

  if (phase.id === "deload") {
    return suggestDeload({ exercise, phase, last, load, deloadMode });
  }

  if (!isComplete(last, exercise)) {
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load,
      metrics: fill(exercise.sets, exercise.metricMin),
      code: "keep-incomplete",
      headline: "Finish the sets",
      detail: "Last time didn’t include every set. Keep the weight and finish all of them before adding load.",
    });
  }

  const previous = prior[1];
  const missed = missedBottom(last, exercise);
  const missedAgain =
    missed && previous && isComplete(previous, exercise) && missedBottom(previous, exercise);

  if (missedAgain && exercise.progress !== "hold") {
    const next = cutLoad(load, loadStep(exercise));
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load: next,
      metrics: fill(exercise.sets, exercise.metricMin),
      code: "cut",
      headline: "Drop about 10%",
      detail: `Two sessions under the range. Drop about 10%, to ${formatNum(next)} lb, and rebuild from ${exercise.metricMin}${unitSuffix(exercise)}.`,
    });
  }

  if (missedAgain && exercise.progress === "hold") {
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load: load || 0,
      metrics: fill(exercise.sets, exercise.metricMin),
      code: "hold-rebuild",
      headline: "Rebuild the hold",
      detail: `Two sessions under ${exercise.metricMin}s. Aim for ${exercise.metricMin}s again. No need to add weight.`,
    });
  }

  if (missed) {
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load,
      metrics: fill(exercise.sets, exercise.metricMin),
      code: "miss-once",
      headline: "Same weight",
      detail: `That was under the bottom of the range. Keep the weight and aim for ${exercise.metricMin}${unitSuffix(exercise)}. Two short sessions in a row means a cut of about 10%.`,
    });
  }

  if (allAtTop(last, exercise) && formOk(last) && exercise.progress !== "hold") {
    const next = bumpLoad(exercise, load);
    const earned = week >= 9 ? " Add load only when it’s earned, and this one is." : "";
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load: next,
      metrics: fill(exercise.sets, exercise.metricMin),
      code: "add-load",
      headline: "Add load",
      detail: `${bumpCopy(exercise, next, exercise.metricMin)}${earned}`,
    });
  }

  if (allAtTop(last, exercise) && !formOk(last)) {
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load,
      metrics: fill(exercise.sets, exercise.metricMax),
      code: "bad-form",
      headline: "Keep the weight",
      detail: "Reps were there, but form wasn’t marked solid. Keep the weight until the sets look clean.",
    });
  }

  if (allAtTop(last, exercise) && exercise.progress === "hold") {
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load: load || 0,
      metrics: fill(exercise.sets, exercise.metricMax),
      code: "hold-top",
      headline: "Hold steady",
      detail: `You hit ${exercise.metricMax}s. Keep the hold here. Add a light plate only if you want it harder.`,
    });
  }

  const metrics = addRepMetrics(exercise, last, exercise.sets);
  return pack({
    exercise,
    phase,
    sets: exercise.sets,
    load,
    metrics,
    code: "add-rep",
    headline: "Add a rep",
    detail:
      exercise.progress === "hold"
        ? "In the range, not at the top on every set. Keep the load and add a second on the short holds."
        : "In the range, not at the top on every set. Keep the weight and add a rep on the short sets.",
  });
}

function suggestDeload({ exercise, phase, last, load, deloadMode }) {
  const fewer = Math.max(1, exercise.sets - 1);
  const lighterLoad = lighten(load, loadStep(exercise));
  if (deloadMode === "lighter") {
    return pack({
      exercise,
      phase,
      sets: exercise.sets,
      load: lighterLoad,
      metrics: fill(exercise.sets, exercise.metricMin),
      code: "deload-lighter",
      headline: "Deload",
      detail: `Deload week. About 15% lighter, at ${formatNum(lighterLoad)} lb, for the full sets. No increases.`,
      alternate: {
        mode: "fewer-sets",
        label: "Or drop a set and keep the weight",
      },
    });
  }
  return pack({
    exercise,
    phase,
    sets: fewer,
    load,
    metrics: fill(fewer, exercise.metricMin),
    code: "deload-sets",
    headline: "Deload",
    detail: "Deload week. One fewer set, at the same weight. No increases.",
    alternate:
      exercise.sets > 1 && load
        ? { mode: "lighter", label: `Or go about 15% lighter (${formatNum(lighterLoad)} lb) and keep the sets` }
        : null,
  });
}

function suggestConditioning({ exercise, phase, week, last, startDate, date, block }) {
  const baseLoad = exercise.loadMin ?? 5;
  const baseMetric = exercise.metricMin;
  if (!last) {
    return pack({
      exercise,
      phase,
      sets: 1,
      load: baseLoad,
      metrics: [baseMetric],
      code: "first",
      headline: "Start easy",
      detail: `Start at ${baseLoad}% for ${baseMetric} min. The plan’s grade is ${exercise.loadMin}–${exercise.loadMax}%.`,
    });
  }
  const load = Number.isFinite(Number(last.sets[0].load)) ? Number(last.sets[0].load) : baseLoad;
  const metric = Number(last.sets[0].metric) || baseMetric;
  const hold = { exercise, phase, sets: 1, load, metrics: [metric] };

  if (phase.id === "learn" || phase.id === "complete") {
    return pack({
      ...hold,
      code: phase.id === "complete" ? "block-hold" : "conditioning-hold",
      headline: "Hold steady",
      detail:
        phase.id === "complete"
          ? "Block’s done. Keep this incline and time until you start the next one."
          : "Weeks 1–4 stay steady. Same incline and time. No increases yet.",
    });
  }

  if (phase.id === "deload") {
    const floor = exercise.loadMin ?? 0;
    if (load > floor) {
      return pack({
        exercise,
        phase,
        sets: 1,
        load: load - 1,
        metrics: [metric],
        code: "conditioning-deload",
        headline: "Deload",
        detail: "Deload week. A little flatter, same time. No increases.",
      });
    }
    return pack({
      exercise,
      phase,
      sets: 1,
      load,
      metrics: [Math.max(1, metric - 1)],
      code: "conditioning-deload",
      headline: "Deload",
      detail: "Deload week. A minute shorter. No increases.",
    });
  }

  if (sameBlockWeek(last, startDate, date, block, week)) {
    return pack({
      ...hold,
      code: "conditioning-hold",
      headline: "Hold steady",
      detail: "You already logged this walk this week. Keep the same incline and time.",
    });
  }

  if (metric < exercise.metricMin) {
    return pack({
      ...hold,
      code: "conditioning-hold",
      headline: "Finish the time",
      detail: `Finish the ${exercise.metricMin} min before adding incline or time.`,
    });
  }

  if (load >= 12) {
    return pack({
      exercise,
      phase,
      sets: 1,
      load,
      metrics: [metric + 2],
      code: "conditioning-bump-time",
      headline: "Add time",
      detail: "Add 1–2 minutes this week (set up for 2). Keep the incline where it is.",
    });
  }

  return pack({
    exercise,
    phase,
    sets: 1,
    load: load + 1,
    metrics: [metric],
    code: "conditioning-bump-incline",
    headline: "Add incline",
    detail: "Add about 1% incline this week. Or keep the grade and add 1–2 minutes instead.",
  });
}

function prescribedSets(exercise, phase, deloadMode) {
  if (phase.id === "deload" && exercise.progress !== "conditioning" && deloadMode !== "lighter") {
    return Math.max(1, exercise.sets - 1);
  }
  return exercise.sets;
}

function unitSuffix(exercise) {
  if (exercise.metricUnit === "reps") return exercise.perSide ? " each" : "";
  return ` ${exercise.metricUnit}${exercise.perSide ? " each" : ""}`;
}

function formatNum(n) {
  if (n == null || !Number.isFinite(Number(n))) return "";
  const x = Math.round(Number(n) * 1000) / 1000;
  return Number.isInteger(x) ? String(x) : String(x);
}

function pack(fields) {
  return {
    phaseId: fields.phase.id,
    phaseName: fields.phase.name,
    sets: fields.sets,
    load: fields.load,
    metrics: fields.metrics,
    hideLoad: Boolean(fields.hideLoad),
    code: fields.code,
    headline: fields.headline,
    detail: fields.detail,
    alternate: fields.alternate || null,
  };
}

export function formatSuggestion(exercise, suggestion) {
  if (!suggestion) return "";
  const each = exercise.perSide ? " each" : "";
  if (exercise.entry === "conditioning") {
    return `${suggestion.metrics[0]} min · ${suggestion.load}%`;
  }
  const metrics = suggestion.metrics;
  const same = metrics.every((value) => value === metrics[0]);
  const amount = same ? `${metrics[0]}` : metrics.join(", ");
  const unit = exercise.metricUnit === "reps" ? "" : ` ${exercise.metricUnit}`;
  if (suggestion.hideLoad) return `${suggestion.sets} × ${amount}${unit}${each}`;
  if (suggestion.load == null) return `${amount}${unit}${each}`;
  const load = formatNum(suggestion.load);
  if (exercise.entry === "time" && !suggestion.load) return `${amount}${unit}${each}`;
  return `${load} lb × ${amount}${unit}${each}`;
}
