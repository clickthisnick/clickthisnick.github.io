/**
 * Perfect mazes for Marble Maze. Corridors are one cell wide, which is
 * enough for a ball whose radius is under half a cell. Holes sit off the
 * only start-to-goal path. A bad carve is thrown away and tried again.
 * Each maze takes its own seed. Gems sit on cells the ball can reach,
 * and the exit opens when the last gem is picked up.
 * Later levels add ice, sand, conveyors, timed gates, a switch shortcut,
 * portals, bumpers, and an optional risk gem. Daily Maze repeats one date seed.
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

function sameCell(item, c, r) {
  if (!item) return false;
  const ic = item.length != null ? item[0] : item.c;
  const ir = item.length != null ? item[1] : item.r;
  return ic === c && ir === r;
}

function listed(list, c, r) {
  if (!list) return false;
  for (let i = 0; i < list.length; i++) {
    if (sameCell(list[i], c, r)) return true;
  }
  return false;
}

/**
 * Walls, plus closed timed gates (`space.blocks`).
 * An open shortcut (`space.openings`) is floor even when the grid still says "#".
 */
function isWall(grid, c, r, space) {
  if (space && listed(space.openings, c, r)) {
    if (r < 0 || c < 0 || r >= grid.length || c >= grid[0].length) return true;
    return false;
  }
  if (cell(grid, c, r) === "#") return true;
  return !!(space && listed(space.blocks, c, r));
}

/** Distance from a point to the nearest solid cell, or 0 when the point is inside one. */
export function marbleClearance(grid, x, y, space) {
  const c0 = Math.floor(x);
  const r0 = Math.floor(y);
  let best = Infinity;
  for (let r = r0 - 2; r <= r0 + 2; r++) {
    for (let c = c0 - 2; c <= c0 + 2; c++) {
      if (!isWall(grid, c, r, space)) continue;
      const qx = Math.max(c, Math.min(x, c + 1));
      const qy = Math.max(r, Math.min(y, r + 1));
      const dist = Math.hypot(x - qx, y - qy);
      if (dist < best) best = dist;
    }
  }
  return best;
}

/** Push a center that sits inside a wall toward the nearest open neighbor. */
function escapeWall(grid, x, y, c, r, space) {
  const options = [
    { gap: x - c, nx: -1, ny: 0, nc: c - 1, nr: r },
    { gap: (c + 1) - x, nx: 1, ny: 0, nc: c + 1, nr: r },
    { gap: y - r, nx: 0, ny: -1, nc: c, nr: r - 1 },
    { gap: (r + 1) - y, nx: 0, ny: 1, nc: c, nr: r + 1 }
  ];
  let best = null;
  for (let i = 0; i < options.length; i++) {
    const opt = options[i];
    const open = !isWall(grid, opt.nc, opt.nr, space);
    if (!best || (open && !best.open) || (open === best.open && opt.gap < best.gap)) {
      best = { nx: opt.nx, ny: opt.ny, gap: opt.gap, open: open };
    }
  }
  return best;
}

/** One circle-vs-AABB contact against a solid cell, or null when the circle is clear. */
function wallContact(grid, x, y, c, r, radius, space) {
  const qx = Math.max(c, Math.min(x, c + 1));
  const qy = Math.max(r, Math.min(y, r + 1));
  const dx = x - qx;
  const dy = y - qy;
  const distSq = dx * dx + dy * dy;
  if (distSq >= radius * radius) return null;
  const dist = Math.sqrt(distSq);
  if (dist === 0) {
    const out = escapeWall(grid, x, y, c, r, space);
    return { nx: out.nx, ny: out.ny, pen: out.gap + radius + MARBLE_SKIN };
  }
  return { nx: dx / dist, ny: dy / dist, pen: radius - dist + MARBLE_SKIN };
}

/**
 * Push the circle out of every nearby wall and drop only the inward speed.
 * Three passes clear a corner where one push lands against a second tile.
 */
export function resolveMarble(grid, x, y, vx, vy, radius, space) {
  const rad = radius > 0 ? radius : BALL_RADIUS;
  let impact = 0;
  for (let pass = 0; pass < 3; pass++) {
    const c0 = Math.floor(x);
    const r0 = Math.floor(y);
    let best = null;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (!isWall(grid, c, r, space)) continue;
        const hit = wallContact(grid, x, y, c, r, rad, space);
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
export function stepMarble(grid, x, y, vx, vy, dt, radius, space) {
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
  let bumped = false;
  const pegs = space && space.bumpers;
  for (let i = 0; i < steps; i++) {
    x += vx * subDt;
    y += vy * subDt;
    if (pegs) {
      for (let p = 0; p < pegs.length; p++) {
        const hit = bumperHit(x, y, vx, vy, pegs[p], rad);
        if (!hit) continue;
        x = hit.x;
        y = hit.y;
        vx = hit.vx;
        vy = hit.vy;
        bumped = true;
        if (hit.impact > impact) impact = hit.impact;
      }
    }
    const solved = resolveMarble(grid, x, y, vx, vy, rad, space);
    x = solved.x;
    y = solved.y;
    vx = solved.vx;
    vy = solved.vy;
    if (solved.impact > impact) impact = solved.impact;
  }
  return { x: x, y: y, vx: vx, vy: vy, impact: impact, bumped: bumped };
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

function avoidSet(avoid) {
  const skip = new Set();
  if (!avoid) return skip;
  const list = Array.isArray(avoid) ? avoid : [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (!item) continue;
    const c = item.length != null ? item[0] : item.c;
    const r = item.length != null ? item[1] : item.r;
    skip.add(c + "," + r);
  }
  return skip;
}

/**
 * Up to `count` gems on reachable open cells. Never on the start, the exit,
 * a hole, a wall, or each other. Side passages are used first.
 * `avoid` is extra cells (features, the risk gem) that must stay empty.
 */
export function placeCollectibles(grid, count, avoid) {
  const want = count > 0 ? count : 0;
  if (!want) return [];
  const skip = avoidSet(avoid);
  const path = solutionPath(grid) || [];
  const onPath = new Set(path.map(function (p) { return p[0] + "," + p[1]; }));
  const reach = reachableCells(grid);
  const side = [];
  const along = [];
  for (let i = 0; i < reach.length; i++) {
    const c = reach[i][0];
    const r = reach[i][1];
    if (grid[r][c] !== ".") continue;
    if (skip.has(c + "," + r)) continue;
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

/** Timed gates cycle in this window: open, a short warning, then closed. */
export const GATE_PERIOD = 2.8;
export const GATE_WARN = 0.45;
export const GATE_OPEN = 0.62;

export const PORTAL_COOLDOWN = 0.55;
export const PORTAL_REACH = 0.24;
export const PORTAL_EXIT = 0.36;

export const BUMPER_RADIUS = 0.15;
export const BUMPER_RESTITUTION = 0.85;
export const BUMPER_KICK = 3.4;

export const RISK_SCORE = 40;
export const SWITCH_REACH = 0.36;

const SAND_DRAG = 1.65;
const CONVEYOR_BELT = 1.15;
const CONVEYOR_RATE = 1.8;

/** How many of each toy a level should try to place. Daily is one of each. */
export function mechanicPlan(level, mode) {
  if (mode === "daily") {
    return {
      ice: 1, sand: 1, conveyor: 1,
      slide: 1, blink: 1,
      switch: 1, portal: 1, bumper: 1, risk: 1,
      rank: 3
    };
  }
  const n = level > 0 ? level : 0;
  if (n >= 6) {
    const slot = n % 3;
    return {
      ice: 1,
      sand: slot === 0 ? 1 : 0,
      conveyor: slot === 2 ? 1 : 0,
      slide: slot === 0 ? 1 : 0,
      blink: slot === 0 ? 1 : 0,
      switch: slot === 1 ? 1 : 0,
      portal: slot === 1 ? 1 : 0,
      bumper: slot === 2 ? 1 : 0,
      risk: 1,
      rank: n
    };
  }
  return {
    ice: n === 0 ? 2 : 1,
    sand: n >= 1 ? 1 : 0,
    conveyor: n >= 1 ? 1 : 0,
    slide: n >= 2 ? 1 : 0,
    blink: n >= 2 ? 1 : 0,
    switch: n >= 3 ? 1 : 0,
    portal: n >= 4 ? 1 : 0,
    bumper: n >= 5 ? 1 : 0,
    risk: n >= 5 ? 1 : 0,
    rank: n
  };
}

/** Phase of a timed gate or blinking cover. Warning is still safe, then it toggles. */
export function gateState(time, offset, period) {
  const p = period > 0 ? period : GATE_PERIOD;
  const raw = Number(time) || 0;
  const shift = Number(offset) || 0;
  const t = ((raw + shift) % p + p) % p;
  const openFor = p * GATE_OPEN;
  const warnAt = Math.max(0, openFor - GATE_WARN);
  let phase = "open";
  if (t >= openFor) phase = "closed";
  else if (t >= warnAt) phase = "warn";
  return {
    t: t,
    phase: phase,
    passable: phase !== "closed",
    warn: phase === "warn",
    period: p
  };
}

/** 1 when the passage is clear, 0 when the bar is shut. Warning eases it shut. */
export function gateAperture(state) {
  if (!state || state.phase === "closed") return 0;
  if (state.phase !== "warn") return 1;
  const openFor = state.period * GATE_OPEN;
  const start = openFor - GATE_WARN;
  const span = GATE_WARN > 0 ? GATE_WARN : 1;
  const u = Math.max(0, Math.min(1, (state.t - start) / span));
  return 1 - u * 0.35;
}

function dirVector(dir) {
  if (dir === "w") return { x: -1, y: 0 };
  if (dir === "n") return { x: 0, y: -1 };
  if (dir === "s") return { x: 0, y: 1 };
  return { x: 1, y: 0 };
}

/**
 * Ice keeps the tuning brake light so a committed lean coasts.
 * Sand bleeds speed. A conveyor eases the along-track speed toward a slow belt.
 */
export function floorFeel(kind) {
  if (kind === "ice") return { brake: 0.1, accel: 0.55 };
  if (kind === "sand") return { brake: 1.15, accel: 0.85 };
  return { brake: 1, accel: 1 };
}

export function floorTune(tune, kind) {
  const feel = floorFeel(kind);
  const base = tune || {};
  const brake = base.brake == null ? 5.5 : base.brake;
  const accel = base.accel == null ? 1.15 : base.accel;
  return Object.assign({}, base, { brake: brake * feel.brake, accel: accel * feel.accel });
}

export function applyFloor(vx, vy, kind, dir, dt) {
  const t = Math.max(0, Number(dt) || 0);
  let x = Number(vx) || 0;
  let y = Number(vy) || 0;
  if (kind === "sand" && t > 0) {
    const k = Math.exp(-SAND_DRAG * t);
    x *= k;
    y *= k;
  } else if (kind === "conveyor" && t > 0) {
    const d = dirVector(dir);
    const along = x * d.x + y * d.y;
    if (along < CONVEYOR_BELT) {
      const next = along + (CONVEYOR_BELT - along) * (1 - Math.exp(-CONVEYOR_RATE * t));
      const delta = next - along;
      x += d.x * delta;
      y += d.y * delta;
    }
  }
  return { vx: x, vy: y };
}

export function floorUnder(features, x, y) {
  const floors = features && features.floors;
  if (!floors) return { kind: "", dir: "" };
  const c = Math.floor(x);
  const r = Math.floor(y);
  for (let i = 0; i < floors.length; i++) {
    if (floors[i].c === c && floors[i].r === r) return floors[i];
  }
  return { kind: "", dir: "" };
}

/** Closed slide bars and still-shut shortcut gates. Open shortcuts are punched through "#". */
export function gateSpace(features, time, openIds) {
  const blocks = [];
  const openings = [];
  const f = features || {};
  const slides = f.slides || [];
  for (let i = 0; i < slides.length; i++) {
    const gate = slides[i];
    if (!gateState(time, gate.offset, gate.period).passable) blocks.push([gate.c, gate.r]);
  }
  const gates = f.gates || [];
  const open = openIds || {};
  for (let i = 0; i < gates.length; i++) {
    if (open[gates[i].id]) openings.push([gates[i].c, gates[i].r]);
  }
  return { blocks: blocks, openings: openings, bumpers: f.bumpers || [] };
}

/** True when a blinking cover is open and the cell is a hole. */
export function blinkHazard(features, time, c, r) {
  const blinks = features && features.blinks;
  if (!blinks) return false;
  for (let i = 0; i < blinks.length; i++) {
    const trap = blinks[i];
    if (trap.c !== c || trap.r !== r) continue;
    if (!gateState(time, trap.offset, trap.period).passable) return true;
  }
  return false;
}

export function switchTouched(switches, x, y) {
  const list = switches || [];
  for (let i = 0; i < list.length; i++) {
    const plate = list[i];
    const px = plate.x != null ? plate.x : plate.c + 0.5;
    const py = plate.y != null ? plate.y : plate.r + 0.5;
    if (Math.hypot(x - px, y - py) <= SWITCH_REACH) return plate;
  }
  return null;
}

/**
 * Rubber peg. The ball is pushed out along the contact normal and leaves
 * with at least BUMPER_KICK speed. Wall resolution still runs after this.
 */
export function bumperHit(x, y, vx, vy, bumper, radius) {
  if (!bumper) return null;
  const rad = radius > 0 ? radius : BALL_RADIUS;
  const pr = bumper.radius > 0 ? bumper.radius : BUMPER_RADIUS;
  let dx = x - bumper.x;
  let dy = y - bumper.y;
  let dist = Math.hypot(dx, dy);
  let nx = 1;
  let ny = 0;
  if (dist >= 1e-8) {
    nx = dx / dist;
    ny = dy / dist;
  } else dist = 0;
  const reach = rad + pr;
  if (dist >= reach) return null;
  const pen = reach - dist + MARBLE_SKIN;
  let nvx = vx;
  let nvy = vy;
  const vn = vx * nx + vy * ny;
  if (vn < 0) {
    nvx -= (1 + BUMPER_RESTITUTION) * vn * nx;
    nvy -= (1 + BUMPER_RESTITUTION) * vn * ny;
  }
  const outward = nvx * nx + nvy * ny;
  if (outward < BUMPER_KICK) {
    nvx += nx * (BUMPER_KICK - outward);
    nvy += ny * (BUMPER_KICK - outward);
  }
  const sp = Math.hypot(nvx, nvy);
  if (sp > 13) {
    nvx *= 13 / sp;
    nvy *= 13 / sp;
  }
  return {
    x: x + nx * pen,
    y: y + ny * pen,
    vx: nvx,
    vy: nvy,
    impact: Math.max(1.2, -vn)
  };
}

function portalExit(grid, from, to) {
  const tx = to.x != null ? to.x : to.c + 0.5;
  const ty = to.y != null ? to.y : to.r + 0.5;
  const fx = from.x != null ? from.x : from.c + 0.5;
  const fy = from.y != null ? from.y : from.r + 0.5;
  const tc = Math.floor(tx);
  const tr = Math.floor(ty);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let best = null;
  for (let i = 0; i < dirs.length; i++) {
    const d = dirs[i];
    const tile = cell(grid, tc + d[0], tr + d[1]);
    const open = tile !== "#" && tile !== "h";
    const away = (tx - fx) * d[0] + (ty - fy) * d[1];
    const score = (open ? 10 : 0) + away;
    if (!best || score > best.score) best = { d: d, open: open, score: score };
  }
  const use = best && best.open ? best.d : [0, 0];
  const solved = resolveMarble(grid, tx + use[0] * PORTAL_EXIT, ty + use[1] * PORTAL_EXIT, 0, 0, BALL_RADIUS);
  return { x: solved.x, y: solved.y, vx: use[0] * 0.35, vy: use[1] * 0.35 };
}

/**
 * Step into one portal and leave the linked one outside its trigger.
 * A cooldown blocks the return trip, so the pair cannot ping-pong.
 */
export function tryPortal(grid, portals, x, y, cooldown) {
  if (cooldown > 0) return null;
  const list = portals || [];
  let hit = null;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    const px = p.x != null ? p.x : p.c + 0.5;
    const py = p.y != null ? p.y : p.r + 0.5;
    if (Math.hypot(x - px, y - py) <= PORTAL_REACH) {
      hit = p;
      break;
    }
  }
  if (!hit) return null;
  let other = null;
  for (let i = 0; i < list.length; i++) {
    if (list[i] !== hit && list[i].id === hit.id) {
      other = list[i];
      break;
    }
  }
  if (!other) return null;
  const exit = portalExit(grid, hit, other);
  const ox = other.x != null ? other.x : other.c + 0.5;
  const oy = other.y != null ? other.y : other.r + 0.5;
  return {
    x: exit.x,
    y: exit.y,
    vx: exit.vx,
    vy: exit.vy,
    cooldown: PORTAL_COOLDOWN,
    id: hit.id,
    color: hit.color || other.color || "cyan",
    clear: Math.hypot(exit.x - ox, exit.y - oy) > PORTAL_REACH
  };
}

function cellKey(c, r) {
  return c + "," + r;
}

function stepDir(a, b) {
  const dc = b[0] - a[0];
  const dr = b[1] - a[1];
  if (dc > 0) return "e";
  if (dc < 0) return "w";
  if (dr > 0) return "s";
  if (dr < 0) return "n";
  return "e";
}

function barAxis(dir) {
  return dir === "n" || dir === "s" ? "h" : "v";
}

function passages(grid, c, r) {
  const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    const nc = c + steps[i][0];
    const nr = r + steps[i][1];
    const tile = cell(grid, nc, nr);
    if (tile === "." || tile === "S" || tile === "G") out.push([nc, nr]);
  }
  return out;
}

function tooClose(c, r, claimed, gap) {
  for (let i = 0; i < claimed.length; i++) {
    const dx = Math.abs(claimed[i][0] - c);
    const dy = Math.abs(claimed[i][1] - r);
    if (Math.max(dx, dy) <= gap) return true;
  }
  return false;
}

function straightCells(path, grid, banned) {
  const out = [];
  for (let i = 2; i < path.length - 2; i++) {
    const prev = path[i - 1];
    const cur = path[i];
    const next = path[i + 1];
    if (!grid[cur[1]] || grid[cur[1]][cur[0]] !== ".") continue;
    if (banned.has(cellKey(cur[0], cur[1]))) continue;
    const vertical = prev[0] === cur[0] && next[0] === cur[0];
    const horizontal = prev[1] === cur[1] && next[1] === cur[1];
    if (!vertical && !horizontal) continue;
    out.push({ c: cur[0], r: cur[1], i: i, dir: stepDir(cur, next) });
  }
  return out;
}

function sideDots(grid, reach, onPath, banned, busy) {
  const out = [];
  for (let i = 0; i < reach.length; i++) {
    const c = reach[i][0];
    const r = reach[i][1];
    const id = cellKey(c, r);
    if (onPath.has(id) || banned.has(id) || busy.has(id)) continue;
    if (grid[r][c] !== ".") continue;
    out.push([c, r]);
  }
  return out;
}

function placeBumper(grid, c, r) {
  if (!grid[r] || grid[r][c] !== ".") return null;
  const ways = passages(grid, c, r);
  if (ways.length !== 1) return null;
  const open = ways[0];
  const dc = c - open[0];
  const dr = r - open[1];
  const x = c + 0.5 + dc * 0.1;
  const y = r + 0.5 + dr * 0.1;
  if (marbleClearance(grid, x, y) < BUMPER_RADIUS + 0.04) return null;
  const bumper = { c: c, r: r, x: x, y: y, radius: BUMPER_RADIUS };
  const sx = c + 0.5 - dc * 0.2;
  const sy = r + 0.5 - dr * 0.2;
  const hit = stepMarble(grid, sx, sy, dc * 7, dr * 7, 0.08, BALL_RADIUS, { bumpers: [bumper] });
  if (!hit.bumped) return null;
  if (marbleClearance(grid, hit.x, hit.y) + 1e-6 < BALL_RADIUS) return null;
  return bumper;
}

function shortcutWalls(grid, reachSet) {
  const out = [];
  const height = grid.length;
  const width = grid[0].length;
  for (let r = 1; r < height - 1; r++) {
    for (let c = 1; c < width - 1; c++) {
      if (grid[r][c] !== "#") continue;
      const pairs = [
        [[c - 1, r], [c + 1, r]],
        [[c, r - 1], [c, r + 1]]
      ];
      for (let i = 0; i < pairs.length; i++) {
        const a = pairs[i][0];
        const b = pairs[i][1];
        const ta = cell(grid, a[0], a[1]);
        const tb = cell(grid, b[0], b[1]);
        if (ta !== "." && ta !== "S" && ta !== "G") continue;
        if (tb !== "." && tb !== "S" && tb !== "G") continue;
        if (!reachSet.has(cellKey(a[0], a[1])) || !reachSet.has(cellKey(b[0], b[1]))) continue;
        out.push([c, r]);
        break;
      }
    }
  }
  return out;
}

function hazardNeighbors(grid, features) {
  const seeds = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === "h") seeds.push([c, r]);
    }
  }
  const blinks = features.blinks || [];
  for (let i = 0; i < blinks.length; i++) seeds.push([blinks[i].c, blinks[i].r]);
  const bumpers = features.bumpers || [];
  for (let i = 0; i < bumpers.length; i++) seeds.push([bumpers[i].c, bumpers[i].r]);
  return seeds;
}

/**
 * Overlay toys for one board. Counts come from mechanicPlan.
 * The carved path stays intact: slide gates open on a cycle, blink traps
 * sit off that path, and the switch only opens a shortcut.
 */
export function placeFeatures(grid, seed, level, mode) {
  const kind = mode === "daily" ? "daily" : "random";
  const plan = mechanicPlan(level, kind);
  const rank = level > 0 ? level : 0;
  const salt = kind === "daily" ? 0x5a17 : 0;
  const rand = rng(((Number(seed) || 0) + rank * 7919 + salt) >>> 0);
  const path = solutionPath(grid) || [];
  const onPath = new Set(path.map(function (p) { return cellKey(p[0], p[1]); }));
  const reach = reachableCells(grid);
  const reachSet = new Set(reach.map(function (p) { return cellKey(p[0], p[1]); }));
  const banned = new Set();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      const tile = grid[r][c];
      if (tile === "S" || tile === "G" || tile === "h" || tile === "#") banned.add(cellKey(c, r));
    }
  }
  const busy = new Set();
  const claimed = [];
  function claim(c, r) {
    busy.add(cellKey(c, r));
    claimed.push([c, r]);
  }
  const floors = [];
  const slides = [];
  const blinks = [];
  const switches = [];
  const gates = [];
  const portals = [];
  const bumpers = [];
  let risk = null;
  const sideClaimed = [];

  function claimSide(c, r) {
    claim(c, r);
    sideClaimed.push([c, r]);
  }

  function pickSide(list, gap) {
    for (let i = 0; i < list.length; i++) {
      const c = list[i][0];
      const r = list[i][1];
      if (busy.has(cellKey(c, r))) continue;
      if (gap > 0 && tooClose(c, r, sideClaimed, gap)) continue;
      return list[i];
    }
    return null;
  }

  /** A hole off the path becomes floor again so a toy has a cell. The exit route stays put. */
  function claimHole(awayFrom, deadOnly) {
    const holes = [];
    const reachNow = new Set(reachableCells(grid).map(function (p) { return cellKey(p[0], p[1]); }));
    for (let r = 1; r < grid.length - 1; r++) {
      for (let c = 1; c < grid[0].length - 1; c++) {
        if (grid[r][c] !== "h") continue;
        const ways = passages(grid, c, r);
        if (!ways.length) continue;
        if (deadOnly && ways.length !== 1) continue;
        let linked = false;
        for (let w = 0; w < ways.length; w++) {
          if (reachNow.has(cellKey(ways[w][0], ways[w][1]))) linked = true;
        }
        if (!linked) continue;
        holes.push([c, r]);
      }
    }
    if (!holes.length) return null;
    if (awayFrom) {
      holes.sort(function (a, b) {
        const da = Math.abs(a[0] - awayFrom[0]) + Math.abs(a[1] - awayFrom[1]);
        const db = Math.abs(b[0] - awayFrom[0]) + Math.abs(b[1] - awayFrom[1]);
        return db - da;
      });
    } else shuffle(holes, rand);
    for (let i = 0; i < holes.length; i++) {
      const spot = holes[i];
      grid[spot[1]][spot[0]] = ".";
      const pathNow = solutionPath(grid) || [];
      let onRoute = false;
      for (let p = 0; p < pathNow.length; p++) {
        if (pathNow[p][0] === spot[0] && pathNow[p][1] === spot[1]) onRoute = true;
      }
      if (onRoute) {
        grid[spot[1]][spot[0]] = "h";
        continue;
      }
      banned.delete(cellKey(spot[0], spot[1]));
      return spot;
    }
    return null;
  }

  const straights = straightCells(path, grid, banned);
  if (plan.slide && straights.length) {
    const pool = straights.slice();
    shuffle(pool, rand);
    const spot = pool[Math.floor((pool.length - 1) * 0.45)] || pool[0];
    claim(spot.c, spot.r);
    slides.push({
      c: spot.c,
      r: spot.r,
      offset: rand() * GATE_PERIOD,
      period: GATE_PERIOD,
      dir: spot.dir,
      bar: barAxis(spot.dir),
      kind: "slide"
    });
  }

  const floorPool = [];
  for (let i = 0; i < straights.length; i++) {
    const spot = straights[i];
    if (busy.has(cellKey(spot.c, spot.r))) continue;
    floorPool.push(spot);
  }
  const floorKinds = [];
  for (let n = 0; n < plan.ice; n++) floorKinds.push("ice");
  for (let n = 0; n < plan.sand; n++) floorKinds.push("sand");
  for (let n = 0; n < plan.conveyor; n++) floorKinds.push("conveyor");
  shuffle(floorPool, rand);
  const pathClaimed = claimed.slice();
  for (let i = 0; i < floorKinds.length; i++) {
    let spot = null;
    for (let k = 0; k < floorPool.length; k++) {
      const next = floorPool[k];
      if (busy.has(cellKey(next.c, next.r))) continue;
      if (tooClose(next.c, next.r, pathClaimed, 1)) continue;
      spot = next;
      break;
    }
    if (!spot) {
      for (let k = 0; k < floorPool.length; k++) {
        const next = floorPool[k];
        if (!busy.has(cellKey(next.c, next.r))) { spot = next; break; }
      }
    }
    if (!spot) break;
    claim(spot.c, spot.r);
    pathClaimed.push([spot.c, spot.r]);
    floors.push({ c: spot.c, r: spot.r, kind: floorKinds[i], dir: spot.dir });
  }

  if (plan.bumper) {
    const ends = [];
    for (let i = 0; i < reach.length; i++) {
      const c = reach[i][0];
      const r = reach[i][1];
      const id = cellKey(c, r);
      if (banned.has(id) || busy.has(id) || onPath.has(id)) continue;
      if (grid[r][c] !== ".") continue;
      if (passages(grid, c, r).length !== 1) continue;
      ends.push([c, r]);
    }
    shuffle(ends, rand);
    let peg = null;
    for (let i = 0; i < ends.length; i++) {
      peg = placeBumper(grid, ends[i][0], ends[i][1]);
      if (peg) break;
    }
    if (!peg) {
      for (let attempt = 0; attempt < 4 && !peg; attempt++) {
        const carved = claimHole(null, true);
        if (!carved) break;
        peg = placeBumper(grid, carved[0], carved[1]);
      }
    }
    if (peg) {
      claimSide(peg.c, peg.r);
      bumpers.push(peg);
    }
  }

  if (plan.blink) {
    const sides = sideDots(grid, reach, onPath, banned, busy);
    shuffle(sides, rand);
    const away = sides.filter(function (cell) { return Math.abs(cell[0] - 1) + Math.abs(cell[1] - 1) > 2; });
    const spot = pickSide(away, 1) || pickSide(away, 0) || pickSide(sides, 0) || claimHole(null);
    if (spot) {
      claimSide(spot[0], spot[1]);
      blinks.push({
        c: spot[0],
        r: spot[1],
        offset: rand() * GATE_PERIOD,
        period: GATE_PERIOD,
        kind: "blink"
      });
    }
  }

  if (plan.switch) {
    const walls = shortcutWalls(grid, reachSet);
    shuffle(walls, rand);
    const sides = sideDots(grid, reach, onPath, banned, busy);
    shuffle(sides, rand);
    if (walls.length) {
      const wall = walls[0];
      let plate = pickSide(sides, 1) || pickSide(sides, 0);
      if (!plate) {
        for (let i = 2; i < path.length - 2; i++) {
          const c = path[i][0];
          const r = path[i][1];
          if (grid[r][c] !== "." || busy.has(cellKey(c, r))) continue;
          plate = [c, r];
          break;
        }
      }
      if (!plate) plate = claimHole(null);
      if (plate) {
        claimSide(plate[0], plate[1]);
        claim(wall[0], wall[1]);
        switches.push({ c: plate[0], r: plate[1], x: plate[0] + 0.5, y: plate[1] + 0.5, id: "violet", color: "violet" });
        gates.push({ c: wall[0], r: wall[1], id: "violet", color: "violet" });
      }
    }
  }

  if (plan.portal) {
    const dots = [];
    for (let i = 0; i < reach.length; i++) {
      const c = reach[i][0];
      const r = reach[i][1];
      const id = cellKey(c, r);
      if (banned.has(id) || busy.has(id) || onPath.has(id)) continue;
      if (grid[r][c] !== ".") continue;
      dots.push([c, r]);
    }
    shuffle(dots, rand);
    let pair = null;
    const gaps = [5, 4, 3];
    for (let g = 0; g < gaps.length && !pair; g++) {
      for (let i = 0; i < dots.length && !pair; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          const man = Math.abs(dots[i][0] - dots[j][0]) + Math.abs(dots[i][1] - dots[j][1]);
          if (man < gaps[g]) continue;
          if (tooClose(dots[i][0], dots[i][1], sideClaimed, 1)) continue;
          if (tooClose(dots[j][0], dots[j][1], sideClaimed, 1)) continue;
          pair = [dots[i], dots[j]];
          break;
        }
      }
    }
    if (!pair) {
      for (let i = 0; i < dots.length && !pair; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          const man = Math.abs(dots[i][0] - dots[j][0]) + Math.abs(dots[i][1] - dots[j][1]);
          if (man < 2) continue;
          pair = [dots[i], dots[j]];
          break;
        }
      }
    }
    if (!pair) {
      const first = claimHole(null);
      const second = first ? claimHole(first) : null;
      if (first && second) pair = [first, second];
    }
    if (pair) {
      claimSide(pair[0][0], pair[0][1]);
      claimSide(pair[1][0], pair[1][1]);
      portals.push({ c: pair[0][0], r: pair[0][1], x: pair[0][0] + 0.5, y: pair[0][1] + 0.5, id: "cyan", color: "cyan" });
      portals.push({ c: pair[1][0], r: pair[1][1], x: pair[1][0] + 0.5, y: pair[1][1] + 0.5, id: "cyan", color: "cyan" });
    }
  }

  if (plan.risk) {
    const hazards = hazardNeighbors(grid, { blinks: blinks, bumpers: bumpers });
    const picks = [];
    for (let i = 0; i < hazards.length; i++) {
      const hc = hazards[i][0];
      const hr = hazards[i][1];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dc === 0 && dr === 0) continue;
          const c = hc + dc;
          const r = hr + dr;
          const id = cellKey(c, r);
          if (banned.has(id) || busy.has(id)) continue;
          if (!grid[r] || grid[r][c] !== ".") continue;
          if (!reachSet.has(id)) continue;
          picks.push({ c: c, r: r, side: !onPath.has(id) });
        }
      }
    }
    shuffle(picks, rand);
    picks.sort(function (a, b) { return (a.side === b.side) ? 0 : a.side ? -1 : 1; });
    if (picks.length) {
      const spot = picks[0];
      claim(spot.c, spot.r);
      risk = { c: spot.c, r: spot.r, x: spot.c + 0.5, y: spot.r + 0.5 };
    }
  }

  return {
    floors: floors,
    slides: slides,
    blinks: blinks,
    switches: switches,
    gates: gates,
    portals: portals,
    bumpers: bumpers,
    risk: risk
  };
}

/** Cells a standard gem must not occupy. */
export function featureCells(features) {
  const f = features || {};
  const out = [];
  const groups = [f.floors, f.slides, f.blinks, f.switches, f.portals, f.bumpers];
  for (let g = 0; g < groups.length; g++) {
    const list = groups[g] || [];
    for (let i = 0; i < list.length; i++) out.push([list[i].c, list[i].r]);
  }
  if (f.risk) out.push([f.risk.c, f.risk.r]);
  return out;
}

/** Maze, toys, and the three standard gems. The risk gem stays in features.risk. */
export function buildMaze(seed, level, mode) {
  const kind = mode === "daily" ? "daily" : "random";
  const plan = mechanicPlan(level, kind);
  const grid = generateMaze(seed >>> 0, plan.rank);
  const features = placeFeatures(grid, seed, level, kind);
  const gems = placeCollectibles(grid, 3, featureCells(features));
  return { grid: grid, features: features, gems: gems, plan: plan };
}

function featureListOk(grid, features) {
  const path = solutionPath(grid) || [];
  const onPath = new Set(path.map(function (p) { return cellKey(p[0], p[1]); }));
  const reach = new Set(reachableCells(grid).map(function (p) { return cellKey(p[0], p[1]); }));
  const slides = features.slides || [];
  for (let i = 0; i < slides.length; i++) {
    const gate = slides[i];
    const id = cellKey(gate.c, gate.r);
    if (!onPath.has(id) || grid[gate.r][gate.c] !== ".") return false;
    let sawOpen = false;
    let sawShut = false;
    let sawWarn = false;
    const step = 0.1;
    for (let t = 0; t < GATE_PERIOD; t += step) {
      const state = gateState(t, gate.offset, gate.period);
      if (state.passable) sawOpen = true;
      else sawShut = true;
      if (state.warn) sawWarn = true;
    }
    if (!sawOpen || !sawShut || !sawWarn) return false;
  }
  const blinks = features.blinks || [];
  for (let i = 0; i < blinks.length; i++) {
    const trap = blinks[i];
    const id = cellKey(trap.c, trap.r);
    if (onPath.has(id) || !reach.has(id) || grid[trap.r][trap.c] !== ".") return false;
  }
  const gates = features.gates || [];
  for (let i = 0; i < gates.length; i++) {
    if (grid[gates[i].r][gates[i].c] !== "#") return false;
    if (onPath.has(cellKey(gates[i].c, gates[i].r))) return false;
  }
  const portals = features.portals || [];
  if (portals.length % 2 !== 0) return false;
  for (let i = 0; i < portals.length; i++) {
    const id = cellKey(portals[i].c, portals[i].r);
    if (!reach.has(id) || onPath.has(id)) return false;
  }
  const bumpers = features.bumpers || [];
  for (let i = 0; i < bumpers.length; i++) {
    const peg = bumpers[i];
    if (onPath.has(cellKey(peg.c, peg.r))) return false;
    if (marbleClearance(grid, peg.x, peg.y) < peg.radius - 1e-6) return false;
  }
  if (features.risk) {
    const id = cellKey(features.risk.c, features.risk.r);
    if (!reach.has(id) || grid[features.risk.r][features.risk.c] !== ".") return false;
  }
  const seen = new Set();
  const cells = featureCells(features);
  for (let i = 0; i < cells.length; i++) {
    const id = cellKey(cells[i][0], cells[i][1]);
    if (seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

/**
 * Follow the only corridor, waiting out each closed slide.
 * A board is solvable when that trip reaches the exit without touching a wall.
 */
export function courseIsClearable(grid, features) {
  if (!pathIsPlayable(grid, BALL_RADIUS)) return false;
  const f = features || {};
  if (!featureListOk(grid, f)) return false;
  const path = solutionPath(grid);
  if (!path || path.length < 2) return false;
  let x = path[0][0] + 0.5;
  let y = path[0][1] + 0.5;
  let vx = 0;
  let vy = 0;
  let time = 0;
  let index = 1;
  let stall = 0;
  let best = Infinity;
  const dt = 1 / 60;
  for (let guard = 0; guard < 4200 && index < path.length; guard++) {
    const target = path[index];
    const tx = target[0] + 0.5;
    const ty = target[1] + 0.5;
    const dx = tx - x;
    const dy = ty - y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.22) {
      index += 1;
      best = Infinity;
      stall = 0;
      continue;
    }
    const space = gateSpace(f, time, {});
    const waiting = listed(space.blocks, target[0], target[1]);
    if (waiting) {
      vx *= 0.72;
      vy *= 0.72;
    } else {
      const mag = dist || 1;
      const want = 3.4;
      vx += ((dx / mag) * want - vx) * Math.min(1, dt * 10);
      vy += ((dy / mag) * want - vy) * Math.min(1, dt * 10);
      if (stall > 40 && stall % 20 === 0) {
        vx += (dx / mag) * 1.4;
        vy += (dy / mag) * 1.4;
      }
    }
    const step = stepMarble(grid, x, y, vx, vy, dt, BALL_RADIUS, space);
    if (marbleClearance(grid, step.x, step.y, space) + 1e-6 < BALL_RADIUS) return false;
    const c = Math.floor(step.x);
    const r = Math.floor(step.y);
    if (c >= 0 && r >= 0 && grid[r] && grid[r][c] === "#") return false;
    if (blinkHazard(f, time, c, r) && solutionPath(grid)) {
      const on = new Set(path.map(function (p) { return cellKey(p[0], p[1]); }));
      if (!on.has(cellKey(c, r))) return false;
    }
    x = step.x;
    y = step.y;
    vx = step.vx;
    vy = step.vy;
    time += dt;
    if (dist + 0.015 < best) {
      best = dist;
      stall = 0;
    } else if (!waiting) {
      stall += 1;
      if (stall > 300) return false;
    }
  }
  return index >= path.length;
}

/** Local calendar day, YYYY-MM-DD, from the date the player actually has. */
export function localDateKey(date) {
  const d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const pad = function (n) { return (n < 10 ? "0" : "") + n; };
  return y + "-" + pad(m) + "-" + pad(day);
}

/** Stable 32-bit seed for a YYYY-MM-DD key. The same day always rebuilds the same maze. */
export function dailySeed(dateKey) {
  const s = String(dateKey == null ? "" : dateKey);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function dailyStorageKey(dateKey) {
  const key = /^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || "")) ? String(dateKey) : localDateKey(dateKey);
  return "games.marble-maze.daily." + key;
}

const dailyMemory = new Map();

function dailyStore(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) { /* private mode */ }
  return null;
}

function parseDaily(raw) {
  if (raw == null || raw === "") return null;
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    const time = Number(data.time);
    const score = Number(data.score);
    return {
      time: Number.isFinite(time) ? time : null,
      score: Number.isFinite(score) ? score : null
    };
  } catch (err) {
    return null;
  }
}

/** Today's best clear: lowest time and highest score, kept separately. */
export function readDailyBest(dateKey, storage) {
  const key = dailyStorageKey(dateKey);
  const store = dailyStore(storage);
  let parsed = null;
  if (store) {
    try { parsed = parseDaily(store.getItem(key)); } catch (err) { parsed = null; }
  }
  if (!parsed && dailyMemory.has(key)) parsed = dailyMemory.get(key);
  const found = parsed || { time: null, score: null };
  return { key: key, time: found.time, score: found.score };
}

export function recordDailyBest(dateKey, time, score, storage) {
  const prev = readDailyBest(dateKey, storage);
  let bestTime = prev.time;
  let bestScore = prev.score;
  let improvedTime = false;
  let improvedScore = false;
  const t = Number(time);
  const s = Number(score);
  if (Number.isFinite(t) && t >= 0 && (bestTime == null || t < bestTime)) {
    bestTime = Math.round(t * 100) / 100;
    improvedTime = true;
  }
  if (Number.isFinite(s) && (bestScore == null || s > bestScore)) {
    bestScore = s;
    improvedScore = true;
  }
  const next = { time: bestTime, score: bestScore };
  if (improvedTime || improvedScore) {
    dailyMemory.set(prev.key, next);
    const store = dailyStore(storage);
    if (store) {
      try { store.setItem(prev.key, JSON.stringify(next)); } catch (err) { /* private mode */ }
    }
  }
  return {
    key: prev.key,
    time: bestTime,
    score: bestScore,
    improvedTime: improvedTime,
    improvedScore: improvedScore
  };
}
