import { createTilt, applyStage } from "./tilt.js";
import { FACE_HELP, applyModeSearch, copyShareText, faceFrameAngle, faceNoticeText, faceSteerAllowed, modeHref, paintFaceAlign, readInputMode, shareGameUrl, syncModeUrl, warmFaceAssets, writeInputMode } from "./face.js";
import { tuningFor } from "./tuning.js";
import { clockParts, modeName } from "./modes.js";
import { bestKey, readBest, recordScore, restoreBest, clearGameBests } from "./best.js";
import { recordPlank, plankSummary, snapshotPlank, restorePlank, clearPlank } from "./streak.js";
import { createFx, HITSTOP_SECONDS, prefersReducedMotion } from "./fx.js";
import { createAudio, SOUND_ICONS, comboPitch, comboScale } from "./audio.js";
import { createHaptics, HAPTIC_ICONS } from "./haptics.js";
import { PALETTE, paintBackdrop } from "./theme.js";
import { readGameSettings, writeGameSettings, writeConsoleRotation, markGameOpened, settingsSummary, renderOptions, nextRotation, gameProfile, runCountdown, ROTATE_ICON } from "./menu.js";

/**
 * True when a tap on the playfield should pause.
 * The start screen, the countdown, the summary, an open pause sheet,
 * a HUD control, and the gesture that pressed Play do not.
 */
export function shouldPauseOnTap(state) {
  const s = state || {};
  return !!(s.running && !s.paused && !s.counting && !s.onControl && !s.suppressed);
}

/** Taps that start on these controls or screens never pause the round. */
export const TAP_PAUSE_IGNORE = "button, a, input, select, textarea, label, [role='button'], #startScreen, #countOverlay, #pauseSheet, #summaryScreen, #faceWait";

export function wakeLockSupported(nav) {
  const host = nav || (typeof navigator !== "undefined" ? navigator : null);
  return !!(host && host.wakeLock && typeof host.wakeLock.request === "function");
}

/** Keep the screen awake during a plank. Missing APIs and permission errors no-op. */
export function createWakeLock(options) {
  const opts = options || {};
  let sentinel = null;
  let wanted = false;

  function host() {
    return opts.navigator || (typeof navigator !== "undefined" ? navigator : null);
  }

  async function acquire() {
    wanted = true;
    if (!wakeLockSupported(host())) return false;
    if (sentinel) return true;
    try {
      sentinel = await host().wakeLock.request("screen");
      if (sentinel && typeof sentinel.addEventListener === "function") {
        sentinel.addEventListener("release", function () { sentinel = null; });
      }
      return !!sentinel;
    } catch (err) {
      sentinel = null;
      return false;
    }
  }

  async function release() {
    wanted = false;
    const lock = sentinel;
    sentinel = null;
    if (!lock || typeof lock.release !== "function") return false;
    try {
      await lock.release();
      return true;
    } catch (err) {
      return false;
    }
  }

  return {
    acquire: acquire,
    release: release,
    held: function () { return !!sentinel; },
    wanted: function () { return wanted; }
  };
}

/** Time held on the summary: m:ss, with no leading zero on the minutes. */
export function formatHeld(totalSeconds) {
  const n = Number(totalSeconds);
  const s = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ":" + String(r).padStart(2, "0");
}

/**
 * Points between this score and the stored best.
 * The first score has no delta. A new best that beat a number shows +N.
 * A score that fell short shows how many points are left to the best.
 */
export function bestGap(score, result) {
  if (!result || result.best == null) return "";
  const n = Number(score);
  const value = Math.round(Number.isFinite(n) ? n : 0);
  if (result.isNew) {
    if (result.prev == null) return "";
    const gain = value - result.prev;
    return gain > 0 ? "+" + gain : "";
  }
  const gap = result.best - value;
  return gap > 0 ? gap + " to best" : "";
}

function statFromText(bit) {
  const text = String(bit || "").trim();
  if (!text) return null;
  const cut = text.lastIndexOf(" ");
  if (cut <= 0) return { label: text, value: "" };
  const label = text.slice(0, cut).trim();
  const value = text.slice(cut + 1).trim();
  if (!label || !/^[-+\u00d7]?\d[\d,.]*$/.test(value)) return { label: text, value: "" };
  return { label: label, value: value };
}

/**
 * summary() may return [{ label, value }, ...] or a plain string.
 * A string split on " · " becomes one stat per part. Any other string is one pill.
 */
export function summaryStats(raw) {
  if (Array.isArray(raw)) {
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const item = raw[i];
      if (!item || item.label == null || item.value == null) continue;
      const label = String(item.label).trim();
      if (!label) continue;
      out.push({ label: label, value: String(item.value).trim() });
    }
    return out;
  }
  if (raw == null || raw === false) return [];
  const line = String(raw).trim();
  if (!line) return [];
  const parts = line.split(" \u00b7 ");
  const out = [];
  for (let i = 0; i < parts.length; i++) {
    const stat = statFromText(parts[i]);
    if (stat) out.push(stat);
  }
  return out;
}

function paintStatStrip(el, items) {
  el.replaceChildren();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const card = document.createElement("p");
    card.className = "stat";
    if (item.label) {
      const label = document.createElement("span");
      label.className = "stat-label";
      label.textContent = item.label;
      card.appendChild(label);
    }
    if (item.value) {
      const value = document.createElement("span");
      value.className = "stat-value";
      value.textContent = item.value;
      card.appendChild(value);
    }
    el.appendChild(card);
  }
  el.hidden = items.length === 0;
}

/**
 * Shared plank frame. The start screen has Play, Rotate, sound, and haptics.
 * During a round, tap the playfield to pause. Escape and P do the same.
 * Sound stays on the start screen and the pause sheet. End game opens the
 * timer's summary: time held, score, best, and the combo (or hits and misses).
 */

export function mountGame(opts) {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const stage = document.createElement("div");
  stage.id = "stage";
  canvas.parentNode.insertBefore(stage, canvas);
  stage.appendChild(canvas);
  const slug = opts.slug;
  const profile = gameProfile(slug);
  let sharedMode = applyModeSearch(typeof location !== "undefined" ? location.search : "");
  if (sharedMode === "face" && !faceSteerAllowed(slug)) {
    sharedMode = writeInputMode("board");
  }
  syncModeUrl(sharedMode);
  function paintShareLinks() {
    const mode = faceSteerAllowed(slug) && readInputMode() === "face" ? "face" : "board";
    syncModeUrl(mode);
    const href = modeHref("/games/", mode);
    const links = document.querySelectorAll("a.back-link, a.sheet-link");
    for (let i = 0; i < links.length; i++) links[i].setAttribute("href", href);
  }
  function extra() {
    return typeof opts.bestExtra === "function" ? opts.bestExtra() : "";
  }
  stage.insertAdjacentHTML("beforeend",
    '<div id="startScreen" class="screen">' +
    '<div class="start-play">' +
    '<a class="back-link" href="' + modeHref("/games/", sharedMode) + '">Back</a>' +
    '<h1 id="gameTitle"></h1>' +
    '<div class="play-row">' +
    '<button type="button" id="rotateBtn" class="rotate-btn" aria-label="Rotate">' + ROTATE_ICON + '</button>' +
    '<button type="button" id="startBtn" class="play-btn">Play</button>' +
    '<button type="button" id="soundBtn" class="sound-btn" aria-pressed="true" aria-label="Sound on"></button>' +
    '<button type="button" id="hapticBtn" class="haptic-btn" aria-pressed="true" aria-label="Haptics on"></button></div>' +
    '<button type="button" id="copyLinkBtn" class="copy-link">Copy Link</button></div>' +
    '<div class="start-options"><label id="themePick" class="theme-pick" hidden>Theme <select id="themeSelect" aria-label="Theme"></select></label><div id="optionChips"></div></div></div>' +
    '<div id="faceAlign" class="face-align" hidden aria-hidden="true"><video id="faceVideo" class="face-video" playsinline webkit-playsinline muted autoplay></video><canvas id="faceThumb" width="160" height="120"></canvas><p id="faceCalPrompt" class="face-cal-prompt">Center your face</p></div>' +
    '<div id="faceWait" class="face-wait" hidden><p id="faceWaitHelp" class="face-wait-help"></p><p id="faceWaitStatus" class="face-wait-status" role="status">Loading camera…</p><button type="button" id="faceStartAnyway" disabled>Tap to start</button></div>' +
    '<p id="faceNotice" class="face-notice" hidden role="status"></p>' +
    '<div id="countOverlay" class="count-overlay" hidden><p id="countNum">3</p></div>' +
    '<div id="hud" hidden aria-hidden="true">' +
    '<p class="hud-stat" id="hudScore"><span class="hud-row"><span class="hud-now"><span class="hud-label">Score</span> <span id="score">0</span></span><span class="hud-best" id="hudBest" hidden><span class="hud-label" id="bestLabel">Best</span> <span id="best">0</span></span></span><span class="hud-pb" id="hudPb" hidden aria-hidden="true"><span id="hudPbFill"></span></span></p>' +
    '<p id="clock" class="clock-up" aria-label="Elapsed 00:00"><span id="clockTime">00:00</span></p></div>' +
    '<p id="feelAnnounce" class="sr-only" aria-live="assertive"></p>' +
    '<div id="pauseSheet" class="sheet" role="dialog" aria-modal="true" aria-labelledby="pauseTitle" hidden>' +
    '<div class="pause-card">' +
    '<h2 id="pauseTitle">Paused</h2>' +
    '<p id="pauseSummary" class="settings-summary"></p>' +
    '<div class="pause-actions">' +
    '<button type="button" id="resumeBtn">Resume</button>' +
    '<button type="button" id="endGameBtn">End game</button></div>' +
    '<div class="pause-tools">' +
    '<button type="button" id="pauseRotate" class="rotate-row">Rotate</button>' +
    '<button type="button" id="pauseSoundBtn" class="sound-btn" aria-pressed="true" aria-label="Sound on"></button>' +
    '<button type="button" id="recenterBtn">Recenter</button>' +
    '<button type="button" id="restartBtn">Restart</button>' +
    '<a class="sheet-link" href="' + modeHref("/games/", sharedMode) + '">Back to games</a></div></div></div>' +
    '<div id="summaryScreen" class="screen" hidden><div id="confetti" class="confetti" hidden aria-hidden="true"></div>' +
    '<div class="summary-card"><div class="summary-copy">' +
    '<h1 id="summaryTitle" tabindex="-1">Plank complete</h1>' +
    '<p id="summaryMode">Free Play</p>' +
    '<div id="runMetrics" class="stat-strip" aria-label="Run summary">' +
    '<p id="finalClock" class="stat clock-up"><span class="stat-label">Time</span><span class="stat-value" id="finalHeld">0:00</span></p>' +
    '<p class="stat"><span class="stat-label">Score</span><span class="stat-value scoreBig" id="finalScore">0</span></p>' +
    '<p id="finalBestLine" class="stat"><span class="stat-label">Best</span><span class="stat-value" id="finalBest">None yet</span>' +
    '<span id="bestNote" class="best-note" hidden><span id="newBest" class="best-badge" hidden>NEW BEST!</span><span id="bestDelta" class="stat-delta" hidden></span></span></p>' +
    '<p id="streakStat" class="stat" hidden><span class="stat-label">Combo</span><span class="stat-value" id="bestStreak">\u00d70</span></p>' +
    '<p id="hitsStat" class="stat" hidden><span class="stat-label">Hits</span><span class="stat-value" id="hitCount">0</span></p>' +
    '<p id="missStat" class="stat" hidden><span class="stat-label">Misses</span><span class="stat-value" id="missCount">0</span></p>' +
    '<p id="plankStreakStat" class="stat" hidden><span class="stat-label">Streak</span><span class="stat-value" id="plankStreak">1-day streak</span></p>' +
    '<p id="weekTimeStat" class="stat" hidden><span class="stat-label">Week</span><span class="stat-value" id="weekTime">0s this week</span></p></div>' +
    '<p id="finalTime" class="sr-only">Time held 0:00</p>' +
    '<div id="runStats" hidden class="stat-strip"></div></div>' +
    '<div class="summary-actions">' +
    '<div class="summary-replay">' +
    '<button type="button" id="againBtn" class="primary">Play again</button>' +
    '<button type="button" id="randomAgainBtn" hidden>Random</button></div>' +
    '<a class="back-link" href="' + modeHref("/games/", sharedMode) + '">Back</a>' +
    '<div class="summary-tools">' +
    '<button type="button" id="discardRunBtn" class="stat-link">Discard run</button>' +
    '<button type="button" id="resetStatsBtn" class="stat-link">Reset stats</button></div></div></div></div>'
  );
  document.getElementById("pauseRotate").insertAdjacentHTML("afterbegin", ROTATE_ICON);

  document.getElementById("gameTitle").textContent = opts.title;
  const saved = readGameSettings(slug);
  let mode = saved.mode;
  let duration = saved.duration;
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const bestLabel = document.getElementById("bestLabel");
  const hudScoreEl = document.getElementById("hudScore");
  const hudBestEl = document.getElementById("hudBest");
  const hudPbEl = document.getElementById("hudPb");
  const hudPbFill = document.getElementById("hudPbFill");
  const clockEl = document.getElementById("clock");
  const clockTime = document.getElementById("clockTime");
  const hud = document.getElementById("hud");
  let applyRoundTheme = function () {};
  if (slug === "core-pilot") {
    const themePick = document.getElementById("themePick");
    const themeSelect = document.getElementById("themeSelect");
    themePick.hidden = false;
    const themeKey = "games.core-pilot.theme";
    const playThemes = ["space", "pirate", "diver", "dino", "neon", "samurai", "synth", "aurora", "caldera", "alpine", "dunes", "biplane", "manta", "airship", "egypt", "viking", "koi", "firefly", "crystal", "abyss", "bamboo", "storm", "observatory", "deco", "canopy", "solar", "manor", "paper", "savanna", "express"];
    const themeNames = ["Space", "Pirate", "Deep Sea", "Dinosaur", "Cyberpunk Neon", "Moonlit Samurai", "Synthwave Highway", "Arctic Aurora", "Volcanic Caldera", "Alpine Downhill", "Desert Dunes", "Sky Ace Biplane", "Coral Reef Manta", "Steampunk Airship", "Ancient Egypt", "Viking Fjord", "Zen Koi Pond", "Firefly Meadow", "Crystal Cavern", "Bioluminescent Abyss", "Bamboo Mist", "Storm Chaser", "Astral Observatory", "Art Deco Midnight", "Rainforest Canopy", "Solar Flare", "Haunted Manor", "Paper Glider", "Savanna Dusk", "Midnight Express"];
    themeSelect.appendChild(new Option("Random", "random"));
    for (let i = 0; i < playThemes.length; i++) themeSelect.appendChild(new Option(themeNames[i], playThemes[i]));
    function knownTheme(value) {
      return value === "random" || playThemes.indexOf(value) !== -1 ? value : "space";
    }
    function readTheme() {
      try { return knownTheme(localStorage.getItem(themeKey)); }
      catch (err) { return "space"; }
    }
    let themeNow = readTheme();
    let lastPlayTheme = "";
    let randomPreview = "";
    function paintTheme() {
      themeSelect.value = themeNow;
      let shown = themeNow;
      if (themeNow === "random") {
        if (playThemes.indexOf(randomPreview) === -1) {
          randomPreview = playThemes[Math.floor(Math.random() * playThemes.length)];
        }
        shown = randomPreview;
      }
      document.documentElement.setAttribute("data-pilot-theme", shown);
    }
    applyRoundTheme = function (pick) {
      let play = themeNow;
      if (pick === "same" && lastPlayTheme) play = lastPlayTheme;
      else if (pick === "random" || themeNow === "random") {
        const pool = lastPlayTheme ? playThemes.filter(function (name) { return name !== lastPlayTheme; }) : playThemes;
        play = pool[Math.floor(Math.random() * pool.length)];
      }
      lastPlayTheme = play;
      document.documentElement.setAttribute("data-pilot-theme", play);
    };
    document.getElementById("randomAgainBtn").hidden = false;
    paintTheme();
    themeSelect.addEventListener("change", function () {
      themeNow = knownTheme(themeSelect.value);
      if (themeNow === "random") randomPreview = "";
      try { localStorage.setItem(themeKey, themeNow); }
      catch (err) { /* keep the in-visit theme even if storage is blocked */ }
      paintTheme();
    });
  }
  const startScreen = document.getElementById("startScreen");
  const pauseSheet = document.getElementById("pauseSheet");
  const summaryScreen = document.getElementById("summaryScreen");
  let running = false;
  let paused = false;
  const wake = createWakeLock();
  function holdScreen() { wake.acquire(); }
  function freeScreen() { wake.release(); }
  let suppressTapPause = false;
  let blockSheetClick = false;
  let elapsedMs = 0;
  let last = 0;
  let cachedBest = null;
  let hudBest = null;
  let hudHasBest = null;
  let hudBeaten = null;
  let hudPb = null;
  let hudClass = null;
  let hudAria = null;
  let hudTime = null;
  let finaleOn = false;
  let previewAge = 0;
  let runSnap = null;
  let runDiscarded = false;
  let resetArmedUntil = 0;
  let resetTimer = 0;
  let w = 1;
  let h = 1;
  let dpr = 1;

  const fx = createFx();
  const audio = createAudio();
  const haptics = createHaptics();
  const feedbackAt = { good: -1, bad: -1 };
  let streak = 0;
  let bestStreak = 0;
  let hits = 0;
  let misses = 0;
  let hitstop = 0;
  let scoreToken = 0;
  let hudScore = 0;

  function spot(x, y) {
    return {
      x: typeof x === "number" ? x : view.w / 2,
      y: typeof y === "number" ? y : view.safe + (view.h - view.safe) * 0.4
    };
  }

  function clearConfetti() {
    const layer = document.getElementById("confetti");
    layer.hidden = true;
    layer.replaceChildren();
  }

  function shower() {
    const layer = document.getElementById("confetti");
    layer.replaceChildren();
    layer.hidden = false;
    if (prefersReducedMotion()) return;
    const colors = [PALETTE.mint, PALETTE.cyan, PALETTE.amber, PALETTE.violet, PALETTE.green];
    for (let i = 0; i < 40; i++) {
      const bit = document.createElement("i");
      bit.className = "confetti-bit";
      bit.style.left = (Math.random() * 100) + "%";
      bit.style.background = colors[i % colors.length];
      bit.style.animationDelay = (Math.random() * 0.22) + "s";
      bit.style.animationDuration = (1.05 + Math.random() * 0.85) + "s";
      layer.appendChild(bit);
    }
  }

  function animateScore(el, target) {
    const token = ++scoreToken;
    if (prefersReducedMotion()) {
      el.textContent = String(target);
      return;
    }
    const start = performance.now();
    el.textContent = "0";
    function tick(now) {
      if (token !== scoreToken) return;
      const u = Math.min(1, (now - start) / 1000);
      const eased = 1 - Math.pow(1 - u, 3);
      el.textContent = String(Math.round(target * eased));
      if (u < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /** Positive events climb a streak: higher catch pitch, and a growing ×n pop from ×2 up. */
  function praise(x, y, color) {
    const at = spot(x, y);
    streak += 1;
    if (streak > bestStreak) bestStreak = streak;
    view.streak = streak;
    fx.burst(at.x, at.y, color || PALETTE.mint, 14);
    const now = performance.now();
    if (now - feedbackAt.good > 48) audio.play("catch", comboPitch(streak));
    feedbackAt.good = now;
    haptics.good();
    if (streak >= 2) fx.pop(at.x, at.y - 34, "\u00d7" + streak, PALETTE.amber, comboScale(streak));
  }

  function punish(x, y, n) {
    const at = spot(x, y);
    streak = 0;
    view.streak = 0;
    hits += 1;
    hitstop = HITSTOP_SECONDS;
    fx.hit();
    fx.burst(at.x, at.y, PALETTE.red, 12);
    fx.pop(at.x, at.y, "\u2212" + Math.abs(n), PALETTE.red);
    const now = performance.now();
    if (now - feedbackAt.bad > 150) audio.play("hit");
    feedbackAt.bad = now;
    haptics.bad();
    const announce = document.getElementById("feelAnnounce");
    if (announce) announce.textContent = "Hit. Minus " + Math.abs(n) + " points.";
  }

  function breakCombo() {
    streak = 0;
    view.streak = 0;
  }

  const view = {
    ctx: ctx,
    w: 1,
    h: 1,
    safe: 88,
    dt: 0,
    stick: { x: 0, y: 0 },
    wheel: 0,
    wheelLive: false,
    manual: false,
    motion: false,
    calibrateWheel: function () {},
    score: 0,
    streak: 0,
    fx: fx,
    audio: audio,
    /** add(n) scores n points. Pass x and y (in playfield pixels) so the burst and pop-up appear there, and optionally a burst color. */
    add: function (n, x, y, color) {
      view.score += n;
      if (n > 0) {
        praise(x, y, color);
        const at = spot(x, y);
        fx.pop(at.x, at.y, "+" + n, color || PALETTE.mint);
      } else if (n < 0) {
        punish(x, y, n);
      }
    },
    /** Juice for a positive moment when the game sets the score itself. */
    boost: function (x, y, color) { praise(x, y, color); },
    /** A miss or a dropped streak. No score change. */
    miss: function () {
      breakCombo();
      misses += 1;
      audio.play("miss");
      haptics.miss();
    },
    /** Drop the streak without a miss sound, so a plain success can restart the rise. */
    breakCombo: breakCombo,
    /** Rising hold tone. hz 0 releases it. */
    hum: function (hz, vol) { audio.hum(hz, vol); },
    set: function (n) { view.score = n; },
    play: function (name, pitch) { audio.play(name, pitch); }
  };

  const tilt = createTilt({
    tuning: tuningFor(slug),
    onFaceStatus: function () { paintFaceUi(); }
  });
  tilt.attachKeyboard();
  tilt.attachPointer(canvas);
  view.calibrateWheel = function () { tilt.calibrateWheel(); };
  tilt.setLayout(saved.rotation, false);
  writeConsoleRotation(saved.rotation);
  markGameOpened();

  let faceWaiting = false;
  if (!faceSteerAllowed(slug) && tilt.inputMode() === "face") tilt.setInputMode("board", false);

  function paintFaceHelp() {
    const help = document.getElementById("faceWaitHelp");
    if (help) help.textContent = FACE_HELP;
    stage.classList.toggle("face-mode", tilt.inputMode() === "face");
  }

  function paintFaceUi() {
    const align = document.getElementById("faceAlign");
    const notice = document.getElementById("faceNotice");
    const prompt = document.getElementById("faceCalPrompt");
    const wait = document.getElementById("faceWait");
    const faceOn = tilt.inputMode() === "face";
    const status = tilt.faceStatus();
    const startVisible = !!(startScreen && !startScreen.hidden);
    const previewing = faceOn && !running && (faceWaiting || countingDown());
    const text = faceOn ? faceNoticeText(status) : "";
    paintFaceHelp();
    stage.classList.toggle("face-calibrating", previewing && (status === "live" || status === "loading" || status === "prompt" || faceWaiting));
    stage.classList.toggle("face-waiting", faceWaiting);
    if (wait) wait.hidden = !faceWaiting;
    if (notice) {
      notice.hidden = !text;
      notice.textContent = text;
    }
    if (prompt) {
      prompt.hidden = !(faceOn && previewing);
      if (!prompt.hidden) {
        if (status === "loading") prompt.textContent = "Loading camera…";
        else if (status === "prompt") prompt.textContent = "Tap Play to turn on the camera";
        else if (faceWaiting && status === "live") prompt.textContent = "Camera ready";
        else prompt.textContent = "Center your face";
      }
    }
    const showPreview = faceOn && (status === "live" || status === "loading" || faceWaiting || (startVisible && status !== "idle" && status !== "denied" && status !== "unavailable" && status !== "paused"));
    if (align) {
      align.hidden = !showPreview;
      const face = tilt.faceInput();
      const video = face.video();
      const turn = ((((Number(faceFrameAngle(video, window)) || 0) + (Number(tilt.layout()) || 0)) % 360) + 360) % 360;
      align.setAttribute("data-turn", String(turn));
    }
    if (showPreview) {
      const face = tilt.faceInput();
      const video = face.video();
      paintFaceAlign(document.getElementById("faceThumb"), video, face.pose(), faceFrameAngle(video, window), tilt.layout());
    }
  }

  function paintSummary() {
    document.getElementById("pauseSummary").textContent = settingsSummary(readGameSettings(slug), profile);
  }

  renderOptions(document.getElementById("optionChips"), {
    slug: slug,
    onChange: function (next) {
      mode = next.mode;
      duration = next.duration;
      paintSummary();
    },
    onInputMode: function (next) {
      tilt.setInputMode(next, false);
      paintShareLinks();
      paintFaceUi();
      paintSummary();
    }
  });
  paintShareLinks();
  paintFaceHelp();
  paintSummary();

  const copyLinkBtn = document.getElementById("copyLinkBtn");
  let copyReset = 0;
  copyLinkBtn.addEventListener("click", function () {
    const mode = faceSteerAllowed(slug) && readInputMode() === "face" ? "face" : "board";
    const url = shareGameUrl(slug, mode, "https://www.clickthisnick.com");
    copyShareText(url).then(function (ok) {
      copyLinkBtn.textContent = ok ? "Copied!" : "Copy failed";
      copyLinkBtn.setAttribute("aria-live", "polite");
      if (copyReset) clearTimeout(copyReset);
      copyReset = setTimeout(function () {
        copyLinkBtn.textContent = "Copy Link";
        copyReset = 0;
      }, 1600);
    });
  });

  function cacheBest() {
    cachedBest = readBest(bestKey(slug, mode, duration, extra()));
  }

  function paintPreview(dt) {
    const step = prefersReducedMotion() ? 0 : dt;
    previewAge += step;
    view.dt = step;
    view.w = w;
    view.h = h;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBackdrop(ctx, w, h);
    if (typeof opts.game.preview === "function") {
      opts.game.preview(view);
      return;
    }
    const span = Math.max(w, h);
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const drift = previewAge * (8 + i * 3);
      const x = ((i * 97 + drift) % (w + 40)) - 20;
      const y = h * (0.18 + (i % 4) * 0.18) + Math.sin(previewAge * 0.7 + i) * 10;
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = i % 2 ? PALETTE.cyan : PALETTE.violet;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(10, span * 0.035), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function paintHud(parts) {
    if (hudClass !== parts.className) clockEl.className = hudClass = parts.className;
    if (hudTime !== parts.time) clockTime.textContent = hudTime = parts.time;
    const aria = parts.label + " " + parts.time;
    if (hudAria !== aria) {
      clockEl.setAttribute("aria-label", aria);
      hudAria = aria;
    }
    if (view.score !== hudScore) {
      scoreEl.textContent = String(view.score);
      if (view.score > hudScore && !prefersReducedMotion()) {
        scoreEl.classList.remove("score-pop");
        void scoreEl.offsetWidth;
        scoreEl.classList.add("score-pop");
      }
      hudScore = view.score;
    }
    const hasBest = typeof cachedBest === "number" && cachedBest > 0;
    const beaten = hasBest && view.score > cachedBest;
    if (hudHasBest !== hasBest) {
      hudBestEl.hidden = !hasBest;
      hudPbEl.hidden = !hasBest;
      hudHasBest = hasBest;
    }
    const best = beaten ? "New Best" : (hasBest ? String(cachedBest) : "");
    if (hudBest !== best) {
      bestEl.textContent = best;
      bestLabel.hidden = beaten || !hasBest;
      hudBest = best;
    }
    if (hudBeaten !== beaten) {
      hudScoreEl.classList.toggle("is-best", beaten);
      hudBeaten = beaten;
    }
    const pct = hasBest ? Math.round(Math.max(0, Math.min(1, (view.score > 0 ? view.score : 0) / cachedBest)) * 1000) / 10 : 0;
    if (hudPb !== pct) {
      hudPbFill.style.width = pct + "%";
      hudPb = pct;
    }
  }

  function resize() {
    const place = applyStage(stage, tilt.layout(), window.innerWidth, window.innerHeight);
    const nw = place.w;
    const nh = place.h;
    const nd = Math.min(window.devicePixelRatio || 1, 3);
    if (nw === w && nh === h && nd === dpr && canvas.width) {
      view.w = w;
      view.h = h;
      return;
    }
    w = nw;
    h = nh;
    dpr = nd;
    view.w = w;
    view.h = h;
    view.safe = 88;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (opts.game.layout) opts.game.layout(view);
  }

  function rotate() {
    const next = writeGameSettings(slug, { rotation: nextRotation(tilt.layout()) });
    tilt.setLayout(next.rotation, false);
    resize();
    paintSummary();
  }

  function setPlay(on) {
    running = on;
    hud.hidden = !on;
    hud.setAttribute("aria-hidden", on ? "false" : "true");
    stage.classList.toggle("is-playing", on);
  }

  function countingDown() {
    const overlay = document.getElementById("countOverlay");
    return !!(overlay && !overlay.hidden);
  }

  function tapState(e) {
    const target = e && e.target;
    const onControl = !!(target && target.closest && target.closest(TAP_PAUSE_IGNORE));
    return {
      running: running,
      paused: paused,
      counting: countingDown(),
      onControl: onControl,
      suppressed: suppressTapPause
    };
  }

  function showStart() {
    running = false;
    paused = false;
    freeScreen();
    hitstop = 0;
    scoreToken += 1;
    audio.hum(0, 0);
    audio.pulse(0, 0);
    if (audio.finale) audio.finale(0, 0);
    finaleOn = false;
    clearConfetti();
    const statsEl = document.getElementById("runStats");
    document.getElementById("plankStreakStat").hidden = true;
    document.getElementById("weekTimeStat").hidden = true;
    statsEl.replaceChildren();
    statsEl.hidden = true;
    document.getElementById("streakStat").hidden = true;
    document.getElementById("hitsStat").hidden = true;
    document.getElementById("missStat").hidden = true;
    document.getElementById("newBest").hidden = true;
    document.getElementById("bestDelta").hidden = true;
    document.getElementById("bestNote").hidden = true;
    document.getElementById("finalBestLine").classList.remove("is-new");
    paintStatTools(false);
    pauseSheet.hidden = true;
    summaryScreen.hidden = true;
    setPlay(false);
    startScreen.hidden = false;
    faceWaiting = false;
    stage.classList.remove("face-waiting");
    if (tilt.inputMode() === "face") engage(false, false);
    paintFaceUi();
    document.getElementById("startBtn").focus();
  }

  function finish() {
    if (!running) return;
    running = false;
    paused = false;
    freeScreen();
    pauseSheet.hidden = true;
    setPlay(false);
    startScreen.hidden = true;
    if (mode === "timed") elapsedMs = Math.min(elapsedMs, duration * 1000);
    const bestId = bestKey(slug, mode, duration, extra());
    runSnap = { key: bestId, prevBest: readBest(bestId), plank: snapshotPlank() };
    runDiscarded = false;
    const result = recordScore(slug, mode, duration, view.score, undefined, extra());
    cachedBest = result.best;
    const title = document.getElementById("summaryTitle");
    title.classList.toggle("celebrate", result.isNew);
    title.textContent = result.isNew ? "New best!" : "Plank complete";
    document.getElementById("newBest").hidden = !result.isNew;
    document.getElementById("summaryMode").textContent = modeName(mode, duration);
    animateScore(document.getElementById("finalScore"), view.score);
    const held = formatHeld(elapsedMs / 1000);
    const clockCard = document.getElementById("finalClock");
    clockCard.className = "stat clock-up";
    document.getElementById("finalHeld").textContent = held;
    document.getElementById("finalTime").textContent = "Time held " + held;
    document.getElementById("finalBest").textContent = result.best == null ? "None yet" : String(result.best);
    const delta = bestGap(view.score, result);
    const deltaEl = document.getElementById("bestDelta");
    deltaEl.textContent = delta;
    deltaEl.hidden = !delta;
    document.getElementById("newBest").hidden = !result.isNew;
    document.getElementById("bestNote").hidden = !result.isNew && !delta;
    document.getElementById("finalBestLine").classList.toggle("is-new", !!result.isNew);
    const showCombo = bestStreak >= 2;
    document.getElementById("streakStat").hidden = !showCombo;
    if (showCombo) document.getElementById("bestStreak").textContent = "\u00d7" + bestStreak;
    const hitsEl = document.getElementById("hitsStat");
    const missEl = document.getElementById("missStat");
    hitsEl.hidden = showCombo || hits < 1;
    missEl.hidden = showCombo || misses < 1;
    if (!hitsEl.hidden) document.getElementById("hitCount").textContent = String(hits);
    if (!missEl.hidden) document.getElementById("missCount").textContent = String(misses);
    recordPlank(elapsedMs / 1000);
    const plank = plankSummary();
    const streakCard = document.getElementById("plankStreakStat");
    const weekCard = document.getElementById("weekTimeStat");
    streakCard.hidden = !plank.streakLabel;
    weekCard.hidden = !(plank.week > 0);
    if (!streakCard.hidden) document.getElementById("plankStreak").textContent = plank.streakLabel;
    if (!weekCard.hidden) document.getElementById("weekTime").textContent = plank.weekLabel;
    const statsEl = document.getElementById("runStats");
    const raw = typeof opts.summary === "function" ? opts.summary() : "";
    paintStatStrip(statsEl, summaryStats(raw));
    paintStatTools(true);
    summaryScreen.hidden = false;
    audio.hum(0, 0);
    audio.pulse(0, 0);
    if (audio.finale) audio.finale(0, 0);
    finaleOn = false;
    hitstop = 0;
    if (result.isNew) {
      audio.play("level");
      shower();
    } else {
      clearConfetti();
    }
    try { title.focus({ preventScroll: true }); } catch (err) { title.focus(); }
  }

  function begin() {
    view.score = 0;
    hudScore = 0;
    hudBest = null;
    hudHasBest = null;
    hudBeaten = null;
    hudPb = null;
    scoreEl.textContent = "0";
    scoreEl.classList.remove("score-pop");
    hudScoreEl.classList.remove("is-best");
    breakCombo();
    bestStreak = 0;
    hits = 0;
    misses = 0;
    hitstop = 0;
    scoreToken += 1;
    clearConfetti();
    audio.hum(0, 0);
    audio.pulse(0, 0);
    if (audio.finale) audio.finale(0, 0);
    finaleOn = false;
    fx.reset();
    elapsedMs = 0;
    last = 0;
    paused = false;
    pauseSheet.hidden = true;
    summaryScreen.hidden = true;
    startScreen.hidden = true;
    if (opts.game.begin) opts.game.begin(view);
    cacheBest();
    setPlay(true);
  }

  function pause() {
    if (!running || paused) return;
    paused = true;
    freeScreen();
    hitstop = 0;
    audio.hum(0, 0);
    audio.pulse(0, 0);
    if (audio.finale) audio.finale(0, 0);
    finaleOn = false;
    blockSheetClick = true;
    paintSummary();
    pauseSheet.hidden = false;
    try { document.getElementById("resumeBtn").focus({ preventScroll: true }); }
    catch (err) { document.getElementById("resumeBtn").focus(); }
  }

  function resume() {
    paused = false;
    blockSheetClick = false;
    pauseSheet.hidden = true;
    last = 0;
    holdScreen();
  }

  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!document.hidden && running && !paused) {
      const frozen = hitstop > 0;
      if (frozen) hitstop = Math.max(0, hitstop - dt);
      else elapsedMs += dt * 1000;
      const parts = clockParts(mode, elapsedMs / 1000, duration);
      paintHud(parts);
      if (mode === "timed" && parts.urgent && !parts.done && audio.finale) {
        audio.finale(frozen ? 0 : dt, duration - elapsedMs / 1000);
        finaleOn = true;
      } else if (finaleOn && audio.finale) {
        audio.finale(0, 0);
        finaleOn = false;
      }
      if (parts.done && !frozen) {
        finish();
      } else {
        view.dt = frozen ? 0 : dt;
        view.stick = tilt.read();
        view.wheel = tilt.wheel();
        view.wheelLive = tilt.wheelLive();
        view.manual = tilt.manual();
        view.motion = tilt.usingMotion();
        paintFaceUi();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        paintBackdrop(ctx, w, h);
        fx.step(dt);
        fx.begin(ctx);
        try {
          opts.game.step(view);
        } finally {
          fx.end(ctx, w, h);
        }
      }
    } else {
      audio.hum(0, 0);
      audio.pulse(0, 0);
      if (audio.finale) audio.finale(0, 0);
      if (!document.hidden && !running && summaryScreen.hidden && (!startScreen.hidden || countingDown())) {
        paintPreview(dt);
        paintFaceUi();
      }
    }
    requestAnimationFrame(frame);
  }

  function engage(recenter, gesture) {
    return tilt.requestPermission(!!gesture).then(function () {
      tilt.start();
      if (tilt.inputMode() === "face") tilt.setInputMode("face", false);
      paintFaceUi();
      if (recenter) tilt.recenter();
    });
  }

  document.getElementById("rotateBtn").addEventListener("click", rotate);
  function bindSheet(el, fn) {
    el.addEventListener("click", function () {
      if (blockSheetClick) return;
      if (typeof fn === "function") fn();
    });
  }
  bindSheet(document.getElementById("resumeBtn"), resume);
  bindSheet(document.getElementById("endGameBtn"), finish);
  bindSheet(document.getElementById("pauseRotate"), rotate);
  bindSheet(document.getElementById("recenterBtn"), function () { tilt.recenter(); });
  bindSheet(document.getElementById("restartBtn"), showStart);
  function armAudio() { audio.unlock(); }
  function bindAudioGesture(el) {
    el.addEventListener("pointerdown", armAudio);
    el.addEventListener("touchstart", armAudio, { passive: true });
  }
  bindAudioGesture(stage);
  bindAudioGesture(document.getElementById("startBtn"));
  stage.addEventListener("click", armAudio);
  const soundBtn = document.getElementById("soundBtn");
  bindAudioGesture(soundBtn);
  const pauseSoundBtn = document.getElementById("pauseSoundBtn");
  bindAudioGesture(pauseSoundBtn);
  function paintSoundButton(btn, on) {
    btn.innerHTML = on ? SOUND_ICONS.on : SOUND_ICONS.off;
    btn.setAttribute("aria-label", on ? "Sound on" : "Sound off");
    btn.setAttribute("title", on ? "Sound on" : "Sound off");
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  function paintSound() {
    const on = audio.enabled();
    paintSoundButton(soundBtn, on);
    paintSoundButton(pauseSoundBtn, on);
  }
  function toggleSound() {
    audio.setEnabled(!audio.enabled());
    audio.unlock();
    paintSound();
    audio.play("catch");
  }
  soundBtn.addEventListener("click", toggleSound);
  bindSheet(pauseSoundBtn, toggleSound);
  paintSound();
  const hapticBtn = document.getElementById("hapticBtn");
  function paintHaptic() {
    const on = haptics.enabled();
    hapticBtn.innerHTML = on ? HAPTIC_ICONS.on : HAPTIC_ICONS.off;
    hapticBtn.setAttribute("aria-label", on ? "Haptics on" : "Haptics off");
    hapticBtn.setAttribute("title", on ? "Haptics on" : "Haptics off");
    hapticBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  hapticBtn.addEventListener("click", function () {
    haptics.setEnabled(!haptics.enabled());
    paintHaptic();
    if (haptics.enabled()) haptics.good();
  });
  paintHaptic();
  function beginCountdown() {
    runCountdown(document.getElementById("countOverlay"), document.getElementById("countNum"), function () {
      audio.play("go");
      tilt.recenter();
      stage.classList.remove("face-calibrating");
      stage.classList.remove("face-waiting");
      begin();
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { suppressTapPause = false; });
      });
    }, function () { audio.play("beep"); });
  }

  function beginFaceRound() {
    audio.play("go");
    tilt.recenter();
    stage.classList.remove("face-calibrating");
    stage.classList.remove("face-waiting");
    begin();
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { suppressTapPause = false; });
    });
  }

  function waitForFace(done) {
    faceWaiting = true;
    const wait = document.getElementById("faceWait");
    const statusEl = document.getElementById("faceWaitStatus");
    const tapBtn = document.getElementById("faceStartAnyway");
    let lastStamp = -1;
    let sawAdvance = false;
    let finished = false;
    if (tapBtn) {
      tapBtn.textContent = "Tap to start";
      tapBtn.disabled = true;
    }
    paintFaceUi();
    function cameraReady() {
      const face = tilt.faceInput();
      const status = face.status();
      if (status === "denied" || status === "unavailable") return true;
      const video = face.video();
      const live = !!(video && video.readyState >= 2 && video.videoWidth > 0 && !video.paused);
      if (live && lastStamp >= 0 && video.currentTime !== lastStamp) sawAdvance = true;
      if (live) lastStamp = video.currentTime;
      return status === "live" && live && sawAdvance;
    }
    function finish() {
      if (finished) return;
      if (!cameraReady()) return;
      finished = true;
      faceWaiting = false;
      if (tapBtn) tapBtn.removeEventListener("click", onTap);
      if (wait) {
        wait.hidden = true;
        wait.removeEventListener("click", onTap);
      }
      stage.classList.remove("face-waiting");
      done();
    }
    function onTap(e) {
      if (e) {
        e.preventDefault();
        e.stopPropagation();
      }
      finish();
    }
    if (tapBtn) tapBtn.addEventListener("click", onTap);
    if (wait) wait.addEventListener("click", onTap);
    function tick() {
      if (finished) return;
      paintFaceUi();
      const ready = cameraReady();
      const status = tilt.faceStatus();
      if (tapBtn) tapBtn.disabled = !ready;
      if (statusEl) {
        if (status === "prompt") statusEl.textContent = "Tap to turn on the camera";
        else if (status === "loading") statusEl.textContent = "Loading face tracker…";
        else if (status === "denied" || status === "unavailable") statusEl.textContent = faceNoticeText(status);
        else if (!ready) statusEl.textContent = "Waiting for camera…";
        else statusEl.textContent = "Camera ready. Tap to start";
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function startRound(themePick) {
    audio.unlock();
    holdScreen();
    suppressTapPause = true;
    const locked = writeGameSettings(slug, {});
    mode = locked.mode;
    duration = locked.duration;
    startScreen.hidden = true;
    summaryScreen.hidden = true;
    applyRoundTheme(themePick);
    engage(false, true).then(function () {
      audio.unlock();
      resize();
      if (tilt.inputMode() === "face") waitForFace(beginFaceRound);
      else beginCountdown();
    }, function () {
      suppressTapPause = false;
      freeScreen();
    });
  }
  document.getElementById("startBtn").addEventListener("click", function () {
    startRound();
  });
  stage.addEventListener("pointerdown", function (e) {
    if (e.button != null && e.button !== 0) return;
    const target = e.target;
    const sheetControl = target && target.closest && target.closest("#pauseSheet button, #pauseSheet a");
    if (sheetControl) blockSheetClick = false;
    if (!shouldPauseOnTap(tapState(e))) return;
    if (e.pointerId != null && canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ }
    }
    pause();
  });
  stage.addEventListener("click", function (e) {
    if (!blockSheetClick) return;
    blockSheetClick = false;
    const target = e.target;
    const control = target && target.closest && target.closest("#pauseSheet button, #pauseSheet a");
    if (control) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  function releaseSheetBlock() {
    setTimeout(function () { blockSheetClick = false; }, 350);
  }
  stage.addEventListener("pointerup", releaseSheetBlock, true);
  stage.addEventListener("pointercancel", releaseSheetBlock, true);
  document.getElementById("againBtn").addEventListener("click", function () {
    if (slug === "core-pilot") startRound("same");
    else showStart();
  });
  document.getElementById("randomAgainBtn").addEventListener("click", function () {
    if (slug === "core-pilot") startRound("random");
  });
  function paintPlankCards() {
    const plank = plankSummary();
    const streakCard = document.getElementById("plankStreakStat");
    const weekCard = document.getElementById("weekTimeStat");
    streakCard.hidden = !plank.streakLabel;
    weekCard.hidden = !(plank.week > 0);
    if (!streakCard.hidden) document.getElementById("plankStreak").textContent = plank.streakLabel;
    if (!weekCard.hidden) document.getElementById("weekTime").textContent = plank.weekLabel;
  }
  function paintBestLine(best, isNew) {
    document.getElementById("finalBest").textContent = best == null ? "None yet" : String(best);
    document.getElementById("newBest").hidden = !isNew;
    document.getElementById("bestDelta").hidden = true;
    document.getElementById("bestNote").hidden = !isNew;
    document.getElementById("finalBestLine").classList.toggle("is-new", !!isNew);
    const title = document.getElementById("summaryTitle");
    title.classList.toggle("celebrate", !!isNew);
    title.textContent = isNew ? "New best!" : "Plank complete";
  }
  function paintStatTools(fresh) {
    const discardBtn = document.getElementById("discardRunBtn");
    const resetBtn = document.getElementById("resetStatsBtn");
    discardBtn.disabled = !fresh;
    discardBtn.textContent = fresh ? "Discard run" : "Run discarded";
    resetBtn.disabled = false;
    resetBtn.textContent = "Reset stats";
    resetArmedUntil = 0;
    if (resetTimer) {
      clearTimeout(resetTimer);
      resetTimer = 0;
    }
  }
  document.getElementById("discardRunBtn").addEventListener("click", function () {
    if (!runSnap || runDiscarded) return;
    restoreBest(runSnap.key, runSnap.prevBest);
    restorePlank(runSnap.plank);
    cachedBest = runSnap.prevBest;
    runDiscarded = true;
    paintBestLine(runSnap.prevBest, false);
    paintPlankCards();
    paintStatTools(false);
  });
  document.getElementById("resetStatsBtn").addEventListener("click", function () {
    const btn = document.getElementById("resetStatsBtn");
    const now = Date.now();
    if (now > resetArmedUntil) {
      resetArmedUntil = now + 4000;
      btn.textContent = "Tap again to reset";
      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        resetArmedUntil = 0;
        resetTimer = 0;
        btn.textContent = "Reset stats";
      }, 4000);
      return;
    }
    clearGameBests(slug);
    clearPlank();
    cachedBest = null;
    runSnap = null;
    runDiscarded = true;
    paintBestLine(null, false);
    paintPlankCards();
    paintStatTools(false);
    document.getElementById("resetStatsBtn").textContent = "Reset stats";
  });
  window.addEventListener("pagehide", function () {
    freeScreen();
    tilt.stopFace();
    if (running) cachedBest = recordScore(slug, mode, duration, view.score, undefined, extra()).best;
  });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      tilt.stopFace();
      paintFaceUi();
      return;
    }
    if (tilt.inputMode() === "face") tilt.setInputMode("face", false);
    paintFaceUi();
    if ((running && !paused) || countingDown()) holdScreen();
  });
  window.addEventListener("keydown", function (e) {
    if (running && e.key.indexOf("Arrow") === 0) e.preventDefault();
    const pauseKey = e.key === "Escape" || e.key === "p" || e.key === "P";
    if (pauseKey && running) {
      const tag = e.target && e.target.tagName;
      if ((e.key === "p" || e.key === "P") && (tag === "INPUT" || tag === "TEXTAREA")) return;
      e.preventDefault();
      if (paused) resume();
      else pause();
    }
  });
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  resize();
  if (tilt.inputMode() === "face") {
    warmFaceAssets();
    engage(false, false);
  }
  requestAnimationFrame(frame);
}
