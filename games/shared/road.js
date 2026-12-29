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

const STARS = (function () {
  const list = [];
  let seed = 90421;
  for (let i = 0; i < 48; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    list.push({
      x: (seed % 1000) / 1000,
      y: ((seed >>> 10) % 420) / 1000,
      s: 0.6 + ((seed >>> 18) % 16) / 10,
      p: ((seed >>> 4) % 628) / 100
    });
  }
  return list;
})();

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

export function curveAt(i) {
  return Math.sin(i * 0.045) * 1.15 + Math.sin(i * 0.017) * 0.7;
}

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

function drawSky(ctx, view, playerZ, theme) {
  const w = view.w;
  const h = view.h;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, theme.skyTop);
  sky.addColorStop(0.55, theme.skyMid);
  sky.addColorStop(1, theme.skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const horizon = h * (h > w ? 0.36 : 0.42);
  if (theme.kind === "synth") {
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(playerZ * 0.002 + s.p));
      ctx.fillStyle = "rgba(255,255,255," + (0.35 + tw * 0.55) + ")";
      ctx.fillRect(s.x * w, s.y * horizon, s.s, s.s);
    }
    const sunY = horizon - 8;
    const glow = ctx.createRadialGradient(w * 0.5, sunY, 8, w * 0.5, sunY, Math.max(w, h) * 0.28);
    glow.addColorStop(0, "rgba(255, 90, 180, 0.55)");
    glow.addColorStop(0.35, "rgba(120, 60, 255, 0.22)");
    glow.addColorStop(1, "rgba(20, 8, 40, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, horizon + 40);
    ctx.fillStyle = "#ff4fd8";
    ctx.beginPath();
    ctx.arc(w * 0.5, sunY, Math.max(18, w * 0.045), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.hill;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 10);
    for (let x = 0; x <= w; x += 18) {
      const y = horizon - 8 - Math.abs(Math.sin(x * 0.011 + 0.4)) * 46 - Math.abs(Math.sin(x * 0.027)) * 18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, horizon + 28);
    ctx.lineTo(0, horizon + 28);
    ctx.fill();
  } else {
    for (let i = 0; i < 7; i++) {
      const cx = ((i * 137 + playerZ * 0.04) % (w + 80)) - 40;
      const cy = horizon * (0.28 + (i % 3) * 0.12);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 34 + (i % 3) * 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = theme.hill;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 16);
    for (let x = 0; x <= w; x += 24) {
      ctx.lineTo(x, horizon + Math.sin(x * 0.012 + playerZ * 0.0004) * 10);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = theme.water || "#3d7eae";
    ctx.fillRect(0, horizon + 22, w, h);
  }
  return horizon;
}

function drawStreaks(ctx, view, playerZ, speed) {
  const w = view.w;
  const h = view.h;
  const n = 10;
  ctx.strokeStyle = "rgba(180, 240, 255, " + Math.min(0.45, 0.12 + speed / 9000) + ")";
  ctx.lineWidth = 2;
  for (let i = 0; i < n; i++) {
    const side = i < n / 2 ? 0.06 : 0.94;
    const y = ((playerZ * 0.35 + i * 90) % (h + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(w * side, y);
    ctx.lineTo(w * (side < 0.5 ? 0.18 : 0.82), y + 28 + speed / 180);
    ctx.stroke();
  }
}

/**
 * Draw sky, hills, and the looping road. `theme` holds fill colors.
 * Returns the projected strips so callers can place objects on the same curve.
 */
export function drawHighway(ctx, view, playerZ, playerX, theme) {
  const w = view.w;
  const h = view.h;
  const cam = cameraFor(playerZ, playerX * 0.18, w, h);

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

  const far = strips.length ? strips[strips.length - 1] : null;
  const horizon = far ? far.p2.y : h * (h > w ? 0.36 : 0.42);
  if (typeof theme.paintSky === "function") theme.paintSky(ctx, view, playerZ, { horizon: horizon, strips: strips, cam: cam });
  else drawSky(ctx, view, playerZ, theme);

  for (let s = strips.length - 1; s >= 0; s--) {
    const strip = strips[s];
    const p1 = strip.p1;
    const p2 = strip.p2;
    if (theme.kind !== "bridge" && !theme.openGround) {
      ctx.fillStyle = rumbleColor(strip.i, theme.grassDark, theme.grassLight);
      ctx.fillRect(0, p2.y, w, p1.y - p2.y + 1);
    }

    drawTrap(ctx, p1.x, p1.y, p1.w * 1.18, p2.x, p2.y, p2.w * 1.18, rumbleColor(strip.i, theme.rumbleDark, theme.rumbleLight));
    drawTrap(ctx, p1.x, p1.y, p1.w, p2.x, p2.y, p2.w, rumbleColor(strip.i, theme.roadDark, theme.roadLight));

    if (theme.kind === "synth") {
      drawTrap(ctx, p1.x, p1.y, p1.w * 0.92, p2.x, p2.y, p2.w * 0.92, rumbleColor(strip.i, "rgba(90,40,140,0.18)", "rgba(40,180,255,0.10)"));
    } else if (theme.kind === "bridge" && strip.n % 2 === 0) {
      drawTrap(ctx, p1.x, p1.y, p1.w * 0.98, p2.x, p2.y, p2.w * 0.98, "rgba(255,255,255,0.05)");
    }

    if (strip.n % 2 === 0) {
      const laneW1 = Math.max(1, p1.w * 0.018);
      const laneW2 = Math.max(1, p2.w * 0.018);
      drawTrap(ctx, p1.x - p1.w * 0.33, p1.y, laneW1, p2.x - p2.w * 0.33, p2.y, laneW2, theme.lane);
      drawTrap(ctx, p1.x + p1.w * 0.33, p1.y, laneW1, p2.x + p2.w * 0.33, p2.y, laneW2, theme.lane);
      drawTrap(ctx, p1.x, p1.y, laneW1 * 1.15, p2.x, p2.y, laneW2 * 1.15, theme.center);
    }

    if (theme.rails) {
      const rail = Math.max(2, p1.w * 0.028);
      const railColor = theme.rail || "#3cf0ff";
      drawTrap(ctx, p1.x - p1.w * 1.08, p1.y, rail, p2.x - p2.w * 1.08, p2.y, Math.max(1, p2.w * 0.028), railColor);
      drawTrap(ctx, p1.x + p1.w * 1.08, p1.y, rail, p2.x + p2.w * 1.08, p2.y, Math.max(1, p2.w * 0.028), railColor);
    }

    if (theme.kind === "bridge") {
      const rail = Math.max(2, p1.w * 0.03);
      drawTrap(ctx, p1.x - p1.w * 1.12, p1.y, rail, p2.x - p2.w * 1.12, p2.y, Math.max(1, p2.w * 0.03), theme.rail || "#d9e7f5");
      drawTrap(ctx, p1.x + p1.w * 1.12, p1.y, rail, p2.x + p2.w * 1.12, p2.y, Math.max(1, p2.w * 0.03), theme.rail || "#d9e7f5");
      if (strip.n % 8 === 0) {
        ctx.fillStyle = theme.pillar || "#8aa4bc";
        ctx.fillRect(p1.x - p1.w * 1.2, p1.y, Math.max(3, p1.w * 0.05), Math.max(10, p1.w * 0.22));
        ctx.fillRect(p1.x + p1.w * 1.15, p1.y, Math.max(3, p1.w * 0.05), Math.max(10, p1.w * 0.22));
      }
    }

    if (typeof theme.paintLane === "function") theme.paintLane(ctx, strip);

    if (strip.fog > 0.08) {
      ctx.fillStyle = theme.fogRgb
        ? "rgba(" + theme.fogRgb + ", " + (strip.fog * 0.28) + ")"
        : theme.kind === "synth"
        ? "rgba(40, 10, 70, " + (strip.fog * 0.28) + ")"
        : "rgba(180, 220, 245, " + (strip.fog * 0.2) + ")";
      ctx.fillRect(0, p2.y, w, Math.max(1, p1.y - p2.y + 2));
    }
  }

  if (theme.kind === "synth") drawStreaks(ctx, view, playerZ, 2400);
  return { cam: cam, strips: strips, base: base };
}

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
  kind: "synth",
  skyTop: "#12081f",
  skyMid: "#2a1050",
  skyBot: "#4a1870",
  hill: "#1a0a33",
  grassDark: "#1a1030",
  grassLight: "#24143c",
  rumbleDark: "#ff4fd8",
  rumbleLight: "#3cf0ff",
  roadDark: "#1a1428",
  roadLight: "#241c36",
  lane: "#f4f0ff",
  center: "#ffe66a"
};

export const BRIDGE_THEME = {
  kind: "bridge",
  skyTop: "#6eb8f0",
  skyMid: "#b9e3ff",
  skyBot: "#e8f6ff",
  hill: "#6aa8d8",
  water: "#3d7eae",
  grassDark: "#5b8fb8",
  grassLight: "#6ea0c6",
  rumbleDark: "#c5d0dc",
  rumbleLight: "#eef4fa",
  roadDark: "#6a5340",
  roadLight: "#7a624c",
  lane: "#f3e6c8",
  center: "#fff6de",
  rail: "#d9e2ec",
  pillar: "#8aa0b4"
};
