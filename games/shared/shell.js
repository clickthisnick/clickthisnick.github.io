import { createTilt, applyStage } from "./tilt.js";
import { tuningFor } from "./tuning.js";
import { formatClock, clockParts, modeName } from "./modes.js";
import { bestKey, readBest, recordScore } from "./best.js";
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
export const TAP_PAUSE_IGNORE = "button, a, input, select, textarea, label, [role='button'], #startScreen, #countOverlay, #pauseSheet, #summaryScreen";

function showBest(el, slug, mode, duration, extra) {
  const best = readBest(bestKey(slug, mode, duration, extra));
  el.textContent = best == null ? "None yet" : String(best);
}

/**
 * Shared plank frame. The start screen has Play, Rotate, sound, and haptics.
 * During a round, tap the playfield to pause. Escape and P do the same.
 * HUD controls such as sound do not pause. End game opens the timer's summary.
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
    '<button type="button" id="soundBtn" class="sound-btn" aria-pressed="true" aria-label="Sound on"></button>' +
    '<button type="button" id="hapticBtn" class="haptic-btn" aria-pressed="true" aria-label="Haptics on"></button></div></div>' +
    '<div class="start-options"><p id="gameBlurb"></p><div id="optionChips"></div></div></div>' +
    '<div id="countOverlay" class="count-overlay" hidden><p id="countNum">3</p></div>' +
    '<div id="hud" hidden aria-hidden="true">' +
    '<p class="hud-stat">Score <span id="score">0</span></p>' +
    '<p class="hud-stat">Best <span id="best">None yet</span></p>' +
    '<p id="clock" class="clock-up"><span id="clockLabel">Elapsed</span> <span id="clockArrow">▲</span> <span id="clockTime">00:00</span></p>' +
    '<button type="button" id="hudSoundBtn" class="sound-btn" aria-pressed="true" aria-label="Sound on"></button></div>' +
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
    '<button type="button" id="recenterBtn">Recenter</button>' +
    '<button type="button" id="restartBtn">Restart</button>' +
    '<a class="sheet-link" href="/games/">Back to games</a></div></div></div>' +
    '<div id="summaryScreen" class="screen" hidden><div id="confetti" class="confetti" hidden aria-hidden="true"></div>' +
    '<div class="summary-card"><div class="summary-copy">' +
    '<h1 id="summaryTitle" tabindex="-1">Plank complete</h1>' +
    '<p id="summaryMode">Free Play</p><p id="newBest" hidden>You beat your best for this mode.</p>' +
    '<p id="finalClock" class="clock-up">Elapsed ▲ 00:00</p>' +
    '<p class="scoreBig">Score <span id="finalScore">0</span></p>' +
    '<p id="finalTime">Time 00:00</p><p id="finalBestLine">Best <span id="finalBest">None yet</span></p>' +
    '<p id="runStats" hidden></p></div>' +
    '<div class="summary-actions">' +
    '<button type="button" id="againBtn" class="primary">Play again</button>' +
    '<a class="back-link" href="/games/">Back</a></div></div></div>'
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
  const pauseSheet = document.getElementById("pauseSheet");
  const summaryScreen = document.getElementById("summaryScreen");
  let running = false;
  let paused = false;
  let suppressTapPause = false;
  let blockSheetClick = false;
  let elapsedMs = 0;
  let last = 0;
  let w = 1;
  let h = 1;
  let dpr = 1;

  const fx = createFx();
  const audio = createAudio();
  const haptics = createHaptics();
  const feedbackAt = { good: -1, bad: -1 };
  let streak = 0;
  let hitstop = 0;
  let scoreToken = 0;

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
    hud.setAttribute("aria-hidden", on ? "false" : "true");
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
    hitstop = 0;
    scoreToken += 1;
    audio.hum(0, 0);
    audio.pulse(0, 0);
    clearConfetti();
    const statsEl = document.getElementById("runStats");
    statsEl.textContent = "";
    statsEl.hidden = true;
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
    animateScore(document.getElementById("finalScore"), view.score);
    document.getElementById("finalTime").textContent = "Time " + formatClock(elapsedMs / 1000);
    document.getElementById("finalBest").textContent = result.best == null ? "None yet" : String(result.best);
    const statsEl = document.getElementById("runStats");
    const line = typeof opts.summary === "function" ? String(opts.summary() || "") : "";
    statsEl.textContent = line;
    statsEl.hidden = !line;
    const parts = clockParts(mode, elapsedMs / 1000, duration);
    paintClock(parts, document.getElementById("finalClock"));
    summaryScreen.hidden = false;
    audio.hum(0, 0);
    audio.pulse(0, 0);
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
    breakCombo();
    hitstop = 0;
    scoreToken += 1;
    clearConfetti();
    audio.hum(0, 0);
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
    hitstop = 0;
    audio.hum(0, 0);
    audio.pulse(0, 0);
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
      paintClock(parts, clockEl, clockLabel, clockArrow, clockTime);
      scoreEl.textContent = String(view.score);
      showBest(bestEl, slug, mode, duration, extra());
      if (parts.done && !frozen) {
        finish();
      } else {
        view.dt = frozen ? 0 : dt;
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
    } else {
      audio.hum(0, 0);
      audio.pulse(0, 0);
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
  const hudSoundBtn = document.getElementById("hudSoundBtn");
  bindAudioGesture(hudSoundBtn);
  function paintSoundButton(btn, on) {
    btn.innerHTML = on ? SOUND_ICONS.on : SOUND_ICONS.off;
    btn.setAttribute("aria-label", on ? "Sound on" : "Sound off");
    btn.setAttribute("title", on ? "Sound on" : "Sound off");
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  }
  function paintSound() {
    const on = audio.enabled();
    paintSoundButton(soundBtn, on);
    paintSoundButton(hudSoundBtn, on);
  }
  function toggleSound() {
    audio.setEnabled(!audio.enabled());
    audio.unlock();
    paintSound();
    audio.play("catch");
  }
  soundBtn.addEventListener("click", toggleSound);
  hudSoundBtn.addEventListener("click", toggleSound);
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
  document.getElementById("startBtn").addEventListener("click", function () {
    audio.unlock();
    suppressTapPause = true;
    const locked = writeGameSettings(slug, {});
    mode = locked.mode;
    duration = locked.duration;
    startScreen.hidden = true;
    engage(false).then(function () {
      audio.unlock();
      resize();
      runCountdown(document.getElementById("countOverlay"), document.getElementById("countNum"), function () {
        audio.play("go");
        tilt.recenter();
        begin();
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { suppressTapPause = false; });
        });
      }, function () { audio.play("beep"); });
    }, function () {
      suppressTapPause = false;
    });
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
  document.getElementById("againBtn").addEventListener("click", showStart);
  window.addEventListener("pagehide", function () {
    if (running) recordScore(slug, mode, duration, view.score, undefined, extra());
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
  requestAnimationFrame(frame);
}
