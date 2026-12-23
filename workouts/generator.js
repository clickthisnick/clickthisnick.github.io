import { exerciseById, libraryFor } from "./exercises.js";

export const DURATIONS = [10, 15, 20, 30];
export const FOCUSES = ["full", "upper", "lower", "core", "cardio", "mobility"];
export const LEVELS = { beginner: 1, intermediate: 2, advanced: 3 };

const FOCUS_CYCLE = {
  full: ["push", "lower", "pull", "core", "cardio"],
  upper: ["push", "pull", "core", "push", "pull"],
  lower: ["lower", "core", "lower", "cardio"],
  core: ["core", "pull", "core", "lower"],
  cardio: ["cardio", "lower", "cardio", "core", "push"],
  mobility: ["mobility", "core", "mobility", "lower"]
};

function mulberry32(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function timingFor(levelName, focus) {
  if (focus === "mobility") {
    return { work: 40, rest: 10, ready: 5 };
  }
  if (levelName === "beginner") return { work: 30, rest: 20, ready: 8 };
  if (levelName === "advanced") return { work: 45, rest: 12, ready: 6 };
  return { work: 40, rest: 15, ready: 7 };
}

function phaseBudget(durationMin) {
  const total = durationMin * 60;
  const warmup = durationMin <= 10 ? 80 : durationMin <= 15 ? 110 : durationMin <= 20 ? 140 : 180;
  const cooldown = durationMin <= 10 ? 70 : durationMin <= 15 ? 90 : durationMin <= 20 ? 110 : 150;
  return { total, warmup, cooldown, main: total - warmup - cooldown };
}

function candidates(pool, phase, group, used, lastGroup) {
  let list = pool.filter((item) => item.phase === phase && (!group || item.group === group || (group === "mobility" && item.group === "mobility")));
  if (phase === "main" && group === "mobility") {
    list = pool.filter((item) => item.phase === "cooldown" || item.group === "mobility");
  }
  const unused = list.filter((item) => !used.has(item.id) && item.group !== lastGroup);
  if (unused.length) return unused;
  const unusedAny = list.filter((item) => !used.has(item.id));
  if (unusedAny.length) return unusedAny;
  const rotated = list.filter((item) => item.group !== lastGroup);
  return rotated.length ? rotated : list;
}

function take(rng, pool, phase, group, used, lastGroup) {
  let list = candidates(pool, phase, group, used, lastGroup);
  if (!list.length && phase === "main") {
    list = pool.filter((item) => (!group || item.group === group || item.phase === group) && item.group !== lastGroup);
    if (!list.length) list = pool.filter((item) => !group || item.group === group);
  }
  if (!list.length) return null;
  const choice = pick(rng, list);
  used.add(choice.id);
  return choice;
}

function blockSeconds(items) {
  return items.reduce((sum, item) => sum + item.work + item.rest, 0);
}

function fillPhase(rng, pool, phase, groups, seconds, timing, used) {
  const items = [];
  let lastGroup = "";
  let guard = 0;
  while (blockSeconds(items) < seconds && guard < 40) {
    const group = groups[items.length % groups.length];
    const exercise = take(rng, pool, phase, group, used, lastGroup);
    if (!exercise) break;
    const work = phase === "cooldown" ? Math.max(timing.work, 30) : timing.work;
    const rest = phase === "cooldown" ? 8 : timing.rest;
    items.push({
      id: exercise.id,
      name: exercise.name,
      phase,
      group: exercise.group,
      work,
      rest: items.length === 0 && phase !== "main" ? Math.min(rest, 10) : rest
    });
    lastGroup = exercise.group;
    guard += 1;
  }
  if (items.length) items[items.length - 1].rest = phase === "main" ? timing.rest : 6;
  return items;
}

export function generateWorkout(options) {
  const opts = options || {};
  const durationMin = DURATIONS.includes(opts.duration) ? opts.duration : 15;
  const focus = FOCUSES.includes(opts.focus) ? opts.focus : "full";
  const difficulty = LEVELS[opts.difficulty] ? opts.difficulty : "intermediate";
  const quiet = !!opts.quiet;
  const seed = Number.isFinite(opts.seed) ? opts.seed : Date.now();
  const rng = mulberry32(seed);
  const level = LEVELS[difficulty];
  const pool = libraryFor({ quiet, level });
  const timing = timingFor(difficulty, focus);
  const budget = phaseBudget(durationMin);
  const used = new Set();

  const warmupGroups = focus === "mobility"
    ? ["mobility", "core", "mobility"]
    : ["mobility", "cardio", "mobility", "lower"];
  const mainGroups = FOCUS_CYCLE[focus];
  const cooldownGroups = ["mobility", "mobility", "core"];

  const warmupPool = pool.filter((item) => item.phase === "warmup" || item.phase === "cooldown");
  const mainPool = focus === "mobility"
    ? pool.filter((item) => item.phase === "cooldown" || item.group === "core" || item.group === "mobility" || item.phase === "warmup")
    : pool.filter((item) => item.phase === "main");
  const cooldownPool = pool.filter((item) => item.phase === "cooldown");

  const warmup = fillPhase(rng, warmupPool, "warmup", warmupGroups, budget.warmup, { work: 25, rest: 8 }, used);
  const main = fillPhase(rng, mainPool, "main", mainGroups, budget.main, timing, used);
  const cooldown = fillPhase(rng, cooldownPool, "cooldown", cooldownGroups, budget.cooldown, { work: 35, rest: 8 }, used);

  const exercises = warmup.concat(main, cooldown).map((item, index, all) => {
    const copy = Object.assign({}, item);
    if (index === all.length - 1) copy.rest = 0;
    return copy;
  });

  return {
    seed,
    duration: durationMin,
    focus,
    difficulty,
    quiet,
    ready: timing.ready,
    exercises,
    plannedSeconds: exercises.reduce((sum, item) => sum + item.work + item.rest, 0) + timing.ready
  };
}

export function swapExercise(workout, index, options) {
  const current = workout.exercises[index];
  if (!current) return workout;
  const level = LEVELS[workout.difficulty] || 2;
  const pool = libraryFor({ quiet: workout.quiet, level }).filter((item) => {
    if (item.id === current.id) return false;
    if (current.phase === "main") return item.phase === "main" && item.group === current.group;
    return item.phase === current.phase;
  });
  const fallback = libraryFor({ quiet: workout.quiet, level }).filter((item) => item.id !== current.id && item.phase === current.phase);
  const choices = pool.length ? pool : fallback;
  if (!choices.length) return workout;
  const rng = mulberry32((workout.seed || 1) + index * 97 + ((options && options.nonce) || Date.now()));
  const next = pick(rng, choices);
  const exercises = workout.exercises.map((item, i) => {
    if (i !== index) return item;
    return Object.assign({}, item, { id: next.id, name: next.name, group: next.group });
  });
  return Object.assign({}, workout, { exercises });
}

export function hydrateExercise(slot) {
  const base = exerciseById(slot.id);
  return Object.assign({}, base || {}, slot);
}

export function consecutiveGroupClash(workout) {
  const list = workout.exercises.filter((item) => item.phase === "main");
  for (let i = 1; i < list.length; i++) {
    if (list[i].group === list[i - 1].group && list[i].group !== "mobility") return true;
  }
  return false;
}
