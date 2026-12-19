/**
 * Free Play counts up. Timed counts down. The visible clock is the time
 * alone; the label stays available for the accessible name.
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
  const label = up ? "Elapsed" : "Time left";
  const urgent = !up && shown <= 10;
  return {
    up,
    label,
    time,
    text: time,
    urgent: urgent,
    className: up ? "clock-up" : (urgent ? "clock-down clock-low" : "clock-down"),
    done: mode === "timed" && elapsedSeconds >= durationSeconds
  };
}

export function modeName(mode, durationSeconds) {
  if (mode !== "timed") return "Free Play";
  const seconds = Math.max(0, Math.round(Number(durationSeconds) || 0));
  if (seconds > 0 && seconds % 60 === 0) return "Timed " + (seconds / 60) + " min";
  return "Timed " + seconds + "s";
}
