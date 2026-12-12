/**
 * Optional vibration for catches and hits. iOS Safari has no vibrate API;
 * every call is a no-op there, and a thrown or missing vibrate() is ignored.
 * The choice is stored at games.settings.haptics ("on" or "off"), shared
 * by every game. Defaults to on so a phone buzzes until the player turns it off.
 */
export const HAPTIC_KEY = "games.settings.haptics";

const PHONE = '<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="2.5" width="8" height="19" rx="2"/>';

export const HAPTIC_ICONS = {
  on: PHONE + '<path d="M4.5 9v6M2.2 11.2v1.6M19.5 9v6M21.8 11.2v1.6"/></svg>',
  off: PHONE + '<path d="M3 4l18 16"/></svg>'
};

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) { /* private mode */ }
  return null;
}

export function readHapticsOn(storage) {
  const store = storeOf(storage);
  if (!store) return true;
  try { return store.getItem(HAPTIC_KEY) !== "off"; } catch (err) { return true; }
}

export function writeHapticsOn(on, storage) {
  const store = storeOf(storage);
  if (!store) return;
  try { store.setItem(HAPTIC_KEY, on ? "on" : "off"); } catch (err) { /* storage blocked */ }
}

/**
 * @param {{ storage?: Storage, navigator?: { vibrate?: Function } }} [options]
 */
export function createHaptics(options) {
  const opts = options || {};
  let on = readHapticsOn(opts.storage);

  function vibrate(pattern) {
    if (!on) return false;
    try {
      const nav = opts.navigator || (typeof navigator !== "undefined" ? navigator : null);
      if (!nav || typeof nav.vibrate !== "function") return false;
      return nav.vibrate(pattern) !== false;
    } catch (err) {
      return false;
    }
  }

  return {
    enabled: function () { return on; },
    setEnabled: function (next) {
      on = !!next;
      writeHapticsOn(on, opts.storage);
    },
    /** Light tap for a catch or other positive event. */
    good: function () { return vibrate(12); },
    /** Heavier pattern for a hit that costs points. */
    bad: function () { return vibrate([22, 36, 40]); },
    /** Short broken buzz when a streak drops. */
    miss: function () { return vibrate([8, 28, 12]); }
  };
}
