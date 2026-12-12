import { createTilt, applyStage } from "./tilt.js";
import { tuningFor } from "./tuning.js";
import { formatClock, clockParts, modeName } from "./modes.js";
import { bestKey, readBest, recordScore } from "./best.js";
import { createFx } from "./fx.js";
import { createAudio, SOUND_ICONS } from "./audio.js";
import { PALETTE, paintBackdrop } from "./theme.js";
import { readGameSettings, writeGameSettings, writeConsoleRotation, markGameOpened, settingsSummary, renderOptions, nextRotation, gameProfile, runCountdown, ROTATE_ICON } from "./menu.js";

function showBest(el, slug, mode, duration, extra) {
  const best = readBest(bestKey(slug, mode, duration, extra));
  el.textContent = best == null ? "None yet" : String(best);
}

/**
 * Shared plank frame. The start screen has Play, Rotate, and this game's options.
 * The only in-round control is Pause.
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
  function extra() {
    return typeof opts.bestExtra === "function" ? opts.bestExtra() : "";
  }
  stage.insertAdjacentHTML("beforeend",
    '<div id="startScreen" class="screen">' +
    '<div class="start-play">' +
    '<a class="back-link" href="/games/">Back</a>' +
    '<h1 id="gameTitle"></h1>' +
    '<p id="startSummary" class="settings-summary"></p>' +
    '<div class="play-row">' +
    '<button type="button" id="rotateBtn" class="rotate-btn" aria-label="Rotate">' + ROTATE_ICON + '</button>' +
    '<button type="button" id="startBtn" class="play-btn">Play</button>' +
    '<button type="button" id="soundBtn" class="sound-btn" aria-pressed="true" aria-label="Sound on"></button></div></div>' +
    '<div class="start-options"><p id="gameBlurb"></p><div id="optionChips"></div></div></div>' +
    '<div id="countOverlay" class="count-overlay" hidden><p id="countNum">3</p></div>' +
    '<div id="hud" hidden aria-hidden="true">' +
    '<p class="hud-stat">Score <span id="score">0</span></p>' +
    '<p class="hud-stat">Best <span id="best">None yet</span></p>' +
    '<p id="clock" class="clock-up"><span id="clockLabel">Elapsed</span> <span id="clockArrow">▲</span> <span id="clockTime">00:00</span></p></div>' +
    '<button type="button" id="pauseBtn" class="pause-btn" hidden>Pause</button>' +
    '<div id="pauseSheet" class="sheet" hidden>' +
    '<p id="pauseSummary" class="settings-summary"></p>' +
    '<button type="button" id="resumeBtn">Resume</button>' +
    '<button type="button" id="pauseRotate" class="rotate-row">Rotate</button>' +
    '<button type="button" id="recenterBtn">Recenter</button>' +
    '<button type="button" id="restartBtn">Restart</button>' +
    '<a class="sheet-link" href="/games/">Back to games</a></div>' +
    '<div id="summaryScreen" class="screen" hidden><h1 id="summaryTitle" tabindex="-1">Plank complete</h1>' +
    '<p id="summaryMode">Free Play</p><p id="newBest" hidden>You beat your best for this mode.</p>' +
    '<p id="finalClock" class="clock-up">Elapsed ▲ 00:00</p>' +
    '<p class="scoreBig">Score <span id="finalScore">0</span></p>' +
    '<p id="finalTime">Time 00:00</p><p>Best <span id="finalBest">None yet</span></p>' +
    '<button type="button" id="againBtn" class="primary">Play again</button>' +
    '<a class="back-link" href="/games/">Back</a></div>'
  );
  document.getElementById("pauseRotate").insertAdjacentHTML("afterbegin", ROTATE_ICON);

  document.getElementById("gameTitle").textContent = opts.title;
  document.getElementById("gameBlurb").textContent = opts.blurb;
  const saved = readGameSettings(slug);
  let mode = saved.mode;
  let duration = saved.duration;
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const clockEl = document.getElementById("clock");
  const clockLabel = document.getElementById("clockLabel");
  const clockArrow = document.getElementById("clockArrow");
  const clockTime = document.getElementById("clockTime");
  const hud = document.getElementById("hud");
  const startScreen = document.getElementById("startScreen");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseSheet = document.getElementById("pauseSheet");
  const summaryScreen = document.getElementById("summaryScreen");
  let running = false;
  let paused = false;
  let elapsedMs = 0;
  let last = 0;
  let w = 1;
  let h = 1;
  let dpr = 1;

  const fx = createFx();
  const audio = createAudio();
  const feedbackAt = { good: -1, bad: -1 };

  /** Feedback for a score change. Games may pass where it happened; otherwise it lands mid-field. */
  function feedback(n, x, y, color) {
    const px = typeof x === "number" ? x : view.w / 2;
    const py = typeof y === "number" ? y : view.safe + (view.h - view.safe) * 0.4;
    const now = performance.now();
    if (n > 0) {
      fx.burst(px, py, color || PALETTE.mint, 14);
      fx.pop(px, py, "+" + n, PALETTE.mint);
      if (now - feedbackAt.good > 70) audio.play("catch");
      feedbackAt.good = now;
    } else {
      fx.hit();
      fx.burst(px, py, PALETTE.red, 12);
      fx.pop(px, py, "\u2212" + Math.abs(n), PALETTE.red);
      if (now - feedbackAt.bad > 150) audio.play("hit");
      feedbackAt.bad = now;
    }
  }

  const view = {
    ctx: ctx,
    w: 1,
    h: 1,
    safe: 88,
    dt: 0,
    stick: { x: 0, y: 0 },
    score: 0,
    fx: fx,
    audio: audio,
    /** add(n) scores n points. Pass x and y (in playfield pixels) so the burst and pop-up appear there, and optionally a burst color. */
    add: function (n, x, y, color) {
      view.score += n;
      if (n) feedback(n, x, y, color);
    },
    set: function (n) { view.score = n; },
    play: function (name) { audio.play(name); }
  };

  const tilt = createTilt({ tuning: tuningFor(slug) });
  tilt.attachKeyboard();
  tilt.attachPointer(canvas);
  tilt.setLayout(saved.rotation, false);
  writeConsoleRotation(saved.rotation);
  markGameOpened();

  function paintSummary() {
    const line = settingsSummary(readGameSettings(slug), profile);
    document.getElementById("startSummary").textContent = line;
    document.getElementById("pauseSummary").textContent = line;
  }

  renderOptions(document.getElementById("optionChips"), {
    slug: slug,
    onChange: function (next) {
      mode = next.mode;
      duration = next.duration;
      paintSummary();
    }
  });
  paintSummary();

  function paintClock(parts, el, label, arrow, time) {
    el.className = parts.className;
    if (label) label.textContent = parts.label;
    if (arrow) arrow.textContent = parts.arrow;
    if (time) time.textContent = parts.time;
    else el.textContent = parts.text;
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
    pauseBtn.hidden = !on;
    hud.setAttribute("aria-hidden", on ? "false" : "true");
  }

  function showStart() {
    running = false;
    paused = false;
    pauseSheet.hidden = true;
    summaryScreen.hidden = true;
    setPlay(false);
    startScreen.hidden = false;
    document.getElementById("startBtn").focus();
  }

  function finish() {
    if (!running) return;
    running = false;
    paused = false;
    pauseSheet.hidden = true;
    setPlay(false);
    startScreen.hidden = true;
    if (mode === "timed") elapsedMs = Math.min(elapsedMs, duration * 1000);
    const result = recordScore(slug, mode, duration, view.score, undefined, extra());
    const title = document.getElementById("summaryTitle");
    title.classList.toggle("celebrate", result.isNew);
    title.textContent = result.isNew ? "New best!" : "Plank complete";
    document.getElementById("newBest").hidden = !result.isNew;
    document.getElementById("summaryMode").textContent = modeName(mode, duration);
    document.getElementById("finalScore").textContent = String(view.score);
    document.getElementById("finalTime").textContent = "Time " + formatClock(elapsedMs / 1000);
    document.getElementById("finalBest").textContent = result.best == null ? "None yet" : String(result.best);
    const parts = clockParts(mode, elapsedMs / 1000, duration);
    paintClock(parts, document.getElementById("finalClock"));
    summaryScreen.hidden = false;
    if (result.isNew) audio.play("level");
    title.focus();
  }

  function begin() {
    view.score = 0;
    fx.reset();
    elapsedMs = 0;
    last = 0;
    paused = false;
    pauseSheet.hidden = true;
    summaryScreen.hidden = true;
    startScreen.hidden = true;
    if (opts.game.begin) opts.game.begin(view);
    setPlay(true);
  }

  function pause() {
    if (!running || paused) return;
    paused = true;
    pauseBtn.hidden = true;
    paintSummary();
    pauseSheet.hidden = false;
    document.getElementById("resumeBtn").focus();
  }

  function resume() {
    paused = false;
    pauseSheet.hidden = true;
    pauseBtn.hidden = !running;
    last = 0;
  }

  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!document.hidden && running && !paused) {
      elapsedMs += dt * 1000;
      const parts = clockParts(mode, elapsedMs / 1000, duration);
      paintClock(parts, clockEl, clockLabel, clockArrow, clockTime);
      scoreEl.textContent = String(view.score);
      showBest(bestEl, slug, mode, duration, extra());
      if (parts.done) {
        finish();
      } else {
        view.dt = dt;
        view.stick = tilt.read();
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
    }
    requestAnimationFrame(frame);
  }

  function engage(recenter) {
    return tilt.requestPermission().then(function () {
      tilt.start();
      if (recenter) tilt.recenter();
    });
  }

  document.getElementById("rotateBtn").addEventListener("click", rotate);
  document.getElementById("pauseRotate").addEventListener("click", rotate);
  const soundBtn = document.getElementById("soundBtn");
  function paintSound() {
    const on = audio.enabled();
    soundBtn.innerHTML = on ? SOUND_ICONS.on : SOUND_ICONS.off;
    soundBtn.setAttribute("aria-label", on ? "Sound on" : "Sound off");
    soundBtn.setAttribute("title", on ? "Sound on" : "Sound off");
    soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  soundBtn.addEventListener("click", function () {
    audio.setEnabled(!audio.enabled());
    audio.unlock();
    paintSound();
    audio.play("catch");
  });
  paintSound();
  document.getElementById("startBtn").addEventListener("click", function () {
    audio.unlock();
    const locked = writeGameSettings(slug, {});
    mode = locked.mode;
    duration = locked.duration;
    startScreen.hidden = true;
    engage(true).then(function () {
      resize();
      runCountdown(document.getElementById("countOverlay"), document.getElementById("countNum"), function () {
        audio.play("go");
        begin();
      }, function () { audio.play("beep"); });
    });
  });
  pauseBtn.addEventListener("click", pause);
  document.getElementById("resumeBtn").addEventListener("click", resume);
  document.getElementById("recenterBtn").addEventListener("click", function () { tilt.recenter(); });
  document.getElementById("restartBtn").addEventListener("click", showStart);
  document.getElementById("againBtn").addEventListener("click", showStart);
  window.addEventListener("pagehide", function () {
    if (running) recordScore(slug, mode, duration, view.score, undefined, extra());
  });
  window.addEventListener("keydown", function (e) {
    if (running && e.key.indexOf("Arrow") === 0) e.preventDefault();
    if (e.key === "Escape" && running) {
      e.preventDefault();
      if (paused) resume();
      else pause();
    }
  });
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
}
