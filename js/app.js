import { COOLDOWN, GYM_NOTE, SAFETY, WARMUP, allExercises, dayPlan, findExercise, formatDayHeading, formatPrescription } from "./plan.js";
import { addDays, todayISO, weekNumber } from "./dates.js";
import { formatSuggestion, phaseFor, suggest } from "./progression.js";
import { loadState, normalize, saveState } from "./storage.js";

const app = document.querySelector("#app");
const state = {
  data: null,
  view: "today",
  date: todayISO(),
  exerciseId: null,
  historyId: null,
  draft: { load: "", metric: "", formGood: true },
  extra: false,
  deloadMode: {},
  rest: null,
  modal: null,
  toast: "",
  error: "",
  updateReady: false,
  deferredInstall: null,
};

let audioCtx = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function raw(value) {
  return { raw: String(value) };
}

function interpolate(value) {
  if (value == null || value === false) return "";
  if (Array.isArray(value)) return value.map(interpolate).join("");
  if (typeof value === "object" && value && "raw" in value) return value.raw;
  return escapeHtml(value);
}

function asString(value) {
  if (value == null || value === false) return "";
  if (typeof value === "object" && value && "raw" in value) return value.raw;
  return String(value);
}

function html(strings, ...values) {
  let out = "";
  strings.forEach((part, i) => {
    out += part;
    if (i < values.length) out += interpolate(values[i]);
  });
  return raw(out);
}

function nest(parts) {
  return raw(parts.map(asString).join(""));
}

function formatNum(value) {
  if (value == null || value === "") return "";
  const number = Math.round(Number(value) * 1000) / 1000;
  if (!Number.isFinite(number)) return "";
  return Number.isInteger(number) ? String(number) : String(number);
}

function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function save() {
  saveState(state.data);
}

function applyTheme() {
  const choice = state.data.settings.theme;
  const dark = choice === "dark" || (choice !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#121411" : "#0f6b4e";
}

function weekInfo(date = state.date) {
  return weekNumber(state.data.settings.startDate, date);
}

function phaseInfo(date = state.date) {
  return phaseFor(weekInfo(date).week);
}

function sessionFor(exerciseId, date = state.date) {
  const block = state.data.settings.block;
  return state.data.sessions.find(
    (session) => session.exerciseId === exerciseId && session.date === date && session.block === block,
  );
}

function suggestionFor(exercise, date = state.date) {
  const info = weekInfo(date);
  return suggest({
    exercise,
    sessions: state.data.sessions,
    date,
    week: info.week,
    block: state.data.settings.block,
    startDate: state.data.settings.startDate,
    deloadMode: state.deloadMode[`${exercise.id}|${date}`],
  });
}

function draftFor(exercise, suggestion, session) {
  const count = session?.sets.length || 0;
  const metric = suggestion.metrics[Math.min(count, Math.max(suggestion.metrics.length - 1, 0))];
  let load = suggestion.load;
  if (session?.sets.length) load = session.sets[session.sets.length - 1].load;
  return {
    load: load == null ? "" : formatNum(load),
    metric: metric == null ? "" : formatNum(metric),
    formGood: session ? session.formGood !== false : true,
  };
}

function readDraft() {
  const load = document.querySelector("input[data-field='load']");
  const metric = document.querySelector("input[data-field='metric']");
  const form = document.querySelector("input[data-field='form']");
  return {
    load: load ? load.value : state.draft.load,
    metric: metric ? metric.value : state.draft.metric,
    formGood: form ? form.checked : state.draft.formGood !== false,
  };
}

function stepSize(exercise, field) {
  if (field === "metric") {
    if (exercise.entry === "time" || exercise.entry === "distance") return 5;
    return 1;
  }
  if (exercise.entry === "conditioning") return 1;
  if (exercise.progress === "upper") return 2.5;
  return 5;
}

function render() {
  const previous = state._view;
  const y = window.scrollY;
  applyTheme();
  document.title = titleFor();
  app.innerHTML = asString(html`<div class="frame">${nest([
    state.updateReady ? html`<button class="update" type="button" data-action="update">Update ready. Tap to reload.</button>` : "",
    viewBody(),
    showTabs() ? tabs() : "",
    state.modal ? modal() : "",
    state.toast ? html`<p class="toast" role="status">${state.toast}</p>` : "",
  ])}</div>`);
  if (previous === state.view) window.scrollTo(0, y);
  else window.scrollTo(0, 0);
  state._view = state.view;
}

function titleFor() {
  if (state.view === "exercise") {
    const found = findExercise(state.exerciseId);
    return found ? `Workout · ${found.exercise.name}` : "Workout";
  }
  if (state.view === "history" || state.view === "history-detail") return "Workout · History";
  if (state.view === "settings") return "Workout · Settings";
  const day = dayPlan(state.date);
  return day ? `Workout · ${day.name}` : "Workout";
}

function showTabs() {
  return state.view !== "exercise";
}

function viewBody() {
  if (state.view === "exercise") return exerciseView();
  if (state.view === "history") return historyView();
  if (state.view === "history-detail") return historyDetail();
  if (state.view === "settings") return settingsView();
  return todayView();
}

function tabs() {
  const items = [
    ["today", "Today", iconToday()],
    ["history", "History", iconHistory()],
    ["settings", "Settings", iconSettings()],
  ];
  return html`<nav class="tabs" aria-label="Sections">${nest(items.map(([id, label, icon]) => html`
    <button type="button" class="tab ${state.view === id || (id === "history" && state.view === "history-detail") ? "is-on" : ""}" data-action="tab" data-tab="${id}" aria-current="${state.view === id ? "page" : "false"}">
      ${raw(icon)}
      <span>${label}</span>
    </button>`))}</nav>`;
}

function todayView() {
  const day = dayPlan(state.date);
  const info = weekInfo();
  const phase = phaseInfo();
  const isToday = state.date === todayISO();
  return html`<main class="screen">
    ${header(day, info, phase, isToday)}
    ${state.rest ? restBanner() : ""}
    ${phaseBanner(info, phase)}
    ${day.kind === "off" ? offDay(day) : gymDay(day)}
  </main>`;
}

function header(day, info, phase, isToday) {
  return html`<header class="top">
    <div class="top-row">
      <p class="brand">Workout</p>
      <p class="chip ${phaseClass(phase.id)}">${weekLabel(info)} · ${phase.name}</p>
    </div>
    <div class="date-bar">
      <button type="button" class="icon-btn" data-action="shift-day" data-delta="-1" aria-label="Previous day">${raw(chevron("left"))}</button>
      <div class="date-copy">
        <p class="eyebrow">${isToday ? "Today" : "Viewing"}</p>
        <h1>${formatDayHeading(state.date)}</h1>
      </div>
      <button type="button" class="icon-btn" data-action="shift-day" data-delta="1" aria-label="Next day" ${state.date >= todayISO() ? "disabled" : ""}>${raw(chevron("right"))}</button>
    </div>
    ${info.notStarted ? html`<p class="note">This day is before week 1. You can still log it. Change the start date in Settings if the block already began.</p>` : ""}
    ${day.kind === "gym" ? html`<p class="session-line">${day.session}</p><p class="session-sub">${day.duration}</p>` : ""}
  </header>`;
}

function weekLabel(info) {
  const block = state.data.settings.block;
  if (info.notStarted) {
    const n = info.daysUntilStart;
    return `Starts in ${n} day${n === 1 ? "" : "s"}`;
  }
  if (info.week > 12) return `Block ${block} finished`;
  return `Block ${block} · Week ${info.week} of 12`;
}

function phaseClass(id) {
  if (id === "deload") return "chip-info";
  if (id === "complete") return "chip-warn";
  if (id === "build") return "chip-brass";
  return "chip-accent";
}

function phaseBanner(info, phase) {
  if (info.notStarted) return "";
  if (info.week > 12) {
    return html`<section class="banner banner-warn">
      <h2>This 12-week block is finished</h2>
      <p>Start a new block from the weights you have now. Week 1 goes back to learning the lifts, with no increases until week 5.</p>
      <button type="button" class="btn btn-primary" data-action="ask-new-block">Start a new 12-week block</button>
    </section>`;
  }
  if (phase.id === "deload") {
    return html`<section class="banner banner-info">
      <h2>Week 12 is a deload</h2>
      <p>One fewer set on each exercise, or about 10–20% lighter. Nothing goes up. When the week ends, you can start the next block from these weights.</p>
    </section>`;
  }
  if (info.week === 1 && state.date === state.data.settings.startDate) {
    return html`<p class="note">Week 1 starts today. Move the start date in Settings if you began earlier.</p>`;
  }
  return "";
}

function offDay(day) {
  return html`<section class="hero">
    <p class="eyebrow">Moving day</p>
    <h2>${day.session}</h2>
    <p>${GYM_NOTE}</p>
  </section>
  <p class="safety">${SAFETY}</p>`;
}

function gymDay(day) {
  const checks = state.data.checks[state.date] || {};
  let done = 0;
  const cards = day.exercises.map((exercise, index) => {
    const suggestion = suggestionFor(exercise);
    const session = sessionFor(exercise.id);
    const finished = session && session.sets.length >= suggestion.sets;
    if (finished) done += 1;
    const status = finished ? "Done" : session?.sets.length ? `${session.sets.length}/${suggestion.sets}` : "Log";
    const summary = formatSuggestion(exercise, suggestion);
    return html`<li>
      <button type="button" class="exercise ${finished ? "is-done" : ""}" data-action="open-exercise" data-id="${exercise.id}">
        <span class="ex-index">${finished ? "✓" : index + 1}</span>
        <span class="ex-body">
          <span class="ex-name">${exercise.name}</span>
          <span class="ex-meta">${formatPrescription(exercise)} · ${exercise.restLabel}</span>
          <span class="ex-cue">${exercise.detail}</span>
          <span class="ex-next">${finished ? "Logged" : `${suggestion.headline} · ${summary}`}</span>
        </span>
        <span class="badge">${status}</span>
      </button>
    </li>`;
  });
  return html`
    <p class="progress-line">${done} of ${day.exercises.length} exercises logged</p>
    ${checklist("warmup", "Warm-up", WARMUP, checks.warmup)}
    <ol class="exercises">${nest(cards)}</ol>
    ${checklist("cooldown", "Cooldown", COOLDOWN, checks.cooldown)}
    <p class="safety">${SAFETY}</p>`;
}

function checklist(group, title, block, marks = []) {
  return html`<section class="card">
    <div class="card-head">
      <h2>${title}</h2>
      <span>${block.duration}</span>
    </div>
    <p class="note">${block.note}</p>
    <ol class="checks">${nest(block.steps.map((step, index) => html`
      <li>
        <button type="button" class="check-row ${marks?.[index] ? "is-on" : ""}" data-action="toggle-check" data-group="${group}" data-index="${index}" aria-pressed="${marks?.[index] ? "true" : "false"}">
          <span class="box" aria-hidden="true">${marks?.[index] ? "✓" : ""}</span>
          <span>
            <span class="check-title">${step.title}</span>
            <span class="check-detail">${step.detail}</span>
          </span>
        </button>
      </li>`))}</ol>
  </section>`;
}

function restBanner() {
  const left = Math.max(0, state.rest.until - Date.now());
  const label = state.rest.fired ? "Rest is up" : `Rest ${formatClock(left)}`;
  return html`<button type="button" class="rest-banner" data-action="open-exercise" data-id="${state.rest.exerciseId}">
    <span data-clock>${label}</span>
    <span>${state.rest.name}</span>
  </button>`;
}

function exerciseView() {
  const found = findExercise(state.exerciseId);
  if (!found) {
    state.view = "today";
    return todayView();
  }
  const { day, exercise } = found;
  if (state.rest && state.rest.exerciseId === exercise.id) return restView(exercise);
  const suggestion = suggestionFor(exercise);
  const session = sessionFor(exercise.id);
  const logged = session?.sets.length || 0;
  const finished = logged >= suggestion.sets && !state.extra;
  if (!state._draftReady) {
    state.draft = draftFor(exercise, suggestion, session);
    state._draftReady = true;
  }
  return html`<main class="screen screen-exercise">
    <header class="subhead">
      <button type="button" class="text-back" data-action="back">Today</button>
      <p class="eyebrow">${day.name} · ${day.session}</p>
      <h1>${exercise.name}</h1>
      <p class="ex-meta">${formatPrescription(exercise)} · ${exercise.restLabel}${exercise.perSide ? " · each side" : ""}</p>
      <p class="cue">${exercise.detail}</p>
    </header>
    <section class="suggestion tone-${toneFor(suggestion.code)}">
      <p class="eyebrow">${suggestion.phaseName}</p>
      <h2>${suggestion.headline}</h2>
      <p>${suggestion.detail}</p>
      ${suggestion.alternate && !logged ? html`<button type="button" class="btn btn-ghost" data-action="deload-mode" data-mode="${suggestion.alternate.mode}">${suggestion.alternate.label}</button>` : ""}
    </section>
    ${session?.sets.length ? html`<ol class="sets">${nest(session.sets.map((set, index) => setRow(exercise, set, index)))}</ol>` : ""}
    ${finished ? doneDock() : loggerDock(exercise, suggestion, logged)}
  </main>`;
}

function toneFor(code) {
  if (code === "add-load" || code === "conditioning-bump-incline" || code === "conditioning-bump-time") return "add";
  if (code === "cut") return "cut";
  if (String(code).startsWith("deload") || code === "conditioning-deload") return "deload";
  return "steady";
}

function setRow(exercise, set, index) {
  const loadStep = stepSize(exercise, "load");
  const metricStep = stepSize(exercise, "metric");
  return html`<li class="set-row">
    <div class="set-top">
      <span>Set ${index + 1}</span>
      <strong>${formatLogged(exercise, set)}</strong>
      <button type="button" data-action="remove-set" data-index="${index}">Remove</button>
    </div>
    <div class="set-nudges">
      ${exercise.entry === "reps" ? "" : html`<button type="button" data-action="nudge" data-index="${index}" data-field="load" data-delta="${-loadStep}">−${formatNum(loadStep)}</button>
        <button type="button" data-action="nudge" data-index="${index}" data-field="load" data-delta="${loadStep}">+${formatNum(loadStep)}</button>`}
      <button type="button" data-action="nudge" data-index="${index}" data-field="metric" data-delta="${-metricStep}">−${formatNum(metricStep)}</button>
      <button type="button" data-action="nudge" data-index="${index}" data-field="metric" data-delta="${metricStep}">+${formatNum(metricStep)}</button>
    </div>
  </li>`;
}

function formatLogged(exercise, set) {
  if (exercise.entry === "conditioning") return `${formatNum(set.metric)} min · ${formatNum(set.load)}%`;
  const unit = exercise.metricUnit === "reps" ? "" : ` ${exercise.metricUnit}`;
  const each = exercise.perSide ? " each" : "";
  if (exercise.entry === "reps" || (exercise.entry === "time" && !Number(set.load))) {
    return `${formatNum(set.metric)}${unit}${each}`;
  }
  return `${formatNum(set.load)} lb × ${formatNum(set.metric)}${unit}${each}`;
}

function loggerDock(exercise, suggestion, logged) {
  const setNumber = Math.min(logged + 1, suggestion.sets + (state.extra ? 1 : 0));
  const targetSets = state.extra ? logged + 1 : suggestion.sets;
  const fields = [];
  if (!suggestion.hideLoad && exercise.entry !== "reps") {
    fields.push(dial(exercise, "load", loadDialLabel(exercise), state.draft.load));
  }
  fields.push(dial(exercise, "metric", exercise.metricLabel, state.draft.metric));
  return html`<div class="dock">
    <p class="dock-kicker">Set ${setNumber} of ${targetSets}${exercise.perSide ? " · each side" : ""}</p>
    <div class="dials ${fields.length === 1 ? "is-single" : ""}">${nest(fields)}</div>
    <label class="form-check">
      <input type="checkbox" data-field="form" ${state.draft.formGood !== false ? "checked" : ""}>
      <span>Form was solid</span>
    </label>
    ${state.error ? html`<p class="error" role="alert" tabindex="-1">${state.error}</p>` : ""}
    <button type="button" class="btn btn-primary" data-action="log-set">Log set ${setNumber}</button>
  </div>`;
}

function loadDialLabel(exercise) {
  if (exercise.entry === "conditioning") return "Incline %";
  return exercise.loadLabel;
}

function dial(exercise, field, label, value) {
  const step = stepSize(exercise, field);
  return html`<div class="dial">
    <button type="button" data-action="step" data-field="${field}" data-delta="${-step}" aria-label="Decrease ${label} by ${formatNum(step)}">−<small>${formatNum(step)}</small></button>
    <label class="dial-readout">
      <span>${label}</span>
      <input data-field="${field}" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${value}">
    </label>
    <button type="button" data-action="step" data-field="${field}" data-delta="${step}" aria-label="Increase ${label} by ${formatNum(step)}">+<small>${formatNum(step)}</small></button>
  </div>`;
}

function doneDock() {
  return html`<div class="dock dock-done">
    <p class="done-note">All sets logged.</p>
    <button type="button" class="btn btn-primary" data-action="back">Back to today</button>
    <button type="button" class="btn btn-ghost" data-action="add-extra">Add a set</button>
  </div>`;
}

function restView(exercise) {
  const left = Math.max(0, state.rest.until - Date.now());
  const done = state.rest.fired || left <= 0;
  const total = (state.rest.total || exercise.restSec || 1) * 1000;
  const scale = done ? 0 : Math.max(0, Math.min(1, left / total));
  const session = sessionFor(exercise.id);
  const suggestion = suggestionFor(exercise);
  const logged = session?.sets.length || 0;
  const nextLabel = logged >= suggestion.sets ? "Next exercise" : `Next is set ${logged + 1} of ${suggestion.sets}`;
  return html`<section class="rest ${done ? "is-done" : ""}">
    <button type="button" class="text-back" data-action="back">Today</button>
    <p class="eyebrow">${done ? "Rest is up" : "Rest"}</p>
    <h1>${exercise.name}</h1>
    <p class="clock" data-clock role="timer" aria-live="off">${formatClock(left)}</p>
    <div class="rest-track" aria-hidden="true"><div data-fill style="transform: scaleX(${scale})"></div></div>
    <p class="rest-sub">${nextLabel}</p>
    <div class="rest-actions">
      <button type="button" class="btn btn-ghost" data-action="add-rest">+15s</button>
      <button type="button" class="btn btn-primary" data-action="skip-rest">${done ? "Continue" : "Skip"}</button>
    </div>
  </section>`;
}

function formatClock(ms) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return `${min}:${String(rem).padStart(2, "0")}`;
}

function historyView() {
  const groups = allExercises().map(({ day, exercise }) => ({ day, exercise, sessions: historySessions(exercise.id) }));
  const any = groups.some((group) => group.sessions.length);
  return html`<main class="screen">
    <header class="top plain">
      <p class="brand">History</p>
      <h1>By exercise</h1>
      <p class="session-sub">${any ? "The last time you logged each lift." : "Nothing logged yet. Finish a set and it will show up here."}</p>
    </header>
    ${nest(groupHistory(groups))}
  </main>`;
}

function groupHistory(groups) {
  const chunks = [];
  let lastDay = "";
  for (const group of groups) {
    if (group.day.id !== lastDay) {
      if (lastDay) chunks.push("</section>");
      chunks.push(`<section class="history-group"><h2>${escapeHtml(group.day.name)}</h2>`);
      lastDay = group.day.id;
    }
    const last = group.sessions[0];
    chunks.push(html`<button type="button" class="history-row" data-action="open-history" data-id="${group.exercise.id}">
      <span>
        <span class="ex-name">${group.exercise.name}</span>
        <span class="ex-meta">${last ? historyLine(group.exercise, last) : "No sessions yet"}</span>
      </span>
      <span aria-hidden="true">›</span>
    </button>`);
  }
  if (lastDay) chunks.push("</section>");
  return chunks;
}

function historySessions(exerciseId) {
  return state.data.sessions
    .filter((session) => session.exerciseId === exerciseId && session.sets.length)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.loggedAt || "").localeCompare(a.loggedAt || "")));
}

function historyLine(exercise, session) {
  const sets = session.sets.map((set) => formatLogged(exercise, set)).join(", ");
  return `${formatDayHeading(session.date)} · ${sets}`;
}

function historyDetail() {
  const found = findExercise(state.historyId);
  if (!found) {
    state.view = "history";
    return historyView();
  }
  const sessions = historySessions(found.exercise.id);
  return html`<main class="screen">
    <header class="subhead">
      <button type="button" class="text-back" data-action="back">History</button>
      <p class="eyebrow">${found.day.name}</p>
      <h1>${found.exercise.name}</h1>
      <p class="ex-meta">${formatPrescription(found.exercise)}</p>
    </header>
    ${sessions.length ? html`<ol class="past">${nest(sessions.map((session) => html`
      <li class="card past-card">
        <div class="card-head">
          <h2>${formatDayHeading(session.date)}</h2>
          <button type="button" data-action="ask-delete" data-id="${session.id}">Delete</button>
        </div>
        <p class="ex-meta">Block ${session.block} · Week ${session.week}${session.formGood === false ? " · form not solid" : ""}</p>
        <ul>${nest(session.sets.map((set, index) => html`<li>Set ${index + 1} · ${formatLogged(found.exercise, set)}</li>`))}</ul>
      </li>`))}</ol>` : html`<p class="note">No sessions for this exercise yet.</p>`}
  </main>`;
}

function settingsView() {
  const info = weekInfo(todayISO());
  const phase = phaseFor(info.week);
  const settings = state.data.settings;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  return html`<main class="screen">
    <header class="top plain">
      <p class="brand">Settings</p>
      <h1>This block</h1>
    </header>
    <section class="card">
      <h2>${weekLabel(info)}</h2>
      <p>${phase.name}. Week 1 is the start date below, not the calendar week. Phases change at the start of week 5 and week 9. Week 12 is the deload.</p>
      <label class="stack-label" for="start-date">Start date</label>
      <input id="start-date" class="date-input" type="date" data-action="start-date" value="${settings.startDate}">
    </section>
    <section class="card">
      <h2>Appearance</h2>
      <div class="seg" role="group" aria-label="Theme">
        ${nest(["system", "light", "dark"].map((theme) => html`<button type="button" class="${settings.theme === theme ? "is-on" : ""}" data-action="theme" data-theme="${theme}" aria-pressed="${settings.theme === theme ? "true" : "false"}">${theme}</button>`))}
      </div>
    </section>
    <section class="card">
      <h2>Backup</h2>
      <p>The log stays on this phone. Export a JSON file before you clear the browser, and import it on a new phone.</p>
      <button type="button" class="btn btn-primary" data-action="export">Export backup</button>
      <button type="button" class="btn btn-ghost" data-action="pick-import">Import backup</button>
      <input id="import-file" class="sr-only" type="file" accept="application/json,.json" data-action="import-file">
    </section>
    <section class="card">
      <h2>Rest timer</h2>
      <p>When a rest ends, the phone vibrates or beeps if it can. Alerts also ping you if the screen is locked and the phone allows them.</p>
      <button type="button" class="btn btn-ghost" data-action="alerts">${settings.alerts ? "Rest alerts on" : "Allow rest alerts"}</button>
    </section>
    ${info.week >= 12 ? html`<section class="card">
      <h2>Next block</h2>
      <p>Keeps every logged weight and starts week 1 today. Weeks 1–4 hold those weights.</p>
      <button type="button" class="btn btn-primary" data-action="ask-new-block">Start a new 12-week block</button>
    </section>` : ""}
    ${standalone ? "" : html`<section class="card">
      <h2>Install</h2>
      <p>${isIOS() ? "On iPhone, tap Share, then Add to Home Screen. The name on the icon is Workout." : "Install Workout to the home screen so it opens full screen and works offline."}</p>
      ${state.deferredInstall ? html`<button type="button" class="btn btn-primary" data-action="install">Install</button>` : ""}
    </section>`}
    <p class="safety">${SAFETY}</p>
  </main>`;
}

function isIOS() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function modal() {
  const { title, body, confirm, tone } = state.modal;
  return html`<div class="modal-back">
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <h2 id="modal-title">${title}</h2>
      <p>${body}</p>
      <button type="button" class="btn ${tone === "danger" ? "btn-danger" : "btn-primary"}" data-action="modal-confirm">${confirm}</button>
      <button type="button" class="btn btn-ghost" data-action="modal-cancel">Cancel</button>
    </div>
  </div>`;
}

function handle(button) {
  const action = button.dataset.action;
  if (action === "tab") {
    state.view = button.dataset.tab;
    state.exerciseId = null;
    state.extra = false;
    state._draftReady = false;
    return;
  }
  if (action === "shift-day") {
    const next = addDays(state.date, Number(button.dataset.delta));
    if (next > todayISO()) return;
    state.date = next;
    return;
  }
  if (action === "toggle-check") {
    const key = state.date;
    const checks = state.data.checks[key] || {};
    const group = button.dataset.group;
    const list = Array.isArray(checks[group]) ? checks[group].slice() : [];
    const index = Number(button.dataset.index);
    list[index] = !list[index];
    checks[group] = list;
    state.data.checks[key] = checks;
    save();
    return;
  }
  if (action === "open-exercise") {
    state.view = "exercise";
    state.exerciseId = button.dataset.id;
    state.extra = false;
    state.error = "";
    state._draftReady = false;
    return;
  }
  if (action === "back") {
    state.view = state.view === "history-detail" ? "history" : "today";
    state.exerciseId = null;
    state.extra = false;
    state._draftReady = false;
    return;
  }
  if (action === "step") {
    const found = findExercise(state.exerciseId);
    if (!found) return;
    const draft = readDraft();
    const field = button.dataset.field;
    const current = draft[field] === "" ? 0 : Number(draft[field]);
    if (!Number.isFinite(current)) return;
    draft[field] = formatNum(Math.max(0, current + Number(button.dataset.delta)));
    state.draft = draft;
    state.error = "";
    state._draftReady = true;
    return;
  }
  if (action === "log-set") {
    logSet();
    return;
  }
  if (action === "remove-set") {
    const session = sessionFor(state.exerciseId);
    if (!session) return;
    session.sets.splice(Number(button.dataset.index), 1);
    if (!session.sets.length) {
      state.data.sessions = state.data.sessions.filter((item) => item !== session);
    }
    save();
    state.extra = false;
    state._draftReady = false;
    return;
  }
  if (action === "nudge") {
    const session = sessionFor(state.exerciseId);
    const set = session?.sets[Number(button.dataset.index)];
    if (!set) return;
    const next = Math.round((Number(set[button.dataset.field]) + Number(button.dataset.delta)) * 1000) / 1000;
    if (next < 0) return;
    set[button.dataset.field] = next;
    save();
    return;
  }
  if (action === "add-extra") {
    state.extra = true;
    state._draftReady = false;
    return;
  }
  if (action === "deload-mode") {
    state.deloadMode[`${state.exerciseId}|${state.date}`] = button.dataset.mode;
    state._draftReady = false;
    return;
  }
  if (action === "skip-rest") {
    state.rest = null;
    sessionStorage.removeItem("workout-rest");
    state._draftReady = false;
    return;
  }
  if (action === "add-rest") {
    if (!state.rest) return;
    const base = Math.max(state.rest.until, Date.now());
    state.rest.until = base + 15000;
    state.rest.fired = false;
    state.rest.total = Math.max(15, Math.round((state.rest.until - Date.now()) / 1000));
    persistRest();
    return;
  }
  if (action === "open-history") {
    state.view = "history-detail";
    state.historyId = button.dataset.id;
    return;
  }
  if (action === "ask-delete") {
    const id = button.dataset.id;
    state.modal = {
      title: "Delete this session?",
      body: "It’s removed from this phone. Export a backup first if you might want it back.",
      confirm: "Delete",
      tone: "danger",
      run: () => {
        state.data.sessions = state.data.sessions.filter((session) => session.id !== id);
        save();
      },
    };
    return;
  }
  if (action === "modal-cancel") {
    state.modal = null;
    return;
  }
  if (action === "modal-confirm") {
    const run = state.modal?.run;
    state.modal = null;
    run?.();
    return;
  }
  if (action === "ask-new-block") {
    state.modal = {
      title: "Start a new 12-week block?",
      body: "Week 1 starts today. Your log stays, and the next suggestions use the weights you have now. Weeks 1–4 keep those weights.",
      confirm: "Start block",
      tone: "primary",
      run: () => {
        state.data.settings.block += 1;
        state.data.settings.startDate = todayISO();
        state.date = todayISO();
        state.view = "today";
        state.toast = "New block started from your current weights.";
        save();
        armToast();
      },
    };
    return;
  }
  if (action === "theme") {
    state.data.settings.theme = button.dataset.theme;
    save();
    return;
  }
  if (action === "export") {
    exportBackup();
    return;
  }
  if (action === "pick-import") {
    document.querySelector("#import-file")?.click();
    return false;
  }
  if (action === "alerts") {
    enableAlerts();
    return;
  }
  if (action === "install") {
    state.deferredInstall?.prompt();
    state.deferredInstall = null;
    return;
  }
  if (action === "update") {
    navigator.serviceWorker?.getRegistration().then((reg) => reg?.waiting?.postMessage("skip-waiting"));
  }
}

function logSet() {
  const found = findExercise(state.exerciseId);
  if (!found) return;
  const exercise = found.exercise;
  unlockAudio();
  const draft = readDraft();
  state.draft = draft;
  state._draftReady = true;
  const metric = Number(draft.metric);
  if (!Number.isFinite(metric) || metric <= 0) {
    state.error = `Add the ${exercise.metricLabel.toLowerCase()}.`;
    return;
  }
  const load = draft.load === "" ? 0 : Number(draft.load);
  if (!Number.isFinite(load) || load < 0) {
    state.error = exercise.entry === "conditioning" ? "Incline needs to be a number." : "Weight needs to be a number.";
    return;
  }
  const info = weekInfo();
  let session = sessionFor(exercise.id);
  const set = { load, metric };
  if (!session) {
    session = {
      id: uid(),
      exerciseId: exercise.id,
      date: state.date,
      loggedAt: new Date().toISOString(),
      week: info.week,
      block: state.data.settings.block,
      formGood: draft.formGood,
      sets: [set],
    };
    state.data.sessions.push(session);
  } else {
    session.sets.push(set);
    session.formGood = draft.formGood;
    session.loggedAt = new Date().toISOString();
  }
  save();
  state.error = "";
  state.extra = false;
  state._draftReady = false;
  if (exercise.restSec) startRest(exercise);
  else {
    state.rest = null;
    sessionStorage.removeItem("workout-rest");
  }
  if (navigator.vibrate) navigator.vibrate(12);
}

function startRest(exercise) {
  state.rest = {
    exerciseId: exercise.id,
    name: exercise.name,
    until: Date.now() + exercise.restSec * 1000,
    fired: false,
    total: exercise.restSec,
  };
  persistRest();
}

function persistRest() {
  if (!state.rest) sessionStorage.removeItem("workout-rest");
  else sessionStorage.setItem("workout-rest", JSON.stringify(state.rest));
}

function tickRest() {
  if (!state.rest) return;
  const left = state.rest.until - Date.now();
  const clock = document.querySelector("[data-clock]");
  if (clock && state.view === "exercise" && !state.rest.fired) clock.textContent = formatClock(Math.max(0, left));
  if (clock && state.view !== "exercise" && !state.rest.fired) {
    clock.textContent = `Rest ${formatClock(Math.max(0, left))}`;
  }
  const fill = document.querySelector("[data-fill]");
  if (fill && state.rest.total) {
    fill.style.transform = `scaleX(${Math.max(0, Math.min(1, left / (state.rest.total * 1000)))})`;
  }
  if (left <= 0 && !state.rest.fired) {
    state.rest.fired = true;
    persistRest();
    playDone(state.rest.name);
    render();
  }
}

function playDone(name) {
  if (navigator.vibrate) navigator.vibrate([180, 80, 180, 80, 360]);
  try {
    const ctx = unlockAudio();
    if (ctx) {
      [0, 0.18].forEach((offset, index) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = index === 0 ? 740 : 980;
        const start = ctx.currentTime + offset;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.24);
      });
    }
  } catch {
    /* sound is optional */
  }
  if (
    document.hidden &&
    state.data.settings.alerts &&
    "Notification" in window &&
    Notification.permission === "granted"
  ) {
    try {
      new Notification("Rest is up", { body: name, tag: "workout-rest" });
    } catch {
      /* notifications are optional */
    }
  }
}

function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state.data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `workout-backup-${todayISO()}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  state.toast = "Backup downloaded.";
  armToast();
}

function armToast() {
  const text = state.toast;
  setTimeout(() => {
    if (state.toast === text) {
      state.toast = "";
      render();
    }
  }, 2600);
}

function enableAlerts() {
  if (!("Notification" in window)) {
    state.toast = "This phone doesn’t support alerts. The timer still uses sound or vibration.";
    armToast();
    return;
  }
  Notification.requestPermission().then((result) => {
    state.data.settings.alerts = result === "granted";
    save();
    state.toast = result === "granted" ? "Rest alerts on." : "Alerts stay off. Sound or vibration still runs when the page is open.";
    armToast();
    render();
  });
}

function onImport(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const incoming = normalize(JSON.parse(String(reader.result)), todayISO());
      state.modal = {
        title: "Replace this phone’s log?",
        body: `The backup has ${incoming.sessions.length} session${incoming.sessions.length === 1 ? "" : "s"}. Importing replaces the log on this phone.`,
        confirm: "Replace log",
        tone: "danger",
        run: () => {
          state.data = incoming;
          state.date = todayISO();
          state.view = "today";
          save();
          applyTheme();
          state.toast = "Backup imported.";
          armToast();
        },
      };
      render();
    } catch (error) {
      state.toast = error.message || "Couldn’t read that file.";
      armToast();
      render();
    }
  };
  reader.readAsText(file);
}

function chevron(direction) {
  const points = direction === "left" ? "14 4 6 12 14 20" : "10 4 18 12 10 20";
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function iconToday() {
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 3v4M16 3v4M4 10h16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function iconHistory() {
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function iconSettings() {
  return `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
}

function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).then((reg) => {
    const flag = () => {
      if (reg.waiting && navigator.serviceWorker.controller) {
        state.updateReady = true;
        render();
      }
    };
    flag();
    reg.addEventListener("updatefound", () => {
      reg.installing?.addEventListener("statechange", flag);
    });
  }).catch(() => {});
  let reloading = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloading || !state.updateReady) return;
    reloading = true;
    window.location.reload();
  });
}

function boot() {
  state.data = loadState(todayISO());
  state.date = todayISO();
  applyTheme();
  restoreRest();
  render();
  setInterval(tickRest, 250);
  document.addEventListener("visibilitychange", tickRest);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (state.data.settings.theme === "system") render();
  });
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    state.deferredInstall = event;
    if (state.view === "settings") render();
  });
  document.addEventListener("pointerdown", () => unlockAudio(), { passive: true });
  registerSW();
}

function restoreRest() {
  try {
    const rawRest = sessionStorage.getItem("workout-rest");
    if (!rawRest) return;
    const rest = JSON.parse(rawRest);
    if (!rest?.until) return;
    if (Date.now() - rest.until > 15000) {
      sessionStorage.removeItem("workout-rest");
      return;
    }
    state.rest = rest;
    if (rest.until <= Date.now() && !rest.fired) {
      rest.fired = true;
      playDone(rest.name);
    }
  } catch {
    sessionStorage.removeItem("workout-rest");
  }
}

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || button.dataset.action === "import-file") return;
  if (handle(button) !== false) render();
});

app.addEventListener("input", (event) => {
  const field = event.target.dataset.field;
  if (!field || field === "form") return;
  state.draft[field] = event.target.value;
  state._draftReady = true;
  if (state.error) {
    state.error = "";
    document.querySelector(".error")?.remove();
  }
});

app.addEventListener("change", (event) => {
  if (event.target.dataset.field === "form") {
    state.draft.formGood = event.target.checked;
    state._draftReady = true;
    const session = sessionFor(state.exerciseId);
    if (session) {
      session.formGood = event.target.checked;
      save();
    }
    return;
  }
  if (event.target.dataset.action === "start-date") {
    const value = event.target.value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      state.data.settings.startDate = value;
      save();
      render();
    }
    return;
  }
  if (event.target.dataset.action === "import-file") {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onImport(file);
  }
});

app.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.matches("[data-field='load'], [data-field='metric']")) {
    event.preventDefault();
    logSet();
    render();
  }
});

boot();
