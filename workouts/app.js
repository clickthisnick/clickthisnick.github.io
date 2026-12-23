import { createFigurePlayer } from "./figure.js";
import { exerciseById } from "./exercises.js";
import { generateWorkout, hydrateExercise, swapExercise } from "./generator.js";

const SETTINGS_KEY = "workouts.settings";
const HISTORY_KEY = "workouts.history";
const RING = 2 * Math.PI * 52;

const els = {
  stage: document.getElementById("stage"),
  setup: document.getElementById("setupScreen"),
  preview: document.getElementById("previewScreen"),
  player: document.getElementById("playerScreen"),
  complete: document.getElementById("completeScreen"),
  previewList: document.getElementById("previewList"),
  previewSummary: document.getElementById("previewSummary"),
  figure: document.getElementById("figureCanvas"),
  nextCanvas: document.getElementById("nextCanvas"),
  phaseBadge: document.getElementById("phaseBadge"),
  roundBadge: document.getElementById("roundBadge"),
  ringWrap: document.getElementById("ringWrap"),
  ringFg: document.getElementById("ringFg"),
  timerText: document.getElementById("timerText"),
  exerciseName: document.getElementById("exerciseName"),
  exerciseCue: document.getElementById("exerciseCue"),
  exerciseBreath: document.getElementById("exerciseBreath"),
  upNext: document.getElementById("upNext"),
  nextName: document.getElementById("nextName"),
  hydrateNote: document.getElementById("hydrateNote"),
  pauseSheet: document.getElementById("pauseSheet"),
  settingsSheet: document.getElementById("settingsSheet"),
  pauseBtn: document.getElementById("pauseBtn"),
  setupStats: document.getElementById("setupStats"),
  copyStatus: document.getElementById("copyStatus"),
  phaseCue: document.getElementById("phaseCue"),
  musclePill: document.getElementById("musclePill"),
  muteBtn: document.getElementById("muteBtn")
};

const figure = createFigurePlayer(els.figure);
const nextFigure = createFigurePlayer(els.nextCanvas);

const state = {
  duration: 15,
  focus: "full",
  difficulty: "intermediate",
  quiet: false,
  voice: false,
  orientation: "auto",
  workout: null,
  screen: "setup",
  index: 0,
  mode: "ready",
  remaining: 0,
  total: 0,
  paused: false,
  startedAt: 0,
  endedAt: 0,
  completedMoves: 0,
  lastRun: null,
  tickId: 0,
  lastBeep: -1,
  muted: false
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (err) {
    return fallback;
  }
}

function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* private mode */ }
}

function loadSettings() {
  const saved = readJson(SETTINGS_KEY, {});
  if ([10, 15, 20, 30].includes(saved.duration)) state.duration = saved.duration;
  if (saved.focus) state.focus = saved.focus;
  if (saved.difficulty) state.difficulty = saved.difficulty;
  state.quiet = !!saved.quiet;
  state.voice = !!saved.voice;
  if (saved.orientation === "portrait" || saved.orientation === "landscape" || saved.orientation === "auto") {
    state.orientation = saved.orientation;
  }
}

function saveSettings() {
  writeJson(SETTINGS_KEY, {
    duration: state.duration,
    focus: state.focus,
    difficulty: state.difficulty,
    quiet: state.quiet,
    voice: state.voice,
    orientation: state.orientation
  });
}

function history() {
  const list = readJson(HISTORY_KEY, []);
  return Array.isArray(list) ? list : [];
}

function todayKey(date) {
  const d = date || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function streakFrom(list) {
  const days = new Set(list.map((item) => item.day));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(todayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(todayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function refreshSetupStats() {
  const list = history();
  els.setupStats.textContent = "Streak " + streakFrom(list) + " · " + list.length + " sessions";
}

function setPressed(selector, attr, value) {
  document.querySelectorAll(selector).forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.getAttribute(attr) === String(value) ? "true" : "false");
  });
}

function syncControls() {
  setPressed("[data-duration]", "data-duration", state.duration);
  setPressed("[data-focus]", "data-focus", state.focus);
  setPressed("[data-level]", "data-level", state.difficulty);
  setPressed("[data-orient]", "data-orient", state.orientation);
  setPressed("[data-orient-live]", "data-orient-live", state.orientation);
  document.getElementById("quietToggle").setAttribute("aria-pressed", state.quiet ? "true" : "false");
  document.getElementById("quietToggle").querySelector("span").textContent = state.quiet ? "On" : "Off";
  document.getElementById("voiceToggle").setAttribute("aria-pressed", state.voice ? "true" : "false");
  document.getElementById("voiceToggle").querySelector("span").textContent = state.voice ? "On" : "Off";
  document.getElementById("voiceToggleLive").setAttribute("aria-pressed", state.voice ? "true" : "false");
  document.getElementById("voiceToggleLive").querySelector("span").textContent = state.voice ? "On" : "Off";
}

function showScreen(name) {
  state.screen = name;
  els.setup.hidden = name !== "setup";
  els.preview.hidden = name !== "preview";
  els.player.hidden = name !== "player";
  els.complete.hidden = name !== "complete";
  els.stage.setAttribute("data-screen", name);
  if (name === "player") els.stage.scrollTop = 0;
}

function resolvedOrientation() {
  if (state.orientation === "portrait" || state.orientation === "landscape") return state.orientation;
  return window.innerWidth > window.innerHeight ? "landscape" : "portrait";
}

function viewportSize() {
  const vv = window.visualViewport;
  return {
    w: Math.round((vv && vv.width) || window.innerWidth),
    h: Math.round((vv && vv.height) || window.innerHeight)
  };
}

function applyOrientation() {
  const wanted = resolvedOrientation();
  const view = viewportSize();
  const vw = view.w;
  const vh = view.h;
  const viewportLandscape = vw > vh;
  let turn = 0;
  if (wanted === "landscape" && !viewportLandscape) turn = 90;
  if (wanted === "portrait" && viewportLandscape) turn = 90;
  const place = turn === 90
    ? { w: vh, h: vw, top: 0, left: vw, transform: "rotate(90deg)" }
    : { w: vw, h: vh, top: 0, left: 0, transform: "none" };
  els.stage.style.width = place.w + "px";
  els.stage.style.height = place.h + "px";
  els.stage.style.top = place.top + "px";
  els.stage.style.left = place.left + "px";
  els.stage.style.transform = place.transform;
  els.stage.setAttribute("data-orient", wanted);
  figure.resize();
  nextFigure.resize();
  lockOrientation(wanted);
}

async function lockOrientation(wanted) {
  const orient = screen.orientation;
  if (!orient || typeof orient.lock !== "function") return;
  try {
    if (state.orientation === "auto" && typeof orient.unlock === "function") orient.unlock();
    else await orient.lock(wanted);
  } catch (err) { /* iOS and some browsers deny lock */ }
}

let audioCtx = null;
function unlockAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === "suspended") audioCtx.resume();
}

function beep(freq, dur, type) {
  if (!audioCtx || state.muted) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || "sine";
  osc.frequency.value = freq;
  gain.gain.value = 0.0001;
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function speak(text) {
  if (!state.voice || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.rate = 1.02;
  window.speechSynthesis.speak(utter);
}

let wakeSentinel = null;
async function holdScreen() {
  if (!navigator.wakeLock || wakeSentinel) return;
  try {
    wakeSentinel = await navigator.wakeLock.request("screen");
    wakeSentinel.addEventListener("release", function () { wakeSentinel = null; });
  } catch (err) {
    wakeSentinel = null;
  }
}
async function freeScreen() {
  const lock = wakeSentinel;
  wakeSentinel = null;
  if (lock) {
    try { await lock.release(); } catch (err) { /* ignore */ }
  }
}

function formatClock(totalSeconds) {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ":" + String(r).padStart(2, "0");
}

function currentSlot() {
  return state.workout ? state.workout.exercises[state.index] : null;
}

function paintRing() {
  const pct = state.total > 0 ? state.remaining / state.total : 0;
  els.ringFg.style.strokeDasharray = String(RING);
  els.ringFg.style.strokeDashoffset = String(RING * (1 - pct));
  els.timerText.textContent = String(Math.max(0, Math.ceil(state.remaining)));
  els.ringWrap.classList.toggle("rest", state.mode === "rest");
}

function showExerciseVisual(slot, mode) {
  const info = hydrateExercise(slot);
  els.exerciseName.textContent = mode === "ready" ? "Get Ready" : info.name;
  els.exerciseCue.textContent = info.cue || "";
  els.exerciseBreath.textContent = info.breath || "";
  els.phaseBadge.textContent = mode === "ready" ? "Get Ready" : mode === "rest" ? "Rest" : (slot.phase === "warmup" ? "Warm-Up" : slot.phase === "cooldown" ? "Cooldown" : "Work");
  els.phaseBadge.className = "badge " + (mode === "rest" ? "rest" : mode === "ready" ? "ready" : "work");
  els.roundBadge.textContent = (state.index + 1) + " / " + state.workout.exercises.length;
  figure.show(info.anim, info.muscles, info.period);
  els.musclePill.textContent = (info.muscles && info.muscles[0] ? info.muscles[0] : info.group || "Full body");
  if (mode === "rest" || state.paused) figure.pause();
  else figure.play();

  const next = state.workout.exercises[state.index + (mode === "rest" ? 1 : 1)];
  const upcoming = mode === "rest" ? state.workout.exercises[state.index + 1] : next;
  if (mode === "rest" && upcoming) {
    const nextInfo = hydrateExercise(upcoming);
    els.upNext.hidden = false;
    els.nextName.textContent = nextInfo.name;
    nextFigure.show(nextInfo.anim, nextInfo.muscles, nextInfo.period);
    nextFigure.play();
    const roundBreak = slot.phase === "main" && upcoming.phase === "main" && (state.index + 1) % 4 === 0;
    els.hydrateNote.hidden = !roundBreak;
  } else {
    const upcomingWork = state.workout.exercises[state.index + 1];
    if (upcomingWork) {
      const nextInfo = hydrateExercise(upcomingWork);
      els.upNext.hidden = false;
      els.nextName.textContent = nextInfo.name;
      nextFigure.show(nextInfo.anim, nextInfo.muscles, nextInfo.period);
      nextFigure.play();
      els.hydrateNote.hidden = true;
    } else {
      els.upNext.hidden = true;
      nextFigure.pause();
    }
  }
}

function enterMode(mode, seconds) {
  state.mode = mode;
  state.remaining = seconds;
  state.total = seconds;
  state.lastBeep = -1;
  const slot = currentSlot();
  if (!slot) return finishWorkout(true);
  showExerciseVisual(slot, mode);
  paintRing();
  if (mode === "ready") speak("Get ready. " + hydrateExercise(slot).name);
  if (mode === "work") speak(hydrateExercise(slot).name);
  if (mode === "rest") speak("Rest");
}

function startTicker() {
  stopTicker();
  let last = performance.now();
  function tick(now) {
    state.tickId = requestAnimationFrame(tick);
    if (state.paused || state.screen !== "player") {
      last = now;
      return;
    }
    const dt = (now - last) / 1000;
    last = now;
    state.remaining -= dt;
    const whole = Math.ceil(state.remaining);
    if (whole <= 3 && whole >= 1 && whole !== state.lastBeep) {
      state.lastBeep = whole;
      beep(whole === 1 ? 880 : 660, 0.12, "square");
    }
    if (state.remaining <= 0) advance();
    else paintRing();
  }
  state.tickId = requestAnimationFrame(tick);
}

function stopTicker() {
  if (state.tickId) cancelAnimationFrame(state.tickId);
  state.tickId = 0;
}

function advance() {
  const slot = currentSlot();
  if (!slot) return finishWorkout(true);
  if (state.mode === "ready") {
    beep(740, 0.18, "triangle");
    enterMode("work", slot.work);
    return;
  }
  if (state.mode === "work") {
    state.completedMoves += 1;
    if (state.index >= state.workout.exercises.length - 1) return finishWorkout(true);
    if (slot.rest > 0) {
      enterMode("rest", slot.rest);
      return;
    }
  }
  state.index += 1;
  const next = currentSlot();
  if (!next) return finishWorkout(true);
  beep(520, 0.16, "triangle");
  enterMode("work", next.work);
}

function startWorkout() {
  unlockAudio();
  state.index = 0;
  state.completedMoves = 0;
  state.startedAt = Date.now();
  state.endedAt = 0;
  state.paused = false;
  els.pauseBtn.textContent = "Pause";
  showScreen("player");
  holdScreen();
  enterMode("ready", state.workout.ready || 6);
  startTicker();
}

function pauseWorkout() {
  state.paused = true;
  figure.pause();
  nextFigure.pause();
  els.pauseSheet.hidden = false;
  els.pauseBtn.textContent = "Resume";
}

function resumeWorkout() {
  state.paused = false;
  els.pauseSheet.hidden = true;
  els.pauseBtn.textContent = "Pause";
  figure.play();
  if (!els.upNext.hidden) nextFigure.play();
}

function finishWorkout(save) {
  stopTicker();
  figure.pause();
  nextFigure.pause();
  freeScreen();
  state.endedAt = Date.now();
  const elapsed = Math.max(1, Math.round((state.endedAt - state.startedAt) / 1000));
  const run = {
    day: todayKey(new Date(state.startedAt)),
    start: state.startedAt,
    end: state.endedAt,
    seconds: elapsed,
    moves: state.completedMoves,
    focus: state.focus,
    duration: state.duration
  };
  state.lastRun = run;
  if (save) {
    const list = history();
    list.push(run);
    writeJson(HISTORY_KEY, list);
  }
  const list = history();
  document.getElementById("sumTime").textContent = formatClock(elapsed);
  document.getElementById("sumMoves").textContent = String(state.completedMoves);
  document.getElementById("sumStreak").textContent = String(streakFrom(list));
  document.getElementById("sumHistory").textContent = String(list.length);
  els.copyStatus.textContent = "";
  showScreen("complete");
  document.getElementById("completeTitle").focus({ preventScroll: true });
  speak("Workout complete. Remember to drink water.");
  beep(523, 0.18);
  setTimeout(function () { beep(659, 0.18); }, 160);
  setTimeout(function () { beep(784, 0.28); }, 320);
}

function renderPreview() {
  const workout = state.workout;
  els.previewSummary.textContent = workout.duration + " min · " + workout.focus + " · " + workout.difficulty + (workout.quiet ? " · quiet" : "") + " · " + workout.exercises.length + " moves";
  els.previewList.innerHTML = "";
  workout.exercises.forEach(function (slot, index) {
    const li = document.createElement("li");
    const info = document.createElement("div");
    info.innerHTML = '<span class="phase-tag">' + slot.phase + "</span><strong>" + slot.name + '</strong><div class="meta">' + slot.work + "s work · " + slot.rest + "s rest · " + slot.group + "</div>";
    const swap = document.createElement("button");
    swap.type = "button";
    swap.textContent = "Swap";
    swap.addEventListener("click", function () {
      state.workout = swapExercise(state.workout, index, { nonce: Date.now() });
      renderPreview();
    });
    li.appendChild(info);
    li.appendChild(swap);
    els.previewList.appendChild(li);
  });
}

function buildWorkout(seed) {
  state.workout = generateWorkout({
    duration: state.duration,
    focus: state.focus,
    difficulty: state.difficulty,
    quiet: state.quiet,
    seed: seed
  });
  renderPreview();
  showScreen("preview");
}

function whoopText(run) {
  const start = new Date(run.start);
  const end = new Date(run.end);
  const day = start.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const startTime = start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const endTime = end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return "WHOOP Workout\nDay: " + day + "\nStart: " + startTime + "\nEnd: " + endTime + "\nDuration: " + formatClock(run.seconds);
}

function bind() {
  document.querySelectorAll("[data-duration]").forEach((btn) => {
    btn.addEventListener("click", function () {
      state.duration = Number(btn.getAttribute("data-duration"));
      saveSettings();
      syncControls();
    });
  });
  document.querySelectorAll("[data-focus]").forEach((btn) => {
    btn.addEventListener("click", function () {
      state.focus = btn.getAttribute("data-focus");
      saveSettings();
      syncControls();
    });
  });
  document.querySelectorAll("[data-level]").forEach((btn) => {
    btn.addEventListener("click", function () {
      state.difficulty = btn.getAttribute("data-level");
      saveSettings();
      syncControls();
    });
  });
  function setOrient(value) {
    state.orientation = value;
    saveSettings();
    syncControls();
    applyOrientation();
  }
  document.querySelectorAll("[data-orient]").forEach((btn) => {
    btn.addEventListener("click", function () { setOrient(btn.getAttribute("data-orient")); });
  });
  document.querySelectorAll("[data-orient-live]").forEach((btn) => {
    btn.addEventListener("click", function () { setOrient(btn.getAttribute("data-orient-live")); });
  });
  document.getElementById("quietToggle").addEventListener("click", function () {
    state.quiet = !state.quiet;
    saveSettings();
    syncControls();
  });
  function toggleVoice() {
    state.voice = !state.voice;
    saveSettings();
    syncControls();
  }
  document.getElementById("voiceToggle").addEventListener("click", toggleVoice);
  document.getElementById("voiceToggleLive").addEventListener("click", toggleVoice);

  document.getElementById("generateBtn").addEventListener("click", function () {
    unlockAudio();
    buildWorkout(Date.now());
  });
  document.getElementById("regenBtn").addEventListener("click", function () { buildWorkout(Date.now()); });
  document.getElementById("backSetupBtn").addEventListener("click", function () { showScreen("setup"); refreshSetupStats(); });
  document.getElementById("startBtn").addEventListener("click", startWorkout);
  document.getElementById("pauseBtn").addEventListener("click", function () {
    if (state.paused) resumeWorkout();
    else pauseWorkout();
  });
  document.getElementById("resumeBtn").addEventListener("click", resumeWorkout);
  document.getElementById("playerSettingsBtn").addEventListener("click", function () { els.settingsSheet.hidden = false; });
  els.muteBtn.addEventListener("click", function () {
    state.muted = !state.muted;
    els.muteBtn.setAttribute("aria-pressed", state.muted ? "true" : "false");
    els.muteBtn.textContent = state.muted ? "Unmute" : "Mute";
  });
  document.getElementById("pauseSettingsBtn").addEventListener("click", function () { els.settingsSheet.hidden = false; });
  document.getElementById("closeSettingsBtn").addEventListener("click", function () { els.settingsSheet.hidden = true; });
  document.getElementById("endBtn").addEventListener("click", function () {
    els.pauseSheet.hidden = true;
    finishWorkout(true);
  });
  document.getElementById("skipBtn").addEventListener("click", function () {
    if (state.mode === "ready") {
      enterMode("work", currentSlot().work);
      return;
    }
    if (state.mode === "work") state.completedMoves += 1;
    if (state.mode === "rest") {
      state.index += 1;
      const next = currentSlot();
      if (!next) return finishWorkout(true);
      enterMode("work", next.work);
      return;
    }
    const slot = currentSlot();
    if (!slot || state.index >= state.workout.exercises.length - 1) return finishWorkout(true);
    if (slot.rest > 0) enterMode("rest", slot.rest);
    else {
      state.index += 1;
      const next = currentSlot();
      if (!next) return finishWorkout(true);
      enterMode("work", next.work);
    }
  });
  document.getElementById("prevBtn").addEventListener("click", function () {
    state.index = Math.max(0, state.index - 1);
    const slot = currentSlot();
    enterMode("work", slot.work);
  });
  document.getElementById("minusBtn").addEventListener("click", function () {
    state.remaining = Math.max(1, state.remaining - 15);
    state.total = Math.max(state.total, state.remaining);
    paintRing();
  });
  document.getElementById("plusBtn").addEventListener("click", function () {
    state.remaining += 15;
    state.total += 15;
    paintRing();
  });
  document.getElementById("copyWhoopBtn").addEventListener("click", async function () {
    if (!state.lastRun) return;
    const text = whoopText(state.lastRun);
    try {
      await navigator.clipboard.writeText(text);
      els.copyStatus.textContent = "WHOOP log copied.";
    } catch (err) {
      els.copyStatus.textContent = text;
    }
  });
  document.getElementById("againBtn").addEventListener("click", function () {
    showScreen("setup");
    refreshSetupStats();
  });
  document.getElementById("discardBtn").addEventListener("click", function () {
    const list = history();
    if (state.lastRun && list.length && list[list.length - 1].start === state.lastRun.start) {
      list.pop();
      writeJson(HISTORY_KEY, list);
    }
    state.lastRun = null;
    showScreen("setup");
    refreshSetupStats();
  });
  document.getElementById("resetStatsBtn").addEventListener("click", function () {
    writeJson(HISTORY_KEY, []);
    refreshSetupStats();
    document.getElementById("sumStreak").textContent = "0";
    document.getElementById("sumHistory").textContent = "0";
  });

  window.addEventListener("resize", applyOrientation);
  window.addEventListener("orientationchange", applyOrientation);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", applyOrientation);
    window.visualViewport.addEventListener("scroll", applyOrientation);
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && state.screen === "player") holdScreen();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" || event.key === "p" || event.key === "P") {
      if (state.screen === "player") {
        if (state.paused) resumeWorkout();
        else pauseWorkout();
      }
    }
  });
}

function applyQuery() {
  const params = new URLSearchParams(location.search);
  if (params.get("orientation")) {
    const value = params.get("orientation");
    if (value === "portrait" || value === "landscape" || value === "auto") state.orientation = value;
  }
  const demo = params.get("demo");
  if (demo === "push-up" || demo === "squat" || demo === "lunge") {
    const demoId = demo === "squat" ? "squat" : demo === "lunge" ? "reverse-lunge" : "push-up";
    const demoName = demo === "squat" ? "Bodyweight Squat" : demo === "lunge" ? "Reverse Lunge" : "Push-Up";
    const demoGroup = demo === "push-up" ? "push" : "lower";
    state.workout = generateWorkout({ duration: 10, focus: demo === "push-up" ? "upper" : "lower", difficulty: "intermediate", quiet: true, seed: 7 });
    state.workout.exercises.splice(1, 0, { id: demoId, name: demoName, phase: "main", group: demoGroup, work: 40, rest: 15 });
    const index = state.workout.exercises.findIndex((item) => item.id === demoId);
    showScreen("player");
    state.index = Math.max(0, index);
    state.startedAt = Date.now();
    enterMode("work", 40);
    figure.seek(0.46);
    figure.play();
    startTicker();
    state.paused = true;
    figure.play();
  }
  if (params.get("screen") === "complete") {
    state.startedAt = Date.now() - 12 * 60 * 1000;
    state.completedMoves = 14;
    finishWorkout(false);
  }
}

loadSettings();
syncControls();
refreshSetupStats();
bind();
applyOrientation();
figure.onFrame(function (frame) {
  if (els.phaseCue) els.phaseCue.textContent = frame.cue;
});
figure.show("stand", ["core"], 1800);
figure.play();
applyQuery();
if (!new URLSearchParams(location.search).get("demo") && !new URLSearchParams(location.search).get("screen")) {
  showScreen("setup");
}

window.__workouts = { state, generateWorkout, exerciseById };
