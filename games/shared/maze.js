/**
 * Perfect mazes for Marble Maze. Corridors are one cell wide, which is
 * enough for a ball whose radius is under half a cell. Holes sit off the
 * only start-to-goal path. A bad carve is thrown away and tried again.
 * Each maze takes its own seed. Gems sit on cells the ball can reach,
 * and the exit opens when the last gem is picked up.
 */

export const BALL_RADIUS = 0.28;

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 32-bit mix of Math.random and the clock, used when Web Crypto is missing. */
export function fallbackUint32(random, now) {
  const roll = typeof random === "function" ? random() : Math.random();
  const clock = typeof now === "function" ? now() : Date.now();
  return ((roll * 4294967296) ^ clock) >>> 0;
}

function randomUint32() {
  try {
    const webcrypto = typeof globalThis !== "undefined" ? globalThis.crypto : null;
    if (webcrypto && typeof webcrypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      webcrypto.getRandomValues(buf);
      return buf[0] >>> 0;
    }
  } catch (err) { /* Math.random plus the clock */ }
  return fallbackUint32();
}

/** A new 32-bit seed. Pass entropy() from a test to force the value. */
export function freshSeed(entropy) {
  const draw = typeof entropy === "function" ? entropy : randomUint32;
  return draw() >>> 0;
}

/**
 * Seed for one maze. An explicit seed, including 0, is kept so a hole can
 * restore the same board or a test can pin a layout. Otherwise each call
 * draws a new seed, and a run is not the old fixed sequence.
 */
export function mazeSeed(explicit, entropy) {
  if (explicit != null && explicit !== "") return Number(explicit) >>> 0;
  return freshSeed(entropy);
}

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const swap = list[i];
    list[i] = list[j];
    list[j] = swap;
  }
  return list;
}

function cell(grid, c, r) {
  if (r < 0 || c < 0 || r >= grid.length || c >= grid[0].length) return "#";
  return grid[r][c];
}

/** The five probes Marble Maze uses, at the ball center. */
export function ballFits(grid, x, y, radius) {
  const spots = [[x, y], [x + radius, y], [x - radius, y], [x, y + radius], [x, y - radius]];
  for (let i = 0; i < spots.length; i++) {
    if (cell(grid, Math.floor(spots[i][0]), Math.floor(spots[i][1])) === "#") return false;
  }
  return true;
}

function find(grid, mark) {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === mark) return [c, r];
    }
  }
  return null;
}

/** 4-connected path from S to G. Holes and walls are blocked. */
export function solutionPath(grid) {
  const start = find(grid, "S");
  const goal = find(grid, "G");
  if (!start || !goal) return null;
  const key = function (c, r) { return c + "," + r; };
  const queue = [start];
  const prev = new Map();
  const seen = new Set([key(start[0], start[1])]);
  const goalKey = key(goal[0], goal[1]);
  while (queue.length) {
    const cur = queue.shift();
    if (key(cur[0], cur[1]) === goalKey) {
      const path = [cur];
      let here = key(cur[0], cur[1]);
      while (prev.has(here)) {
        const back = prev.get(here);
        path.push(back);
        here = key(back[0], back[1]);
      }
      path.reverse();
      return path;
    }
    const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < steps.length; i++) {
      const nc = cur[0] + steps[i][0];
      const nr = cur[1] + steps[i][1];
      const tile = cell(grid, nc, nr);
      if (tile === "#" || tile === "h") continue;
      const id = key(nc, nr);
      if (seen.has(id)) continue;
      seen.add(id);
      prev.set(id, cur);
      queue.push([nc, nr]);
    }
  }
  return null;
}

/** Centerline from cell to cell must clear walls at the real ball radius. */
export function pathIsPlayable(grid, radius) {
  if (!(radius > 0) || radius >= 0.5) return false;
  const path = solutionPath(grid);
  if (!path || path.length < 2) return false;
  for (let i = 0; i < path.length - 1; i++) {
    const x0 = path[i][0];
    const y0 = path[i][1];
    const x1 = path[i + 1][0];
    const y1 = path[i + 1][1];
    for (let step = 0; step <= 4; step++) {
      const t = step / 4;
      const x = x0 + 0.5 + (x1 - x0) * t;
      const y = y0 + 0.5 + (y1 - y0) * t;
      if (!ballFits(grid, x, y, radius)) return false;
    }
  }
  return true;
}

/** Open cells the ball can walk to from the start. Holes and walls block. */
export function reachableCells(grid) {
  const start = find(grid, "S");
  if (!start) return [];
  const key = function (c, r) { return c + "," + r; };
  const queue = [start];
  const seen = new Set([key(start[0], start[1])]);
  const cells = [start];
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length) {
    const cur = queue.shift();
    for (let i = 0; i < steps.length; i++) {
      const nc = cur[0] + steps[i][0];
      const nr = cur[1] + steps[i][1];
      const tile = cell(grid, nc, nr);
      if (tile === "#" || tile === "h") continue;
      const id = key(nc, nr);
      if (seen.has(id)) continue;
      seen.add(id);
      queue.push([nc, nr]);
      cells.push([nc, nr]);
    }
  }
  return cells;
}

function spreadPicks(pool, count) {
  const n = Math.min(count, pool.length);
  const picked = [];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    let at = Math.min(pool.length - 1, Math.floor((i + 0.5) * pool.length / n));
    let guard = 0;
    while (used.has(at) && guard < pool.length) {
      at = (at + 1) % pool.length;
      guard += 1;
    }
    used.add(at);
    picked.push(pool[at]);
  }
  return picked;
}

/**
 * Up to `count` gems on reachable open cells. Never on the start, the exit,
 * a hole, a wall, or each other. Side passages are used first.
 */
export function placeCollectibles(grid, count) {
  const want = count > 0 ? count : 0;
  if (!want) return [];
  const path = solutionPath(grid) || [];
  const onPath = new Set(path.map(function (p) { return p[0] + "," + p[1]; }));
  const reach = reachableCells(grid);
  const side = [];
  const along = [];
  for (let i = 0; i < reach.length; i++) {
    const c = reach[i][0];
    const r = reach[i][1];
    if (grid[r][c] !== ".") continue;
    if (onPath.has(c + "," + r)) along.push([c, r]);
    else side.push([c, r]);
  }
  const pool = side.length >= want ? side : side.concat(along);
  return spreadPicks(pool, want);
}

/** The exit opens only when every gem is gone. */
export function exitUnlocked(remaining) {
  return !(remaining > 0);
}

/** Touching the exit wins only after it is unlocked. */
export function arriveAtExit(remaining) {
  const left = remaining > 0 ? remaining : 0;
  if (left > 0) return { win: false, locked: true, hint: "Collect all " + left };
  return { win: true, locked: false, hint: "" };
}

/** Picking up gems. `unlocked` is true on the pickup that clears the last one. */
export function collectGems(remaining, picked) {
  const have = remaining > 0 ? remaining : 0;
  const n = picked > 0 ? picked : 0;
  const left = Math.max(0, have - n);
  return { remaining: left, unlocked: have > 0 && left === 0 };
}

function carve(seed, level) {
  const rand = rng((seed + level * 9973) >>> 0);
  const roomsX = 4 + (level % 4);
  const roomsY = 5 + (level % 3);
  const height = roomsY * 2 + 1;
  const width = roomsX * 2 + 1;
  const grid = [];
  for (let r = 0; r < height; r++) {
    const row = [];
    for (let c = 0; c < width; c++) row.push("#");
    grid.push(row);
  }
  function walk(ry, rx) {
    grid[ry * 2 + 1][rx * 2 + 1] = ".";
    const dirs = shuffle([[0, 1], [1, 0], [0, -1], [-1, 0]], rand);
    for (let i = 0; i < dirs.length; i++) {
      const ny = ry + dirs[i][0];
      const nx = rx + dirs[i][1];
      if (ny < 0 || nx < 0 || ny >= roomsY || nx >= roomsX) continue;
      if (grid[ny * 2 + 1][nx * 2 + 1] !== "#") continue;
      grid[ry * 2 + 1 + dirs[i][0]][rx * 2 + 1 + dirs[i][1]] = ".";
      walk(ny, nx);
    }
  }
  walk(0, 0);
  grid[1][1] = "S";
  grid[height - 2][width - 2] = "G";
  const path = solutionPath(grid);
  if (!path) return null;
  const onPath = new Set(path.map(function (p) { return p[0] + "," + p[1]; }));
  const spare = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      if (grid[r][c] !== ".") continue;
      if (onPath.has(c + "," + r)) continue;
      if (Math.abs(c - 1) + Math.abs(r - 1) <= 1) continue;
      spare.push([c, r]);
    }
  }
  shuffle(spare, rand);
  const holes = Math.min(spare.length, 1 + (level % 4));
  for (let i = 0; i < holes; i++) grid[spare[i][1]][spare[i][0]] = "h";
  return grid;
}

/** Grid of character rows. Seed and level pick the shape. Always playable. */
export function generateMaze(seed, level) {
  const rank = level < 0 ? 0 : level;
  for (let attempt = 0; attempt < 12; attempt++) {
    const grid = carve((seed + attempt * 131) >>> 0, rank + attempt);
    if (grid && pathIsPlayable(grid, BALL_RADIUS)) return grid;
  }
  throw new Error("could not generate a playable maze");
}
