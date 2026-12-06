import { createTilt, applyStage } from "./tilt.js";
import { formatClock, clockParts, modeName } from "./modes.js";
import { bestKey, readBest, recordScore } from "./best.js";
import { readPlaySettings, settingsSummary, fillSettings } from "./menu.js";

function showBest(el, slug, mode, duration, extra) {
  const best = readBest(bestKey(slug, mode, duration, extra));
  el.textContent = best == null ? "None yet" : String(best);
}

/**
 * Shared plank-game frame. Play starts with the saved settings.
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
  function extra() {
    return typeof opts.bestExtra === "function" ? opts.bestExtra() : "";
  }
  stage.insertAdjacentHTML("beforeend",
    '<div id="hud" hidden aria-hidden="true">' +
    '<p class="hud-stat">Score <span id="score">0</span></p>' +
    '<p class="hud-stat">Best <span id="best">None yet</span></p>' +
    '<p id="clock" class="clock-up"><span id="clockLabel">Elapsed</span> <span id="clockArrow">▲</span> <span id="clockTime">00:00</span></p></div>' +
    '<button type="button" id="pauseBtn" class="pause-btn" hidden>Pause</button>' +
    '<div id="pauseSheet" class="sheet" hidden>' +
    '<p id="pauseSummary" class="settings-summary"></p>' +
    '<button type="button" id="resumeBtn">Resume</button>' +
    '<button type="button" id="recenterBtn">Recenter</button>' +
    '<button type="button" id="restartBtn">Restart</button>' +
    '<button type="button" id="openSettings">Settings</button>' +
    '<a class="sheet-link" id="backToGames" href="/games/">Back to games</a></div>' +
    '<div id="settingsSheet" class="sheet" hidden>' +
    '<h2>Settings</h2><p id="settingsSummary" class="settings-summary"></p>' +
    '<div id="settingsBody"></div>' +
    '<button type="button" id="settingsClose">Done</button></div>' +
    '<div id="summaryScreen" class="screen" hidden><h1 id="summaryTitle" tabindex="-1">Plank complete</h1>' +
    '<p id="summaryMode">Free Play</p><p id="newBest" hidden>You beat your best for this mode.</p>' +
    '<p id="finalClock" class="clock-up">Elapsed ▲ 00:00</p>' +
    '<p class="scoreBig">Score <span id="finalScore">0</span></p>' +
    '<p id="finalTime">Time 00:00</p><p>Best <span id="finalBest">None yet</span></p>' +
    '<button type="button" id="againBtn" class="primary">Play again</button>' +
    '<a class="back-link" href="/games/">All games</a></div>'
  );

  const saved = readPlaySettings();
  let mode = saved.mode;
  let duration = saved.duration;
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const clockEl = document.getElementById("clock");
  const clockLabel = document.getElementById("clockLabel");
  const clockArrow = document.getElementById("clockArrow");
  const clockTime = document.getElementById("clockTime");
  const hud = document.getElementById("hud");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseSheet = document.getElementById("pauseSheet");
  const settingsSheet = document.getElementById("settingsSheet");
  const summaryScreen = document.getElementById("summaryScreen");
  let running = false;
  let paused = false;
  let elapsedMs = 0;
  let last = 0;
  let w = 1;
  let h = 1;
  let dpr = 1;

  const view = {
    ctx: ctx,
    w: 1,
    h: 1,
    safe: 88,
    dt: 0,
    stick: { x: 0, y: 0 },
    score: 0,
    add: function (n) { view.score += n; },
    set: function (n) { view.score = n; }
  };

  const tilt = createTilt();
  tilt.attachKeyboard();
  tilt.attachPointer(canvas);

  function paintSummary() {
    const line = settingsSummary(readPlaySettings(), extra());
    document.getElementById("pauseSummary").textContent = line;
    document.getElementById("settingsSummary").textContent = line;
  }

  fillSettings(document.getElementById("settingsBody"), {
    tilt: tilt,
    speeds: opts.speeds || [],
    onLayout: function () { resize(); },
    onChange: function (next) {
      mode = next.mode;
      duration = next.duration;
      paintSummary();
    }
  });
  if (typeof opts.decorate === "function") opts.decorate(document.getElementById("extraSettings"));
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

  function setPlay(on) {
    running = on;
    hud.hidden = !on;
    pauseBtn.hidden = !on;
    hud.setAttribute("aria-hidden", on ? "false" : "true");
  }

  function finish() {
    if (!running) return;
    running = false;
    paused = false;
    pauseSheet.hidden = true;
    settingsSheet.hidden = true;
    setPlay(false);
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
    title.focus();
  }

  function begin() {
    view.score = 0;
    elapsedMs = 0;
    last = 0;
    paused = false;
    pauseSheet.hidden = true;
    settingsSheet.hidden = true;
    summaryScreen.hidden = true;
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
    settingsSheet.hidden = true;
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
        ctx.fillStyle = "#0a0a1a";
        ctx.fillRect(0, 0, w, h);
        opts.game.step(view);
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

  pauseBtn.addEventListener("click", pause);
  document.getElementById("resumeBtn").addEventListener("click", resume);
  document.getElementById("recenterBtn").addEventListener("click", function () { tilt.recenter(); });
  document.getElementById("restartBtn").addEventListener("click", function () {
    engage(true).then(begin);
  });
  document.getElementById("openSettings").addEventListener("click", function () {
    paintSummary();
    settingsSheet.hidden = false;
    pauseSheet.hidden = true;
  });
  document.getElementById("settingsClose").addEventListener("click", function () {
    settingsSheet.hidden = true;
    if (paused) pauseSheet.hidden = false;
  });
  document.getElementById("backToGames").addEventListener("click", function (e) {
    if (running) recordScore(slug, mode, duration, view.score, undefined, extra());
    e.preventDefault();
    window.location.href = "/games/";
  });
  document.getElementById("againBtn").addEventListener("click", function () {
    engage(true).then(begin);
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
  stage.addEventListener("pointerdown", function () { engage(false); });
  resize();
  requestAnimationFrame(frame);
  engage(true).then(function () {
    resize();
    begin();
  });
}
