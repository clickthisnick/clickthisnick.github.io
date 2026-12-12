/**
 * Shared tilt feel. Every game starts here. Put a slug in OVERRIDES only
 * when that game needs a different number. There is no on-screen control.
 *
 * sensitivity scales both axes. sensitivityX or sensitivityY replaces that
 * axis when set. 1 and 1.8 match the old default. power, dead, accel, and brake
 * are the speed ramp. boost is the full-lean multiplier. cruise is the
 * full-lean speed, in playfield-widths per second, for games that used to
 * pin position to the stick.
 */
export const DEFAULT_TUNING = {
  sensitivity: 1,
  sensitivityY: 1.8,
  power: 1.8,
  dead: 0.06,
  accel: 1.15,
  brake: 5.5,
  boost: 2.5,
  cruise: 2.4
};

export const OVERRIDES = {
  trace: {
    // Position, not speed. Shared left/right is full at 14° (1.5° dead zone
    // plus a 12.5° range). Trace still saturates at ±8° so the cursor can hold
    // the edge of a shape, and ±10° stays there.
    // 12.5 / (8 - 1.5) is 1.923; 1.93 rounds it up.
    sensitivityX: 1.93
  }
};

export function tuningFor(slug) {
  return Object.assign({}, DEFAULT_TUNING, OVERRIDES[slug] || {});
}
