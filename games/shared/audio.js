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
  ]
};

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
  const PULSE_BASS = [55, 65.41, 82.41, 73.42];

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
        master.gain.value = 0.8;
        master.connect(ctx.destination);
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

  function stopPulse() {
    pulseClock = 0;
    pulseStep = 0;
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
    amp.gain.exponentialRampToValueAtTime(vol, t0 + 0.018);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t0);
    osc.stop(t0 + len + 0.02);
    pulseVoices.push(osc);
  }

  /**
   * Quiet arpeggio under the sound effects. dt 0 stops it (pause or game over).
   * energy > 0 shortens the beat and lifts the bass, for Meteor Rush.
   * Silent until unlock(), and silent while muted.
   */
  function pulse(dt, energy) {
    if (!on || !ctx || !master || !(dt > 0)) {
      if (!on || !(dt > 0)) stopPulse();
      return false;
    }
    wake();
    const rushOn = energy > 0;
    const interval = rushOn ? 0.28 : 0.46;
    pulseClock += dt;
    if (pulseClock < interval) return true;
    pulseClock -= interval;
    if (pulseClock > interval) pulseClock = 0;
    const bass = PULSE_BASS[pulseStep % PULSE_BASS.length] * (rushOn ? 1.5 : 1);
    pulseStep += 1;
    try {
      const t0 = ctx.currentTime;
      pulseVoice(bass, "triangle", rushOn ? 0.04 : 0.026, rushOn ? 0.13 : 0.18, t0);
      pulseVoice(bass * 1.5, "sine", rushOn ? 0.014 : 0.009, rushOn ? 0.1 : 0.14, t0);
      if (pulseVoices.length > 8) pulseVoices.splice(0, pulseVoices.length - 8);
      return true;
    } catch (err) {
      return false;
    }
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
    enabled: function () { return on; },
    setEnabled: function (next) {
      on = !!next;
      writeSoundOn(on, opts.storage);
      if (!on) {
        stopHum();
        stopPulse();
      }
    },
    ready: function () { return !!ctx; }
  };
}
