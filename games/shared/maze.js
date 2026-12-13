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

/** Centerline samples used while carving a maze. Runtime collision is circle-vs-tile. */
export function ballFits(grid, x, y, radius) {
  const spots = [[x, y], [x + radius, y], [x - radius, y], [x, y + radius], [x, y - radius]];
  for (let i = 0; i < spots.length; i++) {
    if (cell(grid, Math.floor(spots[i][0]), Math.floor(spots[i][1])) === "#") return false;
  }
  return true;
}

const MARBLE_MAX_DT = 0.25;
const MARBLE_MAX_STEPS = 48;
const MARBLE_STEP_FRACTION = 0.35;
const MARBLE_RESTITUTION = 0.34;
const MARBLE_STICK = 0.45;
const MARBLE_SKIN = 1e-5;

/** Distance from a point to the nearest solid cell, or 0 when the point is inside one. */
export function marbleClearance(grid, x, y) {
  const c0 = Math.floor(x);
  const r0 = Math.floor(y);
  let best = Infinity;
  for (let r = r0 - 2; r <= r0 + 2; r++) {
    for (let c = c0 - 2; c <= c0 + 2; c++) {
      if (cell(grid, c, r) !== "#") continue;
      const qx = Math.max(c, Math.min(x, c + 1));
      const qy = Math.max(r, Math.min(y, r + 1));
      const dist = Math.hypot(x - qx, y - qy);
      if (dist < best) best = dist;
    }
  }
  return best;
}

/** Push a center that sits inside a wall toward the nearest open neighbor. */
function escapeWall(grid, x, y, c, r) {
  const options = [
    { gap: x - c, nx: -1, ny: 0, nc: c - 1, nr: r },
    { gap: (c + 1) - x, nx: 1, ny: 0, nc: c + 1, nr: r },
    { gap: y - r, nx: 0, ny: -1, nc: c, nr: r - 1 },
    { gap: (r + 1) - y, nx: 0, ny: 1, nc: c, nr: r + 1 }
  ];
  let best = null;
  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    const open = cell(grid, opt.nc, opt.nr) !== "#";
    if (!best || (open && !best.open) || (open === best.open && opt.gap < best.gap)) {
      best = { nx: opt.nx, ny: opt.ny, gap: opt.gap, open: open };
    }
  }
  return best;
}

/** One circle-vs-AABB contact against a solid cell, or null when the circle is clear. */
function wallContact(grid, x, y, c, r, radius) {
  const qx = Math.max(c, Math.min(x, c + 1));
  const qy = Math.max(r, Math.min(y, r + 1));
  const dx = x - qx;
  const dy = y - qy;
  const distSq = dx * dx + dy * dy;
  if (distSq >= radius * radius) return null;
  const dist = Math.sqrt(distSq);
  if (dist === 0) {
    const out = escapeWall(grid, x, y, c, r);
    return { nx: out.nx, ny: out.ny, pen: out.gap + radius + MARBLE_SKIN };
  }
  return { nx: dx / dist, ny: dy / dist, pen: radius - dist + MARBLE_SKIN };
}

/**
 * Push the circle out of every nearby wall and drop only the inward speed.
 * Three passes clear a corner where one push lands against a second tile.
 */
export function resolveMarble(grid, x, y, vx, vy, radius) {
  const rad = radius > 0 ? radius : BALL_RADIUS;
  let impact = 0;
  for (let pass = 0; pass < 3; pass++) {
    const c0 = Math.floor(x);
    const r0 = Math.floor(y);
    let best = null;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (cell(grid, c, r) !== "#") continue;
        const hit = wallContact(grid, x, y, c, r, rad);
        if (!hit) continue;
        if (!best || hit.pen > best.pen) best = hit;
      }
    }
    if (!best) break;
    x += best.nx * best.pen;
    y += best.ny * best.pen;
    const vn = vx * best.nx + vy * best.ny;
    if (vn < 0) {
      const inward = -vn;
      if (inward > impact) impact = inward;
      const bounce = inward < MARBLE_STICK ? 0 : MARBLE_RESTITUTION;
      const scale = (1 + bounce) * vn;
      vx -= scale * best.nx;
      vy -= scale * best.ny;
    }
  }
  return { x: x, y: y, vx: vx, vy: vy, impact: impact };
}

/**
 * Advance the marble by `dt` without entering a wall.
 * `dt` is clamped, then split so each slice moves at most 0.35 radii.
 * `impact` is the hardest inward hit, used for the throttled wall thud.
 */
export function stepMarble(grid, x, y, vx, vy, dt, radius) {
  const rad = radius > 0 ? radius : BALL_RADIUS;
  let safeDt = Math.min(MARBLE_MAX_DT, Math.max(0, Number(dt) || 0));
  const speed = Math.hypot(vx, vy);
  const maxDisp = rad * MARBLE_STEP_FRACTION;
  if (speed > 0 && maxDisp > 0) {
    const capDt = (MARBLE_MAX_STEPS * maxDisp) / speed;
    if (safeDt > capDt) safeDt = capDt;
  }
  let steps = 1;
  if (speed > 0 && safeDt > 0 && maxDisp > 0) {
    steps = Math.ceil((speed * safeDt) / maxDisp);
  }
  if (steps > MARBLE_MAX_STEPS) steps = MARBLE_MAX_STEPS;
  if (steps < 1) steps = 1;
  const subDt = safeDt / steps;
  let impact = 0;
  for (let i = 0; i < steps; i++) {
    x += vx * subDt;
    y += vy * subDt;
    const solved = resolveMarble(grid, x, y, vx, vy, rad);
    x = solved.x;
    y = solved.y;
    vx = solved.vx;
    vy = solved.vy;
    if (solved.impact > impact) impact = solved.impact;
  }
  return { x: x, y: y, vx: vx, vy: vy, impact: impact };
}

/** Velocity after bumping a locked exit. The position is unchanged. */
export function lockedExitBounce(x, y, vx, vy) {
  const c = Math.floor(x);
  const r = Math.floor(y);
  let ox = x - (c + 0.5);
  let oy = y - (r + 0.5);
  if (ox * ox + oy * oy < 0.002) { ox = -0.2; oy = -0.2; }
  return {
    x: x,
    y: y,
    vx: ox * 4 - vx * 0.25,
    vy: oy * 4 - vy * 0.25
  };
}

/** Locked-exit bounce, then the same wall resolve so the shove cannot stay inside a wall. */
export function applyLockedExitBounce(grid, x, y, vx, vy, radius) {
  const bump = lockedExitBounce(x, y, vx, vy);
  return resolveMarble(grid, bump.x, bump.y, bump.vx, bump.vy, radius > 0 ? radius : BALL_RADIUS);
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

/** A hole costs points and counts, but the gems already picked up stay put. */
export function holeFall(falls, gemsLeft) {
  const n = falls > 0 ? falls : 0;
  const gems = gemsLeft > 0 ? gemsLeft : 0;
  return { falls: n + 1, gems: gems, unlocked: gems === 0, penalty: -25, respawn: "S" };
}

/** Clean clears and under-par finishes. `under` includes landing exactly on par. */
export function rewardCallouts(falls, levelTime, par) {
  const clean = !(falls > 0);
  const under = typeof levelTime === "number" && levelTime <= par;
  return {
    clean: clean,
    under: under,
    bonus: clean ? 30 : 0,
    cleanText: clean ? "CLEAN! +30" : "",
    underText: under ? "UNDER PAR!" : ""
  };
}

function rewardBox(cx, cy, w, h, id, text) {
  return { id: id, text: text || "", cx: cx, cy: cy, x: cx - w / 2, y: cy - h / 2, w: w, h: h };
}

/** Screen spots for the speed bonus and the callouts above it. Boxes do not overlap. */
export function rewardLayout(x, y, rewards) {
  const spots = [rewardBox(x, y, 88, 26, "speed", "")];
  let cy = y - 40;
  if (rewards && rewards.bonus) {
    spots.push(rewardBox(x, cy, 72, 26, "cleanScore", ""));
    cy -= 36;
    spots.push(rewardBox(x, cy, 148, 26, "clean", "CLEAN! +30"));
    cy -= 36;
  }
  if (rewards && rewards.under) spots.push(rewardBox(x, cy, 150, 26, "under", "UNDER PAR!"));
  return spots;
}

export const BOARD_THEMES = [
  { name: "Cyan Slate", floor: "#12182a", floorAlt: "#151c30", wall: "#243044", wallLit: "#3a4d6e", wallFront: "#18213a", wallDeep: "#0d1224", edge: "#9ad8ff" },
  { name: "Deep Emerald", floor: "#071610", floorAlt: "#0c2218", wall: "#14382c", wallLit: "#1f6a4e", wallFront: "#0c241c", wallDeep: "#06140e", edge: "#8dffc0" },
  { name: "Warm Brass", floor: "#140e08", floorAlt: "#1c140c", wall: "#4a3414", wallLit: "#8a6230", wallFront: "#2a1c0c", wallDeep: "#100a04", edge: "#ffd27a" },
  { name: "Obsidian Violet", floor: "#0c0614", floorAlt: "#140a1e", wall: "#2a1848", wallLit: "#5a3a88", wallFront: "#160c28", wallDeep: "#080410", edge: "#ddd0ff" }
];

/** Levels 1–2, 3–4, 5–6, 7–8, then the same four again. `level` is zero-based. */
export function boardTheme(level) {
  const n = level > 0 ? level : 0;
  return BOARD_THEMES[Math.floor(n / 2) % BOARD_THEMES.length];
}

/** How long the mint beam points from the last gem to the exit. */
export const BEAM_SECONDS = 0.55;

/** Reduced motion keeps a still line. Otherwise a pulse travels the beam. */
export function beamDraw(reduced) {
  return reduced ? "line" : "pulse";
}

export function pacerVisible(best) {
  return typeof best === "number" && best > 0;
}

export function takePersonalBest(best) {
  return { target: pacerVisible(best) ? best : null, beaten: false };
}

export function formatPbLabel(best) {
  if (!pacerVisible(best)) return "";
  const raw = String(Math.round(best));
  let grouped = "";
  for (let i = 0; i < raw.length; i++) {
    if (i > 0 && (raw.length - i) % 3 === 0) grouped += ",";
    grouped += raw.charAt(i);
  }
  return "PB " + grouped;
}

export function pacerProgress(score, best) {
  if (!pacerVisible(best)) return 0;
  const value = typeof score === "number" && score > 0 ? score : 0;
  return Math.max(0, Math.min(1, value / best));
}

export function notePersonalBest(score, target, beaten) {
  if (beaten || !pacerVisible(target)) return { beaten: !!beaten, fresh: false };
  if (typeof score === "number" && score > target) return { beaten: true, fresh: true };
  return { beaten: false, fresh: false };
}

export function marbleHudBoxes(view) {
  const y = view.safe - 30;
  const h = 26;
  const parW = Math.min(270, Math.max(168, Math.round(view.w * 0.5)));
  return {
    level: { x: 8, y: y, w: 124, h: h },
    par: { x: view.w - 8 - parW, y: y, w: parW, h: h }
  };
}

/** Compact plate under the Level / Par line, kept off those two readouts. */
export function marblePacerLayout(view) {
  const landscape = view.w > view.h;
  const label = 16;
  const bar = 4;
  const gap = 4;
  const padX = 8;
  const padY = 5;
  const textW = landscape
    ? Math.max(112, Math.min(168, Math.round(view.w * 0.2)))
    : Math.max(132, Math.min(176, Math.round(view.w * 0.44)));
  const plateW = textW + padX * 2;
  const plateH = padY * 2 + label + gap + bar;
  let x = 12;
  let y = view.safe + 6;
  if (x + plateW > view.w - 8) x = Math.max(8, view.w - plateW - 8);
  const maxY = Math.max(view.safe + 4, view.h - plateH - 8);
  if (y > maxY) y = maxY;
  return {
    x: x + padX,
    y: y + padY,
    w: textW,
    label: label,
    bar: bar,
    gap: gap,
    plateX: x,
    plateY: y,
    plateW: plateW,
    plateH: plateH
  };
}

export function bestCalloutBox(view, plate) {
  const w = 132;
  const h = 20;
  let x = plate.plateX + plate.plateW + 8;
  let y = plate.plateY;
  if (x + w > view.w - 8) {
    x = plate.plateX;
    y = plate.plateY + plate.plateH + 6;
  }
  if (y + h > view.h - 8) y = Math.max(view.safe + 4, view.h - h - 8);
  return { x: x, y: y, w: w, h: h };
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
