/**
 * Free Play counts up. Timed counts down. The label, arrow, and class
 * travel together so the direction is obvious.
 */

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
}

/**
 * @param {"free"|"timed"} mode
 * @param {number} elapsedSeconds
 * @param {number} durationSeconds
 */
export function clockParts(mode, elapsedSeconds, durationSeconds) {
  const up = mode !== "timed";
  const shown = up ? elapsedSeconds : Math.max(0, durationSeconds - elapsedSeconds);
  const time = formatClock(shown);
  const label = up ? "Elapsed" : "Remaining";
  const arrow = up ? "▲" : "▼";
  return {
    up,
    label,
    arrow,
    time,
    text: label + " " + arrow + " " + time,
    className: up ? "clock-up" : "clock-down",
    done: mode === "timed" && elapsedSeconds >= durationSeconds
  };
}

export function modeName(mode, durationSeconds) {
  if (mode !== "timed") return "Free Play";
  const seconds = Math.max(0, Math.round(Number(durationSeconds) || 0));
  if (seconds > 0 && seconds % 60 === 0) return "Timed " + (seconds / 60) + " min";
  return "Timed " + seconds + "s";
}
