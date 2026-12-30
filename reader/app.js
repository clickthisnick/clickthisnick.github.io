import {
  applyStripRules,
  displayOffsetToOriginal,
  normalizeStripRules,
  originalOffsetToDisplay,
  stripRuleMatches,
  stripRuleText,
  parseFile,
  parsePaste
} from "/reader/parse.js";
import {
  bookmarksForDoc,
  clearBookmarks,
  clearPosition,
  deleteDocument,
  loadDocument,
  newId,
  normalizeBookmark,
  normalizeBookmarks,
  progressPercent,
  readLastId,
  readLibrary,
  readPosition,
  readSettings,
  saveDocument,
  storageAvailable,
  writeBookmarks,
  writeLastId,
  writeLibrary,
  writePosition,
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
const pageLabel = document.getElementById("pageLabel");
const progressBar = document.getElementById("progressBar");
const book = document.getElementById("book");
const bookText = document.getElementById("bookText");
const modeBtn = document.getElementById("modeBtn");
const readerMoreBtn = document.getElementById("readerMoreBtn");
const libraryMoreBtn = document.getElementById("libraryMoreBtn");
const readerMenu = document.getElementById("readerMenu");
const libraryMenu = document.getElementById("libraryMenu");
const readerMenuChrome = document.getElementById("readerMenuChrome");
const libraryMenuChrome = document.getElementById("libraryMenuChrome");
const fontSizeLabel = document.getElementById("fontSizeLabel");
const cleanSheet = document.getElementById("cleanSheet");
const bookmarksSheet = document.getElementById("bookmarksSheet");
const bookmarksBtn = document.getElementById("bookmarksBtn");
const bookmarkList = document.getElementById("bookmarkList");
const bookmarksEmpty = document.getElementById("bookmarksEmpty");
const bookmarkStatus = document.getElementById("bookmarkStatus");
const copyAllBookmarksBtn = document.getElementById("copyAllBookmarksBtn");
const clearBookmarksBtn = document.getElementById("clearBookmarksBtn");
const bookmarkFlash = document.getElementById("bookmarkFlash");
const stripInput = document.getElementById("stripInput");
const stripRuleList = document.getElementById("stripRuleList");
const selectionBar = document.getElementById("selectionBar");
const clearStripBtn = document.getElementById("clearStripBtn");
const selectionPreview = document.getElementById("selectionPreview");
const selectAcrossBtn = document.getElementById("selectAcrossBtn");
const bookmarkSelectionBtn = document.getElementById("bookmarkSelectionBtn");

const THEMES = ["light", "dark", "sepia"];
const MISSING_BOOK = "That book is not saved in this browser. It may be on another device, or this browser's data was cleared.";
let settings = readSettings();
let current = null;
let saveTimer = 0;
let restoring = false;
let restoreOffsetTarget = 0;
let restoreUntil = 0;
let userMoved = false;
let turnLock = 0;
let fileOpenSeq = 0;
let pageStarts = [0];
let stripMap = [];
let reflowing = false;
let cachedSelection = "";
let cachedSelectionRange = null;
let pagesSelectScroll = false;
let pagesSelectAnchor = 0;
let holdingSelectionBar = false;
let bookmarkFlashTimer = 0;
let jumpHighlightId = "";

function setStatus(message) {
  libraryStatus.textContent = message || "";
}

const THEME_COLORS = { light: "#ffffff", dark: "#111111", sepia: "#f4ecd8" };

function applySettings() {
  document.body.dataset.theme = settings.theme;
  readerScreen.dataset.theme = settings.theme;
  readerScreen.dataset.mode = settings.mode;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", THEME_COLORS[settings.theme] || THEME_COLORS.light);
  readerScreen.style.setProperty("--reader-size", settings.fontSize + "px");
  fontSizeLabel.textContent = String(settings.fontSize);
  modeBtn.textContent = settings.mode === "pages" ? "Pages" : "Scroll";
  document.querySelectorAll("[data-theme-choice]").forEach((button) => {
    button.setAttribute("aria-pressed", button.dataset.themeChoice === settings.theme ? "true" : "false");
  });
  if (settings.mode !== "pages") layoutPages();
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

function docIdFromHash() {
  const raw = String(location.hash || "").replace(/^#/, "");
  if (!raw) return "";
  const params = new URLSearchParams(raw);
  return (params.get("doc") || "").trim();
}

function syncDocUrl(id) {
  const next = location.pathname + location.search + (id ? "#doc=" + encodeURIComponent(id) : "");
  const now = location.pathname + location.search + location.hash;
  if (now !== next) history.replaceState(null, "", next);
}

function showLibrary(note, keepLast) {
  saveProgress();
  current = null;
  restoring = false;
  closeSheets();
  clearBookmarkHighlights();
  if (!keepLast) writeLastId("");
  syncDocUrl("");
  readerScreen.hidden = true;
  libraryScreen.hidden = false;
  renderLibrary();
  setStatus(note || "");
  releaseWakeLock();
}

function showReader() {
  libraryScreen.hidden = true;
  readerScreen.hidden = false;
  syncWakeLock();
}

function textNode() {
  return bookText.firstChild && bookText.firstChild.nodeType === Node.TEXT_NODE
    ? bookText.firstChild
    : null;
}

function contentTop() {
  const rect = book.getBoundingClientRect();
  const pad = parseFloat(getComputedStyle(book).paddingTop) || 0;
  return rect.top + pad + 1;
}

function offsetAtY(targetY) {
  const node = textNode();
  if (!node || !node.data.length) return 0;
  let lo = 0;
  let hi = node.data.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const range = document.createRange();
    range.setStart(node, mid);
    range.setEnd(node, Math.min(node.data.length, mid + 1));
    const rect = range.getBoundingClientRect();
    if (!rect.height && !rect.width) {
      lo = mid + 1;
      continue;
    }
    if (rect.bottom < targetY) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function textOffsetAtTop() {
  if (!current) return 0;
  return Math.min(current.charCount, Math.max(0, offsetAtY(contentTop())));
}

function firstVisibleMarker() {
  const text = bookText.textContent || "";
  const offset = textOffsetAtTop();
  const slice = text.slice(offset, offset + 240);
  const match = slice.match(/(?:PARA-MARKER|PAGE-MARKER|Alpha|Bravo|Marker)-\d+|(?:PARA-MARKER|PAGE-MARKER)-\d+|Marker \d+|Alpha \d+|Bravo \d+/);
  return match ? match[0] : slice.split("\n").find(Boolean) || "";
}

function rectAtOffset(charOffset) {
  const node = textNode();
  if (!node || !node.data.length) return null;
  const start = Math.min(node.data.length - 1, Math.max(0, charOffset));
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, Math.min(node.data.length, start + 1));
  const rect = range.getBoundingClientRect();
  if (rect.height || rect.width) return rect;
  return null;
}

function lineTopAtOffset(charOffset) {
  const rect = rectAtOffset(charOffset);
  if (!rect) return book.scrollTop;
  const bookRect = book.getBoundingClientRect();
  return rect.top - bookRect.top + book.scrollTop;
}

function pageHeight() {
  return Math.max(1, book.clientHeight);
}

function maxScroll() {
  return Math.max(0, book.scrollHeight - pageHeight());
}

function contentY(rect, bookRect) {
  return rect.top - bookRect.top + book.scrollTop;
}

function measureLines() {
  const range = document.createRange();
  range.selectNodeContents(bookText);
  const bookRect = book.getBoundingClientRect();
  const lines = [];
  for (const rect of range.getClientRects()) {
    if (rect.height < 1) continue;
    const top = contentY(rect, bookRect);
    const bottom = top + rect.height;
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.top - top) < 0.6) {
      last.bottom = Math.max(last.bottom, bottom);
    } else {
      lines.push({ top, bottom });
    }
  }
  return lines;
}

function layoutPages() {
  if (settings.mode !== "pages") {
    pageStarts = [0];
    book.style.removeProperty("--page-clip-bottom");
    book.dataset.clipBottom = "0";
    return;
  }
  const lines = measureLines();
  const view = pageHeight();
  const starts = [0];
  let start = 0;
  let index = 0;
  while (index < lines.length) {
    while (index < lines.length && lines[index].bottom <= start + 0.5) index += 1;
    if (index >= lines.length) break;
    let next = index;
    while (
      next < lines.length &&
      lines[next].top >= start - 0.6 &&
      lines[next].bottom <= start + view + 0.6
    ) {
      next += 1;
    }
    if (next === index) next = index + 1;
    if (next >= lines.length) break;
    const nextStart = Math.max(start + 1, lines[next].top);
    starts.push(nextStart);
    start = nextStart;
    index = next;
  }
  pageStarts = starts;
  applyPageClip();
}

function pageIndexForScroll(scrollTop) {
  let index = 0;
  for (let i = 0; i < pageStarts.length; i++) {
    if (pageStarts[i] <= scrollTop + 1) index = i;
    else break;
  }
  return index;
}

function applyPageClip() {
  if (settings.mode !== "pages") {
    book.style.removeProperty("--page-clip-bottom");
    book.dataset.clipBottom = "0";
    return;
  }
  const index = pageIndexForScroll(book.scrollTop);
  const start = pageStarts[index] || 0;
  const next = pageStarts[index + 1];
  const visible = next == null ? pageHeight() : Math.max(1, next - start);
  const clip = Math.max(0, pageHeight() - visible);
  book.style.setProperty("--page-clip-bottom", clip + "px");
  book.dataset.clipBottom = String(clip);
}

function snapToPage(scrollTop) {
  if (settings.mode !== "pages" || pageStarts.length === 0) return scrollTop;
  return pageStarts[pageIndexForScroll(scrollTop)] || 0;
}

function pageIndexForContentY(y) {
  let index = 0;
  for (let i = 0; i < pageStarts.length; i++) {
    if (pageStarts[i] <= y + 1) index = i;
    else break;
  }
  return index;
}

function applyScrollForOffset(charOffset) {
  const bookRect = book.getBoundingClientRect();
  const charRect = rectAtOffset(charOffset);
  const pad = parseFloat(getComputedStyle(book).paddingTop) || 0;
  const lineTop = lineTopAtOffset(charOffset);
  if (settings.mode === "pages") {
    layoutPages();
    book.scrollTop = pageStarts[pageIndexForContentY(lineTop)] || 0;
    applyPageClip();
    return;
  }
  if (charRect) book.scrollTop += charRect.top - (bookRect.top + pad);
}

function pageReadout() {
  if (settings.mode === "pages") {
    if (!pagesSelectScroll) layoutPages();
    const total = Math.max(1, pageStarts.length);
    const currentPage = Math.min(total, pageIndexForScroll(book.scrollTop) + 1);
    return { current: currentPage, total };
  }
  const height = Math.max(1, pageHeight());
  const total = Math.max(1, Math.ceil((book.scrollHeight - 1) / height));
  const atEnd = book.scrollTop + height >= book.scrollHeight - 2;
  const currentPage = atEnd ? total : Math.min(total, Math.max(1, Math.floor(book.scrollTop / height) + 1));
  return { current: currentPage, total };
}

function updatePageLabel() {
  if (!pageLabel) return;
  if (!current) {
    pageLabel.textContent = "Page 1 of 1";
    return;
  }
  const page = pageReadout();
  const pct = progressPercent(current.charOffset || 0, current.charCount);
  pageLabel.textContent = "Page " + page.current + " of " + page.total + " · " + pct + "%";
  readerScreen.dataset.page = String(page.current);
  readerScreen.dataset.pages = String(page.total);
}

function updateProgress(charOffset) {
  if (!current) return;
  const offset = Math.min(current.charCount, Math.max(0, charOffset));
  current.charOffset = offset;
  const pct = progressPercent(offset, current.charCount);
  progressLabel.textContent = pct + "%";
  updatePageLabel();
  progressBar.style.width = pct + "%";
  readerScreen.dataset.offset = String(offset);
  readerScreen.dataset.progress = String(pct);
  readerScreen.dataset.marker = firstVisibleMarker();
}

function persistLibrary() {
  if (!current) return;
  const list = readLibrary().filter((item) => item.id !== current.id);
  list.push(libraryEntry(current));
  try {
    writeLibrary(list);
    writeLastId(current.id);
    writePosition(current.id, current.charOffset || 0);
  } catch (error) {
    setStatus(storageMessage(error));
  }
}

function storageMessage(error) {
  const name = error && error.name;
  if (name === "QuotaExceededError" || /quota/i.test(String(error && error.message))) {
    return "This browser is out of storage, so the book could not be saved.";
  }
  return "This browser could not save the book locally.";
}

function saveProgress() {
  if (!current || restoring) return;
  if (settings.mode === "pages" && !pagesSelectScroll) {
    layoutPages();
    book.scrollTop = snapToPage(book.scrollTop);
    applyPageClip();
  }
  updateProgress(textOffsetAtTop());
  current.originalOffset = displayOffsetToOriginal(stripMap, current.charOffset || 0);
  current.updatedAt = Date.now();
  persistLibrary();
  return saveDocument({
    id: current.id,
    title: current.title,
    kind: current.kind,
    text: current.text,
    charCount: current.charCount,
    charOffset: current.charOffset,
    originalText: current.originalText || current.text,
    originalOffset: current.originalOffset || 0,
    stripRules: [...(current.stripRules || [])],
    bookmarks: normalizeBookmarks(current.bookmarks || []),
    updatedAt: current.updatedAt
  }).catch((error) => {
    setStatus(storageMessage(error));
  });
}

function scheduleSave() {
  if (restoring || !current) return;
  userMoved = true;
  if (settings.mode === "pages" && !pagesSelectScroll) {
    layoutPages();
    book.scrollTop = snapToPage(book.scrollTop);
    applyPageClip();
  }
  updateProgress(textOffsetAtTop());
  persistLibrary();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveProgress, 80);
}

function savedOffset(doc) {
  const local = readPosition(doc.id);
  if (local != null) return local;
  const entry = readLibrary().find((item) => item.id === doc.id);
  if (entry && Number.isFinite(entry.charOffset)) return entry.charOffset;
  return doc.charOffset || 0;
}

async function waitForLayout() {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with fallback fonts.
    }
  }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (typeof ResizeObserver === "function") {
    await new Promise((resolve) => {
      let last = "";
      let frames = 0;
      const observer = new ResizeObserver(() => {
        const next = book.clientWidth + "x" + book.clientHeight + "x" + book.scrollHeight;
        if (next === last) frames += 1;
        else {
          last = next;
          frames = 0;
        }
        if (frames >= 2) {
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(book);
      observer.observe(bookText);
      setTimeout(() => {
        observer.disconnect();
        resolve();
      }, 400);
    });
  }
}

async function restoreWhenReady(charOffset) {
  restoring = true;
  userMoved = false;
  restoreOffsetTarget = charOffset || 0;
  restoreUntil = Date.now() + 1500;
  readerScreen.dataset.ready = "0";
  updateProgress(restoreOffsetTarget);
  await waitForLayout();
  if (!current) return;
  applyScrollForOffset(restoreOffsetTarget);
  updateProgress(restoreOffsetTarget);
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      if (current) {
        applyScrollForOffset(restoreOffsetTarget);
        updateProgress(textOffsetAtTop() || restoreOffsetTarget);
      }
      restoring = false;
      readerScreen.dataset.ready = "1";
      resolve();
    });
  });
}

function reapplyRestoreIfNeeded() {
  if (!current || userMoved) return;
  if (!restoring && Date.now() > restoreUntil) return;
  restoring = true;
  applyScrollForOffset(restoreOffsetTarget);
  updateProgress(restoreOffsetTarget);
  requestAnimationFrame(() => {
    restoring = false;
  });
}

async function openParsed(parsed) {
  const now = Date.now();
  const doc = {
    id: newId(),
    title: parsed.title,
    kind: parsed.kind,
    text: parsed.text,
    originalText: parsed.text,
    stripRules: [],
    bookmarks: [],
    charCount: parsed.text.length,
    charOffset: 0,
    originalOffset: 0,
    updatedAt: now
  };
  try {
    await saveDocument(doc);
    requestPersistentStorage();
  } catch (error) {
    setStatus(storageMessage(error) + " You can still read it until this page is closed.");
  }
  persistAndOpen(doc);
}

function originalTextOf(doc) {
  return doc.originalText || doc.text || "";
}

function renderDocText(doc) {
  const applied = applyStripRules(originalTextOf(doc), doc.stripRules || []);
  stripMap = applied.map;
  doc.originalText = originalTextOf(doc);
  doc.text = applied.text;
  doc.charCount = applied.text.length;
  doc.stripRules = normalizeStripRules(doc.stripRules || []);
  return applied;
}

function displayOffsetForDoc(doc) {
  if (Number.isFinite(doc.originalOffset)) return originalOffsetToDisplay(stripMap, doc.originalOffset);
  return savedOffset(doc);
}

function persistAndOpen(doc) {
  current = doc;
  current.bookmarks = bookmarksForDoc(doc);
  writeBookmarks(doc.id, current.bookmarks);
  renderDocText(doc);
  const offset = displayOffsetForDoc(doc);
  doc.charOffset = offset;
  doc.originalOffset = displayOffsetToOriginal(stripMap, offset);
  const list = readLibrary().filter((item) => item.id !== doc.id);
  list.push(libraryEntry(doc));
  try {
    writeLibrary(list);
    writeLastId(doc.id);
    writePosition(doc.id, offset);
  } catch (error) {
    setStatus(storageMessage(error));
  }
  readerTitle.textContent = doc.title;
  bookText.textContent = doc.text;
  readerScreen.dataset.ready = "0";
  showReader();
  applySettings();
  syncDocUrl(doc.id);
  updateBookmarksButton();
  restoreWhenReady(offset).then(() => paintBookmarkHighlights());
}

function refreshPages() {
  if (!current || settings.mode !== "pages") {
    layoutPages();
    return;
  }
  const offset = current.charOffset || 0;
  layoutPages();
  book.scrollTop = snapToPage(book.scrollTop);
  applyPageClip();
  if (!userMoved) applyScrollForOffset(offset);
}

async function openDocument(id, missingNote) {
  setStatus("");
  let doc = null;
  try {
    doc = await loadDocument(id);
  } catch (error) {
    showLibrary(storageMessage(error), true);
    return false;
  }
  if (!doc) {
    writeLibrary(readLibrary().filter((item) => item.id !== id));
    clearPosition(id);
    showLibrary(missingNote || "That document is no longer stored on this phone.", Boolean(missingNote));
    return false;
  }
  persistAndOpen(doc);
  return true;
}

async function bootFromUrl() {
  const hashed = docIdFromHash();
  if (!hashed && new URLSearchParams(location.search).get("library") === "1") {
    showLibrary();
    return;
  }
  if (hashed) {
    await openDocument(hashed, MISSING_BOOK);
    return;
  }
  const lastId = readLastId();
  if (!lastId) return;
  try {
    await openDocument(lastId);
  } catch {
    writeLastId("");
    showLibrary();
  }
}

async function removeDocument(id, title) {
  if (!confirm("Delete “" + title + "” from this phone?")) return;
  try {
    await deleteDocument(id);
  } catch (error) {
    setStatus(storageMessage(error));
    return;
  }
  writeLibrary(readLibrary().filter((item) => item.id !== id));
  clearPosition(id);
  clearBookmarks(id);
  if (readLastId() === id) writeLastId("");
  if (current && current.id === id) {
    current = null;
    showLibrary("Deleted “" + title + "”.");
    return;
  }
  renderLibrary();
}

function turnPage(direction) {
  const now = Date.now();
  if (now - turnLock < 180) return;
  turnLock = now;
  if (settings.mode === "pages") {
    layoutPages();
    const currentPage = pageIndexForScroll(book.scrollTop);
    const nextPage = Math.min(pageStarts.length - 1, Math.max(0, currentPage + direction));
    book.scrollTop = pageStarts[nextPage] || 0;
    applyPageClip();
  } else {
    const delta = Math.max(120, pageHeight() - 24) * direction;
    book.scrollTop = Math.min(maxScroll(), Math.max(0, book.scrollTop + delta));
  }
  userMoved = true;
  saveProgress();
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

async function openBookFile(file) {
  if (!file) return;
  const seq = ++fileOpenSeq;
  try {
    setStatus("Opening " + file.name + "…");
    const parsed = await parseFile(file);
    if (seq !== fileOpenSeq) return;
    await openParsed(parsed);
    if (seq !== fileOpenSeq) return;
    setStatus("");
  } catch (error) {
    if (seq !== fileOpenSeq) return;
    setStatus(error.message || "Could not open that file.");
  }
}

fileInput.addEventListener("change", async () => {
  const file = fileInput.files && fileInput.files[0];
  fileInput.value = "";
  await openBookFile(file);
});

if ("launchQueue" in window && window.launchQueue && window.launchQueue.setConsumer) {
  window.launchQueue.setConsumer(async (params) => {
    if (!params || !params.files || !params.files.length) return;
    const file = await params.files[0].getFile();
    await openBookFile(file);
  });
}

document.getElementById("backBtn").addEventListener("click", () => showLibrary());
document.getElementById("smallerBtn").addEventListener("click", () => {
  const offset = current ? textOffsetAtTop() : 0;
  settings.fontSize = Math.max(16, settings.fontSize - 2);
  writeSettings(settings);
  applySettings();
  if (current) reflowKeepingAnchor(offset);
});
document.getElementById("largerBtn").addEventListener("click", () => {
  const offset = current ? textOffsetAtTop() : 0;
  settings.fontSize = Math.min(32, settings.fontSize + 2);
  writeSettings(settings);
  applySettings();
  if (current) reflowKeepingAnchor(offset);
});
function menuChromeFor(menu) {
  return menu === readerMenu ? readerMenuChrome : libraryMenuChrome;
}

function updateMenuChrome(menu) {
  const chrome = menuChromeFor(menu);
  if (!chrome) return;
  if (menu.hidden) {
    chrome.hidden = true;
    return;
  }
  const rect = menu.getBoundingClientRect();
  chrome.style.top = rect.top + "px";
  chrome.style.left = rect.left + "px";
  chrome.style.width = rect.width + "px";
  chrome.style.height = rect.height + "px";
  const overflow = menu.scrollHeight > menu.clientHeight + 1;
  const track = chrome.querySelector(".menu-track");
  const thumb = chrome.querySelector(".menu-thumb");
  const more = chrome.querySelector(".menu-more");
  chrome.hidden = !overflow;
  if (!overflow) return;
  const trackHeight = Math.max(1, track.clientHeight);
  const thumbHeight = Math.max(24, Math.round(trackHeight * (menu.clientHeight / menu.scrollHeight)));
  const maxScroll = Math.max(1, menu.scrollHeight - menu.clientHeight);
  const thumbTop = Math.round((trackHeight - thumbHeight) * (menu.scrollTop / maxScroll));
  thumb.style.height = thumbHeight + "px";
  thumb.style.transform = "translateY(" + thumbTop + "px)";
  const atBottom = menu.scrollTop + menu.clientHeight >= menu.scrollHeight - 2;
  more.hidden = atBottom;
}

function updateOpenMenuChrome() {
  updateMenuChrome(readerMenu);
  updateMenuChrome(libraryMenu);
}

function closeMenus() {
  readerMenu.hidden = true;
  libraryMenu.hidden = true;
  readerMoreBtn.setAttribute("aria-expanded", "false");
  libraryMoreBtn.setAttribute("aria-expanded", "false");
  updateOpenMenuChrome();
}

function toggleMenu(button, menu) {
  const open = menu.hidden;
  closeMenus();
  if (!open) return;
  menu.hidden = false;
  button.setAttribute("aria-expanded", "true");
  if (menu === readerMenu) {
    updatePageLabel();
    updateBookmarksButton();
  }
  updateMenuChrome(menu);
}

readerMoreBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleMenu(readerMoreBtn, readerMenu);
});
libraryMoreBtn.addEventListener("click", (event) => {
  event.stopPropagation();
  toggleMenu(libraryMoreBtn, libraryMenu);
});
for (const menu of [readerMenu, libraryMenu]) {
  menu.addEventListener("scroll", () => updateMenuChrome(menu), { passive: true });
}
for (const chrome of [readerMenuChrome, libraryMenuChrome]) {
  chrome.querySelector(".menu-more").addEventListener("click", (event) => {
    event.stopPropagation();
    const menu = chrome === readerMenuChrome ? readerMenu : libraryMenu;
    menu.scrollBy({ top: Math.max(80, menu.clientHeight * 0.7), behavior: "smooth" });
  });
}
window.addEventListener("resize", updateOpenMenuChrome);
if (typeof ResizeObserver === "function") {
  const menuObserver = new ResizeObserver(() => updateOpenMenuChrome());
  menuObserver.observe(readerMenu);
  menuObserver.observe(libraryMenu);
}
document.addEventListener("click", (event) => {
  if (event.target.closest(".menu") || event.target.closest(".menu-chrome") || event.target.closest(".more-btn")) return;
  closeMenus();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMenus();
    closeSheets();
  }
});
document.querySelectorAll("[data-theme-choice]").forEach((button) => {
  button.addEventListener("click", () => {
    settings.theme = button.dataset.themeChoice;
    writeSettings(settings);
    applySettings();
  });
});
document.getElementById("copyLinkBtn").addEventListener("click", async () => {
  const link = location.href;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(link);
  } catch {
    // Clipboard can be unavailable; the address bar still has the book URL.
  }
  closeMenus();
});
modeBtn.addEventListener("click", () => {
  const offset = current ? textOffsetAtTop() : 0;
  settings.mode = settings.mode === "pages" ? "scroll" : "pages";
  writeSettings(settings);
  applySettings();
  if (current) restoreWhenReady(offset).then(() => paintBookmarkHighlights());
});
function previewRule(rule) {
  const compact = stripRuleText(rule).replace(/\s+/g, " ").trim();
  return compact.length > 42 ? compact.slice(0, 41) + "…" : compact;
}

function matchLabel(count) {
  return count === 1 ? "1 match" : count + " matches";
}

function renderStripRules() {
  const rules = current ? current.stripRules || [] : [];
  const original = current ? originalTextOf(current) : "";
  stripRuleList.replaceChildren();
  for (const [index, rule] of rules.entries()) {
    const matches = stripRuleMatches(original, rule);
    const item = document.createElement("li");
    const label = document.createElement("button");
    label.type = "button";
    label.className = "rule-text";
    label.dataset.previewIndex = String(index);
    label.textContent = stripRuleText(rule);
    const count = document.createElement("span");
    count.className = "rule-count";
    count.textContent = matches.length + " removed";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.dataset.ruleIndex = String(index);
    remove.setAttribute("aria-label", "Remove rule");
    remove.textContent = "×";
    const preview = document.createElement("pre");
    preview.className = "rule-matches";
    preview.hidden = true;
    preview.textContent = matches.length
      ? matches.map((match, matchIndex) => (matchIndex + 1) + ". " + match.replace(/\n/g, "↵\n")).join("\n\n")
      : "No matches in the original book.";
    const flags = document.createElement("div");
    flags.className = "rule-flags";
    for (const [flag, title] of [["stripBefore", "Blank line above"], ["stripAfter", "Blank line below"]]) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.dataset.flagIndex = String(index);
      toggle.dataset.flag = flag;
      toggle.setAttribute("aria-pressed", rule && rule[flag] ? "true" : "false");
      toggle.setAttribute("aria-label", (flag === "stripBefore" ? "Also delete blank line above match" : "Also delete blank line below match") + (rule && rule[flag] ? ", on" : ", off"));
      toggle.textContent = title + (rule && rule[flag] ? " · on" : "");
      flags.append(toggle);
    }
    item.append(label, count, remove, flags, preview);
    stripRuleList.append(item);
  }
  clearStripBtn.hidden = rules.length === 0;
}

function closeSheets() {
  if (cleanSheet) cleanSheet.hidden = true;
  if (bookmarksSheet) bookmarksSheet.hidden = true;
}

function openCleanSheet() {
  if (!current) return;
  closeMenus();
  hideSelectionBar();
  closeSheets();
  renderStripRules();
  stripInput.value = "";
  cleanSheet.hidden = false;
  stripInput.focus();
}

let stripChain = Promise.resolve();

function applyStripRulesToBook(rules) {
  const run = stripChain.then(() => applyStripRulesNow(rules));
  stripChain = run.catch(() => {});
  return run;
}

async function applyStripRulesNow(rules) {
  if (!current) return;
  const displayOffset = pagesSelectScroll ? pagesSelectAnchor : textOffsetAtTop();
  const originalOffset = displayOffsetToOriginal(stripMap, displayOffset);
  current.stripRules = normalizeStripRules(rules);
  renderDocText(current);
  bookText.textContent = current.text;
  const nextOffset = originalOffsetToDisplay(stripMap, originalOffset);
  current.charOffset = nextOffset;
  current.originalOffset = originalOffset;
  renderStripRules();
  await reflowKeepingAnchor(nextOffset);
  paintBookmarkHighlights();
  await saveProgress();
}

function liveSelectionText() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return "";
  const range = selection.getRangeAt(0);
  if (!bookText.contains(range.commonAncestorContainer) && range.commonAncestorContainer !== bookText) return "";
  return selection.toString();
}

function offsetInBookText(node, offset) {
  const text = textNode();
  if (!text) return 0;
  if (node === text) return Math.max(0, Math.min(text.data.length, offset || 0));
  if (node === bookText) return offset > 0 ? text.data.length : 0;
  if (bookText.contains(node)) {
    const range = document.createRange();
    range.selectNodeContents(bookText);
    try {
      range.setEnd(node, offset);
    } catch {
      return 0;
    }
    return range.toString().length;
  }
  return 0;
}

function liveSelectionRange() {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  if (!bookText.contains(range.commonAncestorContainer) && range.commonAncestorContainer !== bookText) return null;
  const start = Math.min(offsetInBookText(range.startContainer, range.startOffset), offsetInBookText(range.endContainer, range.endOffset));
  const end = Math.max(offsetInBookText(range.startContainer, range.startOffset), offsetInBookText(range.endContainer, range.endOffset));
  const node = textNode();
  const text = node ? node.data.slice(start, end) : selection.toString();
  if (!String(text || "").trim()) return null;
  return { start, end, text };
}

function selectionText() {
  return liveSelectionText().trim() || cachedSelection;
}

function selectionRange() {
  return liveSelectionRange() || cachedSelectionRange;
}

let lastSelectionRect = null;

function hideSelectionBar() {
  selectionBar.hidden = true;
  selectionBar.classList.remove("dock-top", "dock-bottom");
  selectionBar.style.top = "";
  selectionBar.style.bottom = "";
  delete selectionBar.dataset.dock;
}

function rectsOverlap(a, b, gap) {
  const pad = gap || 0;
  return !(a.right <= b.left + pad || a.left >= b.right - pad || a.bottom <= b.top + pad || a.top >= b.bottom - pad);
}

function viewportBox() {
  const view = window.visualViewport;
  if (view) {
    return {
      top: view.offsetTop,
      bottom: view.offsetTop + view.height,
      height: view.height
    };
  }
  return { top: 0, bottom: window.innerHeight, height: window.innerHeight };
}

function liveSelectionClientRect() {
  const selection = window.getSelection();
  if (selection && !selection.isCollapsed && selection.rangeCount) {
    const range = selection.getRangeAt(0);
    if (bookText.contains(range.commonAncestorContainer) || range.commonAncestorContainer === bookText) {
      const rect = range.getBoundingClientRect();
      if (rect.width || rect.height) {
        lastSelectionRect = {
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          left: rect.left,
          width: rect.width,
          height: rect.height
        };
        return lastSelectionRect;
      }
    }
  }
  return lastSelectionRect;
}

function paddedSelectionRect(rect) {
  const handle = 32;
  const callout = 52;
  return {
    top: rect.top - callout,
    right: rect.right + 12,
    bottom: rect.bottom + handle,
    left: rect.left - 12
  };
}

function dockSelectionBar(where) {
  const topDock = where === "top";
  selectionBar.classList.toggle("dock-top", topDock);
  selectionBar.classList.toggle("dock-bottom", !topDock);
  selectionBar.dataset.dock = topDock ? "top" : "bottom";
  if (topDock) {
    const readerBar = document.getElementById("readerBar").getBoundingClientRect();
    const progress = document.querySelector(".progress-wrap");
    const progressBottom = progress ? progress.getBoundingClientRect().bottom : readerBar.bottom;
    selectionBar.style.top = Math.max(readerBar.bottom, progressBottom) + "px";
    selectionBar.style.bottom = "auto";
  } else {
    selectionBar.style.top = "auto";
    selectionBar.style.bottom = "0px";
  }
}

function overlapArea(a, b) {
  const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return width * height;
}

function placeSelectionBar() {
  if (selectionBar.hidden) return;
  const selected = liveSelectionClientRect();
  const view = viewportBox();
  const inUpper = Boolean(selected && selected.bottom <= view.top + view.height * 0.6);
  let dock = inUpper ? "bottom" : "top";
  dockSelectionBar(dock);
  if (!selected) return;
  const padded = paddedSelectionRect(selected);
  let bar = selectionBar.getBoundingClientRect();
  if (rectsOverlap(bar, padded, 6) || rectsOverlap(bar, selected, 0)) {
    dock = dock === "bottom" ? "top" : "bottom";
    dockSelectionBar(dock);
    bar = selectionBar.getBoundingClientRect();
  }
  if (rectsOverlap(bar, selected, 0)) {
    const other = dock === "bottom" ? "top" : "bottom";
    dockSelectionBar(other);
    const otherBar = selectionBar.getBoundingClientRect();
    if (overlapArea(otherBar, selected) > overlapArea(bar, selected)) dockSelectionBar(dock);
  }
}

function unlockPagesForSelection() {
  if (settings.mode !== "pages" || pagesSelectScroll) return;
  pagesSelectAnchor = textOffsetAtTop();
  pagesSelectScroll = true;
  readerScreen.dataset.selecting = "1";
}

async function relockPagesAfterSelection() {
  if (!pagesSelectScroll) return;
  pagesSelectScroll = false;
  delete readerScreen.dataset.selecting;
  const anchor = pagesSelectAnchor;
  await restoreWhenReady(anchor);
  if (!current) return;
  showAnchorAtTop(anchor);
  saveProgress();
}

function updateSelectionBar() {
  if (!current || readerScreen.hidden || !cleanSheet.hidden || !bookmarksSheet.hidden) {
    hideSelectionBar();
    return;
  }
  const liveRange = liveSelectionRange();
  const live = liveRange ? liveRange.text.trim() : liveSelectionText().trim();
  if (live) {
    cachedSelection = live;
    if (liveRange) cachedSelectionRange = liveRange;
  }
  const text = live || (holdingSelectionBar ? cachedSelection : "");
  if (!text) {
    cachedSelection = "";
    cachedSelectionRange = null;
    holdingSelectionBar = false;
    lastSelectionRect = null;
    hideSelectionBar();
    relockPagesAfterSelection();
    return;
  }
  const count = stripRuleMatches(originalTextOf(current), text).length;
  selectionPreview.textContent = "Remove \"" + previewRule(text) + "\" (" + matchLabel(count) + ")";
  selectionBar.hidden = false;
  if (settings.mode === "pages") unlockPagesForSelection();
  placeSelectionBar();
}

function currentBookmarks() {
  return current ? normalizeBookmarks(current.bookmarks || []) : [];
}

function updateBookmarksButton() {
  if (!bookmarksBtn) return;
  const count = currentBookmarks().length;
  bookmarksBtn.textContent = count > 0 ? "Bookmarks · " + count : "Bookmarks";
}

function displayEndForOriginal(originalEnd) {
  if (!stripMap.length) return Math.max(0, originalEnd || 0);
  const target = Math.max(0, originalEnd || 0);
  for (let i = 0; i < stripMap.length; i++) {
    if (stripMap[i] >= target) return i;
  }
  return stripMap.length;
}

function displayRangeForBookmark(bookmark) {
  const start = originalOffsetToDisplay(stripMap, bookmark.originalOffset);
  const end = Math.max(start, displayEndForOriginal(bookmark.originalEnd || bookmark.originalOffset));
  return { start, end };
}

function pageForDisplayOffset(displayOffset) {
  const lineTop = lineTopAtOffset(displayOffset);
  if (settings.mode === "pages") {
    if (!pagesSelectScroll) layoutPages();
    const total = Math.max(1, pageStarts.length);
    const currentPage = Math.min(total, pageIndexForContentY(lineTop) + 1);
    return { current: currentPage, total };
  }
  const height = Math.max(1, pageHeight());
  const total = Math.max(1, Math.ceil((book.scrollHeight - 1) / height));
  const currentPage = Math.min(total, Math.max(1, Math.floor(Math.max(0, lineTop - (parseFloat(getComputedStyle(book).paddingTop) || 0)) / height) + 1));
  return { current: currentPage, total };
}

function bookmarkLocationLabel(bookmark) {
  if (!current) return "";
  const display = displayRangeForBookmark(bookmark).start;
  const page = pageForDisplayOffset(display);
  const pct = progressPercent(display, current.charCount);
  return "Page " + page.current + " of " + page.total + " · " + pct + "%";
}

function setBookmarkStatus(message) {
  if (bookmarkStatus) bookmarkStatus.textContent = message || "";
}

async function persistBookmarks() {
  if (!current) return;
  current.bookmarks = normalizeBookmarks(current.bookmarks || []);
  writeBookmarks(current.id, current.bookmarks);
  updateBookmarksButton();
  paintBookmarkHighlights();
  await saveProgress();
}

function findBookmarkRange(range, text) {
  const node = textNode();
  const display = node ? node.data : (current && current.text) || "";
  if (range && Number.isFinite(range.start) && Number.isFinite(range.end) && range.end > range.start) {
    return { start: range.start, end: range.end, text: display.slice(range.start, range.end) || text };
  }
  const needle = String(text || "").trim();
  if (!needle) return null;
  let start = display.indexOf(needle);
  if (start < 0) start = display.toLowerCase().indexOf(needle.toLowerCase());
  if (start < 0) return { start: textOffsetAtTop(), end: textOffsetAtTop() + needle.length, text: needle };
  return { start, end: start + needle.length, text: display.slice(start, start + needle.length) };
}

async function addBookmarkFromSelection(range, text) {
  if (!current) return;
  const found = findBookmarkRange(range, text);
  if (!found) return;
  const snippetSource = found.text || text;
  const bookmark = normalizeBookmark({
    id: newId(),
    text: snippetSource,
    snippet: snippetSource,
    charOffset: found.start,
    originalOffset: displayOffsetToOriginal(stripMap, found.start),
    originalEnd: displayOffsetToOriginal(stripMap, Math.max(found.start, found.end - 1)) + 1,
    length: Math.max(0, found.end - found.start),
    createdAt: Date.now()
  });
  if (!bookmark) return;
  const existing = currentBookmarks();
  const duplicate = existing.find((item) => item.originalOffset === bookmark.originalOffset && item.snippet === bookmark.snippet);
  current.bookmarks = duplicate ? existing : existing.concat(bookmark);
  await persistBookmarks();
}

function renderBookmarks() {
  const bookmarks = currentBookmarks();
  bookmarkList.replaceChildren();
  bookmarksEmpty.hidden = bookmarks.length > 0;
  copyAllBookmarksBtn.hidden = bookmarks.length === 0;
  clearBookmarksBtn.hidden = bookmarks.length === 0;
  for (const bookmark of bookmarks) {
    const item = document.createElement("li");
    item.dataset.bookmarkId = bookmark.id;
    const jump = document.createElement("button");
    jump.type = "button";
    jump.className = "bookmark-snippet";
    jump.dataset.jumpBookmark = bookmark.id;
    const snippet = document.createElement("span");
    snippet.textContent = bookmark.snippet;
    const meta = document.createElement("span");
    meta.className = "bookmark-meta";
    meta.textContent = bookmarkLocationLabel(bookmark);
    jump.append(snippet, meta);
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "copy-bookmark";
    copy.dataset.copyBookmark = bookmark.id;
    copy.setAttribute("aria-label", "Copy bookmark");
    copy.textContent = "Copy";
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-bookmark";
    remove.dataset.deleteBookmark = bookmark.id;
    remove.setAttribute("aria-label", "Delete bookmark");
    remove.textContent = "×";
    item.append(jump, copy, remove);
    bookmarkList.append(item);
  }
  updateBookmarksButton();
}

function openBookmarksSheet() {
  if (!current) return;
  closeMenus();
  hideSelectionBar();
  closeSheets();
  setBookmarkStatus("");
  renderBookmarks();
  bookmarksSheet.hidden = false;
}

function bookmarkCopyText(bookmark) {
  return bookmark.text || bookmark.snippet;
}

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to a selectable copy path.
  }
  return false;
}

function clearBookmarkHighlights() {
  jumpHighlightId = "";
  if (bookmarkFlash) {
    bookmarkFlash.replaceChildren();
    bookmarkFlash.hidden = true;
  }
  if (globalThis.CSS && CSS.highlights) {
    CSS.highlights.delete("reader-bookmark");
    CSS.highlights.delete("reader-bookmark-jump");
  }
  clearTimeout(bookmarkFlashTimer);
}

function rangeAtDisplay(start, end) {
  const node = textNode();
  if (!node || !node.data.length) return null;
  const from = Math.max(0, Math.min(node.data.length, start || 0));
  const to = Math.max(from, Math.min(node.data.length, end || from));
  if (to <= from) return null;
  const range = document.createRange();
  range.setStart(node, from);
  range.setEnd(node, to);
  return range;
}

function paintBookmarkHighlights() {
  if (!current || readerScreen.hidden) {
    clearBookmarkHighlights();
    return;
  }
  const ranges = [];
  let jumpRange = null;
  for (const bookmark of currentBookmarks()) {
    const span = displayRangeForBookmark(bookmark);
    const range = rangeAtDisplay(span.start, Math.max(span.start + 1, span.end));
    if (!range) continue;
    ranges.push(range);
    if (bookmark.id === jumpHighlightId) jumpRange = range;
  }
  if (globalThis.CSS && CSS.highlights && typeof Highlight === "function") {
    if (ranges.length) CSS.highlights.set("reader-bookmark", new Highlight(...ranges));
    else CSS.highlights.delete("reader-bookmark");
    if (jumpRange) CSS.highlights.set("reader-bookmark-jump", new Highlight(jumpRange));
    else CSS.highlights.delete("reader-bookmark-jump");
  }
}

function flashBookmarkRange(start, end) {
  if (!bookmarkFlash) return;
  const range = rangeAtDisplay(start, Math.max(start + 1, end));
  bookmarkFlash.replaceChildren();
  if (!range) {
    bookmarkFlash.hidden = true;
    return;
  }
  const shell = bookShell.getBoundingClientRect();
  for (const rect of range.getClientRects()) {
    if (rect.width < 1 && rect.height < 1) continue;
    const mark = document.createElement("span");
    mark.className = "bookmark-flash-rect";
    mark.style.left = (rect.left - shell.left) + "px";
    mark.style.top = (rect.top - shell.top) + "px";
    mark.style.width = Math.max(2, rect.width) + "px";
    mark.style.height = Math.max(2, rect.height) + "px";
    bookmarkFlash.append(mark);
  }
  bookmarkFlash.hidden = bookmarkFlash.childElementCount === 0;
  clearTimeout(bookmarkFlashTimer);
  bookmarkFlashTimer = setTimeout(() => {
    bookmarkFlash.replaceChildren();
    bookmarkFlash.hidden = true;
    jumpHighlightId = "";
    paintBookmarkHighlights();
  }, 1400);
}

async function jumpToBookmark(id) {
  if (!current) return;
  const bookmark = currentBookmarks().find((item) => item.id === id);
  if (!bookmark) return;
  closeSheets();
  closeMenus();
  const span = displayRangeForBookmark(bookmark);
  userMoved = true;
  jumpHighlightId = bookmark.id;
  readerScreen.dataset.bookmark = bookmark.id;
  await restoreWhenReady(span.start);
  if (!current) return;
  showAnchorAtTop(span.start);
  paintBookmarkHighlights();
  flashBookmarkRange(span.start, Math.max(span.start + 1, span.end));
  saveProgress();
}

bookmarksBtn.addEventListener("click", openBookmarksSheet);
document.getElementById("closeBookmarksBtn").addEventListener("click", () => {
  bookmarksSheet.hidden = true;
});
copyAllBookmarksBtn.addEventListener("click", async () => {
  const bookmarks = currentBookmarks();
  if (!bookmarks.length) return;
  const text = bookmarks.map((bookmark) => bookmarkCopyText(bookmark)).join("\n\n");
  const copied = await copyText(text);
  setBookmarkStatus(copied ? "Copied all bookmarks." : "Copy is unavailable in this browser.");
});
clearBookmarksBtn.addEventListener("click", async () => {
  if (!current) return;
  current.bookmarks = [];
  setBookmarkStatus("");
  renderBookmarks();
  await persistBookmarks();
});
bookmarkList.addEventListener("click", async (event) => {
  const copyBtn = event.target.closest("button[data-copy-bookmark]");
  if (copyBtn) {
    const bookmark = currentBookmarks().find((item) => item.id === copyBtn.dataset.copyBookmark);
    if (!bookmark) return;
    const copied = await copyText(bookmarkCopyText(bookmark));
    setBookmarkStatus(copied ? "Copied bookmark." : "Copy is unavailable in this browser.");
    return;
  }
  const deleteBtn = event.target.closest("button[data-delete-bookmark]");
  if (deleteBtn && current) {
    current.bookmarks = currentBookmarks().filter((item) => item.id !== deleteBtn.dataset.deleteBookmark);
    renderBookmarks();
    await persistBookmarks();
    return;
  }
  const jumpBtn = event.target.closest("button[data-jump-bookmark]");
  if (jumpBtn) await jumpToBookmark(jumpBtn.dataset.jumpBookmark);
});

document.getElementById("cleanBtn").addEventListener("click", openCleanSheet);
document.getElementById("closeCleanBtn").addEventListener("click", () => {
  cleanSheet.hidden = true;
});
document.getElementById("addStripBtn").addEventListener("click", () => {
  if (!current) return;
  const next = {
    text: stripInput.value,
    stripBefore: document.getElementById("stripBeforeNew").checked,
    stripAfter: document.getElementById("stripAfterNew").checked
  };
  stripInput.value = "";
  document.getElementById("stripBeforeNew").checked = false;
  document.getElementById("stripAfterNew").checked = false;
  applyStripRulesToBook([...(current.stripRules || []), next]);
});
clearStripBtn.addEventListener("click", () => {
  applyStripRulesToBook([]);
});
stripRuleList.addEventListener("click", (event) => {
  const previewButton = event.target.closest("button[data-preview-index]");
  if (previewButton) {
    const preview = previewButton.parentElement.querySelector(".rule-matches");
    if (preview) preview.hidden = !preview.hidden;
    return;
  }
  const flagButton = event.target.closest("button[data-flag]");
  if (flagButton && current) {
    const index = Number(flagButton.dataset.flagIndex);
    const next = (current.stripRules || []).map((rule, ruleIndex) => {
      if (ruleIndex !== index) return rule;
      return { ...rule, [flagButton.dataset.flag]: !rule[flagButton.dataset.flag] };
    });
    applyStripRulesToBook(next);
    return;
  }
  const button = event.target.closest("button[data-rule-index]");
  if (!button || !current) return;
  const index = Number(button.dataset.ruleIndex);
  const next = (current.stripRules || []).filter((_, ruleIndex) => ruleIndex !== index);
  applyStripRulesToBook(next);
});
function keepSelectionOnPress(event) {
  holdingSelectionBar = true;
  event.preventDefault();
}
for (const button of [bookmarkSelectionBtn, document.getElementById("removeSelectionBtn"), document.getElementById("dismissSelectionBtn"), selectAcrossBtn]) {
  button.addEventListener("pointerdown", keepSelectionOnPress);
  button.addEventListener("mousedown", keepSelectionOnPress);
}
bookmarkSelectionBtn.addEventListener("click", async () => {
  const range = selectionRange();
  const text = (range && range.text ? range.text : selectionText()).trim();
  cachedSelection = "";
  cachedSelectionRange = null;
  holdingSelectionBar = false;
  hideSelectionBar();
  const selection = window.getSelection();
  if (selection) selection.removeAllRanges();
  if (!text || !current) return;
  await addBookmarkFromSelection(range, text);
  await relockPagesAfterSelection();
});
document.getElementById("removeSelectionBtn").addEventListener("click", async () => {
  const text = selectionText().trim();
  cachedSelection = "";
  cachedSelectionRange = null;
  holdingSelectionBar = false;
  hideSelectionBar();
  const selection = window.getSelection();
  if (selection) selection.removeAllRanges();
  if (!text || !current) return;
  await applyStripRulesToBook([...(current.stripRules || []), {
    text,
    stripBefore: false,
    stripAfter: false
  }]);
  await relockPagesAfterSelection();
});
document.getElementById("dismissSelectionBtn").addEventListener("click", async () => {
  cachedSelection = "";
  cachedSelectionRange = null;
  holdingSelectionBar = false;
  const selection = window.getSelection();
  if (selection) selection.removeAllRanges();
  hideSelectionBar();
  await relockPagesAfterSelection();
});
selectAcrossBtn.addEventListener("click", () => {
  unlockPagesForSelection();
});
document.addEventListener("selectionchange", updateSelectionBar);
book.addEventListener("scroll", () => {
  if (!selectionBar.hidden) placeSelectionBar();
}, { passive: true });
window.addEventListener("resize", () => {
  if (!selectionBar.hidden) placeSelectionBar();
});
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", () => {
    if (!selectionBar.hidden) placeSelectionBar();
  });
  window.visualViewport.addEventListener("scroll", () => {
    if (!selectionBar.hidden) placeSelectionBar();
  });
}
document.getElementById("prevBtn").addEventListener("click", () => turnPage(-1));
document.getElementById("nextBtn").addEventListener("click", () => turnPage(1));

book.addEventListener("scroll", scheduleSave, { passive: true });
book.addEventListener("scrollend", saveProgress);
window.addEventListener("pagehide", saveProgress);
window.addEventListener("freeze", saveProgress);
document.addEventListener("freeze", saveProgress);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveProgress();
});
window.addEventListener("pageshow", (event) => {
  if (!event.persisted || !current) return;
  restoreWhenReady(savedOffset(current)).then(() => paintBookmarkHighlights());
});
function anchorOffset() {
  if (!current) return 0;
  if (Number.isFinite(current.charOffset)) return current.charOffset;
  return textOffsetAtTop();
}

function showAnchorAtTop(offset) {
  if (!current) return;
  restoreOffsetTarget = offset || 0;
  if (settings.mode !== "pages") {
    applyScrollForOffset(restoreOffsetTarget);
    updateProgress(restoreOffsetTarget);
    return;
  }
  const lineTop = lineTopAtOffset(restoreOffsetTarget);
  layoutPages();
  book.scrollTop = Math.max(0, lineTop);
  applyClipFromScroll();
  updateProgress(restoreOffsetTarget);
}

function applyClipFromScroll() {
  if (settings.mode !== "pages") {
    applyPageClip();
    return;
  }
  const lines = measureLines();
  const start = book.scrollTop;
  const view = pageHeight();
  let lastBottom = start;
  for (const line of lines) {
    if (line.bottom <= start + 0.5) continue;
    if (line.top < start - 0.6) continue;
    if (line.bottom <= start + view + 0.6) lastBottom = line.bottom;
    else break;
  }
  const visible = Math.max(1, lastBottom - start);
  const clip = Math.max(0, view - visible);
  book.style.setProperty("--page-clip-bottom", clip + "px");
  book.dataset.clipBottom = String(clip);
}

async function reflowKeepingAnchor(offset) {
  if (!current || reflowing) return;
  reflowing = true;
  const anchor = offset == null ? anchorOffset() : offset;
  current.charOffset = anchor;
  current.originalOffset = displayOffsetToOriginal(stripMap, anchor);
  await restoreWhenReady(anchor);
  if (!current) return;
  showAnchorAtTop(anchor);
  saveProgress();
  paintBookmarkHighlights();
  reflowing = false;
}

function onViewportChange() {
  if (!current || restoring) return;
  reflowKeepingAnchor(anchorOffset());
}
window.addEventListener("resize", onViewportChange);
window.addEventListener("orientationchange", onViewportChange);
if (typeof ResizeObserver === "function") {
  const observer = new ResizeObserver(() => onViewportChange());
  observer.observe(book);
}

function selectionIsActive() {
  const selection = window.getSelection();
  return Boolean(selection && selection.toString().trim());
}

let touchX = 0;
let touchY = 0;
let tapStart = null;
const bookShell = document.getElementById("bookShell");
bookShell.addEventListener("touchstart", (event) => {
  touchX = event.changedTouches[0].clientX;
  touchY = event.changedTouches[0].clientY;
}, { passive: true });
bookShell.addEventListener("touchend", (event) => {
  if (settings.mode !== "pages" || !readerMenu.hidden || selectionIsActive() || pagesSelectScroll) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchX;
  const dy = touch.clientY - touchY;
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
  turnPage(dx < 0 ? 1 : -1);
}, { passive: true });

book.addEventListener("pointerdown", (event) => {
  tapStart = { x: event.clientX, y: event.clientY };
});
book.addEventListener("pointerup", (event) => {
  if (!tapStart || settings.mode !== "pages" || !readerMenu.hidden || !cleanSheet.hidden || !bookmarksSheet.hidden) {
    tapStart = null;
    return;
  }
  const dx = event.clientX - tapStart.x;
  const dy = event.clientY - tapStart.y;
  tapStart = null;
  if (Math.hypot(dx, dy) > 12 || selectionIsActive() || pagesSelectScroll) return;
  const rect = book.getBoundingClientRect();
  const x = event.clientX - rect.left;
  if (x <= rect.width * 0.28) turnPage(-1);
  else if (x >= rect.width * 0.72) turnPage(1);
});

window.addEventListener("keydown", (event) => {
  if (!current || readerScreen.hidden) return;
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft" && event.key !== "PageDown" && event.key !== "PageUp") return;
  event.preventDefault();
  turnPage(event.key === "ArrowRight" || event.key === "PageDown" ? 1 : -1);
});

if (!storageAvailable()) {
  setStatus("This browser is not saving library data. You can still read, but books may disappear when the page closes.");
}

let deferredInstall = null;
let wakeLock = null;
const installSheet = document.getElementById("installSheet");

function isStandalone() {
  return window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

function wakeLockSupported() {
  return Boolean(navigator.wakeLock && navigator.wakeLock.request);
}

function renderInstallControls() {
  const standalone = isStandalone();
  document.querySelectorAll("[data-install-btn]").forEach((button) => {
    button.textContent = standalone ? "Installed as app" : (deferredInstall ? "Install app" : "Add to Home Screen");
  });
  document.querySelectorAll("[data-wake-btn]").forEach((button) => {
    if (!wakeLockSupported()) {
      button.textContent = "Keep screen awake · unavailable";
      button.disabled = true;
      return;
    }
    button.disabled = false;
    button.textContent = settings.keepAwake ? "Keep screen awake · on" : "Keep screen awake";
    button.setAttribute("aria-pressed", settings.keepAwake ? "true" : "false");
  });
}

async function releaseWakeLock() {
  if (!wakeLock) return;
  try {
    await wakeLock.release();
  } catch {
    // The lock may already be gone after the page hid.
  }
  wakeLock = null;
}

async function syncWakeLock() {
  if (!settings.keepAwake || !wakeLockSupported() || readerScreen.hidden || document.hidden) {
    await releaseWakeLock();
    return;
  }
  if (wakeLock) return;
  try {
    wakeLock = await navigator.wakeLock.request("screen");
    wakeLock.addEventListener("release", () => {
      wakeLock = null;
    });
  } catch {
    wakeLock = null;
  }
}

function requestPersistentStorage() {
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
}

function openInstallSheet() {
  closeMenus();
  const standalone = isStandalone();
  document.getElementById("installTitle").textContent = standalone ? "Installed as app" : "Add to Home Screen";
  document.getElementById("installHelp").textContent = standalone
    ? "This reader is running as an installed app. It can open full screen, work offline, keep the local library, and hold the screen awake."
    : "On iPhone, tap Share, then Add to Home Screen. The reader then opens full screen, works offline, keeps your local library, and can hold the screen awake.";
  document.getElementById("installStatus").textContent = navigator.onLine ? "Offline access is ready after the first visit." : "You are offline. Saved books stay on this phone.";
  installSheet.hidden = false;
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstall = event;
  renderInstallControls();
});

document.querySelectorAll("[data-install-btn]").forEach((button) => {
  button.addEventListener("click", async () => {
    if (deferredInstall && !isStandalone()) {
      deferredInstall.prompt();
      try {
        await deferredInstall.userChoice;
      } catch {
        // The browser may dismiss the prompt.
      }
      deferredInstall = null;
      renderInstallControls();
      return;
    }
    openInstallSheet();
  });
});

document.querySelectorAll("[data-wake-btn]").forEach((button) => {
  button.addEventListener("click", () => {
    if (!wakeLockSupported()) return;
    settings.keepAwake = !settings.keepAwake;
    writeSettings(settings);
    renderInstallControls();
    syncWakeLock();
  });
});

document.getElementById("closeInstallBtn").addEventListener("click", () => {
  installSheet.hidden = true;
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) syncWakeLock();
});

renderInstallControls();
applySettings();
renderLibrary();
bootFromUrl();

window.addEventListener("hashchange", () => {
  const hashed = docIdFromHash();
  if (!hashed) {
    if (current) showLibrary();
    return;
  }
  if (current && current.id === hashed) return;
  openDocument(hashed, MISSING_BOOK).catch(() => {
    showLibrary(MISSING_BOOK, true);
  });
});
