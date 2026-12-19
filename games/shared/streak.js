/**
 * Local plank history: calendar dates and seconds held.
 * games.plank.days stores { "YYYY-MM-DD": seconds }.
 */

export const PLANK_KEY = "games.plank.days";
const KEEP_DAYS = 21;

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) { /* private mode */ }
  return null;
}

export function localDay(when) {
  const d = when instanceof Date ? when : new Date(when == null ? Date.now() : when);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return y + "-" + m + "-" + day;
}

function shiftDay(iso, delta) {
  const parts = String(iso).split("-");
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]) + delta);
  return localDay(d);
}

function readDays(storage) {
  const store = storeOf(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(PLANK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out = {};
    for (const key of Object.keys(parsed)) {
      const n = Number(parsed[key]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && n > 0) out[key] = n;
    }
    return out;
  } catch (err) {
    return {};
  }
}

function writeDays(days, storage) {
  const store = storeOf(storage);
  if (!store) return;
  try { store.setItem(PLANK_KEY, JSON.stringify(days)); } catch (err) { /* storage blocked */ }
}

function prune(days, today) {
  const keep = {};
  let cursor = today;
  for (let i = 0; i < KEEP_DAYS; i++) {
    if (days[cursor] > 0) keep[cursor] = days[cursor];
    cursor = shiftDay(cursor, -1);
  }
  return keep;
}

/** Add held seconds to today's local date. Sessions under 1s are ignored. */
export function recordPlank(seconds, storage, when) {
  const held = Math.max(0, Math.floor(Number(seconds) || 0));
  if (held < 1) return readDays(storage);
  const today = localDay(when);
  const days = prune(readDays(storage), today);
  days[today] = (days[today] || 0) + held;
  writeDays(days, storage);
  return days;
}

export function plankStreak(days, when) {
  const map = days || {};
  const today = localDay(when);
  let cursor = map[today] > 0 ? today : shiftDay(today, -1);
  let n = 0;
  while (map[cursor] > 0) {
    n += 1;
    cursor = shiftDay(cursor, -1);
  }
  return n;
}

export function weekSeconds(days, when) {
  const map = days || {};
  let total = 0;
  let cursor = localDay(when);
  for (let i = 0; i < 7; i++) {
    total += map[cursor] > 0 ? map[cursor] : 0;
    cursor = shiftDay(cursor, -1);
  }
  return total;
}

export function formatStreak(n) {
  const days = Math.max(0, n | 0);
  if (days <= 0) return "";
  return days + "-day streak";
}

export function formatWeek(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s < 60) return s + "s this week";
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? m + "m " + r + "s this week" : m + "m this week";
}

export function plankSummary(storage, when) {
  const days = readDays(storage);
  const streak = plankStreak(days, when);
  const week = weekSeconds(days, when);
  return {
    streak: streak,
    week: week,
    streakLabel: formatStreak(streak),
    weekLabel: formatWeek(week)
  };
}

export function snapshotPlank(storage) {
  return Object.assign({}, readDays(storage));
}

export function restorePlank(days, storage) {
  writeDays(days && typeof days === "object" ? days : {}, storage);
}

export function clearPlank(storage) {
  const store = storeOf(storage);
  if (!store) return;
  try { store.removeItem(PLANK_KEY); } catch (err) { /* storage blocked */ }
}
