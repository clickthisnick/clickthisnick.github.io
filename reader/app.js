import { parseFile, parsePaste } from "/reader/parse.js";
import {
  deleteDocument,
  loadDocument,
  newId,
  progressPercent,
  readLastId,
  readLibrary,
  readSettings,
  saveDocument,
  writeLastId,
  writeLibrary,
  writeSettings
} from "/reader/store.js";

const libraryScreen = document.getElementById("libraryScreen");
const readerScreen = document.getElementById("readerScreen");
const pasteBox = document.getElementById("pasteBox");
const fileInput = document.getElementById("fileInput");
const libraryStatus = document.getElementById("libraryStatus");
const libraryList = document.getElementById("libraryList");
const libraryEmpty = document.getElementById("libraryEmpty");
const readerTitle = document.getElementById("readerTitle");
const progressLabel = document.getElementById("progressLabel");
const progressBar = document.getElementById("progressBar");
const book = document.getElementById("book");
const bookText = document.getElementById("bookText");
const themeBtn = document.getElementById("themeBtn");
const modeBtn = document.getElementById("modeBtn");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");

const THEMES = ["light", "dark", "sepia"];
let settings = readSettings();
let current = null;
let saveTimer = 0;
let restoring = false;

function setStatus(message) {
  libraryStatus.textContent = message || "";
}

function applySettings() {
  readerScreen.dataset.theme = settings.theme;
  readerScreen.dataset.mode = settings.mode;
  readerScreen.style.setProperty("--reader-size", settings.fontSize + "px");
  themeBtn.textContent = settings.theme === "light" ? "Light" : settings.theme === "dark" ? "Dark" : "Sepia";
  modeBtn.textContent = settings.mode === "pages" ? "Pages" : "Scroll";
  const paging = settings.mode === "pages";
  prevPageBtn.hidden = !paging;
  nextPageBtn.hidden = !paging;
}

function libraryEntry(doc) {
  return {
    id: doc.id,
    title: doc.title,
    kind: doc.kind,
    charCount: doc.charCount,
    charOffset: doc.charOffset || 0,
    progress: progressPercent(doc.charOffset || 0, doc.charCount),
    updatedAt: doc.updatedAt
  };
}

function renderLibrary() {
  const list = readLibrary().slice().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  libraryList.replaceChildren();
  libraryEmpty.hidden = list.length > 0;
  for (const item of list) {
    const li = document.createElement("li");
    const open = document.createElement("button");
    open.type = "button";
    open.className = "open";
    open.dataset.id = item.id;
    open.innerHTML = "";
    const title = document.createElement("span");
    title.textContent = item.title;
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = (item.kind || "text") + " · " + (item.progress || 0) + "%";
    open.append(title, meta);
    open.addEventListener("click", () => openDocument(item.id));
    const del = document.createElement("button");
    del.type = "button";
    del.className = "delete";
    del.dataset.id = item.id;
    del.textContent = "Delete";
    del.addEventListener("click", () => removeDocument(item.id, item.title));
    li.append(open, del);
    libraryList.append(li);
  }
}

function showLibrary() {
  saveProgress();
  current = null;
  writeLastId("");
  readerScreen.hidden = true;
  libraryScreen.hidden = false;
  renderLibrary();
}

function showReader() {
  libraryScreen.hidden = true;
  readerScreen.hidden = false;
}

function textOffsetAtTop() {
  const rect = book.getBoundingClientRect();
  const x = Math.min(rect.right - 8, rect.left + 24);
  const y = Math.min(rect.bottom - 8, rect.top + 10);
  let range = null;
  if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
  else if (document.caretPositionFromPoint) {
    const pos = document.caretPositionFromPoint(x, y);
    if (pos) {
      range = document.createRange();
      range.setStart(pos.offsetNode, pos.offset);
    }
  }
  if (!range || !bookText.contains(range.startContainer) && range.startContainer !== bookText) {
    const max = Math.max(1, book.scrollHeight - book.clientHeight);
    return Math.round((book.scrollTop / max) * (current ? current.charCount : 0));
  }
  return offsetIn(bookText, range.startContainer, range.startOffset);
}

function offsetIn(root, node, offset) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let total = 0;
  let currentNode = walker.nextNode();
  while (currentNode) {
    if (currentNode === node) return total + offset;
    total += currentNode.data.length;
    currentNode = walker.nextNode();
  }
  if (node === root) return Math.min(total, offset);
  return total;
}

function rangeAtOffset(root, charOffset) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = Math.max(0, charOffset);
  let node = walker.nextNode();
  while (node) {
    if (remaining <= node.data.length) {
      const range = document.createRange();
      range.setStart(node, remaining);
      range.collapse(true);
      return range;
    }
    remaining -= node.data.length;
    node = walker.nextNode();
  }
  const range = document.createRange();
  range.selectNodeContents(root);
  range.collapse(false);
  return range;
}

function restoreOffset(charOffset) {
  restoring = true;
  const range = rangeAtOffset(bookText, charOffset);
  const marker = document.createElement("span");
  marker.textContent = "\u200b";
  range.insertNode(marker);
  const bookRect = book.getBoundingClientRect();
  const markerRect = marker.getBoundingClientRect();
  book.scrollTop += markerRect.top - bookRect.top;
  marker.remove();
  bookText.normalize();
  updateProgress(charOffset);
  requestAnimationFrame(() => {
    restoring = false;
  });
}

function updateProgress(charOffset) {
  if (!current) return;
  const offset = Math.min(current.charCount, Math.max(0, charOffset));
  current.charOffset = offset;
  const pct = progressPercent(offset, current.charCount);
  progressLabel.textContent = pct + "%";
  progressBar.style.width = pct + "%";
  readerScreen.dataset.offset = String(offset);
  readerScreen.dataset.progress = String(pct);
}

function persistLibrary() {
  if (!current) return;
  const list = readLibrary().filter((item) => item.id !== current.id);
  list.push(libraryEntry(current));
  writeLibrary(list);
  writeLastId(current.id);
}

function saveProgress() {
  if (!current || restoring) return;
  updateProgress(textOffsetAtTop());
  current.updatedAt = Date.now();
  persistLibrary();
  saveDocument({
    id: current.id,
    title: current.title,
    kind: current.kind,
    text: current.text,
    charCount: current.charCount,
    charOffset: current.charOffset,
    updatedAt: current.updatedAt
  }).catch(() => {});
}

function scheduleSave() {
  if (restoring) return;
  updateProgress(textOffsetAtTop());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveProgress, 120);
}

async function openParsed(parsed) {
  const now = Date.now();
  const doc = {
    id: newId(),
    title: parsed.title,
    kind: parsed.kind,
    text: parsed.text,
    charCount: parsed.text.length,
    charOffset: 0,
    updatedAt: now
  };
  await saveDocument(doc);
  persistAndOpen(doc);
}

function persistAndOpen(doc) {
  current = doc;
  const list = readLibrary().filter((item) => item.id !== doc.id);
  list.push(libraryEntry(doc));
  writeLibrary(list);
  writeLastId(doc.id);
  readerTitle.textContent = doc.title;
  bookText.textContent = doc.text;
  showReader();
  applySettings();
  requestAnimationFrame(() => restoreOffset(doc.charOffset || 0));
}

async function openDocument(id) {
  setStatus("");
  const doc = await loadDocument(id);
  if (!doc) {
    writeLibrary(readLibrary().filter((item) => item.id !== id));
    renderLibrary();
    setStatus("That document is no longer stored on this phone.");
    return;
  }
  persistAndOpen(doc);
}

async function removeDocument(id, title) {
  if (!confirm("Delete “" + title + "” from this phone?")) return;
  await deleteDocument(id);
  writeLibrary(readLibrary().filter((item) => item.id !== id));
  if (readLastId() === id) writeLastId("");
  renderLibrary();
}

function turnPage(direction) {
  const delta = Math.max(120, book.clientHeight - 24) * direction;
  book.scrollTop = Math.max(0, book.scrollTop + delta);
  scheduleSave();
}

document.getElementById("readPasteBtn").addEventListener("click", async () => {
  try {
    setStatus("");
    await openParsed(parsePaste(pasteBox.value));
    pasteBox.value = "";
  } catch (error) {
    setStatus(error.message || "Could not read that text.");
  }
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files && fileInput.files[0];
  fileInput.value = "";
  if (!file) return;
  try {
    setStatus("Opening " + file.name + "…");
    await openParsed(await parseFile(file));
    setStatus("");
  } catch (error) {
    setStatus(error.message || "Could not open that file.");
  }
});

document.getElementById("backBtn").addEventListener("click", showLibrary);
document.getElementById("smallerBtn").addEventListener("click", () => {
  const offset = current ? textOffsetAtTop() : 0;
  settings.fontSize = Math.max(16, settings.fontSize - 2);
  writeSettings(settings);
  applySettings();
  if (current) restoreOffset(offset);
});
document.getElementById("largerBtn").addEventListener("click", () => {
  const offset = current ? textOffsetAtTop() : 0;
  settings.fontSize = Math.min(32, settings.fontSize + 2);
  writeSettings(settings);
  applySettings();
  if (current) restoreOffset(offset);
});
themeBtn.addEventListener("click", () => {
  const index = THEMES.indexOf(settings.theme);
  settings.theme = THEMES[(index + 1) % THEMES.length];
  writeSettings(settings);
  applySettings();
});
modeBtn.addEventListener("click", () => {
  const offset = current ? textOffsetAtTop() : 0;
  settings.mode = settings.mode === "pages" ? "scroll" : "pages";
  writeSettings(settings);
  applySettings();
  if (current) restoreOffset(offset);
});
document.getElementById("prevBtn").addEventListener("click", () => turnPage(-1));
document.getElementById("nextBtn").addEventListener("click", () => turnPage(1));
prevPageBtn.addEventListener("click", () => turnPage(-1));
nextPageBtn.addEventListener("click", () => turnPage(1));

book.addEventListener("scroll", scheduleSave, { passive: true });
window.addEventListener("pagehide", saveProgress);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveProgress();
});

let touchX = 0;
book.addEventListener("touchstart", (event) => {
  touchX = event.changedTouches[0].clientX;
}, { passive: true });
book.addEventListener("touchend", (event) => {
  if (settings.mode !== "pages") return;
  const dx = event.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) < 40) return;
  turnPage(dx < 0 ? 1 : -1);
}, { passive: true });

applySettings();
renderLibrary();

const lastId = readLastId();
if (lastId) {
  openDocument(lastId).catch(() => {
    writeLastId("");
    showLibrary();
  });
}
