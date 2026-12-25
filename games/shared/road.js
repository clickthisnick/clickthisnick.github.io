/**
 * Lightweight pseudo-3D highway for the runner games.
 * Segments loop, so the track never ends. Curve and hill are functions of
 * distance, which keeps a resize from rebuilding the world.
 */

export const ROAD = {
  segLen: 200,
  roadW: 2100,
  lanes: 3,
  draw: 78,
  camH: 1450,
  camD: 0.84,
  rumble: 3
};

export function clamp(n, a, b) {
  return Math.max(a, Math.min(b, n));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function fogAlpha(n, draw) {
  const t = n / draw;
  return t * t;
}

/** Curve, in world-x per segment, at integer segment index. */
export function curveAt(i) {
  return Math.sin(i * 0.045) * 1.15 + Math.sin(i * 0.017) * 0.7;
}

/** Road height at integer segment index. */
export function hillAt(i) {
  return Math.sin(i * 0.07) * 780 + Math.sin(i * 0.023) * 420;
}

export function laneOffset(lane) {
  return (lane - 1) * 0.52;
}

export function nearestLane(x) {
  if (x < -0.26) return 0;
  if (x > 0.26) return 2;
  return 1;
}

/**
 * Project a world point. camera.z is the near plane. Returns null when the
 * point is behind the camera.
 */
export function project(wx, wy, wz, camera, w, h) {
  const dz = wz - camera.z;
  if (dz < 8) return null;
  const scale = camera.depth / dz;
  return {
    x: w / 2 + scale * (wx - camera.x) * w / 2,
    y: h / 2 - scale * (wy - camera.y) * h / 2,
    w: scale * ROAD.roadW * w / 2,
    scale: scale
  };
}

export function cameraFor(playerZ, playerX, w, h) {
  const i = playerZ / ROAD.segLen;
  const y = hillAt(i) + ROAD.camH;
  return {
    x: playerX * ROAD.roadW,
    y: y,
    z: playerZ,
    depth: ROAD.camD,
    w: w,
    h: h
  };
}

function rumbleColor(i, dark, light) {
  return Math.floor(i / ROAD.rumble) % 2 ? dark : light;
}

/**
 * Draw sky, hills, and the looping road. `theme` holds fill colors.
 * Returns the projected strips so callers can place objects on the same curve.
 */
export function drawHighway(ctx, view, playerZ, playerX, theme) {
  const w = view.w;
  const h = view.h;
  const cam = cameraFor(playerZ, playerX * 0.18, w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(0.55, theme.skyMid);
  sky.addColorStop(1, theme.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const horizon = h * (h > w ? 0.36 : 0.42);
  ctx.fillStyle = theme.hill;
  ctx.beginPath();
  ctx.moveTo(0, horizon + 18);
  for (let x = 0; x <= w; x += 24) {
    const y = horizon + Math.sin(x * 0.012 + playerZ * 0.0004) * 10 + Math.sin(x * 0.03) * 5;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  const base = Math.floor(playerZ / ROAD.segLen);
  const basePct = (playerZ % ROAD.segLen) / ROAD.segLen;
  let x = 0;
  let dx = -(curveAt(base) * basePct);
  const strips = [];

  for (let n = 0; n < ROAD.draw; n++) {
    const i = base + n;
    const z1 = (base + n) * ROAD.segLen;
    const z2 = z1 + ROAD.segLen;
    const y1 = hillAt(i);
    const y2 = hillAt(i + 1);
    const p1 = project(x, y1, z1, cam, w, h);
    dx += curveAt(i);
    x += dx;
    const p2 = project(x, y2, z2, cam, w, h);
    if (!p1 || !p2) continue;
    strips.push({ n: n, i: i, z1: z1, z2: z2, p1: p1, p2: p2, fog: fogAlpha(n, ROAD.draw) });
  }

  for (let s = strips.length - 1; s >= 0; s--) {
    const strip = strips[s];
    const p1 = strip.p1;
    const p2 = strip.p2;
    const grass = rumbleColor(strip.i, theme.grassDark, theme.grassLight);
    ctx.fillStyle = grass;
    ctx.fillRect(0, p2.y, w, p1.y - p2.y + 1);

    drawTrap(ctx, p1.x, p1.y, p1.w * 1.18, p2.x, p2.y, p2.w * 1.18, rumbleColor(strip.i, theme.rumbleDark, theme.rumbleLight));
    drawTrap(ctx, p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, rumbleColor(strip.i, theme.roadDark, theme.roadLight));

    if (strip.n % 2 === 0) {
      const laneW1 = Math.max(1, p1.w * 0.018);
      const laneW2 = Math.max(1, p2.w * 0.018);
      drawTrap(ctx, p1.x - p1.w * 0.33, p1.y, laneW1, p2.x - p2.w * 0.33, p2.y, laneW2, theme.lane);
      drawTrap(ctx, p1.x + p1.w * 0.33, p1.y, laneW1, p2.x + p2.w * 0.33, p2.y, laneW2, theme.lane);
      drawTrap(ctx, p1.x, p1.y, laneW1 * 1.15, p2.x, p2.y, laneW2 * 1.15, theme.center);
    }

    if (strip.fog > 0.08) {
      ctx.fillStyle = "rgba(210, 240, 220, " + (strip.fog * 0.18) + ")";
      ctx.fillRect(0, p2.y, w, Math.max(1, p1.y - p2.y + 2));
    }
  }

  return { cam: cam, strips: strips, base: base };
}

function drawTrap(ctx, x1, y1, w1, x2, y2, w2, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1 - w1, y1);
  ctx.lineTo(x1 + w1, y1);
  ctx.lineTo(x2 + w2, y2);
  ctx.lineTo(x2 - w2, y2);
  ctx.closePath();
  ctx.fill();
}

/** Place a road-space object (x in -1..1, z along the track) on screen. */
export function placeOnRoad(wxNorm, wz, playerZ, highway, w, h) {
  const cam = highway.cam;
  const i = wz / ROAD.segLen;
  const y = hillAt(i);
  let curveX = 0;
  let dx = 0;
  const base = highway.base;
  const target = Math.floor(i);
  for (let s = base; s <= target; s++) {
    dx += curveAt(s);
    curveX += dx;
  }
  const worldX = curveX + wxNorm * ROAD.roadW;
  return project(worldX, y, wz, cam, w, h);
}

export const COLOR_THEME = {
  skyTop: "#9aefb0",
  skyMid: "#b6f5b4",
  skyBot: "#d8f8c4",
  hill: "#9be38a",
  grassDark: "#7dcc6e",
  grassLight: "#8fd67e",
  rumbleDark: "#f4f0c8",
  rumbleLight: "#f7e27a",
  roadDark: "#3a3f46",
  roadLight: "#454b54",
  lane: "#f2f4f7",
  center: "#ffffff"
};

export const BRIDGE_THEME = {
  skyTop: "#7ec8ff",
  skyMid: "#b9e3ff",
  skyBot: "#e8f6ff",
  hill: "#6aa8d8",
  grassDark: "#5b8fb8",
  grassLight: "#6ea0c6",
  rumbleDark: "#d9e7f5",
  rumbleLight: "#f4fbff",
  roadDark: "#3d4654",
  roadLight: "#4a5566",
  lane: "#e8eef6",
  center: "#ffffff"
};
