/**
 * Best scores: games.<slug>.best.free and games.<slug>.best.timed.<seconds>.
 */

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) {
    /* private mode */
  }
  return null;
}

export function bestKey(slug, mode, durationSeconds) {
  if (mode === "timed") return "games." + slug + ".best.timed." + durationSeconds;
  return "games." + slug + ".best.free";
}

export function readBest(key, storage) {
  const store = storeOf(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (raw == null || raw === "") return null;
    const n = parseInt(raw, 10);
    return isNaN(n) ? null : n;
  } catch (err) {
    return null;
  }
}

export function writeBest(key, value, storage) {
  const store = storeOf(storage);
  if (!store) return;
  try {
    store.setItem(key, String(value));
  } catch (err) {
    /* storage blocked */
  }
}

/**
 * A score of 0 does not become a best when nothing is stored.
 * @returns {{ key: string, prev: number|null, best: number|null, isNew: boolean }}
 */
export function recordScore(slug, mode, durationSeconds, score, storage) {
  const key = bestKey(slug, mode, durationSeconds);
  const prev = readBest(key, storage);
  const isNew = score > (prev == null ? 0 : prev);
  if (isNew) writeBest(key, score, storage);
  return { key, prev, best: isNew ? score : prev, isNew };
}
