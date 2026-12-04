import { todayISO } from "./dates.js";

export const STORAGE_KEY = "workout-app-v1";

export function emptyState(today = todayISO()) {
  return {
    version: 1,
    settings: {
      startDate: today,
      theme: "system",
      block: 1,
      alerts: false,
    },
    sessions: [],
    checks: {},
  };
}

function uid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalize(input, today = todayISO()) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("That file is not a workout backup.");
  }
  if (!Array.isArray(input.sessions)) throw new Error("That backup is missing sessions.");

  const sessions = input.sessions.map((session, index) => {
    const label = `Session ${index + 1}`;
    if (!session || typeof session.exerciseId !== "string" || !session.exerciseId) {
      throw new Error(`${label} has no exercise.`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(session.date || "")) {
      throw new Error(`${label} has a bad date.`);
    }
    if (!Array.isArray(session.sets)) throw new Error(`${label} is missing sets.`);
    const sets = session.sets.map((set) => ({
      load: set?.load == null || set.load === "" ? 0 : Number(set.load),
      metric: Number(set?.metric),
    }));
    if (sets.some((set) => !Number.isFinite(set.metric) || !Number.isFinite(set.load))) {
      throw new Error(`${label} has a set that isn’t a number.`);
    }
    return {
      id: typeof session.id === "string" && session.id ? session.id : uid(),
      exerciseId: session.exerciseId,
      date: session.date,
      loggedAt: typeof session.loggedAt === "string" ? session.loggedAt : new Date().toISOString(),
      week: Number.isFinite(Number(session.week)) ? Number(session.week) : 1,
      block: Number.isFinite(Number(session.block)) ? Number(session.block) : 1,
      formGood: session.formGood !== false,
      sets,
    };
  });

  const settings = input.settings && typeof input.settings === "object" ? input.settings : {};
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(settings.startDate || "") ? settings.startDate : today;
  const theme = ["system", "light", "dark"].includes(settings.theme) ? settings.theme : "system";
  const block = Number.isFinite(Number(settings.block)) && Number(settings.block) >= 1
    ? Math.floor(Number(settings.block))
    : 1;

  return {
    version: 1,
    settings: {
      startDate,
      theme,
      block,
      alerts: settings.alerts === true,
    },
    sessions,
    checks: input.checks && typeof input.checks === "object" && !Array.isArray(input.checks) ? input.checks : {},
  };
}

export function loadState(today = todayISO()) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState(today);
    return normalize(JSON.parse(raw), today);
  } catch {
    return emptyState(today);
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
