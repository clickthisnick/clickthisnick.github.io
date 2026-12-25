/**
 * Short Web Audio tones for catches, hits, and countdown beeps.
 *
 * Nothing touches the audio API until unlock() runs from a pointerdown,
 * touchstart, or click, because browsers block audio before a user gesture.
 * unlock() also resumes a suspended or interrupted context (iOS Safari uses
 * "interrupted"), plays a one-sample silent buffer, and sets
 * navigator.audioSession.type to "playback" when that API exists. iOS 17+
 * otherwise keeps Web Audio on the ambient session, which the silent switch
 * mutes completely. The mute choice lives in localStorage under
 * games.settings.sound ("off" or "on"), the same key menu.js already reads,
 * so every game shares it.
 */
export const SOUND_KEY = "games.settings.sound";

/** Each sound is a list of notes: start offset, length, pitch, wave, volume, and an optional slide target. */
export const SOUNDS = {
  catch: [
    { at: 0, len: 0.07, hz: 660, type: "triangle", vol: 0.14 },
    { at: 0.06, len: 0.1, hz: 990, type: "triangle", vol: 0.14 }
  ],
  hit: [
    { at: 0, len: 0.22, hz: 190, type: "sawtooth", vol: 0.16, to: 70 }
  ],
  beep: [
    { at: 0, len: 0.12, hz: 520, type: "sine", vol: 0.16 }
  ],
  go: [
    { at: 0, len: 0.28, hz: 880, type: "sine", vol: 0.18 }
  ],
  level: [
    { at: 0, len: 0.09, hz: 523, type: "triangle", vol: 0.14 },
    { at: 0.08, len: 0.09, hz: 659, type: "triangle", vol: 0.14 },
    { at: 0.16, len: 0.16, hz: 784, type: "triangle", vol: 0.14 }
  ],
  miss: [
    { at: 0, len: 0.14, hz: 240, type: "triangle", vol: 0.1, to: 110 }
  ],
  whoosh: [
    { at: 0, len: 0.16, hz: 520, type: "sine", vol: 0.07, to: 150 }
  ],
  mark15: [
    { at: 0, len: 0.08, hz: 587, type: "triangle", vol: 0.12 },
    { at: 0.07, len: 0.12, hz: 880, type: "sine", vol: 0.11 }
  ],
  mark30: [
    { at: 0, len: 0.08, hz: 523, type: "triangle", vol: 0.13 },
    { at: 0.07, len: 0.08, hz: 659, type: "triangle", vol: 0.13 },
    { at: 0.14, len: 0.14, hz: 784, type: "sine", vol: 0.12 }
  ],
  mark60: [
    { at: 0, len: 0.09, hz: 659, type: "triangle", vol: 0.13 },
    { at: 0.08, len: 0.09, hz: 784, type: "triangle", vol: 0.13 },
    { at: 0.16, len: 0.18, hz: 988, type: "sine", vol: 0.13 }
  ],
  mark90: [
    { at: 0, len: 0.08, hz: 698, type: "triangle", vol: 0.13 },
    { at: 0.07, len: 0.08, hz: 880, type: "triangle", vol: 0.13 },
    { at: 0.14, len: 0.16, hz: 1046, type: "sine", vol: 0.12 }
  ],
  mark120: [
    { at: 0, len: 0.08, hz: 784, type: "triangle", vol: 0.13 },
    { at: 0.07, len: 0.08, hz: 988, type: "triangle", vol: 0.13 },
    { at: 0.14, len: 0.1, hz: 1175, type: "sine", vol: 0.13 },
    { at: 0.22, len: 0.2, hz: 1318, type: "sine", vol: 0.12 }
  ],
  finale: [
    { at: 0, len: 0.05, hz: 740, type: "square", vol: 0.045 }
  ],
  chain: [
    { at: 0, len: 0.08, hz: 659, type: "triangle", vol: 0.13 },
    { at: 0.07, len: 0.08, hz: 784, type: "triangle", vol: 0.13 },
    { at: 0.14, len: 0.1, hz: 988, type: "sine", vol: 0.13 },
    { at: 0.22, len: 0.18, hz: 1318, type: "sine", vol: 0.12 }
  ],
  pew: [
    { at: 0, len: 0.055, hz: 980, type: "square", vol: 0.038, to: 420 }
  ],
  pop: [
    { at: 0, len: 0.08, hz: 260, type: "triangle", vol: 0.07, to: 90 }
  ],
  shatter: [
    { at: 0, len: 0.06, hz: 1400, type: "square", vol: 0.05, to: 420 },
    { at: 0.04, len: 0.1, hz: 880, type: "triangle", vol: 0.08 },
    { at: 0.1, len: 0.16, hz: 1320, type: "sine", vol: 0.07 }
  ],
  clash: [
    { at: 0, len: 0.08, hz: 140, type: "sawtooth", vol: 0.12, to: 70 },
    { at: 0.02, len: 0.06, hz: 420, type: "square", vol: 0.05 }
  ],
  fanfare: [
    { at: 0, len: 0.1, hz: 523, type: "triangle", vol: 0.12 },
    { at: 0.09, len: 0.1, hz: 659, type: "triangle", vol: 0.12 },
    { at: 0.18, len: 0.1, hz: 784, type: "triangle", vol: 0.12 },
    { at: 0.28, len: 0.22, hz: 1046, type: "sine", vol: 0.13 }
  ]
};

const WAVES = ["sine", "triangle", "sawtooth", "square"];
const SCALES = [
  [0, 3, 5, 7, 10],
  [0, 2, 4, 7, 9],
  [0, 2, 3, 5, 7, 9, 10],
  [0, 1, 3, 5, 7, 8, 10],
  [0, 2, 4, 5, 7, 9, 10],
  [0, 2, 3, 5, 7, 8, 11],
  [0, 3, 5, 6, 7, 10],
  [0, 2, 4, 6, 8, 10]
];

/** Compact scores: bpm, midi root, scale, bass wave, lead wave, groove. */
export const THEME_SCORES = {
  space: [96, 41, 0, 1, 0, 4],
  pirate: [112, 43, 4, 2, 1, 1],
  diver: [78, 40, 2, 0, 0, 2],
  dino: [100, 38, 6, 1, 3, 3],
  neon: [118, 42, 0, 2, 3, 0],
  samurai: [84, 45, 1, 1, 0, 5],
  synth: [120, 41, 0, 2, 2, 4],
  aurora: [72, 47, 2, 0, 0, 2],
  caldera: [104, 38, 5, 2, 1, 3],
  alpine: [90, 43, 1, 1, 0, 5],
  dunes: [88, 40, 3, 1, 0, 1],
  biplane: [108, 45, 4, 1, 1, 7],
  manta: [76, 42, 2, 0, 0, 2],
  airship: [94, 41, 4, 1, 1, 7],
  egypt: [86, 40, 3, 1, 0, 3],
  viking: [98, 38, 5, 2, 1, 7],
  koi: [70, 47, 1, 0, 0, 5],
  firefly: [82, 45, 1, 0, 1, 5],
  crystal: [92, 46, 7, 0, 0, 2],
  abyss: [68, 36, 5, 0, 0, 2],
  bamboo: [74, 43, 1, 0, 0, 5],
  storm: [110, 39, 6, 2, 3, 0],
  observatory: [80, 44, 2, 0, 1, 4],
  deco: [102, 43, 4, 1, 3, 6],
  canopy: [90, 41, 2, 1, 0, 3],
  solar: [116, 40, 5, 2, 2, 0],
  manor: [76, 38, 5, 1, 0, 2],
  paper: [100, 45, 1, 1, 0, 5],
  savanna: [92, 40, 0, 1, 1, 3],
  express: [124, 41, 4, 2, 3, 7]
};

export function midiHz(n) {
  return 440 * Math.pow(2, (n - 69) / 12);
}

export function themeScore(id) {
  return THEME_SCORES[id] || THEME_SCORES.space;
}

/** Catch pitch climbs with a combo and stays in a musical range. */
export function comboPitch(streak) {
  const n = Math.max(0, streak | 0);
  return 1 + Math.min(Math.max(0, n - 1), 12) * 0.055;
}

/** Combo pop-ups grow from ×2 upward and then stop getting bigger. */
export function comboScale(streak) {
  const n = streak | 0;
  if (n < 2) return 1;
  return 1 + Math.min(n - 2, 8) * 0.14;
}

const ICON_BASE = '<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/>';

/** Speaker icons for the start-screen toggle: waves when sound is on, a cross when it is off. */
export const SOUND_ICONS = {
  on: ICON_BASE + '<path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/></svg>',
  off: ICON_BASE + '<path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>'
};

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) { /* private mode */ }
  return null;
}

export function readSoundOn(storage) {
  const store = storeOf(storage);
  if (!store) return true;
  try { return store.getItem(SOUND_KEY) !== "off"; } catch (err) { return true; }
}

export function writeSoundOn(on, storage) {
  const store = storeOf(storage);
  if (!store) return;
  try { store.setItem(SOUND_KEY, on ? "on" : "off"); } catch (err) { /* storage blocked */ }
}

/**
 * @param {{ storage?: Storage, AudioContext?: Function }} [options]
 */
export function createAudio(options) {
  const opts = options || {};
  let ctx = null;
  let master = null;
  let on = readSoundOn(opts.storage);
  let humOsc = null;
  let humGain = null;
  let pulseClock = 0;
  let pulseStep = 0;
  let pulseVoices = [];
  let pulseTheme = "space";
  let finaleWait = 0;
  let driveClock = 0;
  let driveStep = 0;
  let driveTrack = "";

  function Ctor() {
    if (opts.AudioContext) return opts.AudioContext;
    if (typeof window === "undefined") return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  function usePlaybackSession() {
    try {
      const nav = opts.navigator || (typeof navigator !== "undefined" ? navigator : null);
      if (nav && nav.audioSession) nav.audioSession.type = "playback";
    } catch (err) { /* iOS can reject the assignment */ }
  }

  let waking = false;
  function resume() {
    if (waking || !ctx || typeof ctx.resume !== "function") return;
    if (ctx.state !== "suspended" && ctx.state !== "interrupted") return;
    waking = true;
    try {
      const pending = ctx.resume();
      if (pending && typeof pending.catch === "function") pending.catch(function () {});
    } catch (err) { /* a gesture may be required */ }
    waking = false;
  }

  /** One silent sample, started in the gesture, so iOS marks the context running. */
  function prime() {
    if (!ctx || typeof ctx.createBuffer !== "function" || typeof ctx.createBufferSource !== "function") return;
    try {
      const rate = ctx.sampleRate > 0 ? ctx.sampleRate : 22050;
      const buffer = ctx.createBuffer(1, 1, rate);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(0);
    } catch (err) { /* the context is still created */ }
  }

  let watching = false;
  function watch() {
    if (watching || !ctx) return;
    watching = true;
    if (typeof ctx.addEventListener === "function") {
      ctx.addEventListener("statechange", function () { resume(); });
    }
    const doc = typeof document !== "undefined" ? document : null;
    if (doc && typeof doc.addEventListener === "function") {
      doc.addEventListener("visibilitychange", function () {
        if (!doc.hidden) resume();
      });
    }
    const host = opts.win || (typeof window !== "undefined" ? window : null);
    if (host && typeof host.addEventListener === "function") {
      host.addEventListener("pageshow", function () { resume(); });
    }
  }

  function wake() {
    usePlaybackSession();
    resume();
  }

  /**
   * Call synchronously from pointerdown, touchstart, or click.
   * Safe to call again.
   */
  function unlock() {
    usePlaybackSession();
    try {
      if (!ctx) {
        const C = Ctor();
        if (!C) return false;
        ctx = new C();
        master = ctx.createGain();
        master.gain.value = 0.72;
        if (typeof ctx.createDynamicsCompressor === "function") {
          const comp = ctx.createDynamicsCompressor();
          if (comp.threshold) comp.threshold.value = -18;
          if (comp.knee) comp.knee.value = 12;
          if (comp.ratio) comp.ratio.value = 6;
          if (comp.attack) comp.attack.value = 0.004;
          if (comp.release) comp.release.value = 0.12;
          master.connect(comp);
          comp.connect(ctx.destination);
        } else {
          master.connect(ctx.destination);
        }
        watch();
      }
      waking = false;
      resume();
    } catch (err) {
      ctx = null;
      master = null;
      watching = false;
      return false;
    }
    prime();
    return true;
  }

  function note(n, t0) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = n.type;
    osc.frequency.setValueAtTime(n.hz, t0);
    if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, t0 + n.len);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(n.vol, t0 + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + n.len);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t0);
    osc.stop(t0 + n.len + 0.02);
  }

  /** Play a named sound. Does nothing when muted or before unlock(). */
  function play(name, pitch) {
    if (!on || !ctx || !master) return false;
    const list = SOUNDS[name];
    if (!list) return false;
    wake();
    try {
      const t0 = ctx.currentTime;
      const scale = pitch > 0 ? pitch : 1;
      for (let i = 0; i < list.length; i++) {
        note(Object.assign({}, list[i], { hz: list[i].hz * scale, to: list[i].to ? list[i].to * scale : 0 }), t0 + list[i].at);
      }
      return true;
    } catch (err) {
      return false;
    }
  }

  function stopDrive() {
    driveClock = 0;
    driveStep = 0;
    driveTrack = "";
  }

  function stopPulse() {
    pulseClock = 0;
    pulseStep = 0;
    finaleWait = 0;
    stopDrive();
    const list = pulseVoices;
    pulseVoices = [];
    for (let i = 0; i < list.length; i++) {
      try { list[i].stop(); } catch (err) { /* already ended */ }
    }
  }

  function pulseVoice(hz, type, vol, len, t0) {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, t0);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.016);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    osc.connect(amp);
    if (typeof ctx.createBiquadFilter === "function") {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(Math.min(4200, hz * 8 + 600), t0);
      amp.connect(filter);
      filter.connect(master);
    } else {
      amp.connect(master);
    }
    osc.start(t0);
    osc.stop(t0 + len + 0.02);
    pulseVoices.push(osc);
  }

  function playScoreStep(score, step, rushOn) {
    const scale = SCALES[score[2]] || SCALES[0];
    const root = score[1];
    const bassWave = WAVES[score[3]] || "triangle";
    const leadWave = WAVES[score[4]] || "sine";
    const groove = score[5] | 0;
    const degree = scale[step % scale.length];
    const bassMidi = root + (step % 8 === 4 ? 7 : 0) + (rushOn && step % 4 === 0 ? 12 : 0);
    const leadMidi = root + 12 + degree + (rushOn ? 12 : 0);
    const lift = rushOn ? 1.28 : 1;
    const t0 = ctx.currentTime;
    pulseVoice(midiHz(bassMidi), bassWave, 0.034 * lift, rushOn ? 0.12 : 0.16, t0);
    if (step % 2 === 1 || groove === 5 || groove === 2) {
      pulseVoice(midiHz(leadMidi), leadWave, 0.018 * lift, groove === 2 ? 0.2 : 0.11, t0);
    }
    if (groove === 6 && step % 2 === 0) {
      pulseVoice(midiHz(root + 16), "square", 0.01 * lift, 0.06, t0);
    }
    const beat = step % 4;
    if (groove === 0 && beat === 0) pulseVoice(midiHz(root - 12), "sine", 0.04 * lift, 0.08, t0);
    else if (groove === 1 && (beat === 0 || beat === 3)) pulseVoice(midiHz(root - 10), "triangle", 0.03 * lift, 0.07, t0);
    else if (groove === 3 && (beat === 0 || beat === 2)) pulseVoice(midiHz(root - 8 + beat), "triangle", 0.032 * lift, 0.09, t0);
    else if (groove === 4 && beat === 0) pulseVoice(midiHz(root - 12), "sawtooth", 0.022 * lift, 0.07, t0);
    else if (groove === 7 && beat % 2 === 0) pulseVoice(midiHz(root - 14), "square", 0.02 * lift, 0.05, t0);
    else if (beat === 2) pulseVoice(midiHz(root + 19), "sine", 0.012 * lift, 0.05, t0);
    if (pulseVoices.length > 36) pulseVoices.splice(0, pulseVoices.length - 36);
  }

  /**
   * Theme music under the sound effects. dt 0 stops it (pause or game over).
   * energy > 0 lifts tempo and pitch, for Meteor Rush.
   * Silent until unlock(), and silent while muted.
   */
  function pulse(dt, energy, theme) {
    if (!on || !ctx || !master || !(dt > 0)) {
      if (!on || !(dt > 0)) stopPulse();
      return false;
    }
    wake();
    if (theme) pulseTheme = theme;
    const score = themeScore(pulseTheme);
    const rushOn = energy > 0;
    const interval = 60 / (score[0] * (rushOn ? 1.14 : 1)) / 2;
    pulseClock += dt;
    if (pulseClock < interval) return true;
    try {
      while (pulseClock >= interval) {
        pulseClock -= interval;
        playScoreStep(score, pulseStep, rushOn);
        pulseStep += 1;
      }
      if (pulseClock > interval) pulseClock = 0;
      return true;
    } catch (err) {
      return false;
    }
  }

  const COLOR_CHORDS = [0, 5, 7, 3, 0, 8, 5, 7];
  const MATH_CHORDS = [0, 7, 5, 3, 0, 5, 8, 7];
  const COLOR_LEAD = [0, 3, 7, 10, 7, 3, 5, 7, 12, 10, 7, 5, 3, 0, 5, 7];
  const MATH_LEAD = [0, 4, 7, 12, 7, 4, 5, 9, 7, 4, 2, 0, 4, 7, 11, 12];

  function driveStepPlay(track, step, energy) {
    const boss = track === "math-gate" && energy > 0.65;
    const bpm = track === "math-gate" ? (boss ? 146 : 138) : 130;
    const root = track === "math-gate" ? 43 : 41;
    const chords = track === "math-gate" ? MATH_CHORDS : COLOR_CHORDS;
    const lead = track === "math-gate" ? MATH_LEAD : COLOR_LEAD;
    const bar = Math.floor(step / 16) % 8;
    const chord = chords[bar];
    const beat = step % 4;
    const t0 = ctx.currentTime;
    const lift = 0.85 + energy * 0.35;
    if (beat === 0) pulseVoice(midiHz(root - 24), "sine", 0.07 * lift, 0.09, t0);
    if (beat === 2) pulseVoice(180, "triangle", 0.045 * lift, 0.06, t0);
    if (step % 2 === 1) pulseVoice(6200, "square", 0.012 * lift, 0.025, t0);
    if (boss && step % 2 === 0) pulseVoice(4800, "square", 0.01, 0.02, t0);
    pulseVoice(midiHz(root - 12 + chord + (step % 8 === 6 ? 7 : 0)), "sawtooth", 0.028 * lift, 0.11, t0);
    if (step % 4 === 0) {
      pulseVoice(midiHz(root + chord), "triangle", 0.016 * lift, 0.28, t0);
      pulseVoice(midiHz(root + chord + 7), "triangle", 0.012 * lift, 0.28, t0);
    }
    if (energy > 0.25 || step % 2 === 0) {
      const deg = lead[step % lead.length];
      pulseVoice(midiHz(root + 12 + chord + deg + (boss ? 12 : 0)), track === "math-gate" ? "square" : "sawtooth", 0.016 * lift, 0.09, t0);
    }
    if (boss && beat === 0) pulseVoice(midiHz(root + chord + 4), "sawtooth", 0.02, 0.14, t0);
    return bpm;
  }

  /**
   * Runner soundtrack. dt 0 stops it. Silent until unlock() and while muted.
   * track is "color-runner" or "math-gate". energy 0..1 lifts layers.
   */
  function drive(dt, track, energy) {
    if (!on || !ctx || !master || !(dt > 0)) {
      if (!on || !(dt > 0)) stopDrive();
      return false;
    }
    wake();
    const name = track === "math-gate" ? "math-gate" : "color-runner";
    if (driveTrack !== name) {
      driveTrack = name;
      driveClock = 0;
      driveStep = 0;
    }
    const heat = Math.max(0, Math.min(1, Number(energy) || 0));
    const bpm = name === "math-gate" ? (heat > 0.65 ? 146 : 138) : 130;
    const interval = 60 / bpm / 4;
    driveClock += dt;
    if (driveClock < interval) return true;
    try {
      while (driveClock >= interval) {
        driveClock -= interval;
        driveStepPlay(name, driveStep, heat);
        driveStep += 1;
      }
      if (driveClock > interval) driveClock = 0;
      return true;
    } catch (err) {
      return false;
    }
  }

  /** Distinct milestone chime. seconds is 15, 30, 60, 90, or 120. */
  function chime(seconds) {
    const name = "mark" + (seconds | 0);
    if (SOUNDS[name]) return play(name);
    return play("level");
  }

  /**
   * Timed-mode final 10s tick. dt 0 stops the clock.
   * remaining is seconds left. Silent until unlock() and while muted.
   */
  function finale(dt, remaining) {
    if (!on || !ctx || !master || !(dt > 0)) {
      finaleWait = 0;
      return false;
    }
    const left = Number(remaining);
    if (!(left > 0) || left > 10) {
      finaleWait = 0;
      return false;
    }
    wake();
    finaleWait += dt;
    if (finaleWait < 0.5) return true;
    finaleWait = 0;
    const pitch = 1 + (10 - Math.min(10, left)) * 0.035;
    return play("finale", pitch);
  }

  function stopHum() {
    if (!humOsc || !ctx) {
      humOsc = null;
      humGain = null;
      return;
    }
    try {
      const t = ctx.currentTime;
      if (humGain) humGain.gain.setTargetAtTime(0.0001, t, 0.02);
      humOsc.stop(t + 0.08);
    } catch (err) { /* already stopped */ }
    humOsc = null;
    humGain = null;
  }

  /**
   * A soft sine that can rise while a hold is building.
   * Pass hz 0 (or vol 0) to release it. Safe before unlock and when muted.
   */
  function hum(hz, vol) {
    if (!on || !ctx || !master) return false;
    wake();
    const freq = Number(hz);
    const volume = Math.max(0, Math.min(0.12, Number(vol) || 0));
    try {
      if (!(freq > 20) || volume <= 0.0001) {
        stopHum();
        return false;
      }
      if (!humOsc) {
        humOsc = ctx.createOscillator();
        humGain = ctx.createGain();
        humOsc.type = "sine";
        humGain.gain.setValueAtTime(0.0001, ctx.currentTime);
        humOsc.connect(humGain);
        humGain.connect(master);
        humOsc.start();
      }
      const t = ctx.currentTime;
      humOsc.frequency.setTargetAtTime(freq, t, 0.04);
      humGain.gain.setTargetAtTime(volume, t, 0.05);
      return true;
    } catch (err) {
      humOsc = null;
      humGain = null;
      return false;
    }
  }

  /** One short square-wave tick at any pitch, for rhythm games. */
  function tick(hz) {
    if (!on || !ctx || !master) return false;
    wake();
    try {
      note({ hz: hz, len: 0.05, type: "square", vol: 0.05 }, ctx.currentTime);
      return true;
    } catch (err) {
      return false;
    }
  }

  return {
    unlock,
    play,
    tick,
    hum,
    pulse,
    drive,
    chime,
    finale,
    enabled: function () { return on; },
    setEnabled: function (next) {
      on = !!next;
      writeSoundOn(on, opts.storage);
      if (!on) {
        stopHum();
        stopPulse();
        stopDrive();
      }
    },
    ready: function () { return !!ctx; }
  };
}
