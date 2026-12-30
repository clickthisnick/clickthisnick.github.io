const DB_NAME = "nick-reader";
const DB_VERSION = 1;
const DOC_STORE = "docs";
const SETTINGS_KEY = "reader.settings";
const LIBRARY_KEY = "reader.library";
const LAST_KEY = "reader.lastId";
const POS_PREFIX = "reader.pos.";
const BOOKMARK_PREFIX = "reader.bookmarks.";
const BOOKMARK_SNIPPET_MAX = 280;
const BOOKMARK_TEXT_MAX = 4000;

export const DEFAULT_SETTINGS = {
  fontSize: 20,
  theme: "light",
  mode: "scroll",
  keepAwake: false
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function writePosition(id, offset) {
  if (!id) return;
  try {
    localStorage.setItem(POS_PREFIX + id, String(Math.max(0, Math.round(offset) || 0)));
  } catch {
    // Private mode or quota: IndexedDB may still hold the document.
  }
}

export function readPosition(id) {
  if (!id) return null;
  try {
    const raw = localStorage.getItem(POS_PREFIX + id);
    if (raw == null || raw === "") return null;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.max(0, value) : null;
  } catch {
    return null;
  }
}

export function clearPosition(id) {
  if (!id) return;
  try {
    localStorage.removeItem(POS_PREFIX + id);
  } catch {
    // Ignore storage failures while deleting.
  }
}

export function bookmarkSnippet(text) {
  const compact = String(text || "").replace(/\s+/g, " ").trim();
  if (!compact) return "";
  return compact.length > BOOKMARK_SNIPPET_MAX ? compact.slice(0, BOOKMARK_SNIPPET_MAX - 1) + "…" : compact;
}

export function normalizeBookmark(raw) {
  if (!raw || typeof raw !== "object") return null;
  const text = String(raw.text || raw.snippet || "").trim();
  const snippet = bookmarkSnippet(raw.snippet || text);
  if (!snippet) return null;
  const originalOffset = Number(raw.originalOffset);
  const originalEnd = Number(raw.originalEnd);
  const charOffset = Number(raw.charOffset);
  const length = Number(raw.length);
  const createdAt = Number(raw.createdAt);
  const start = Number.isFinite(originalOffset)
    ? Math.max(0, Math.round(originalOffset))
    : Number.isFinite(charOffset)
      ? Math.max(0, Math.round(charOffset))
      : 0;
  const end = Number.isFinite(originalEnd) ? Math.max(start, Math.round(originalEnd)) : start + Math.max(0, text.length);
  return {
    id: String(raw.id || newId()),
    snippet,
    text: text.slice(0, BOOKMARK_TEXT_MAX),
    originalOffset: start,
    originalEnd: end,
    charOffset: Number.isFinite(charOffset) ? Math.max(0, Math.round(charOffset)) : start,
    length: Number.isFinite(length) ? Math.max(0, Math.round(length)) : Math.max(0, end - start),
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now()
  };
}

export function normalizeBookmarks(list) {
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(list) ? list : []) {
    const bookmark = normalizeBookmark(item);
    if (!bookmark || seen.has(bookmark.id)) continue;
    seen.add(bookmark.id);
    out.push(bookmark);
  }
  return out.sort((a, b) => a.originalOffset - b.originalOffset || a.createdAt - b.createdAt);
}

export function readBookmarks(id) {
  if (!id) return [];
  return normalizeBookmarks(readJson(BOOKMARK_PREFIX + id, []));
}

export function writeBookmarks(id, bookmarks) {
  if (!id) return;
  try {
    writeJson(BOOKMARK_PREFIX + id, normalizeBookmarks(bookmarks));
  } catch {
    // Private mode or quota: IndexedDB may still hold the document.
  }
}

export function clearBookmarks(id) {
  if (!id) return;
  try {
    localStorage.removeItem(BOOKMARK_PREFIX + id);
  } catch {
    // Ignore storage failures while deleting.
  }
}

export function bookmarksForDoc(doc) {
  if (!doc) return [];
  if (Array.isArray(doc.bookmarks)) return normalizeBookmarks(doc.bookmarks);
  return readBookmarks(doc.id);
}

export function storageAvailable() {
  try {
    const key = "reader.storageProbe";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function readSettings() {
  const stored = readJson(SETTINGS_KEY, {});
  const fontSize = Number(stored.fontSize);
  const theme = stored.theme === "dark" || stored.theme === "sepia" ? stored.theme : "light";
  const mode = stored.mode === "pages" ? "pages" : "scroll";
  return {
    fontSize: Number.isFinite(fontSize) ? Math.min(32, Math.max(16, Math.round(fontSize))) : DEFAULT_SETTINGS.fontSize,
    theme,
    mode,
    keepAwake: stored.keepAwake === true
  };
}

export function writeSettings(settings) {
  writeJson(SETTINGS_KEY, {
    fontSize: settings.fontSize,
    theme: settings.theme,
    mode: settings.mode,
    keepAwake: settings.keepAwake === true
  });
}

export function readLibrary() {
  const list = readJson(LIBRARY_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function writeLibrary(list) {
  writeJson(LIBRARY_KEY, list);
}

export function readLastId() {
  try {
    return localStorage.getItem(LAST_KEY) || "";
  } catch {
    return "";
  }
}

export function writeLastId(id) {
  if (id) localStorage.setItem(LAST_KEY, id);
  else localStorage.removeItem(LAST_KEY);
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (!globalThis.indexedDB) {
      reject(new Error("This browser cannot store books in IndexedDB."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DOC_STORE)) db.createObjectStore(DOC_STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open local storage."));
  });
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Local storage request failed."));
  });
}

export async function saveDocument(doc) {
  const db = await openDb();
  try {
    const tx = db.transaction(DOC_STORE, "readwrite");
    await requestToPromise(tx.objectStore(DOC_STORE).put(doc));
  } finally {
    db.close();
  }
}

export async function loadDocument(id) {
  const db = await openDb();
  try {
    const tx = db.transaction(DOC_STORE, "readonly");
    return await requestToPromise(tx.objectStore(DOC_STORE).get(id));
  } finally {
    db.close();
  }
}

export async function deleteDocument(id) {
  const db = await openDb();
  try {
    const tx = db.transaction(DOC_STORE, "readwrite");
    await requestToPromise(tx.objectStore(DOC_STORE).delete(id));
  } finally {
    db.close();
  }
}

export function progressPercent(charOffset, charCount) {
  if (!charCount) return 0;
  const ratio = Math.min(1, Math.max(0, charOffset / charCount));
  return Math.round(ratio * 100);
}

export function newId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return "doc-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}
