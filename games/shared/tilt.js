/**
 * Plank-board steering. The phone lies roughly flat, so control is the
 * lean away from a calibrated pose, not an absolute pitch.
 *
 * Screen +x is to the right. Screen +y is toward the bottom.
 * At angle 0, +gamma (right side down) is +x and +beta is +y.
 * Settings live in localStorage under games.settings.tilt.
 */

export const SETTINGS_KEY = "games.settings.tilt";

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

export function mapToScreen(beta, gamma, angle) {
  const a = norm(angle || 0);
  const b = signed(beta);
  const g = signed(gamma);
  if (a === 90) return { x: b, y: signed(-g) };
  if (a === 270) return { x: signed(-b), y: g };
  if (a === 180) return { x: signed(-g), y: signed(-b) };
  return { x: g, y: b };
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
    return mapToScreen(lastBeta, lastGamma, angle);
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
      const r = el.getBoundingClientRect();
      return {
        x: clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1),
        y: clamp(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1)
      };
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
