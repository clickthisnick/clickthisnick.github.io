import { LAYOUT_KEY, normalizeLayout, nextRotation } from "./tilt.js";
import { faceSteerAllowed, readInputMode, writeInputMode } from "./face.js";

const DURATIONS = [60, 120, 180, 300];
const MIN_DURATION = 5;
const MAX_DURATION = 600;
const LEGACY_MODE = "games.settings.mode";
const LEGACY_DURATION = "games.settings.duration";
const LEGACY_SOUND = "games.settings.sound";
export const CONSOLE_KEY = "games.settings.console";
export const CONSOLE_SEEN_KEY = "games.settings.consoleAt";
export const CONSOLE_WINDOW_MS = 2 * 60 * 60 * 1000;

export { nextRotation };

export const ROTATE_ICON = '<svg viewBox="0 0 24 24" width="40" height="40" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 1 1-2.6-6.3M21 3v6h-6"/></svg>';

export function settingsKey(slug) {
  return "games." + slug + ".settings";
}

export function gameProfile(slug) {
  if (slug === "trace") {
    return {
      speed: {
        label: "Path speed",
        fallback: "slow",
        legacyKey: "games.trace.speed",
        choices: [["slow", "Slow"], ["medium", "Medium"], ["fast", "Fast"]]
      }
    };
  }
  if (slug === "beat-lean") {
    return {
      speed: {
        label: "Beat speed",
        fallback: "slow",
        legacyKey: "games.beat-lean.speed",
        choices: [["slow", "Slow"], ["medium", "Medium"], ["fast", "Fast"]]
      }
    };
  }
  if (slug === "marble-maze") {
    return {
      board: {
        label: "Maze",
        fallback: "random",
        choices: [["random", "Random"], ["daily", "Daily"]]
      }
    };
  }
  return {};
}

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) { /* private mode */ }
  return null;
}

function get(storage, key) {
  const store = storeOf(storage);
  if (!store) return null;
  try { return store.getItem(key); } catch (err) { return null; }
}

function setItem(storage, key, value) {
  const store = storeOf(storage);
  if (!store) return;
  try { store.setItem(key, String(value)); } catch (err) { /* storage blocked */ }
}

function choiceOf(group, value) {
  if (!group) return "";
  for (let i = 0; i < group.choices.length; i++) {
    if (group.choices[i][0] === value) return value;
  }
  return group.fallback;
}

export function clampDuration(value, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback == null ? 60 : fallback;
  return Math.max(MIN_DURATION, Math.min(MAX_DURATION, n));
}

/** True while the last game opened is under two hours old. A missing, corrupt, or future time is not. */
export function consoleRotationLive(storage, now) {
  const raw = get(storage, CONSOLE_SEEN_KEY);
  if (raw === null || raw === "") return false;
  const seen = Number(raw);
  const clock = now == null ? Date.now() : Number(now);
  if (!Number.isFinite(seen) || !Number.isFinite(clock)) return false;
  return seen > 0 && seen <= clock && clock - seen < CONSOLE_WINDOW_MS;
}

/** The games list stays portrait until a game is opened, then follows the last rotation for two hours. */
export function readConsoleRotation(storage, now) {
  if (!consoleRotationLive(storage, now)) return 0;
  return normalizeLayout(get(storage, CONSOLE_KEY));
}

/** Call when a game opens. Starts, or restarts, the two hour window for the rotated games list. */
export function markGameOpened(storage, now) {
  const clock = now == null ? Date.now() : Number(now);
  if (!Number.isFinite(clock)) return;
  setItem(storage, CONSOLE_SEEN_KEY, Math.round(clock));
}

export function writeConsoleRotation(turn, storage) {
  const next = normalizeLayout(turn);
  setItem(storage, CONSOLE_KEY, next);
  return next;
}

export function runCountdown(overlay, label, done, onStep) {
  const steps = ["3", "2", "1"];
  let i = 0;
  overlay.hidden = false;
  function tick() {
    if (i >= steps.length) {
      overlay.hidden = true;
      done();
      return;
    }
    label.textContent = steps[i];
    if (typeof onStep === "function") onStep(steps[i]);
    i += 1;
    setTimeout(tick, 700);
  }
  tick();
}

function legacyDefaults(storage, profile) {
  const mode = get(storage, LEGACY_MODE) === "timed" ? "timed" : "free";
  const duration = clampDuration(get(storage, LEGACY_DURATION), 60);
  const rotation = normalizeLayout(get(storage, LAYOUT_KEY));
  const sound = get(storage, LEGACY_SOUND) === "off" ? "off" : "on";
  const settings = { mode: mode, duration: duration, rotation: rotation, sound: sound, inputMode: readInputMode(storage) };
  if (profile.speed) settings.speed = choiceOf(profile.speed, get(storage, profile.speed.legacyKey));
  if (profile.board) settings.board = choiceOf(profile.board, null);
  return settings;
}

/** Per-game settings. A game with no saved record inherits the old global mode and layout. */
export function readGameSettings(slug, storage, profile) {
  const options = profile || gameProfile(slug);
  const fallback = legacyDefaults(storage, options);
  const raw = get(storage, settingsKey(slug));
  if (!raw) return fallback;
  let saved = null;
  try { saved = JSON.parse(raw); } catch (err) { saved = null; }
  if (!saved || typeof saved !== "object") return fallback;
  const rotation = saved.rotation != null ? saved.rotation : saved.layout;
  const settings = {
    mode: saved.mode === "timed" ? "timed" : saved.mode === "free" ? "free" : fallback.mode,
    duration: clampDuration(saved.duration, fallback.duration),
    rotation: rotation != null ? normalizeLayout(rotation) : fallback.rotation,
    sound: saved.sound === "off" ? "off" : saved.sound === "on" ? "on" : fallback.sound,
    inputMode: readInputMode(storage)
  };
  if (options.speed) settings.speed = choiceOf(options.speed, saved.speed || fallback.speed);
  if (options.board) settings.board = choiceOf(options.board, saved.board || fallback.board);
  return settings;
}

export function writeGameSettings(slug, patch, storage, profile) {
  const options = profile || gameProfile(slug);
  const next = Object.assign(readGameSettings(slug, storage, options), patch || {});
  next.rotation = normalizeLayout(next.rotation);
  next.duration = clampDuration(next.duration, 60);
  setItem(storage, settingsKey(slug), JSON.stringify(next));
  writeConsoleRotation(next.rotation, storage);
  return next;
}

/** One shared mute choice for every game, stored at games.settings.sound ("off" or "on"). */
export function soundOn(slug, storage) {
  return get(storage, LEGACY_SOUND) !== "off";
}

function choiceLabel(group, value) {
  if (!group) return "";
  for (let i = 0; i < group.choices.length; i++) {
    if (group.choices[i][0] === value) return group.choices[i][1];
  }
  return "";
}

function speedLabel(profile, settings) {
  if (!profile || !profile.speed) return "";
  return choiceLabel(profile.speed, settings.speed);
}

/** "Timed 60s · Rotated 90°" */
export function settingsSummary(settings, profile) {
  const s = settings || { mode: "free", duration: 60, rotation: 0, sound: "on" };
  const options = profile || {};
  const turn = normalizeLayout(s.rotation);
  const parts = [s.mode === "timed" ? "Timed " + s.duration + "s" : "Free Play"];
  parts.push(turn === 0 ? "Portrait" : "Rotated " + turn + "°");
  const speed = speedLabel(options, s);
  if (speed) parts.push(speed);
  const board = options.board ? choiceLabel(options.board, s.board) : "";
  if (board) parts.push(board);
  if (options.sound && s.sound === "off") parts.push("Sound off");
  if (s.inputMode === "face") parts.push("Face");
  return parts.join(" · ");
}

function choiceButton(label, pressed) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.setAttribute("aria-pressed", pressed ? "true" : "false");
  return btn;
}

/** Large one-tap chips for this game. No separate settings sheet. */
export function renderOptions(container, hooks) {
  const opts = hooks || {};
  const slug = opts.slug;
  const storage = opts.storage;
  const profile = gameProfile(slug);
  container.textContent = "";

  function current() {
    return readGameSettings(slug, storage, profile);
  }
  function save(patch) {
    const next = writeGameSettings(slug, patch, storage, profile);
    paint();
    if (typeof opts.onChange === "function") opts.onChange(next);
    return next;
  }

  const modeRow = document.createElement("div");
  modeRow.className = "choices";
  modeRow.setAttribute("role", "group");
  modeRow.setAttribute("aria-label", "Mode");
  const freeBtn = choiceButton("Free Play", false);
  freeBtn.id = "modeFree";
  const timedBtn = choiceButton("Timed", false);
  timedBtn.id = "modeTimed";
  modeRow.appendChild(freeBtn);
  modeRow.appendChild(timedBtn);
  freeBtn.addEventListener("click", function () { save({ mode: "free" }); });
  timedBtn.addEventListener("click", function () { save({ mode: "timed" }); });

  const durationRow = document.createElement("div");
  durationRow.id = "durationRow";
  const chipRow = document.createElement("div");
  chipRow.className = "choices";
  chipRow.setAttribute("role", "group");
  chipRow.setAttribute("aria-label", "Quick durations");
  const minuteLabels = ["1 min", "2 min", "3 min", "5 min"];
  const durationButtons = [];
  for (let i = 0; i < DURATIONS.length; i++) {
    const seconds = DURATIONS[i];
    const btn = choiceButton(minuteLabels[i], false);
    btn.setAttribute("data-seconds", String(seconds));
    btn.addEventListener("click", function () { save({ duration: seconds }); });
    chipRow.appendChild(btn);
    durationButtons.push(btn);
  }
  const stepper = document.createElement("div");
  stepper.className = "stepper";
  stepper.setAttribute("role", "group");
  stepper.setAttribute("aria-label", "Duration in seconds");
  const minus = choiceButton("−", false);
  minus.id = "durMinus";
  minus.setAttribute("aria-label", "Decrease 10 seconds");
  const valueBtn = choiceButton("60", false);
  valueBtn.id = "durValue";
  valueBtn.setAttribute("aria-label", "Type a duration in seconds");
  const plus = choiceButton("+", false);
  plus.id = "durPlus";
  plus.setAttribute("aria-label", "Increase 10 seconds");
  const input = document.createElement("input");
  input.id = "durInput";
  input.type = "text";
  input.inputMode = "numeric";
  input.setAttribute("aria-label", "Duration in seconds");
  input.hidden = true;
  stepper.appendChild(minus);
  stepper.appendChild(valueBtn);
  stepper.appendChild(input);
  stepper.appendChild(plus);
  durationRow.appendChild(chipRow);
  durationRow.appendChild(stepper);
  minus.addEventListener("click", function () { save({ duration: current().duration - 10 }); });
  plus.addEventListener("click", function () { save({ duration: current().duration + 10 }); });
  function commitInput() {
    save({ duration: input.value });
    input.hidden = true;
    valueBtn.hidden = false;
  }
  valueBtn.addEventListener("click", function () {
    input.value = String(current().duration);
    valueBtn.hidden = true;
    input.hidden = false;
    input.focus();
    input.select();
  });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); input.blur(); }
  });
  input.addEventListener("blur", commitInput);

  const inputRow = document.createElement("div");
  inputRow.className = "choices";
  inputRow.setAttribute("role", "group");
  inputRow.setAttribute("aria-label", "Input");
  const allowFace = faceSteerAllowed(slug);
  const boardBtn = choiceButton("Board", true);
  boardBtn.id = "inputBoard";
  const faceBtn = choiceButton("Face", false);
  faceBtn.id = "inputFace";
  inputRow.appendChild(boardBtn);
  if (allowFace) inputRow.appendChild(faceBtn);
  function paintInput() {
    const face = allowFace && readInputMode(storage) === "face";
    boardBtn.setAttribute("aria-pressed", face ? "false" : "true");
    faceBtn.setAttribute("aria-pressed", face ? "true" : "false");
  }
  boardBtn.addEventListener("click", function () {
    writeInputMode("board", storage);
    paintInput();
    if (typeof opts.onInputMode === "function") opts.onInputMode("board");
  });
  faceBtn.addEventListener("click", function () {
    writeInputMode("face", storage);
    paintInput();
    if (typeof opts.onInputMode === "function") opts.onInputMode("face");
  });

  container.appendChild(modeRow);
  container.appendChild(durationRow);
  container.appendChild(inputRow);

  let soundButtons = null;
  if (profile.sound) {
    const soundNote = document.createElement("p");
    soundNote.textContent = "Sound";
    const soundRow = document.createElement("div");
    soundRow.className = "choices";
    soundRow.setAttribute("role", "group");
    soundRow.setAttribute("aria-label", "Sound");
    const onBtn = choiceButton("Sound on", true);
    const offBtn = choiceButton("Sound off", false);
    onBtn.addEventListener("click", function () { save({ sound: "on" }); });
    offBtn.addEventListener("click", function () { save({ sound: "off" }); });
    soundRow.appendChild(onBtn);
    soundRow.appendChild(offBtn);
    container.appendChild(soundNote);
    container.appendChild(soundRow);
    soundButtons = [onBtn, offBtn];
  }

  let boardButtons = null;
  if (profile.board) {
    const note = document.createElement("p");
    note.textContent = profile.board.label;
    const row = document.createElement("div");
    row.className = "choices";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", profile.board.label);
    boardButtons = [];
    for (let i = 0; i < profile.board.choices.length; i++) {
      const id = profile.board.choices[i][0];
      const btn = choiceButton(profile.board.choices[i][1], false);
      btn.setAttribute("data-board", id);
      btn.addEventListener("click", function () {
        const patch = {};
        patch.board = id;
        save(patch);
      });
      row.appendChild(btn);
      boardButtons.push(btn);
    }
    container.appendChild(note);
    container.appendChild(row);
  }

  let speedButtons = null;
  if (profile.speed) {
    const note = document.createElement("p");
    note.textContent = profile.speed.label;
    const row = document.createElement("div");
    row.className = "choices";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", profile.speed.label);
    speedButtons = [];
    for (let i = 0; i < profile.speed.choices.length; i++) {
      const id = profile.speed.choices[i][0];
      const btn = choiceButton(profile.speed.choices[i][1], false);
      btn.type = "button";
      btn.setAttribute("data-speed", id);
      btn.addEventListener("click", function () { save({ speed: id }); });
      row.appendChild(btn);
      speedButtons.push(btn);
    }
    container.appendChild(note);
    container.appendChild(row);
  }

  function paint() {
    const s = current();
    freeBtn.setAttribute("aria-pressed", s.mode === "free" ? "true" : "false");
    timedBtn.setAttribute("aria-pressed", s.mode === "timed" ? "true" : "false");
    durationRow.hidden = s.mode !== "timed";
    valueBtn.textContent = String(s.duration);
    for (let i = 0; i < durationButtons.length; i++) {
      const seconds = Number(durationButtons[i].getAttribute("data-seconds"));
      durationButtons[i].setAttribute("aria-pressed", seconds === s.duration ? "true" : "false");
    }
    if (soundButtons) {
      soundButtons[0].setAttribute("aria-pressed", s.sound !== "off" ? "true" : "false");
      soundButtons[1].setAttribute("aria-pressed", s.sound === "off" ? "true" : "false");
    }
    if (speedButtons) {
      for (let i = 0; i < speedButtons.length; i++) {
        speedButtons[i].setAttribute("aria-pressed", speedButtons[i].getAttribute("data-speed") === s.speed ? "true" : "false");
      }
    }
    if (boardButtons) {
      for (let i = 0; i < boardButtons.length; i++) {
        boardButtons[i].setAttribute("aria-pressed", boardButtons[i].getAttribute("data-board") === s.board ? "true" : "false");
      }
    }
    paintInput();
  }
  paint();
}
