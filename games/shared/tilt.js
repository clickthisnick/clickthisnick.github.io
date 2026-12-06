/**
 * Plank-board steering. The phone lies roughly flat, so control is the
 * lean away from a calibrated pose, not an absolute pitch.
 *
 * Screen +x is to the right. Screen +y is toward the bottom.
 * At angle 0, +gamma (right side down) is +x and +beta is +y.
 * Settings live in localStorage under games.settings.tilt.
 */

export const SETTINGS_KEY = "games.settings.tilt";
export const LAYOUT_KEY = "games.settings.layout";

export const DEFAULT_TILT = {
  sensitivityX: 1,
  sensitivityY: 1.8,
  invertY: false,
  deadZone: 1.5,
  rangeX: 30,
  rangeY: 14
};

const LEVELS = [
  ["Low", 1.2],
  ["Medium", 1.8],
  ["High", 2.6]
];

function norm(deg) {
  return ((deg % 360) + 360) % 360;
}

function clamp(n) {
  return Math.max(-1, Math.min(1, n));
}

export function screenAngle(win) {
  const w = win || (typeof window !== "undefined" ? window : {});
  const scr = w.screen;
  if (scr && scr.orientation && typeof scr.orientation.angle === "number") {
    return norm(scr.orientation.angle);
  }
  if (typeof w.orientation === "number") return norm(-w.orientation);
  return 0;
}

/** Device beta/gamma, in degrees, rotated into screen axes. */
function signed(n) {
  const value = Number(n);
  if (!Number.isFinite(value) || value === 0) return 0;
  return value;
}

export function normalizeLayout(name) {
  if (name === "left" || name === "right") return name;
  return "portrait";
}

/**
 * Player view on top of the browser axes. Rotation lock keeps the browser
 * in portrait, so Landscape left and Landscape right swap the axes and
 * differ by a sign. Portrait leaves the axes alone.
 */
export function applyLayout(mapped, layout) {
  const x = signed(mapped && mapped.x);
  const y = signed(mapped && mapped.y);
  if (layout === "left") return { x: y, y: signed(-x) };
  if (layout === "right") return { x: signed(-y), y: x };
  return { x: x, y: y };
}

/**
 * Continuous steering. A full lean used to become top speed at once.
 * power bends small tilts down, accel builds speed while the lean is held,
 * and brake stops or reverses without passing the new target.
 * boost is how much faster the old full-stick rate becomes.
 * cruise is the full-lean speed for games that used to pin position to the
 * stick, in playfield-widths per second.
 */
export const SPEED = {
  power: 1.8,
  dead: 0.06,
  accel: 1.15,
  brake: 5.5,
  boost: 2.5,
  cruise: 2.4
};

export function tiltResponse(stick, power, dead) {
  const curve = power == null ? SPEED.power : power;
  const zone = dead == null ? SPEED.dead : dead;
  const mag = Math.abs(Number(stick) || 0);
  if (!(mag > zone)) return 0;
  const u = Math.min(1, (mag - zone) / (1 - zone));
  return Math.sign(stick) * Math.pow(u, curve);
}

/** New velocity in the same units as maxSpeed. Does not pass the target. */
export function rampSpeed(velocity, stick, dt, maxSpeed, opts) {
  const o = opts || {};
  const cap = Math.abs(Number(maxSpeed) || 0);
  const target = tiltResponse(stick, o.power, o.dead) * cap;
  const v = Number(velocity) || 0;
  const reversing = target * v < 0;
  const releasing = Math.abs(target) < Math.abs(v);
  const rate = reversing || releasing
    ? (o.brake == null ? SPEED.brake : o.brake)
    : (o.accel == null ? SPEED.accel : o.accel);
  const step = rate * cap * Math.max(0, Number(dt) || 0);
  const delta = target - v;
  if (Math.abs(delta) <= step) return target;
  return v + Math.sign(delta) * step;
}

/** Keep a mover inside an axis and drop speed that is pushing into the edge. */
export function containSpeed(pos, velocity, min, max) {
  if (pos < min) return { pos: min, velocity: velocity < 0 ? 0 : velocity };
  if (pos > max) return { pos: max, velocity: velocity > 0 ? 0 : velocity };
  return { pos: pos, velocity: velocity };
}

export function mapToScreen(beta, gamma, angle, layout) {
  const a = norm(angle || 0);
  const b = signed(beta);
  const g = signed(gamma);
  let mapped;
  if (a === 90) mapped = { x: b, y: signed(-g) };
  else if (a === 270) mapped = { x: signed(-b), y: g };
  else if (a === 180) mapped = { x: signed(-g), y: signed(-b) };
  else mapped = { x: g, y: b };
  return applyLayout(mapped, layout);
}

/** Where the rotated stage sits so a portrait viewport shows a landscape playfield. */
export function stagePlacement(layout, vw, vh) {
  const name = normalizeLayout(layout);
  const width = Math.max(1, Number(vw) || 1);
  const height = Math.max(1, Number(vh) || 1);
  if (name === "left") {
    return { layout: name, w: height, h: width, top: 0, left: width, transform: "rotate(90deg)" };
  }
  if (name === "right") {
    return { layout: name, w: height, h: width, top: height, left: 0, transform: "rotate(-90deg)" };
  }
  return { layout: "portrait", w: width, h: height, top: 0, left: 0, transform: "none" };
}

export function applyStage(el, layout, vw, vh) {
  const place = stagePlacement(layout, vw, vh);
  if (!el) return place;
  el.setAttribute("data-layout", place.layout);
  el.style.width = place.w + "px";
  el.style.height = place.h + "px";
  el.style.top = place.top + "px";
  el.style.left = place.left + "px";
  el.style.transform = place.transform;
  return place;
}

/** Touch point in the player's view. Left and right landscape are mirrors. */
export function pointerNorm(layout, clientX, clientY, rect) {
  const box = rect || { left: 0, top: 0, width: 1, height: 1 };
  const u = (clientX - box.left) / Math.max(1, box.width);
  const v = (clientY - box.top) / Math.max(1, box.height);
  if (layout === "left") return { x: clamp(v * 2 - 1), y: clamp((1 - u) * 2 - 1) };
  if (layout === "right") return { x: clamp((1 - v) * 2 - 1), y: clamp(u * 2 - 1) };
  return { x: clamp(u * 2 - 1), y: clamp(v * 2 - 1) };
}

function axis(delta, range, sensitivity, dead) {
  const mag = Math.abs(delta);
  if (mag <= dead) return 0;
  return clamp((Math.sign(delta) * (mag - dead) * sensitivity) / range);
}

/** Degrees in screen space, relative to a baseline, mapped to -1..1. */
export function steer(mapped, baseline, settings) {
  const s = Object.assign({}, DEFAULT_TILT, settings || {});
  const base = baseline || { x: 0, y: 0 };
  let y = axis(mapped.y - base.y, s.rangeY, s.sensitivityY, s.deadZone);
  if (s.invertY) y = -y;
  return {
    x: axis(mapped.x - base.x, s.rangeX, s.sensitivityX, s.deadZone),
    y
  };
}

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) {
    /* private mode */
  }
  return null;
}

function loadSettings(storage) {
  const store = storeOf(storage);
  const settings = Object.assign({}, DEFAULT_TILT);
  if (!store) return settings;
  try {
    const raw = store.getItem(SETTINGS_KEY);
    if (!raw) return settings;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") Object.assign(settings, parsed);
  } catch (err) {
    /* keep defaults */
  }
  return settings;
}

function readLayout(storage) {
  const store = storeOf(storage);
  if (!store) return "portrait";
  try {
    return normalizeLayout(store.getItem(LAYOUT_KEY));
  } catch (err) {
    return "portrait";
  }
}

function writeLayout(storage, name) {
  const store = storeOf(storage);
  if (!store) return;
  try {
    store.setItem(LAYOUT_KEY, normalizeLayout(name));
  } catch (err) {
    /* storage blocked */
  }
}

function saveSettings(storage, settings) {
  const store = storeOf(storage);
  if (!store) return;
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify({
      sensitivityX: settings.sensitivityX,
      sensitivityY: settings.sensitivityY,
      invertY: !!settings.invertY,
      deadZone: settings.deadZone,
      rangeX: settings.rangeX,
      rangeY: settings.rangeY
    }));
  } catch (err) {
    /* storage blocked */
  }
}

function nowMs(clock) {
  if (clock) return clock();
  if (typeof performance !== "undefined" && performance.now) return performance.now();
  return Date.now();
}

/**
 * @param {{ storage?: Storage, win?: Window, now?: () => number }} [options]
 */
export function createTilt(options) {
  const opts = options || {};
  const win = opts.win || (typeof window !== "undefined" ? window : {});
  const settings = loadSettings(opts.storage);
  let layout = readLayout(opts.storage);
  let angle = screenAngle(win);
  let lastBeta = 0;
  let lastGamma = 0;
  let haveSample = false;
  let baseline = { x: 0, y: 0 };
  let pendingBaseline = false;
  let started = false;
  let motion = false;
  let pointer = null;
  const keys = Object.create(null);
  const out = { x: 0, y: 0 };
  let stamp = 0;

  function sampleMapped() {
    return mapToScreen(lastBeta, lastGamma, angle, layout);
  }

  function setLayout(name) {
    const next = normalizeLayout(name);
    writeLayout(opts.storage, next);
    if (next === layout) return;
    layout = next;
    out.x = 0;
    out.y = 0;
    if (haveSample) {
      baseline = sampleMapped();
      pendingBaseline = false;
    } else {
      pendingBaseline = true;
    }
  }

  function recenter() {
    pendingBaseline = true;
    out.x = 0;
    out.y = 0;
    if (haveSample) {
      baseline = sampleMapped();
      pendingBaseline = false;
    }
  }

  function onDevice(e) {
    if (e.beta == null && e.gamma == null) return;
    lastBeta = Number(e.beta) || 0;
    lastGamma = Number(e.gamma) || 0;
    haveSample = true;
    motion = true;
    if (pendingBaseline) {
      baseline = sampleMapped();
      pendingBaseline = false;
      out.x = 0;
      out.y = 0;
    }
  }

  function onAngle() {
    const next = screenAngle(win);
    if (next === angle) return;
    angle = next;
    if (haveSample) {
      baseline = sampleMapped();
      out.x = 0;
      out.y = 0;
    }
  }

  function requestPermission() {
    const Orientation = win.DeviceOrientationEvent;
    if (Orientation && typeof Orientation.requestPermission === "function") {
      return Orientation.requestPermission().then(function (perm) {
        return perm === "granted";
      }).catch(function () {
        return false;
      });
    }
    return Promise.resolve(!!Orientation);
  }

  function start() {
    if (started) return;
    started = true;
    angle = screenAngle(win);
    win.addEventListener("deviceorientation", onDevice);
    if (win.screen && win.screen.orientation && win.screen.orientation.addEventListener) {
      win.screen.orientation.addEventListener("change", onAngle);
    }
    win.addEventListener("orientationchange", onAngle);
  }

  function keyStick() {
    const right = keys.ArrowRight || keys.d || keys.D ? 1 : 0;
    const left = keys.ArrowLeft || keys.a || keys.A ? 1 : 0;
    const down = keys.ArrowDown || keys.s || keys.S ? 1 : 0;
    const up = keys.ArrowUp || keys.w || keys.W ? 1 : 0;
    const x = right - left;
    const y = down - up;
    if (!x && !y) return null;
    return { x, y };
  }

  function motionTarget() {
    if (!haveSample) return { x: 0, y: 0 };
    if (pendingBaseline) {
      baseline = sampleMapped();
      pendingBaseline = false;
      return { x: 0, y: 0 };
    }
    return steer(sampleMapped(), baseline, settings);
  }

  function read() {
    const keyed = keyStick();
    if (keyed) return keyed;
    if (pointer) return pointer;
    const target = motionTarget();
    const now = nowMs(opts.now);
    const dt = stamp ? Math.min(0.05, (now - stamp) / 1000) : 0.016;
    stamp = now;
    const k = 1 - Math.exp(-dt / 0.08);
    out.x += (target.x - out.x) * k;
    out.y += (target.y - out.y) * k;
    return { x: out.x, y: out.y };
  }

  function updateSettings(partial) {
    Object.assign(settings, partial || {});
    saveSettings(opts.storage, settings);
  }

  function attachKeyboard() {
    win.addEventListener("keydown", function (e) { keys[e.key] = true; });
    win.addEventListener("keyup", function (e) { keys[e.key] = false; });
  }

  function attachPointer(el) {
    function fromEvent(e) {
      return pointerNorm(layout, e.clientX, e.clientY, el.getBoundingClientRect());
    }
    el.addEventListener("pointerdown", function (e) {
      pointer = fromEvent(e);
    });
    el.addEventListener("pointermove", function (e) {
      if (!pointer) return;
      pointer = fromEvent(e);
    });
    function end() { pointer = null; }
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  }

  return {
    requestPermission,
    start,
    calibrate: recenter,
    recenter,
    read,
    usingMotion: function () { return motion; },
    settings: function () { return Object.assign({}, settings); },
    updateSettings,
    layout: function () { return layout; },
    setLayout,
    attachKeyboard,
    attachPointer
  };
}

/** Up/down sensitivity and invert. Every button is type="button". */
export function bindTiltSettings(container, tilt) {
  if (!container || !tilt) return;
  container.textContent = "";
  const note = document.createElement("p");
  note.textContent = "Up/down sensitivity";
  const row = document.createElement("div");
  row.className = "choices";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "Up and down sensitivity");
  const current = tilt.settings();
  const buttons = [];
  for (let i = 0; i < LEVELS.length; i++) {
    const label = LEVELS[i][0];
    const value = LEVELS[i][1];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.setAttribute("aria-pressed", Math.abs(current.sensitivityY - value) < 0.05 ? "true" : "false");
    btn.addEventListener("click", function () {
      tilt.updateSettings({ sensitivityY: value });
      for (let j = 0; j < buttons.length; j++) {
        buttons[j].setAttribute("aria-pressed", buttons[j] === btn ? "true" : "false");
      }
    });
    buttons.push(btn);
    row.appendChild(btn);
  }
  const invert = document.createElement("button");
  invert.type = "button";
  invert.textContent = "Invert up/down";
  invert.setAttribute("aria-pressed", current.invertY ? "true" : "false");
  invert.addEventListener("click", function () {
    const next = !tilt.settings().invertY;
    tilt.updateSettings({ invertY: next });
    invert.setAttribute("aria-pressed", next ? "true" : "false");
  });
  const invertRow = document.createElement("div");
  invertRow.className = "choices";
  invertRow.appendChild(invert);
  container.appendChild(note);
  container.appendChild(row);
  container.appendChild(invertRow);
}

const LAYOUT_CHOICES = [
  ["portrait", "Portrait"],
  ["left", "Landscape left"],
  ["right", "Landscape right"]
];

/** Portrait, Landscape left, or Landscape right. Stored for every game. */
export function bindLayoutSettings(container, onChange, storage) {
  if (!container) return;
  container.textContent = "";
  const note = document.createElement("p");
  note.textContent = "Layout";
  const hint = document.createElement("p");
  hint.textContent = "Use Landscape when rotation lock is on and you hold the phone sideways.";
  const row = document.createElement("div");
  row.className = "choices";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "Layout");
  const buttons = [];
  function paint(name) {
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].getAttribute("data-layout") === name ? "true" : "false");
    }
  }
  for (let i = 0; i < LAYOUT_CHOICES.length; i++) {
    const id = LAYOUT_CHOICES[i][0];
    const label = LAYOUT_CHOICES[i][1];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.setAttribute("data-layout", id);
    btn.addEventListener("click", function () {
      writeLayout(storage, id);
      paint(id);
      if (typeof onChange === "function") onChange(id);
    });
    buttons.push(btn);
    row.appendChild(btn);
  }
  paint(readLayout(storage));
  container.appendChild(note);
  container.appendChild(hint);
  container.appendChild(row);
}
