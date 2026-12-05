/** Beat Lean timing. BPM ramps; the hit window does not shrink. */

export const BEAT_SPEEDS = {
  slow: { start: 60, cap: 84 },
  medium: { start: 78, cap: 104 },
  fast: { start: 96, cap: 120 }
};

export function bpmAt(elapsed, band) {
  const u = Math.min(1, Math.max(0, elapsed) / 90);
  const eased = u * u * (3 - 2 * u);
  return band.start + (band.cap - band.start) * eased;
}

export function judgeLean(delta) {
  const gap = Math.abs(delta);
  if (gap <= 0.09) return "perfect";
  if (gap <= 0.18) return "good";
  return "miss";
}

export function pointsFor(kind) {
  if (kind === "perfect") return 10;
  if (kind === "good") return 5;
  return 0;
}
