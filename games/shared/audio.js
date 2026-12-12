/**
 * Short Web Audio tones for catches, hits, and countdown beeps.
 *
 * Nothing touches the audio API until unlock() runs from a tap or click,
 * because browsers block audio before a user gesture. The mute choice lives
 * in localStorage under games.settings.sound ("off" or "on"), the same key
 * menu.js already reads, so every game shares it.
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
  ]
};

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

  function Ctor() {
    if (opts.AudioContext) return opts.AudioContext;
    if (typeof window === "undefined") return null;
    return window.AudioContext || window.webkitAudioContext || null;
  }

  /** Call from a click or tap handler. Safe to call again. */
  function unlock() {
    try {
      if (!ctx) {
        const C = Ctor();
        if (!C) return false;
        ctx = new C();
        master = ctx.createGain();
        master.gain.value = 0.8;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended" && ctx.resume) ctx.resume();
      return true;
    } catch (err) {
      ctx = null;
      return false;
    }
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

  /** One short square-wave tick at any pitch, for rhythm games. */
  function tick(hz) {
    if (!on || !ctx || !master) return false;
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
    enabled: function () { return on; },
    setEnabled: function (next) {
      on = !!next;
      writeSoundOn(on, opts.storage);
    },
    ready: function () { return !!ctx; }
  };
}
