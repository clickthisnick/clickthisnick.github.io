import { LAYOUT_KEY, normalizeLayout, bindLayoutSettings, bindTiltSettings } from "./tilt.js";

export const MODE_KEY = "games.settings.mode";
export const DURATION_KEY = "games.settings.duration";
export const SOUND_KEY = "games.settings.sound";

const DURATIONS = [60, 120, 180, 300];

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

function set(storage, key, value) {
  const store = storeOf(storage);
  if (!store) return;
  try { store.setItem(key, String(value)); } catch (err) { /* storage blocked */ }
}

export function readPlaySettings(storage) {
  const mode = get(storage, MODE_KEY) === "timed" ? "timed" : "free";
  const raw = Number(get(storage, DURATION_KEY));
  const duration = DURATIONS.indexOf(raw) === -1 ? 60 : raw;
  const layout = normalizeLayout(get(storage, LAYOUT_KEY));
  const sound = get(storage, SOUND_KEY) === "off" ? "off" : "on";
  return { mode: mode, duration: duration, layout: layout, sound: sound };
}

export function soundOn(storage) {
  return readPlaySettings(storage).sound !== "off";
}

/** "Timed 60s · Landscape left" */
export function settingsSummary(settings, extra) {
  const s = settings || readPlaySettings();
  const parts = [
    s.mode === "timed" ? "Timed " + s.duration + "s" : "Free Play"
  ];
  if (s.layout === "left") parts.push("Landscape left");
  else if (s.layout === "right") parts.push("Landscape right");
  else parts.push("Portrait");
  if (extra) parts.push(extra);
  if (s.sound === "off") parts.push("Sound off");
  return parts.join(" · ");
}

function choiceButton(label, pressed) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.setAttribute("aria-pressed", pressed ? "true" : "false");
  return btn;
}

function savedChoice(storage, group) {
  const saved = get(storage, group.key);
  for (let i = 0; i < group.choices.length; i++) {
    if (group.choices[i][0] === saved) return saved;
  }
  return group.fallback;
}

function addSpeed(host, group, storage) {
  const note = document.createElement("p");
  note.textContent = group.label;
  const row = document.createElement("div");
  row.className = "choices";
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", group.label);
  const current = savedChoice(storage, group);
  for (let i = 0; i < group.choices.length; i++) {
    const id = group.choices[i][0];
    const btn = choiceButton(group.choices[i][1], id === current);
    btn.type = "button";
    btn.setAttribute("data-speed", id);
    btn.addEventListener("click", function () {
      set(storage, group.key, id);
      const buttons = row.querySelectorAll("button");
      for (let j = 0; j < buttons.length; j++) {
        buttons[j].setAttribute("aria-pressed", buttons[j] === btn ? "true" : "false");
      }
    });
    row.appendChild(btn);
  }
  host.appendChild(note);
  host.appendChild(row);
}

/** One settings sheet: mode, duration, layout, tilt, sound, and any speed groups. */
export function fillSettings(container, hooks) {
  const opts = hooks || {};
  const storage = opts.storage;
  container.textContent = "";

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
    btn.addEventListener("click", function () {
      set(storage, DURATION_KEY, seconds);
      changed();
    });
    durationRow.appendChild(btn);
    durationButtons.push(btn);
  }

  const soundRow = document.createElement("div");
  soundRow.className = "choices";
  soundRow.setAttribute("role", "group");
  soundRow.setAttribute("aria-label", "Sound");
  const soundOnBtn = choiceButton("Sound on", true);
  const soundOffBtn = choiceButton("Sound off", false);
  soundRow.appendChild(soundOnBtn);
  soundRow.appendChild(soundOffBtn);

  const layoutHost = document.createElement("div");
  layoutHost.id = "layoutSettings";
  const tiltHost = document.createElement("div");
  tiltHost.id = "tiltSettings";
  const extraHost = document.createElement("div");
  extraHost.id = "extraSettings";

  const modeNote = document.createElement("p");
  modeNote.textContent = "Mode";
  const soundNote = document.createElement("p");
  soundNote.textContent = "Sound";
  container.appendChild(modeNote);
  container.appendChild(modeRow);
  container.appendChild(durationRow);
  container.appendChild(layoutHost);
  if (opts.tilt) container.appendChild(tiltHost);
  container.appendChild(soundNote);
  container.appendChild(soundRow);
  container.appendChild(extraHost);

  function changed() {
    paint();
    if (typeof opts.onChange === "function") opts.onChange(readPlaySettings(storage));
  }

  freeBtn.addEventListener("click", function () {
    set(storage, MODE_KEY, "free");
    changed();
  });
  timedBtn.addEventListener("click", function () {
    set(storage, MODE_KEY, "timed");
    changed();
  });
  soundOnBtn.addEventListener("click", function () {
    set(storage, SOUND_KEY, "on");
    changed();
  });
  soundOffBtn.addEventListener("click", function () {
    set(storage, SOUND_KEY, "off");
    changed();
  });

  bindLayoutSettings(layoutHost, function (name) {
    if (typeof opts.onLayout === "function") opts.onLayout(name);
    changed();
  }, storage);
  if (opts.tilt) bindTiltSettings(tiltHost, opts.tilt);
  const speeds = opts.speeds || [];
  for (let s = 0; s < speeds.length; s++) addSpeed(extraHost, speeds[s], storage);

  function paint() {
    const current = readPlaySettings(storage);
    freeBtn.setAttribute("aria-pressed", current.mode === "free" ? "true" : "false");
    timedBtn.setAttribute("aria-pressed", current.mode === "timed" ? "true" : "false");
    durationRow.hidden = current.mode !== "timed";
    for (let i = 0; i < durationButtons.length; i++) {
      const seconds = Number(durationButtons[i].getAttribute("data-seconds"));
      durationButtons[i].setAttribute("aria-pressed", seconds === current.duration ? "true" : "false");
    }
    soundOnBtn.setAttribute("aria-pressed", current.sound !== "off" ? "true" : "false");
    soundOffBtn.setAttribute("aria-pressed", current.sound === "off" ? "true" : "false");
  }
  paint();
}

export const TRACE_SPEED = {
  label: "Path speed",
  key: "games.trace.speed",
  fallback: "slow",
  choices: [["slow", "Slow"], ["medium", "Medium"], ["fast", "Fast"]]
};

export const BEAT_SPEED = {
  label: "Beat speed",
  key: "games.beat-lean.speed",
  fallback: "slow",
  choices: [["slow", "Slow"], ["medium", "Medium"], ["fast", "Fast"]]
};
