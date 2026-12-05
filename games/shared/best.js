/**
 * Best scores: games.<slug>.best.free and games.<slug>.best.timed.<seconds>.
 */

const memory = new Map();

function storeOf(storage) {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch (err) {
    /* private mode */
  }
  return null;
}

function remembered(key) {
  return memory.has(key) ? memory.get(key) : null;
}

export function bestKey(slug, mode, durationSeconds, extra) {
  const tail = extra ? "." + extra : "";
  if (mode === "timed") return "games." + slug + ".best.timed." + durationSeconds + tail;
  return "games." + slug + ".best.free" + tail;
}

export function readBest(key, storage) {
  const store = storeOf(storage);
  if (!store) return remembered(key);
  try {
    const raw = store.getItem(key);
    if (raw == null || raw === "") return storage ? null : remembered(key);
    const n = parseInt(raw, 10);
    if (isNaN(n)) return storage ? null : remembered(key);
    return n;
  } catch (err) {
    return remembered(key);
  }
}

export function writeBest(key, value, storage) {
  memory.set(key, value);
  const store = storeOf(storage);
  if (!store) return;
  try {
    store.setItem(key, String(value));
  } catch (err) {
    /* private mode: the in-memory value still displays this visit */
  }
}

/**
 * The first finished score is the best, including 0 and negatives.
 * A later score replaces it only when it is higher.
 * If localStorage throws, the value is kept in memory for this page load.
 * @returns {{ key: string, prev: number|null, best: number|null, isNew: boolean }}
 */
export function recordScore(slug, mode, durationSeconds, score, storage, extra) {
  const key = bestKey(slug, mode, durationSeconds, extra);
  const prev = readBest(key, storage);
  const isNew = prev == null || score > prev;
  if (isNew) writeBest(key, score, storage);
  return { key, prev, best: isNew ? score : prev, isNew };
}
