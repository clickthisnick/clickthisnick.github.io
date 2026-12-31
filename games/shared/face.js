/**
 * Hands-free Face Mode. The phone lies flat under a floor plank and the
 * front camera watches the player's face. Steering is the head shift away
 * from a calibrated pose, mapped to the same -1..1 stick as board tilt.
 *
 * Face Mode prefers a local MediaPipe BlazeFace detector. If that runtime
 * cannot start, the plain-JS template tracker remains the fallback.
 */

export const INPUT_MODE_KEY = "games.settings.inputMode";
export const LATERAL_GAMES = [
  "color-runner",
  "math-gate",
  "sky-glide",
  "basket-catch",
  "stacker"
];

export function faceSteerAllowed(slug) {
  return LATERAL_GAMES.indexOf(slug) !== -1;
}

/** Ease a lateral position toward the current Face Mode stick, with no stored speed. */
export function faceFollow(current, stickX, dt, min, max) {
  const mid = (min + max) / 2;
  const span = (max - min) / 2;
  const raw = Math.max(-1, Math.min(1, Number(stickX) || 0));
  const stick = Math.abs(raw) < 0.04 ? 0 : raw;
  const target = Math.max(min, Math.min(max, mid + stick * span));
  const follow = 1 - Math.exp(-Math.max(0, Number(dt) || 0) / 0.055);
  return current + (target - current) * follow;
}
export const FACE_W = 64;
export const FACE_H = 48;
export const FACE_TW = 16;
export const FACE_TH = 12;

export const FACE_STICK = {
  deadZone: 0.65,
  rangeX: 8.5,
  rangeY: 8.5,
  sensitivityX: 1,
  sensitivityY: 1
};
export const FACE_HELP = "Put phone flat under your face · Center your face in the ring · Lean to steer";
export const FACE_HOLD_MS = 500;
export const FACE_MODEL_ASSETS = [
  "/games/shared/face-ml.js",
  "/games/shared/vendor/vision_bundle.mjs",
  "/games/shared/vendor/blaze_face_short_range.tflite",
  "/games/shared/vendor/wasm/vision_wasm_internal.js",
  "/games/shared/vendor/wasm/vision_wasm_internal.wasm"
];

function clamp(n) {
  return Math.max(-1, Math.min(1, n));
}

function signed(n) {
  const value = Number(n);
  if (!Number.isFinite(value) || value === 0) return 0;
  return value;
}

function layoutTurn(name) {
  if (name === "left" || name === 90 || name === "90") return 90;
  if (name === "right" || name === 270 || name === "270") return 270;
  if (name === 180 || name === "180") return 180;
  return 0;
}

function applyFaceLayout(mapped, layout) {
  const x = signed(mapped && mapped.x);
  const y = signed(mapped && mapped.y);
  const turn = layoutTurn(layout);
  if (turn === 90) return { x: y, y: signed(-x) };
  if (turn === 270) return { x: signed(-y), y: x };
  if (turn === 180) return { x: signed(-x), y: signed(-y) };
  return { x: x, y: y };
}

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) { /* private mode */ }
  return null;
}

export function readInputMode(storage) {
  const store = storeOf(storage);
  if (!store) return "board";
  try {
    return store.getItem(INPUT_MODE_KEY) === "face" ? "face" : "board";
  } catch (err) {
    return "board";
  }
}

export function writeInputMode(name, storage) {
  const next = name === "face" ? "face" : "board";
  const store = storeOf(storage);
  if (!store) return next;
  try { store.setItem(INPUT_MODE_KEY, next); } catch (err) { /* storage blocked */ }
  return next;
}

export const GAME_SLUGS = [
  "core-pilot",
  "marble-maze",
  "tilt-snake",
  "trace",
  "lean-simon",
  "spirit-level",
  "beat-lean",
  "lock-on",
  "spotlight-hunt",
  "color-runner",
  "math-gate",
  "sky-glide",
  "basket-catch",
  "stacker"
];

/** `?mode=face` or `?mode=board`. Anything else is ignored so storage stays in charge. */
export function modeFromSearch(search) {
  try {
    const mode = new URLSearchParams(search || "").get("mode");
    if (mode === "face" || mode === "board") return mode;
  } catch (err) { /* bad query */ }
  return null;
}

export function normalizeGameSlug(slug) {
  const name = String(slug || "").replace(/\/+$/, "");
  if (name === "math-gate-runner") return "math-gate";
  return GAME_SLUGS.indexOf(name) !== -1 ? name : "";
}

export function gameFromSearch(search) {
  try {
    return normalizeGameSlug(new URLSearchParams(search || "").get("game"));
  } catch (err) {
    return "";
  }
}

/** A shared `?mode=` wins over storage and is saved so the next visit stays on that mode. */
export function applyModeSearch(search, storage) {
  const fromUrl = modeFromSearch(search);
  if (fromUrl) return writeInputMode(fromUrl, storage);
  return readInputMode(storage);
}

export function modeHref(path, mode) {
  const base = String(path || "/games/").split("#")[0].split("?")[0] || "/games/";
  return base + "?mode=" + (mode === "face" ? "face" : "board");
}

/** Public link for one game in the active mode, safe to paste to a friend. */
export function shareGameUrl(slug, mode, origin) {
  const name = normalizeGameSlug(slug) || String(slug || "");
  return String(origin || "") + modeHref("/games/" + name + "/", mode);
}

function fallbackCopy(text, doc) {
  if (!doc || !doc.body) return false;
  const area = doc.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.setAttribute("aria-hidden", "true");
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "0";
  area.style.width = "1px";
  area.style.height = "1px";
  area.style.padding = "0";
  area.style.border = "0";
  area.style.outline = "none";
  area.style.background = "transparent";
  doc.body.appendChild(area);
  area.focus();
  area.select();
  try { area.setSelectionRange(0, text.length); } catch (err) { /* iOS selection */ }
  let ok = false;
  try { ok = doc.execCommand("copy"); } catch (err) { ok = false; }
  doc.body.removeChild(area);
  return ok;
}

/** Copy text with the async clipboard, then the iOS Safari selection fallback. */
export function copyShareText(text, nav, doc) {
  const value = String(text || "");
  const host = nav || (typeof navigator !== "undefined" ? navigator : null);
  const page = doc || (typeof document !== "undefined" ? document : null);
  const clip = host && host.clipboard;
  if (clip && typeof clip.writeText === "function") {
    return Promise.resolve(clip.writeText(value)).then(function () { return true; }).catch(function () {
      return fallbackCopy(value, page);
    });
  }
  return Promise.resolve(fallbackCopy(value, page));
}

/** Hub links like `/games/?mode=face&game=color-runner` open that game with the mode kept. */
export function hubGameRedirect(search, storedMode) {
  const slug = gameFromSearch(search);
  if (!slug) return "";
  const requested = modeFromSearch(search) || (storedMode === "face" ? "face" : "board");
  const mode = requested === "face" && !faceSteerAllowed(slug) ? "board" : requested;
  return modeHref("/games/" + slug + "/", mode);
}

export function syncModeUrl(mode, win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w || !w.history || typeof w.history.replaceState !== "function" || !w.location) return;
  try {
    const url = new URL(w.location.href);
    url.searchParams.set("mode", mode === "face" ? "face" : "board");
    url.searchParams.delete("game");
    const next = url.pathname + url.search + url.hash;
    const now = w.location.pathname + w.location.search + w.location.hash;
    if (next !== now) w.history.replaceState(w.history.state, "", next);
  } catch (err) { /* history blocked */ }
}

export function rgbaToGray(rgba, w, h) {
  const width = w || FACE_W;
  const height = h || FACE_H;
  const gray = new Float32Array(width * height);
  const src = rgba || [];
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = 0.299 * (src[p] || 0) + 0.587 * (src[p + 1] || 0) + 0.114 * (src[p + 2] || 0);
  }
  return gray;
}

export function frameStats(gray) {
  const data = gray || [];
  const n = data.length || 1;
  let sum = 0;
  let sum2 = 0;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    sum += v;
    sum2 += v * v;
  }
  const mean = sum / n;
  return { mean: mean, variance: Math.max(0, sum2 / n - mean * mean) };
}

export function frameUsable(gray) {
  const stats = frameStats(gray);
  return stats.mean >= 14 && stats.variance >= 18;
}

/** True when the center ring has a real subject, not a flat ceiling or darkness. */
export function centerSubject(gray, w, h) {
  const width = w || FACE_W;
  const height = h || FACE_H;
  if (!gray || gray.length < width * height) return false;
  const x0 = Math.round(width * 0.28);
  const y0 = Math.round(height * 0.22);
  const x1 = Math.round(width * 0.72);
  const y1 = Math.round(height * 0.78);
  let sum = 0;
  let sum2 = 0;
  let n = 0;
  let min = 255;
  let max = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const v = gray[y * width + x];
      sum += v;
      sum2 += v * v;
      if (v < min) min = v;
      if (v > max) max = v;
      n += 1;
    }
  }
  if (!n) return false;
  const mean = sum / n;
  const variance = Math.max(0, sum2 / n - mean * mean);
  return mean >= 22 && mean <= 230 && variance >= 36 && (max - min) >= 28;
}

export function createFaceHold(holdMs) {
  const need = holdMs == null ? FACE_HOLD_MS : holdMs;
  let since = 0;
  return {
    update: function (present, now) {
      const t = Number(now) || 0;
      if (!present) {
        since = 0;
        return false;
      }
      if (!since) since = t;
      return t - since >= need;
    },
    reset: function () { since = 0; }
  };
}

function patchMean(gray, w, x0, y0, tw, th) {
  let sum = 0;
  for (let y = 0; y < th; y++) {
    const row = (y0 + y) * w + x0;
    for (let x = 0; x < tw; x++) sum += gray[row + x];
  }
  return sum / (tw * th);
}

function sadAt(gray, w, x0, y0, templ, tw, th, tMean) {
  const mean = patchMean(gray, w, x0, y0, tw, th);
  let sad = 0;
  let i = 0;
  for (let y = 0; y < th; y++) {
    const row = (y0 + y) * w + x0;
    for (let x = 0; x < tw; x++, i++) {
      sad += Math.abs((gray[row + x] - mean) - templ[i]);
    }
  }
  return sad;
}

function grabTemplate(gray, w, h, tw, th) {
  const x0 = Math.max(0, Math.round((w - tw) / 2));
  const y0 = Math.max(0, Math.round((h - th) / 2));
  const mean = patchMean(gray, w, x0, y0, tw, th);
  const templ = new Float32Array(tw * th);
  let i = 0;
  for (let y = 0; y < th; y++) {
    const row = (y0 + y) * w + x0;
    for (let x = 0; x < tw; x++, i++) templ[i] = gray[row + x] - mean;
  }
  return { templ: templ, x0: x0, y0: y0, mean: mean };
}

/**
 * Search a bounded window around the last match. Coarse step 2, then a
 * 1 px refine. Returns the shift of the template origin from calibration.
 */
export function matchTemplate(gray, w, h, state) {
  const tw = state.tw;
  const th = state.th;
  const maxX = w - tw;
  const maxY = h - th;
  if (maxX < 0 || maxY < 0) return { dx: 0, dy: 0, sad: Infinity, x: state.x0, y: state.y0 };
  const cx = Math.max(0, Math.min(maxX, Math.round(state.x0 + (state.dx || 0))));
  const cy = Math.max(0, Math.min(maxY, Math.round(state.y0 + (state.dy || 0))));
  const radius = state.radius == null ? 10 : state.radius;
  let bestSad = Infinity;
  let bestX = cx;
  let bestY = cy;

  function consider(x, y) {
    if (x < 0 || y < 0 || x > maxX || y > maxY) return;
    const sad = sadAt(gray, w, x, y, state.templ, tw, th, state.mean);
    if (sad < bestSad) {
      bestSad = sad;
      bestX = x;
      bestY = y;
    }
  }

  for (let y = cy - radius; y <= cy + radius; y += 2) {
    for (let x = cx - radius; x <= cx + radius; x += 2) consider(x, y);
  }
  const fx = bestX;
  const fy = bestY;
  for (let y = fy - 2; y <= fy + 2; y++) {
    for (let x = fx - 2; x <= fx + 2; x++) consider(x, y);
  }
  return { dx: bestX - state.x0, dy: bestY - state.y0, sad: bestSad, x: bestX, y: bestY };
}

export function createFaceTracker(options) {
  const opts = options || {};
  const tw = opts.tw || FACE_TW;
  const th = opts.th || FACE_TH;
  let w = opts.width || FACE_W;
  let h = opts.height || FACE_H;
  let state = null;
  let last = { dx: 0, dy: 0, confidence: 0, rawDx: 0, rawDy: 0 };
  let lost = 0;

  function calibrate(gray, width, height) {
    w = width || w;
    h = height || h;
    if (!gray || !frameUsable(gray)) {
      state = null;
      last = { dx: 0, dy: 0, confidence: 0, rawDx: 0, rawDy: 0 };
      return false;
    }
    const grabbed = grabTemplate(gray, w, h, tw, th);
    state = {
      templ: grabbed.templ,
      x0: grabbed.x0,
      y0: grabbed.y0,
      mean: grabbed.mean,
      tw: tw,
      th: th,
      dx: 0,
      dy: 0,
      radius: 10
    };
    last = { dx: 0, dy: 0, confidence: 1, rawDx: 0, rawDy: 0 };
    lost = 0;
    return true;
  }

  function track(gray, width, height) {
    w = width || w;
    h = height || h;
    if (!state) {
      if (!calibrate(gray, w, h)) return { dx: 0, dy: 0, confidence: 0, rawDx: 0, rawDy: 0 };
      return last;
    }
    if (!gray || !frameUsable(gray)) {
      lost += 1;
      const fade = Math.max(0, 1 - lost * 0.08);
      last = {
        dx: last.dx * fade,
        dy: last.dy * fade,
        rawDx: last.rawDx * fade,
        rawDy: last.rawDy * fade,
        confidence: 0
      };
      return last;
    }
    const hit = matchTemplate(gray, w, h, state);
    const energy = tw * th * 18;
    const confidence = hit.sad >= energy ? 0 : Math.max(0, 1 - hit.sad / energy);
    if (confidence < 0.28) {
      lost += 1;
      const fade = Math.max(0, 1 - lost * 0.06);
      last = {
        dx: last.dx * fade,
        dy: last.dy * fade,
        rawDx: last.rawDx * fade,
        rawDy: last.rawDy * fade,
        confidence: confidence
      };
      return last;
    }
    lost = 0;
    state.dx = hit.dx;
    state.dy = hit.dy;
    // Front camera looking up at a face: the player's right is image-left.
    // Mirror so a lean to the player's right is +dx.
    last = { dx: -hit.dx, dy: hit.dy, rawDx: hit.dx, rawDy: hit.dy, confidence: confidence };
    if (confidence > 0.72 && Math.abs(hit.dx) < 1.2 && Math.abs(hit.dy) < 1.2) {
      const grabbed = grabTemplate(gray, w, h, tw, th);
      for (let i = 0; i < state.templ.length; i++) {
        state.templ[i] += (grabbed.templ[i] - state.templ[i]) * 0.02;
      }
    }
    return last;
  }

  return {
    calibrate: calibrate,
    track: track,
    pose: function () { return last; },
    ready: function () { return !!state; }
  };
}

function axis(delta, range, sensitivity, dead) {
  const mag = Math.abs(delta);
  if (mag <= dead) return 0;
  return clamp((Math.sign(delta) * (mag - dead) * sensitivity) / range);
}

/** Pixel shift after layout mapping, to a -1..1 stick. */
export function faceStick(dx, dy, settings) {
  const s = Object.assign({}, FACE_STICK, settings || {});
  return {
    x: axis(Number(dx) || 0, s.rangeX, s.sensitivityX, s.deadZone),
    y: axis(Number(dy) || 0, s.rangeY, s.sensitivityY, s.deadZone)
  };
}

/**
 * 0 when the camera frames already match the viewport. Otherwise the screen
 * angle, for devices that still deliver sensor-oriented frames.
 */
export function faceFrameAngle(video, win) {
  const w = win || (typeof window !== "undefined" ? window : {});
  const angle = ((Number(w.screen && w.screen.orientation && w.screen.orientation.angle) || Number(w.orientation) || 0) % 360 + 360) % 360;
  if (!video || !video.videoWidth || !video.videoHeight) return 0;
  const videoLand = video.videoWidth > video.videoHeight;
  const viewLand = (Number(w.innerWidth) || 0) > (Number(w.innerHeight) || 0);
  if (videoLand === viewLand) return 0;
  if (typeof w.orientation === "number" && !(w.screen && w.screen.orientation)) {
    return ((-w.orientation % 360) + 360) % 360;
  }
  return angle === 180 ? 180 : angle;
}

/** Scale the shorter camera axis so left/right and forward/back feel even. */
export function faceAxes(dx, dy) {
  return {
    x: Number(dx) || 0,
    y: (Number(dy) || 0) * (FACE_W / FACE_H)
  };
}

/**
 * Camera shift in portrait device space, rotated into the current screen
 * and then into the player's layout. Right on the rotated stage stays right.
 */
export function mapFaceToScreen(dx, dy, angle, layout) {
  const a = ((Number(angle) || 0) % 360 + 360) % 360;
  const x = Number(dx) || 0;
  const y = Number(dy) || 0;
  let mapped;
  if (a === 90) mapped = { x: y, y: x === 0 ? 0 : -x };
  else if (a === 270) mapped = { x: y === 0 ? 0 : -y, y: x };
  else if (a === 180) mapped = { x: x === 0 ? 0 : -x, y: y === 0 ? 0 : -y };
  else mapped = { x: x, y: y };
  return applyFaceLayout(mapped, layout);
}

/** Pixel shift to a layout-correct stick, with even axis gain. */
export function mapFaceStick(dx, dy, angle, layout) {
  const axes = faceAxes(dx, dy);
  return mapFaceToScreen(axes.x, axes.y, angle, layout);
}

function hostNav(nav) {
  if (nav) return nav;
  return typeof navigator !== "undefined" ? navigator : null;
}

function hostDoc(doc) {
  if (doc) return doc;
  return typeof document !== "undefined" ? document : null;
}

function stopStream(stream) {
  if (!stream || typeof stream.getTracks !== "function") return;
  const tracks = stream.getTracks();
  for (let i = 0; i < tracks.length; i++) {
    try { tracks[i].stop(); } catch (err) { /* already stopped */ }
  }
}

/**
 * Camera session used by createTilt. Safe when mediaDevices is missing.
 */
export function createFaceInput(options) {
  const opts = options || {};
  const nav = hostNav(opts.navigator);
  const doc = hostDoc(opts.document);
  const win = opts.win || (typeof window !== "undefined" ? window : null);
  const tracker = createFaceTracker(opts.tracker);
  let stream = null;
  let video = null;
  let canvas = null;
  let ctx = null;
  let gray = null;
  let raf = 0;
  let wanted = false;
  let live = false;
  let status = "idle";
  let pendingCal = false;
  let lastGray = null;
  let detector = null;
  let mlFailed = false;
  let mlPose = { dx: 0, dy: 0, confidence: 0, rawDx: 0, rawDy: 0, scale: 0, eyeDist: 0, cx: 0.5, cy: 0.5 };
  let mlNeutral = null;
  let lastDetect = 0;
  let detectBusy = false;
  const listeners = [];

  function setStatus(next) {
    status = next;
    if (typeof opts.onStatus === "function") opts.onStatus(next);
  }

  function kickPlay() {
    if (!video) return;
    if (!video.paused && video.readyState >= 2 && video.videoWidth > 0) return;
    try {
      const play = video.play();
      if (play && typeof play.catch === "function") play.catch(function () {});
    } catch (err) { /* autoplay policies */ }
  }

  function mountVideo() {
    if (!doc || !video) return;
    const host = doc.getElementById && doc.getElementById("faceAlign");
    if (host) {
      if (video.parentNode !== host) host.insertBefore(video, host.firstChild);
      return;
    }
    if (doc.body && video.parentNode !== doc.body) doc.body.appendChild(video);
  }

  function ensureNodes() {
    if (!doc) return false;
    if (!video) {
      video = (doc.getElementById && doc.getElementById("faceVideo")) || doc.createElement("video");
      video.setAttribute("playsinline", "");
      video.setAttribute("webkit-playsinline", "");
      video.setAttribute("muted", "");
      video.setAttribute("autoplay", "");
      video.playsInline = true;
      video.muted = true;
      video.autoplay = true;
      video.className = "face-video";
      video.setAttribute("aria-hidden", "true");
      video.addEventListener("loadedmetadata", kickPlay);
      video.addEventListener("canplay", kickPlay);
    }
    if (!canvas) {
      canvas = doc.createElement("canvas");
      canvas.width = FACE_W;
      canvas.height = FACE_H;
      ctx = canvas.getContext("2d", { willReadFrequently: true });
    }
    mountVideo();
    return true;
  }

  function sample() {
    if (!video || !ctx || video.readyState < 2 || !(video.videoWidth > 0) || !(video.videoHeight > 0)) return null;
    ctx.drawImage(video, 0, 0, FACE_W, FACE_H);
    const pixels = ctx.getImageData(0, 0, FACE_W, FACE_H);
    gray = rgbaToGray(pixels.data, FACE_W, FACE_H);
    lastGray = gray;
    return gray;
  }

  function applyMlFace(face) {
    if (!face) {
      mlPose = {
        dx: mlPose.dx * 0.82,
        dy: mlPose.dy * 0.82,
        rawDx: mlPose.rawDx,
        rawDy: mlPose.rawDy,
        confidence: 0,
        scale: mlPose.scale,
        eyeDist: mlPose.eyeDist,
        cx: mlPose.cx,
        cy: mlPose.cy
      };
      return;
    }
    if (pendingCal || !mlNeutral) {
      mlNeutral = { cx: face.cx, cy: face.cy, scale: face.scale, eyeDist: face.eyeDist };
      pendingCal = false;
      mlPose = { dx: 0, dy: 0, rawDx: 0, rawDy: 0, confidence: face.score, scale: face.scale, eyeDist: face.eyeDist, cx: face.cx, cy: face.cy };
      return;
    }
    // Front camera: the player's right is image-left, so mirror X.
    const rawDx = (face.cx - mlNeutral.cx) * FACE_W;
    const rawDy = (face.cy - mlNeutral.cy) * FACE_H;
    const dx = -rawDx;
    const dy = rawDy;
    mlPose = {
      dx: mlPose.dx + (dx - mlPose.dx) * 0.38,
      dy: mlPose.dy + (dy - mlPose.dy) * 0.38,
      rawDx: rawDx,
      rawDy: rawDy,
      confidence: face.score,
      scale: face.scale,
      eyeDist: face.eyeDist,
      cx: face.cx,
      cy: face.cy
    };
  }

  function detectMl(now) {
    if (!detector || !video || detectBusy) return;
    if (now - lastDetect < 40) return;
    if (video.readyState < 2 || !(video.videoWidth > 0)) return;
    detectBusy = true;
    lastDetect = now;
    try {
      const result = detector.detectForVideo(video, now);
      applyMlFace(readMl(result));
    } catch (err) {
      detector = null;
      mlFailed = true;
    }
    detectBusy = false;
  }

  function readMl(result) {
    const read = opts.readFaceDetection;
    if (typeof read === "function") return read(result, video);
    return null;
  }

  async function ensureMl() {
    if (opts.disableMl || mlFailed || detector) return detector;
    if (typeof opts.loadFaceDetector === "function") {
      try {
        detector = await opts.loadFaceDetector();
      } catch (err) {
        mlFailed = true;
        detector = null;
      }
      return detector;
    }
    setStatus("loading");
    try {
      const ml = await import("./face-ml.js");
      opts.readFaceDetection = ml.readFaceDetection;
      opts.faceInRing = ml.faceInRing;
      detector = await ml.loadFaceDetector();
    } catch (err) {
      mlFailed = true;
      detector = null;
    }
    return detector;
  }

  function tick() {
    raf = 0;
    if (!wanted || !live) return;
    if (video && video.paused && stream && stream.active) kickPlay();
    const now = (win && win.performance && win.performance.now) ? win.performance.now() : Date.now();
    if (detector) {
      detectMl(now);
      if (typeof opts.onFrame === "function") opts.onFrame(video, mlPose, lastGray);
    } else {
      const frame = sample();
      if (frame) {
        if (pendingCal) {
          tracker.calibrate(frame, FACE_W, FACE_H);
          pendingCal = false;
        } else {
          tracker.track(frame, FACE_W, FACE_H);
        }
        if (typeof opts.onFrame === "function") opts.onFrame(video, tracker.pose(), frame);
      }
    }
    schedule();
  }

  function schedule() {
    if (!wanted || !live || raf) return;
    if (win && typeof win.requestAnimationFrame === "function") {
      raf = win.requestAnimationFrame(tick);
    } else if (typeof requestAnimationFrame === "function") {
      raf = requestAnimationFrame(tick);
    }
  }

  function haltLoop() {
    if (raf && win && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(raf);
    else if (raf && typeof cancelAnimationFrame === "function") cancelAnimationFrame(raf);
    raf = 0;
  }

  function release() {
    haltLoop();
    live = false;
    stopStream(stream);
    stream = null;
    if (video) {
      try { video.pause(); } catch (err) { /* ignore */ }
      video.srcObject = null;
    }
  }

  function onHide() {
    release();
    if (wanted) setStatus(status === "denied" || status === "unavailable" ? status : "paused");
  }

  function onShow() {
    if (wanted && doc && !doc.hidden) start();
  }

  function bindLifecycle() {
    if (!win || listeners.length) return;
    function add(target, type, fn) {
      if (!target || !target.addEventListener) return;
      target.addEventListener(type, fn);
      listeners.push([target, type, fn]);
    }
    add(win, "pagehide", onHide);
    add(doc, "visibilitychange", function () {
      if (doc.hidden) onHide();
      else onShow();
    });
  }

  function unbindLifecycle() {
    for (let i = 0; i < listeners.length; i++) {
      listeners[i][0].removeEventListener(listeners[i][1], listeners[i][2]);
    }
    listeners.length = 0;
  }

  async function start(options) {
    const gesture = !!(options && options.gesture);
    wanted = true;
    bindLifecycle();
    if (live && stream) return true;
    const media = nav && nav.mediaDevices;
    if (!media || typeof media.getUserMedia !== "function") {
      setStatus("unavailable");
      return false;
    }
    if (doc && doc.hidden) {
      setStatus("paused");
      return false;
    }
    ensureNodes();
    setStatus("loading");
    try {
      stream = await media.getUserMedia({
        video: { facingMode: "user", width: { ideal: 160 }, height: { ideal: 120 }, frameRate: { ideal: 30 } },
        audio: false
      });
    } catch (err) {
      if (err && err.name === "OverconstrainedError") {
        try {
          stream = await media.getUserMedia({ video: true, audio: false });
        } catch (retryErr) {
          err = retryErr;
          stream = null;
        }
      } else {
        stream = null;
      }
      if (!stream) {
        const denied = err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
        setStatus(denied ? (gesture ? "denied" : "prompt") : "unavailable");
        return false;
      }
    }
    if (!wanted) {
      stopStream(stream);
      stream = null;
      return false;
    }
    if (video) {
      mountVideo();
      video.srcObject = stream;
      kickPlay();
    }
    live = true;
    pendingCal = true;
    schedule();
    await ensureMl();
    if (!wanted) return false;
    setStatus("live");
    return true;
  }

  function stop() {
    wanted = false;
    pendingCal = false;
    release();
    unbindLifecycle();
    setStatus("idle");
  }

  function calibrate() {
    pendingCal = true;
    mlNeutral = null;
    if (!detector && lastGray) {
      tracker.calibrate(lastGray, FACE_W, FACE_H);
      pendingCal = false;
    }
  }

  function currentPose() {
    if (detector) return mlPose;
    const pose = tracker.pose();
    return pose;
  }

  function faceSeen() {
    if (detector) {
      const ring = opts.faceInRing;
      return typeof ring === "function" ? ring(mlPose.confidence ? { cx: mlPose.cx, cy: mlPose.cy, scale: mlPose.scale, score: mlPose.confidence } : null) : false;
    }
    return centerSubject(lastGray);
  }

  return {
    start: start,
    stop: stop,
    calibrate: calibrate,
    pose: currentPose,
    faceSeen: faceSeen,
    usingMl: function () { return !!detector; },
    ready: function () { return detector ? !!mlNeutral : tracker.ready(); },
    live: function () { return live; },
    status: function () { return status; },
    video: function () { return video; },
    gray: function () { return lastGray; },
    wanted: function () { return wanted; }
  };
}

export function paintFaceAlign(canvas, video, pose, angle, layout) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const ring = Math.max(10, Math.min(w, h) * 0.28);
  ctx.strokeStyle = "rgba(125, 255, 232, 0.9)";
  ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.018);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, ring, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - ring * 0.45, h / 2);
  ctx.lineTo(w / 2 + ring * 0.45, h / 2);
  ctx.moveTo(w / 2, h / 2 - ring * 0.45);
  ctx.lineTo(w / 2, h / 2 + ring * 0.45);
  ctx.stroke();
  const p = pose || { dx: 0, dy: 0 };
  const mapped = mapFaceStick(p.dx, p.dy, angle, layout);
  const x = w / 2 + mapped.x * (w / FACE_W);
  const y = h / 2 + mapped.y * (h / FACE_H);
  ctx.fillStyle = "#7dffe8";
  ctx.beginPath();
  ctx.arc(x, y, Math.max(2.4, Math.min(w, h) * 0.035), 0, Math.PI * 2);
  ctx.fill();
}

export function faceNoticeText(status) {
  if (status === "prompt") return "Tap Play to turn on the camera. Face Mode needs the front camera.";
  if (status === "denied") return "Camera permission is off. Face Mode needs the front camera. Board tilt, keys, and touch still work.";
  if (status === "unavailable") return "No front camera is available. Face Mode is idle. Board tilt, keys, and touch still work.";
  if (status === "loading") return "Loading face tracker…";
  return "";
}

/** Prefetch the local face model. Does not open the camera. */
export function warmFaceAssets(fetchFn) {
  const load = fetchFn || (typeof fetch === "function" ? fetch : null);
  if (!load) return Promise.resolve([]);
  return Promise.all(FACE_MODEL_ASSETS.map(function (url) {
    return Promise.resolve(load(url, { credentials: "same-origin" })).catch(function () { return null; });
  }));
}

/**
 * Ask for camera permission, then stop the tracks immediately.
 * Used on the hub tap that opens a Face Mode game so iOS Safari can grant
 * getUserMedia without leaving the camera running on the list.
 */
export async function requestFacePermission(nav) {
  const host = nav || (typeof navigator !== "undefined" ? navigator : null);
  const media = host && host.mediaDevices;
  if (!media || typeof media.getUserMedia !== "function") return false;
  let stream = null;
  try {
    stream = await media.getUserMedia({
      video: { facingMode: "user", width: { ideal: 160 }, height: { ideal: 120 }, frameRate: { ideal: 30 } },
      audio: false
    });
  } catch (err) {
    if (err && err.name === "OverconstrainedError") {
      try {
        stream = await media.getUserMedia({ video: true, audio: false });
      } catch (retryErr) {
        stream = null;
      }
    }
  }
  if (!stream) return false;
  const tracks = typeof stream.getTracks === "function" ? stream.getTracks() : [];
  for (let i = 0; i < tracks.length; i++) {
    try { tracks[i].stop(); } catch (err) { /* already stopped */ }
  }
  return true;
}
