import { LAYOUT_KEY, normalizeLayout, nextRotation, bindTiltSettings } from "./tilt.js";

const DURATIONS = [60, 120, 180, 300];
const LEGACY_MODE = "games.settings.mode";
const LEGACY_DURATION = "games.settings.duration";
const LEGACY_SOUND = "games.settings.sound";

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
      sound: true,
      speed: {
        label: "Beat speed",
        fallback: "slow",
        legacyKey: "games.beat-lean.speed",
        choices: [["slow", "Slow"], ["medium", "Medium"], ["fast", "Fast"]]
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

function legacyDefaults(storage, profile) {
  const mode = get(storage, LEGACY_MODE) === "timed" ? "timed" : "free";
  const raw = Number(get(storage, LEGACY_DURATION));
  const duration = DURATIONS.indexOf(raw) === -1 ? 60 : raw;
  const rotation = normalizeLayout(get(storage, LAYOUT_KEY));
  const sound = get(storage, LEGACY_SOUND) === "off" ? "off" : "on";
  const settings = { mode: mode, duration: duration, rotation: rotation, sound: sound };
  if (profile.speed) settings.speed = choiceOf(profile.speed, get(storage, profile.speed.legacyKey));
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
    duration: DURATIONS.indexOf(Number(saved.duration)) === -1 ? fallback.duration : Number(saved.duration),
    rotation: rotation != null ? normalizeLayout(rotation) : fallback.rotation,
    sound: saved.sound === "off" ? "off" : saved.sound === "on" ? "on" : fallback.sound
  };
  if (options.speed) settings.speed = choiceOf(options.speed, saved.speed || fallback.speed);
  return settings;
}

export function writeGameSettings(slug, patch, storage, profile) {
  const options = profile || gameProfile(slug);
  const next = Object.assign(readGameSettings(slug, storage, options), patch || {});
  next.rotation = normalizeLayout(next.rotation);
  setItem(storage, settingsKey(slug), JSON.stringify(next));
  return next;
}

export function soundOn(slug, storage) {
  return readGameSettings(slug, storage).sound !== "off";
}

function speedLabel(profile, settings) {
  if (!profile || !profile.speed) return "";
  for (let i = 0; i < profile.speed.choices.length; i++) {
    if (profile.speed.choices[i][0] === settings.speed) return profile.speed.choices[i][1];
  }
  return "";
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
  if (options.sound && s.sound === "off") parts.push("Sound off");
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

  const modeNote = document.createElement("p");
  modeNote.textContent = "Mode";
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
  durationRow.className = "choices";
  durationRow.setAttribute("role", "group");
  durationRow.setAttribute("aria-label", "Duration");
  const minuteLabels = ["1 min", "2 min", "3 min", "5 min"];
  const durationButtons = [];
  for (let i = 0; i < DURATIONS.length; i++) {
    const seconds = DURATIONS[i];
    const btn = choiceButton(minuteLabels[i], false);
    btn.setAttribute("data-seconds", String(seconds));
    btn.addEventListener("click", function () { save({ duration: seconds }); });
    durationRow.appendChild(btn);
    durationButtons.push(btn);
  }

  container.appendChild(modeNote);
  container.appendChild(modeRow);
  container.appendChild(durationRow);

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

  if (opts.tilt) {
    const tiltHost = document.createElement("div");
    tiltHost.id = "tiltSettings";
    container.appendChild(tiltHost);
    bindTiltSettings(tiltHost, opts.tilt);
  }

  function paint() {
    const s = current();
    freeBtn.setAttribute("aria-pressed", s.mode === "free" ? "true" : "false");
    timedBtn.setAttribute("aria-pressed", s.mode === "timed" ? "true" : "false");
    durationRow.hidden = s.mode !== "timed";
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
  }
  paint();
}
