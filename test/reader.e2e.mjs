import { chromium, webkit } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 4173;
const BASE = "http://127.0.0.1:" + PORT;
const VIEWPORT = { width: 393, height: 852 };
const LONG_TEXT = readFileSync(join(ROOT, "test/fixtures/reader-long.txt"), "utf8");
const LONG_PDF = join(ROOT, "test/fixtures/reader-long.pdf");

function fail(message) {
  throw new Error(message);
}

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(BASE + "/reader/");
      if (res.ok) return;
    } catch {}
    await delay(100);
  }
  fail("reader test server did not start");
}

function attachGuards(page, bucket) {
  page.on("console", (msg) => {
    const type = msg.type();
    if (type === "error" || type === "warning") bucket.console.push(type + ": " + msg.text());
  });
  page.on("pageerror", (error) => bucket.pageerror.push(String(error)));
  page.on("requestfailed", (req) => {
    const url = req.url();
    const reason = (req.failure() && req.failure().errorText) || "";
    if (/cancel|aborted|NS_BINDING_ABORTED/i.test(reason)) return;
    if (url.startsWith(BASE) || url.startsWith("blob:") || url.startsWith("data:")) {
      bucket.failed.push(url + " " + reason);
    }
  });
  page.on("request", (req) => {
    const url = req.url();
    if (!url.startsWith(BASE) && !url.startsWith("blob:") && !url.startsWith("data:")) bucket.remote.push(url);
  });
}

function assertClean(name, bucket) {
  const problems = [];
  if (bucket.console.length) problems.push("console " + bucket.console.join(" | "));
  if (bucket.pageerror.length) problems.push("pageerror " + bucket.pageerror.join(" | "));
  if (bucket.failed.length) problems.push("failed " + bucket.failed.join(" | "));
  if (bucket.remote.length) problems.push("remote " + bucket.remote.join(" | "));
  if (problems.length) fail(name + " browser errors: " + problems.join(" ;; "));
}

async function firstVisibleMarker(page) {
  return page.evaluate(() => {
    const book = document.getElementById("book");
    const bookText = document.getElementById("bookText");
    const text = bookText.textContent || "";
    const node = bookText.firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) return "";
    const rect = book.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(book).paddingTop) || 0;
    const targetY = rect.top + pad + 1;
    let lo = 0;
    let hi = node.data.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const range = document.createRange();
      range.setStart(node, mid);
      range.setEnd(node, Math.min(node.data.length, mid + 1));
      const box = range.getBoundingClientRect();
      if (!box.height && !box.width) {
        lo = mid + 1;
        continue;
      }
      if (box.bottom < targetY) lo = mid + 1;
      else hi = mid;
    }
    const slice = text.slice(lo, lo + 280);
    const match = slice.match(/PARA-MARKER-\d+|PAGE-MARKER-\d+/);
    return match ? match[0] : "";
  });
}

async function waitReady(page) {
  await page.waitForSelector("#readerScreen:not([hidden])");
  await page.waitForFunction(() => document.getElementById("readerScreen").dataset.ready === "1");
}

async function currentStatus(page) {
  return page.locator("#libraryStatus").innerText();
}

async function waitForFileResult(page, before, pattern) {
  await page.evaluate(() => {
    document.getElementById("libraryStatus").dataset.changed = "";
  });
  await page.waitForFunction(({ before, pattern }) => {
    const el = document.getElementById("libraryStatus");
    const text = el.textContent || "";
    if (text !== before) el.dataset.changed = "1";
    return el.dataset.changed === "1" && Boolean(text) && !text.startsWith("Opening ") && new RegExp(pattern, "i").test(text);
  }, { before, pattern });
  const text = await page.locator("#libraryStatus").innerText();
  if (!new RegExp(pattern, "i").test(text)) fail("status did not stay on /" + pattern + "/: " + text);
  return text;
}

async function moveDeep(page) {
  await page.evaluate(() => {
    const book = document.getElementById("book");
    const max = Math.max(0, book.scrollHeight - book.clientHeight);
    book.scrollTop = Math.round(max * 0.7);
    book.dispatchEvent(new Event("scroll"));
  });
  await delay(200);
  await page.evaluate(() => {
    document.getElementById("book").dispatchEvent(new Event("scrollend"));
  });
  await delay(120);
  await waitReady(page);
}

async function openReaderMenu(page) {
  if (await page.locator("#readerMenu").isHidden()) await page.click("#readerMoreBtn");
}

async function closeReaderMenu(page) {
  if (!(await page.locator("#readerMenu").isHidden())) await page.keyboard.press("Escape");
}

async function clickReaderControl(page, selector) {
  await openReaderMenu(page);
  await page.click(selector);
  await closeReaderMenu(page);
}

async function setMode(page, mode) {
  const current = await page.getAttribute("#readerScreen", "data-mode");
  if (current !== mode) await clickReaderControl(page, "#modeBtn");
  await waitReady(page);
}

async function openPaste(page, text) {
  await page.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#libraryScreen");
  await page.fill("#pasteBox", text);
  await page.click("#readPasteBtn");
  await waitReady(page);
}

async function openPdf(page) {
  await page.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#libraryScreen");
  await page.setInputFiles("#fileInput", LONG_PDF);
  await waitReady(page);
  await page.waitForFunction(() => (document.getElementById("bookText").textContent || "").includes("PAGE-MARKER-01"));
}

function bookUrl(page) {
  const url = page.url();
  if (!/#doc=/.test(url)) fail("open book missing hash url: " + url);
  if (/offset=|page=/.test(url)) fail("url stored position: " + url);
  return url;
}

async function assertMarker(page, expected, label) {
  await waitReady(page);
  const marker = await firstVisibleMarker(page);
  if (marker !== expected) fail(label + " expected " + expected + " but saw " + marker);
}

async function restoreMatrix(browser, engine, fixture, mode) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " " + fixture + " " + mode;

  if (fixture === "text") await openPaste(page, LONG_TEXT);
  else await openPdf(page);
  await setMode(page, mode);
  await moveDeep(page);
  const marker = await firstVisibleMarker(page);
  if (!marker) fail(label + " did not reach a deep marker");
  const markerNum = Number(marker.split("-").pop());
  if (fixture === "text" && markerNum < 120) fail(label + " did not move deep enough: " + marker);
  if (fixture === "pdf" && markerNum < 30) fail(label + " did not move deep enough: " + marker);
  const url = bookUrl(page);

  await page.reload({ waitUntil: "domcontentloaded" });
  await assertMarker(page, marker, label + " reload");

  await page.goto(BASE + "/projects/", { waitUntil: "domcontentloaded" });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await assertMarker(page, marker, label + " navigate away and back");

  const state = await context.storageState({ indexedDB: true });
  await context.close();
  const fresh = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: state
  });
  const freshPage = await fresh.newPage();
  const freshBucket = { console: [], pageerror: [], failed: [], remote: [] };
  attachGuards(freshPage, freshBucket);
  await freshPage.goto(url, { waitUntil: "domcontentloaded" });
  await assertMarker(freshPage, marker, label + " fresh page");

  await clickReaderControl(freshPage, "#largerBtn");
  await waitReady(freshPage);
  const afterFont = await firstVisibleMarker(freshPage);
  if (!afterFont) fail(label + " font change lost the marker");
  const fontUrl = bookUrl(freshPage);
  await freshPage.reload({ waitUntil: "domcontentloaded" });
  await assertMarker(freshPage, afterFont, label + " font size reopen");
  await freshPage.goto(fontUrl, { waitUntil: "domcontentloaded" });
  await assertMarker(freshPage, afterFont, label + " font size url reopen");

  assertClean(label, bucket);
  assertClean(label + " fresh", freshBucket);
  await fresh.close();
  return { fixture, mode, marker, afterFont };
}

async function edgeCases(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);

  await page.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await page.click("#readPasteBtn");
  const empty = await page.locator("#libraryStatus").innerText();
  if (!/paste some text/i.test(empty)) fail(engine + " empty paste: " + empty);

  await page.fill("#pasteBox", LONG_TEXT);
  await page.click("#readPasteBtn");
  await waitReady(page);
  if (!(await page.locator("#bookText").innerText()).includes("PARA-MARKER-220")) {
    fail(engine + " huge paste missing last marker");
  }

  await page.click("#backBtn");
  let before = await currentStatus(page);
  await page.setInputFiles("#fileInput", {
    name: "broken.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("this is not a pdf")
  });
  const badPdf = await waitForFileResult(page, before, "This PDF could not be read|damaged or incomplete");
  if (!/could not be read|damaged/i.test(badPdf)) fail(engine + " corrupt pdf: " + badPdf);

  const encrypted = Buffer.from(
    "%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [] /Count 0 >>endobj\ntrailer<< /Root 1 0 R /Encrypt 3 0 R >>\n%%EOF\n"
  );
  before = await currentStatus(page);
  await page.setInputFiles("#fileInput", { name: "locked.pdf", mimeType: "application/pdf", buffer: encrypted });
  const locked = await waitForFileResult(page, before, "locked or encrypted|could not be read|no extractable text");
  if (!/locked|encrypted|could not be read|no extractable/i.test(locked)) fail(engine + " encrypted pdf: " + locked);

  const imageOnly = Buffer.from(
    "%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>endobj\n4 0 obj<< /Length 0 >>stream\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \ntrailer<< /Size 5 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n"
  );
  before = await currentStatus(page);
  await page.setInputFiles("#fileInput", { name: "scan.pdf", mimeType: "application/pdf", buffer: imageOnly });
  const scanned = await waitForFileResult(page, before, "no extractable text");
  if (!/no extractable text/i.test(scanned)) fail(engine + " image pdf: " + scanned);

  before = await currentStatus(page);
  await page.setInputFiles("#fileInput", {
    name: "bad.epub",
    mimeType: "application/epub+zip",
    buffer: Buffer.from("not an epub")
  });
  const badEpub = await waitForFileResult(page, before, "not a readable EPUB|EPUB archive|not an EPUB");
  if (!/EPUB/i.test(badEpub)) fail(engine + " bad epub: " + badEpub);

  await openPaste(page, "Book Keep\n\n" + LONG_TEXT.slice(0, 400));
  const keepUrl = bookUrl(page);
  await page.click("#backBtn");
  page.once("dialog", (dialog) => dialog.accept());
  await page.locator("#libraryList .delete").first().click();
  await delay(200);
  await page.goto(keepUrl, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#libraryScreen:not([hidden])");
  const deletedNote = await page.locator("#libraryStatus").innerText();
  if (!/not saved in this browser|no longer stored/i.test(deletedNote)) {
    fail(engine + " deleted book url: " + deletedNote);
  }

  await page.goto(BASE + "/reader/#doc=missing-book-id", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#libraryScreen:not([hidden])");
  const missing = await page.locator("#libraryStatus").innerText();
  if (!/not saved in this browser/i.test(missing)) fail(engine + " unknown id: " + missing);

  await openPaste(page, LONG_TEXT);
  await setMode(page, "pages");
  const beforeTurns = await firstVisibleMarker(page);
  await clickReaderControl(page, "#nextBtn");
  await delay(220);
  await clickReaderControl(page, "#nextBtn");
  await delay(220);
  await clickReaderControl(page, "#nextBtn");
  await delay(220);
  const turned = await firstVisibleMarker(page);
  if (!turned || turned === beforeTurns) fail(engine + " rapid page turns did not move from " + beforeTurns);
  await page.reload({ waitUntil: "domcontentloaded" });
  await assertMarker(page, turned, engine + " rapid page turns");

  await page.setViewportSize({ width: 852, height: 393 });
  await delay(200);
  await page.setViewportSize(VIEWPORT);
  await delay(200);
  const afterRotate = await firstVisibleMarker(page);
  if (!afterRotate) fail(engine + " rotate lost visible text");

  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!reg) throw new Error("no service worker");
  });
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const reader = document.getElementById("readerScreen");
    const library = document.getElementById("libraryScreen");
    return Boolean((reader && !reader.hidden) || (library && !library.hidden));
  });
  const offlineText = await page.locator("body").innerText();
  if (!/Reader|PARA-MARKER|Library/i.test(offlineText)) fail(engine + " offline reload lost the reader");
  await context.setOffline(false);

  assertClean(engine + " edges", bucket);
  await context.close();
}

async function markerNow(page) {
  await waitReady(page);
  const marker = await firstVisibleMarker(page);
  if (!marker) fail("no visible marker");
  return marker;
}

async function turnAndExpectChange(page, action, before, label) {
  await action();
  await delay(220);
  const after = await markerNow(page);
  if (after === before) fail(label + " did not change marker from " + before);
  return after;
}

async function swipeBook(page, direction) {
  const box = await page.locator("#book").boundingBox();
  if (!box) fail("book has no box for swipe");
  const y = box.y + box.height / 2;
  const startX = box.x + box.width * (direction > 0 ? 0.72 : 0.28);
  const endX = box.x + box.width * (direction > 0 ? 0.28 : 0.72);
  await page.evaluate(({ startX, endX, y }) => {
    const target = document.getElementById("bookShell");
    const fire = (type, x, active) => {
      const touch = { identifier: 1, target, clientX: x, clientY: y, pageX: x, pageY: y };
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, "changedTouches", { value: [touch] });
      Object.defineProperty(event, "touches", { value: active ? [touch] : [] });
      target.dispatchEvent(event);
    };
    fire("touchstart", startX, true);
    fire("touchend", endX, false);
  }, { startX, endX, y });
}

async function lineReport(page) {
  return page.evaluate(() => {
    const book = document.getElementById("book");
    const bookText = document.getElementById("bookText");
    const range = document.createRange();
    range.selectNodeContents(bookText);
    const view = book.getBoundingClientRect();
    const clip = Number(book.dataset.clipBottom || 0);
    const top = view.top;
    const bottom = view.bottom - clip;
    const lines = [];
    for (const rect of range.getClientRects()) {
      if (rect.height < 1) continue;
      const id = Math.round((rect.top - view.top + book.scrollTop) * 2);
      const last = lines[lines.length - 1];
      if (last && last.id === id) continue;
      lines.push({ id, top: rect.top, bottom: rect.bottom });
    }
    const visible = lines.filter((line) => line.bottom > top + 0.75 && line.top < bottom - 0.75);
    const split = visible.filter((line) => line.top < top - 0.75 || line.bottom > bottom + 0.75);
    return {
      split: split.length,
      first: visible.length ? visible[0].id : null,
      last: visible.length ? visible[visible.length - 1].id : null,
      ids: lines.map((line) => line.id),
      scrollTop: book.scrollTop,
      clip
    };
  });
}

async function assertWholePages(page, label, turns) {
  const pages = [];
  for (let i = 0; i < turns; i++) {
    const report = await lineReport(page);
    if (report.split) fail(label + " page " + i + " splits a line: " + JSON.stringify(report));
    if (report.first == null) fail(label + " page " + i + " has no visible line");
    pages.push(report);
    await clickReaderControl(page, "#nextBtn");
    await delay(220);
    await waitReady(page);
  }
  for (let i = 0; i < pages.length - 1; i++) {
    const ids = pages[i].ids;
    const last = pages[i].last;
    const nextFirst = pages[i + 1].first;
    const lastIndex = ids.indexOf(last);
    if (lastIndex < 0 || ids[lastIndex + 1] !== nextFirst) {
      fail(label + " skipped or repeated a line between pages " + i + " and " + (i + 1) + ": " + last + " then " + nextFirst);
    }
  }
}

async function pageTurnSuite(browser, engine, fixture) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " " + fixture + " pages";

  if (fixture === "text") await openPaste(page, LONG_TEXT);
  else await openPdf(page);
  await setMode(page, "pages");
  await assertWholePages(page, label, 4);
  await page.goto(bookUrl(page), { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await clickReaderControl(page, "#largerBtn");
  await waitReady(page);
  await assertWholePages(page, label + " larger font", 3);
  await page.setViewportSize({ width: 852, height: 393 });
  await delay(300);
  await waitReady(page);
  await assertWholePages(page, label + " landscape", 3);
  await page.setViewportSize(VIEWPORT);
  await delay(300);
  await waitReady(page);

  let marker = await markerNow(page);
  const opened = marker;
  marker = await turnAndExpectChange(page, () => clickReaderControl(page, "#nextBtn"), marker, label + " next right after open");
  marker = await turnAndExpectChange(page, () => clickReaderControl(page, "#nextBtn"), marker, label + " second next");
  marker = await turnAndExpectChange(page, () => clickReaderControl(page, "#prevBtn"), marker, label + " prev");
  const afterButtons = marker;

  marker = await turnAndExpectChange(page, () => swipeBook(page, 1), marker, label + " swipe left");
  marker = await turnAndExpectChange(page, () => swipeBook(page, -1), marker, label + " swipe right");
  if (marker !== afterButtons) fail(label + " swipe did not return to " + afterButtons + ", saw " + marker);

  marker = await turnAndExpectChange(page, () => page.keyboard.press("ArrowRight"), marker, label + " arrow right");
  marker = await turnAndExpectChange(page, () => page.keyboard.press("ArrowLeft"), marker, label + " arrow left");

  const url = bookUrl(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  const restored = await markerNow(page);
  marker = await turnAndExpectChange(page, () => clickReaderControl(page, "#nextBtn"), restored, label + " next right after restore");
  marker = await turnAndExpectChange(page, () => clickReaderControl(page, "#prevBtn"), marker, label + " prev after restore");
  if (marker !== restored) fail(label + " prev after restore expected " + restored + " saw " + marker);

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  const reopened = await markerNow(page);
  await turnAndExpectChange(page, () => swipeBook(page, 1), reopened, label + " swipe after url reopen");

  await setMode(page, "scroll");
  const scrollStart = await markerNow(page);
  await turnAndExpectChange(page, () => clickReaderControl(page, "#nextBtn"), scrollStart, engine + " " + fixture + " scroll next");

  if (opened === afterButtons) fail(label + " buttons never left the opening marker");
  assertClean(label, bucket);
  await context.close();
  return { fixture, opened, afterButtons };
}

async function visiblePassage(page) {
  return page.evaluate(() => {
    const book = document.getElementById("book");
    const text = document.getElementById("bookText").textContent || "";
    const offset = Number(document.getElementById("readerScreen").dataset.offset || "0");
    const view = book.getBoundingClientRect();
    const clip = Number(book.dataset.clipBottom || 0);
    return {
      offset,
      snippet: (text.slice(offset, offset + 80).match(/PARA-MARKER-\d+|PAGE-MARKER-\d+|marker \d+/) || [text.slice(offset, offset + 24)])[0],
      visibleText: text,
      top: view.top,
      bottom: view.bottom - clip
    };
  });
}

async function assertAnchorVisible(page, anchor, label) {
  await waitReady(page);
  const mode = await page.getAttribute("#readerScreen", "data-mode");
  const report = await lineReport(page);
  if (mode === "pages" && report.split) fail(label + " split a line");
  const onPage = await page.evaluate((anchor) => {
    const book = document.getElementById("book");
    const node = document.getElementById("bookText").firstChild;
    if (!node || !anchor) return false;
    const at = Math.min(node.data.length - 1, Math.max(0, anchor.offset));
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, Math.min(node.data.length, at + 1));
    const rect = range.getBoundingClientRect();
    const view = book.getBoundingClientRect();
    const clip = Number(book.dataset.clipBottom || 0);
    return rect.height > 0 && rect.bottom > view.top && rect.top < view.bottom - clip;
  }, anchor);
  if (!onPage) fail(label + " passage not on current page: " + anchor.snippet);
}

async function stripAndReflowSuite(browser, engine, fixture) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " " + fixture + " strip/reflow";
  const phrase = fixture === "pdf" ? "reader PDF fixture" : "long pasted fixture";

  if (fixture === "text") await openPaste(page, LONG_TEXT);
  else await openPdf(page);
  await setMode(page, "pages");
  for (let i = 0; i < 3; i++) {
    await clickReaderControl(page, "#nextBtn");
    await delay(220);
  }
  await waitReady(page);

  const beforeStrip = await page.locator("#bookText").innerText();
  if (!beforeStrip.toLowerCase().includes(phrase.toLowerCase())) fail(label + " fixture missing phrase");
  await clickReaderControl(page, "#cleanBtn");
  await page.fill("#stripInput", phrase);
  await page.click("#addStripBtn");
  await page.click("#closeCleanBtn");
  await waitReady(page);
  const afterStrip = await page.locator("#bookText").innerText();
  if (afterStrip.toLowerCase().includes(phrase.toLowerCase())) fail(label + " strip left the phrase");
  const url = bookUrl(page);

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  const reloaded = await page.locator("#bookText").innerText();
  if (reloaded.toLowerCase().includes(phrase.toLowerCase())) fail(label + " reload restored stripped phrase");

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  const reopened = await page.locator("#bookText").innerText();
  if (reopened.toLowerCase().includes(phrase.toLowerCase())) fail(label + " book url restored stripped phrase");

  await clickReaderControl(page, "#cleanBtn");
  await page.click("#clearStripBtn");
  await page.click("#closeCleanBtn");
  await waitReady(page);
  const restoredText = await page.locator("#bookText").innerText();
  if (!restoredText.toLowerCase().includes(phrase.toLowerCase())) fail(label + " clearing rules did not restore phrase");

  for (const mode of ["pages", "scroll"]) {
    await setMode(page, mode);
    for (let i = 0; i < 2; i++) {
      await clickReaderControl(page, "#nextBtn");
      await delay(220);
    }
    await waitReady(page);
    let passage = await visiblePassage(page);
    await clickReaderControl(page, "#largerBtn");
    await waitReady(page);
    await assertAnchorVisible(page, passage, label + " " + mode + " larger");
    passage = await visiblePassage(page);
    await clickReaderControl(page, "#largerBtn");
    await waitReady(page);
    await assertAnchorVisible(page, passage, label + " " + mode + " larger again");
    passage = await visiblePassage(page);
    await clickReaderControl(page, "#smallerBtn");
    await waitReady(page);
    await assertAnchorVisible(page, passage, label + " " + mode + " smaller");
    passage = await visiblePassage(page);
    await page.setViewportSize({ width: 852, height: 393 });
    await delay(350);
    await waitReady(page);
    await assertAnchorVisible(page, passage, label + " " + mode + " landscape");
    passage = await visiblePassage(page);
    await page.setViewportSize(VIEWPORT);
    await delay(350);
    await waitReady(page);
    await assertAnchorVisible(page, passage, label + " " + mode + " portrait");
  }

  assertClean(label, bucket);
  await context.close();
}

async function assertSingleRow(page, selector, label) {
  const report = await page.evaluate((selector) => {
    const bar = document.querySelector(selector);
    const rect = bar.getBoundingClientRect();
    const kids = [...bar.children].map((el) => el.getBoundingClientRect()).filter((box) => box.width && box.height);
    const centers = kids.map((box) => box.top + box.height / 2);
    return {
      height: rect.height,
      spread: Math.max(...centers) - Math.min(...centers),
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      right: Math.max(...kids.map((box) => box.right)),
      width: window.innerWidth
    };
  }, selector);
  if (report.spread > 4) fail(label + " header wrapped: " + JSON.stringify(report));
  if (report.height > 76) fail(label + " header too tall: " + JSON.stringify(report));
  if (report.overflow || report.right > report.width + 1) fail(label + " header overflow: " + JSON.stringify(report));
}

async function toolbarSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " toolbar";

  await page.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await assertSingleRow(page, "#libraryBar", label + " library");
  await page.setViewportSize({ width: 375, height: 812 });
  await assertSingleRow(page, "#libraryBar", label + " library 375");
  await page.setViewportSize(VIEWPORT);

  await page.click("#libraryMoreBtn");
  if (await page.locator("#libraryMenu").isHidden()) fail(label + " library menu did not open");
  await page.click('#libraryMenu [data-theme-choice="dark"]');
  const libraryTheme = await page.evaluate(() => document.body.dataset.theme);
  if (libraryTheme !== "dark") fail(label + " library dark mode did not apply");
  await page.reload({ waitUntil: "domcontentloaded" });
  const persisted = await page.evaluate(() => document.body.dataset.theme);
  if (persisted !== "dark") fail(label + " dark mode did not persist");

  await openPaste(page, LONG_TEXT);
  await assertSingleRow(page, "#readerBar", label + " reader");
  await page.setViewportSize({ width: 375, height: 812 });
  await assertSingleRow(page, "#readerBar", label + " reader 375");
  await page.setViewportSize({ width: 852, height: 393 });
  await delay(250);
  await assertSingleRow(page, "#readerBar", label + " reader landscape");
  await page.setViewportSize(VIEWPORT);
  await delay(250);
  await waitReady(page);

  await page.click("#readerMoreBtn");
  if ((await page.getAttribute("#readerMoreBtn", "aria-expanded")) !== "true") fail(label + " reader menu aria");
  const menuBox = await page.locator("#readerMenu").boundingBox();
  if (!menuBox || menuBox.x < 0 || menuBox.x + menuBox.width > 393 + 1) fail(label + " menu clipped");
  await page.click("#themeSepiaBtn");
  if ((await page.getAttribute("#readerScreen", "data-theme")) !== "sepia") fail(label + " sepia failed");
  await page.click("#themeDarkBtn");
  if ((await page.getAttribute("#readerScreen", "data-theme")) !== "dark") fail(label + " reader dark failed");

  const before = await visiblePassage(page);
  await page.click("#largerBtn");
  await waitReady(page);
  await assertAnchorVisible(page, before, label + " font");
  await openReaderMenu(page);
  await page.click("#modeBtn");
  await waitReady(page);
  await closeReaderMenu(page);
  const mode = await page.getAttribute("#readerScreen", "data-mode");
  if (mode !== "pages" && mode !== "scroll") fail(label + " mode missing");

  await openReaderMenu(page);
  await page.click("#cleanBtn");
  if (await page.locator("#cleanSheet").isHidden()) fail(label + " clean did not open");
  if (!(await page.locator("#readerMenu").isHidden())) fail(label + " menu stayed open over clean");
  await page.click("#closeCleanBtn");

  await openReaderMenu(page);
  await page.keyboard.press("Escape");
  if (!(await page.locator("#readerMenu").isHidden())) fail(label + " escape did not close menu");
  await openReaderMenu(page);
  await page.locator("#readerTitle").click();
  if (!(await page.locator("#readerMenu").isHidden())) fail(label + " outside tap did not close menu");

  await setMode(page, "pages");
  const beforeSwipe = await firstVisibleMarker(page);
  await openReaderMenu(page);
  const menu = await page.locator("#readerMenu").boundingBox();
  if (menu) {
    await page.touchscreen.tap(menu.x + menu.width / 2, menu.y + 24);
  }
  await page.evaluate(() => {
    const target = document.getElementById("bookShell");
    const fire = (type, x, active) => {
      const touch = { identifier: 1, target, clientX: x, clientY: 220, pageX: x, pageY: 220 };
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, "changedTouches", { value: [touch] });
      Object.defineProperty(event, "touches", { value: active ? [touch] : [] });
      target.dispatchEvent(event);
    };
    fire("touchstart", 280, true);
    fire("touchend", 80, false);
  });
  await delay(250);
  const afterSwipe = await firstVisibleMarker(page);
  if (afterSwipe !== beforeSwipe) fail(label + " menu swipe turned the page");
  await closeReaderMenu(page);

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  if ((await page.getAttribute("#readerScreen", "data-theme")) !== "dark") fail(label + " reader theme did not persist");

  assertClean(label, bucket);
  await context.close();
}

async function selectionAndStripSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " selection/strip";
  const watermark = "Generated by ABC Amber LIT Converter,\nhttp://www.processtext.com/abcl\nit.html";
  const bookA = [
    "ALPHA-BOOK",
    "Opening passage stays visible.",
    watermark,
    "Middle of the first book.",
    "Generated by ABC Amber LIT Converter, http://www.processtext.com/abcl it.html",
    "Closing passage of the first book."
  ].join("\n");
  const bookB = [
    "BRAVO-BOOK",
    watermark,
    "The second book keeps its watermark."
  ].join("\n");

  await openPaste(page, bookA);
  await setMode(page, "pages");
  const styles = await page.evaluate(() => {
    const chrome = ["#readerBar", "#readerTitle", "#readerMoreBtn", "#readerMenu", "#cleanSheet", "#bookmarksSheet", "#selectionBar"];
    const read = (selector) => {
      const style = getComputedStyle(document.querySelector(selector));
      return { userSelect: style.userSelect, webkit: style.webkitUserSelect };
    };
    const book = document.getElementById("book").getBoundingClientRect();
    const y = book.top + Math.min(40, book.height / 2);
    const hits = [0.08, 0.5, 0.92].map((part) => {
      const node = document.elementFromPoint(book.left + book.width * part, y);
      return node ? (node.id || node.closest("#bookText, #book") && (node.closest("#bookText") ? "bookText" : "book")) : "";
    });
    return {
      chrome: chrome.map(read),
      text: read("#bookText"),
      hits
    };
  });
  for (const item of styles.chrome) {
    if (item.userSelect !== "none" || (item.webkit && item.webkit !== "none")) {
      fail(label + " chrome is selectable: " + JSON.stringify(item));
    }
  }
  if (styles.text.userSelect !== "text" || (styles.text.webkit && styles.text.webkit !== "text")) {
    fail(label + " reading text is not selectable: " + JSON.stringify(styles.text));
  }
  if (styles.hits.some((hit) => hit !== "bookText" && hit !== "book")) {
    fail(label + " text area hit an overlay: " + JSON.stringify(styles.hits));
  }

  const before = await visiblePassage(page);
  await page.evaluate((phrase) => {
    const text = document.getElementById("bookText").firstChild;
    const start = text.data.indexOf(phrase);
    if (start < 0) throw new Error("watermark missing");
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, start + phrase.length);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  }, watermark);
  await page.waitForSelector("#selectionBar:not([hidden])");
  const selected = await page.evaluate(() => {
    const selection = window.getSelection();
    const bar = document.getElementById("readerBar").getBoundingClientRect();
    const nodes = [];
    if (selection && selection.rangeCount) {
      const range = selection.getRangeAt(0);
      const root = range.commonAncestorContainer;
      nodes.push(root.nodeType === Node.TEXT_NODE ? root.parentElement.id : root.id || root.nodeName);
    }
    return {
      text: selection ? selection.toString() : "",
      anchorInHeader: selection && selection.anchorNode && document.getElementById("readerBar").contains(selection.anchorNode),
      focusInHeader: selection && selection.focusNode && document.getElementById("readerBar").contains(selection.focusNode),
      barBottom: bar.bottom,
      nodes
    };
  });
  if (!selected.text.includes("ABC Amber") || selected.anchorInHeader || selected.focusInHeader) {
    fail(label + " selection escaped the book: " + JSON.stringify(selected));
  }

  await page.click("#removeSelectionBtn");
  await waitReady(page);
  const stripped = await page.locator("#bookText").innerText();
  if (stripped.includes("ABC Amber") || stripped.includes("processtext")) fail(label + " selection strip left the watermark");
  if (!stripped.includes("Opening passage stays visible.")) fail(label + " selection strip removed nearby text");
  await assertAnchorVisible(page, before, label + " spot after selection strip");
  const url = bookUrl(page);

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  const reloaded = await page.locator("#bookText").innerText();
  if (reloaded.includes("ABC Amber")) fail(label + " reload restored the watermark");

  await page.click("#backBtn");
  await page.waitForSelector("#libraryScreen:not([hidden])");
  await page.fill("#pasteBox", bookB);
  await page.click("#readPasteBtn");
  await waitReady(page);
  const other = await page.locator("#bookText").innerText();
  if (!other.includes("ABC Amber")) fail(label + " second book lost its watermark");

  await page.goto(url, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await clickReaderControl(page, "#cleanBtn");
  const ruleCount = await page.locator("#stripRuleList li").count();
  if (ruleCount !== 1) fail(label + " expected one saved rule, saw " + ruleCount);
  await page.fill("#stripInput", "Opening passage stays visible.");
  await page.click("#addStripBtn");
  await waitReady(page);
  const afterAdd = await page.locator("#bookText").innerText();
  if (afterAdd.includes("Opening passage stays visible.")) fail(label + " added rule did not strip");
  await page.locator("#stripRuleList button[data-rule-index]").first().click();
  await waitReady(page);
  const afterRemove = await page.locator("#bookText").innerText();
  if (!afterRemove.includes("ABC Amber")) fail(label + " removing the watermark rule did not restore it");
  if (afterRemove.includes("Opening passage stays visible.")) fail(label + " removing one rule restored the other");
  await page.locator("#stripRuleList button[data-rule-index]").first().click();
  await waitReady(page);
  const restored = await page.locator("#bookText").innerText();
  if (!restored.includes("Opening passage stays visible.")) fail(label + " removing the last rule did not restore text");
  await page.click("#closeCleanBtn");

  assertClean(label, bucket);
  await context.close();
}

async function selectBookPhrase(page, phrase) {
  await page.evaluate((phrase) => {
    const node = document.getElementById("bookText").firstChild;
    const start = node.data.indexOf(phrase);
    if (start < 0) throw new Error("missing phrase " + phrase);
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, start + phrase.length);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  }, phrase);
  await page.waitForSelector("#selectionBar:not([hidden])");
}

async function multiCleanSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " multi-clean";
  const rules = [
    "Generated by ABC Amber LIT Converter",
    "http://www.processtext.com/abclit.html",
    "HEADER-VARIANT repeated"
  ];
  const lines = ["MULTI-CLEAN opening passage"];
  for (let i = 0; i < 8; i++) {
    lines.push(rules[0], rules[1], rules[2], "Body line " + i + " stays readable.");
  }
  await openPaste(page, lines.join("\n"));
  await setMode(page, "pages");

  for (const rule of rules) {
    await selectBookPhrase(page, rule);
    const preview = await page.locator("#selectionPreview").innerText();
    if (!preview.includes(rule.slice(0, 18)) || !preview.includes("8 matches")) {
      fail(label + " preview missing text or count: " + preview);
    }
    await page.evaluate(() => {
      const button = document.getElementById("removeSelectionBtn");
      button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
      window.getSelection().removeAllRanges();
      document.dispatchEvent(new Event("selectionchange"));
    });
    if (await page.locator("#selectionBar").isHidden()) fail(label + " selection bar vanished before the remove tap finished");
    await page.click("#removeSelectionBtn");
    await waitReady(page);
    const text = await page.locator("#bookText").innerText();
    if (text.includes(rule)) fail(label + " rule did not strip: " + rule);
  }

  const live = await page.locator("#bookText").innerText();
  if (!live.includes("MULTI-CLEAN opening passage") || !live.includes("Body line 3 stays readable.")) {
    fail(label + " stripping removed body text");
  }

  await clickReaderControl(page, "#cleanBtn");
  const listed = await page.locator("#stripRuleList li").count();
  if (listed !== 3) fail(label + " expected 3 rules, saw " + listed);
  for (const [index, rule] of rules.entries()) {
    const item = page.locator("#stripRuleList li").nth(index);
    const shown = await item.locator(".rule-text").innerText();
    const count = await item.locator(".rule-count").innerText();
    if (shown !== rule) fail(label + " rule text cut off: " + shown);
    if (count !== "8 removed") fail(label + " wrong removed count: " + count);
    await item.locator(".rule-text").click();
    const preview = await item.locator(".rule-matches").innerText();
    if (!preview.includes(rule)) fail(label + " removed preview missing match: " + preview);
  }
  await page.click("#closeCleanBtn");

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  const reloaded = await page.locator("#bookText").innerText();
  for (const rule of rules) {
    if (reloaded.includes(rule)) fail(label + " reload lost rule " + rule);
  }
  await clickReaderControl(page, "#cleanBtn");
  if (await page.locator("#stripRuleList li").count() !== 3) fail(label + " reload dropped saved rules");
  await page.click("#closeCleanBtn");

  const cross = [];
  for (let i = 0; i < 40; i++) cross.push("FILLER-LINE-" + String(i).padStart(2, "0") + " keeps the page tall enough to break.");
  cross.splice(18, 0, "CROSS-PAGE-START the watermark continues", "onto the next page CROSS-PAGE-END");
  await page.click("#backBtn");
  await page.waitForSelector("#libraryScreen:not([hidden])");
  await page.fill("#pasteBox", cross.join("\n"));
  await page.click("#readPasteBtn");
  await waitReady(page);
  await setMode(page, "pages");
  const before = await visiblePassage(page);
  const span = await page.evaluate(() => {
    const node = document.getElementById("bookText").firstChild;
    const start = node.data.indexOf("CROSS-PAGE-START");
    const end = node.data.indexOf("CROSS-PAGE-END") + "CROSS-PAGE-END".length;
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, end);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
    return { start, end, text: selection.toString() };
  });
  if (!span.text.includes("CROSS-PAGE-START") || !span.text.includes("CROSS-PAGE-END")) {
    fail(label + " could not select across the passage");
  }
  await page.waitForSelector("#selectionBar:not([hidden])");
  await page.click("#selectAcrossBtn");
  const selecting = await page.getAttribute("#readerScreen", "data-selecting");
  const overflow = await page.evaluate(() => getComputedStyle(document.getElementById("book")).overflowY);
  if (selecting !== "1" || overflow !== "auto") fail(label + " pages mode did not unlock scrolling for selection");
  await page.evaluate(() => {
    const book = document.getElementById("book");
    book.scrollTop = Math.min(book.scrollHeight, book.scrollTop + 80);
  });
  await page.click("#removeSelectionBtn");
  await waitReady(page);
  const after = await page.locator("#bookText").innerText();
  if (after.includes("CROSS-PAGE-START") || after.includes("CROSS-PAGE-END")) fail(label + " cross-page selection was not removed");
  const mode = await page.getAttribute("#readerScreen", "data-mode");
  const locked = await page.evaluate(() => getComputedStyle(document.getElementById("book")).overflowY);
  if (mode !== "pages" || locked !== "hidden") fail(label + " pages mode did not resume");
  if ((await page.getAttribute("#readerScreen", "data-selecting")) === "1") fail(label + " selection scroll stayed unlocked");
  await assertAnchorVisible(page, before, label + " spot after cross-page remove");

  assertClean(label, bucket);
  await context.close();
}

async function readPageLabel(page) {
  await openReaderMenu(page);
  const text = await page.locator("#pageLabel").innerText();
  const match = text.match(/^Page (\d+) of (\d+)(?: · \d+%)?$/);
  if (!match) fail("page label was not Page X of Y: " + text);
  const current = Number(match[1]);
  const total = Number(match[2]);
  if (current < 1 || current > total) fail("page label out of range: " + text);
  return { current, total, text };
}

async function pageCountSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " page count";

  await openPaste(page, LONG_TEXT);
  await setMode(page, "pages");
  const opened = await readPageLabel(page);
  if (opened.current !== 1 || opened.total < 2) fail(label + " expected Page 1 of many, saw " + opened.text);

  await page.click("#nextBtn");
  await delay(220);
  await waitReady(page);
  const afterMenuNext = await readPageLabel(page);
  if (afterMenuNext.current !== opened.current + 1 || afterMenuNext.total !== opened.total) {
    fail(label + " menu Next did not advance the page label: " + afterMenuNext.text);
  }

  await page.click("#prevBtn");
  await delay(220);
  await waitReady(page);
  const afterMenuPrev = await readPageLabel(page);
  if (afterMenuPrev.current !== opened.current) fail(label + " menu Prev did not restore the page label: " + afterMenuPrev.text);
  await closeReaderMenu(page);

  const bookBox = await page.locator("#book").boundingBox();
  if (!bookBox) fail(label + " book has no box for an edge tap");
  await page.touchscreen.tap(bookBox.x + bookBox.width * 0.86, bookBox.y + bookBox.height * 0.5);
  await delay(220);
  await waitReady(page);
  const afterEdge = await readPageLabel(page);
  if (afterEdge.current !== 2) fail(label + " edge tap did not show page 2: " + afterEdge.text);
  await closeReaderMenu(page);

  await swipeBook(page, 1);
  await delay(220);
  await waitReady(page);
  const afterSwipe = await readPageLabel(page);
  if (afterSwipe.current !== 3) fail(label + " swipe did not show page 3: " + afterSwipe.text);

  const beforeFont = afterSwipe.total;
  await page.click("#largerBtn");
  await waitReady(page);
  const afterFont = await readPageLabel(page);
  if (afterFont.total <= beforeFont) fail(label + " larger font did not increase the page total: " + afterFont.text);
  if (afterFont.current < 1 || afterFont.current > afterFont.total) fail(label + " font change left the page out of range");
  await closeReaderMenu(page);

  await page.setViewportSize({ width: 852, height: 393 });
  await delay(350);
  await waitReady(page);
  const landscape = await readPageLabel(page);
  if (landscape.current < 1 || landscape.current > landscape.total || landscape.total < 2) {
    fail(label + " landscape page label was wrong: " + landscape.text);
  }
  await page.setViewportSize(VIEWPORT);
  await delay(350);
  await waitReady(page);

  await setMode(page, "scroll");
  await page.evaluate(() => {
    const book = document.getElementById("book");
    book.scrollTop = 0;
    book.dispatchEvent(new Event("scroll"));
  });
  await delay(200);
  const scrollStart = await readPageLabel(page);
  if (scrollStart.current !== 1 || scrollStart.total < 2) fail(label + " scroll mode did not start at page 1: " + scrollStart.text);
  await closeReaderMenu(page);
  await page.evaluate(() => {
    const book = document.getElementById("book");
    book.scrollTop = Math.round((book.scrollHeight - book.clientHeight) * 0.5);
    book.dispatchEvent(new Event("scroll"));
  });
  await delay(200);
  const scrolled = await readPageLabel(page);
  if (scrolled.current <= scrollStart.current || scrolled.current > scrolled.total) {
    fail(label + " scrolling did not update the page label: " + scrolled.text);
  }

  const header = await page.evaluate(() => {
    const bar = document.getElementById("readerBar").getBoundingClientRect();
    return { height: bar.height, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
  if (header.height > 76 || header.overflow) fail(label + " header wrapped after the page label");

  assertClean(label, bucket);
  await context.close();
}

async function menuScrollState(page, menuId) {
  return page.evaluate((menuId) => {
    const menu = document.getElementById(menuId);
    const chrome = document.getElementById(menuId + "Chrome");
    const track = document.getElementById(menuId + "Track");
    const thumb = document.getElementById(menuId + "Thumb");
    const more = document.getElementById(menuId + "More");
    const trackBox = track.getBoundingClientRect();
    const thumbBox = thumb.getBoundingClientRect();
    return {
      overflow: menu.scrollHeight > menu.clientHeight + 1,
      scrollTop: menu.scrollTop,
      scrollHeight: menu.scrollHeight,
      clientHeight: menu.clientHeight,
      chromeHidden: chrome.hidden,
      moreHidden: more.hidden,
      trackHeight: trackBox.height,
      thumbHeight: thumbBox.height,
      thumbTop: thumbBox.top - trackBox.top,
      trackBottom: trackBox.bottom,
      thumbBottom: thumbBox.bottom
    };
  }, menuId);
}

async function assertOverflowIndicator(page, label) {
  const state = await menuScrollState(page, "readerMenu");
  if (!state.overflow) fail(label + " reader menu did not overflow");
  if (state.chromeHidden) fail(label + " scroll track stayed hidden");
  if (!(state.thumbHeight < state.trackHeight - 1)) fail(label + " thumb was not shorter than the track: " + JSON.stringify(state));
  if (state.scrollTop === 0 && state.moreHidden) fail(label + " more-below cue was hidden at the top");
  return state;
}

async function menuScrollSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " menu scroll";

  await page.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await page.click("#libraryMoreBtn");
  const library = await menuScrollState(page, "libraryMenu");
  if (library.overflow) fail(label + " library menu unexpectedly overflowed");
  if (!library.chromeHidden) fail(label + " library indicator showed when the menu fit");
  await page.keyboard.press("Escape");

  await openPaste(page, "Short menu check.");
  await page.click("#readerMoreBtn");
  let portrait = await menuScrollState(page, "readerMenu");
  if (!portrait.overflow) {
    await page.setViewportSize({ width: 393, height: 520 });
    await delay(150);
    portrait = await assertOverflowIndicator(page, label + " portrait");
  } else {
    portrait = await assertOverflowIndicator(page, label + " portrait");
  }

  await page.evaluate(() => {
    const menu = document.getElementById("readerMenu");
    menu.scrollTop = Math.round((menu.scrollHeight - menu.clientHeight) * 0.45);
    menu.dispatchEvent(new Event("scroll"));
  });
  await delay(80);
  const mid = await menuScrollState(page, "readerMenu");
  if (!(mid.thumbTop > portrait.thumbTop + 2)) fail(label + " thumb did not move down: " + JSON.stringify({ portrait, mid }));

  await page.evaluate(() => {
    const menu = document.getElementById("readerMenu");
    menu.scrollTop = menu.scrollHeight;
    menu.dispatchEvent(new Event("scroll"));
  });
  await delay(80);
  const bottom = await menuScrollState(page, "readerMenu");
  if (!bottom.moreHidden) fail(label + " more-below cue stayed visible at the bottom");
  if (Math.abs(bottom.thumbBottom - bottom.trackBottom) > 3) {
    fail(label + " thumb did not reach the bottom of the track: " + JSON.stringify(bottom));
  }

  await page.setViewportSize({ width: 852, height: 393 });
  await delay(200);
  await page.evaluate(() => {
    document.getElementById("readerMenu").scrollTop = 0;
  });
  await page.click("#readerMoreBtn");
  if (await page.locator("#readerMenu").isHidden()) await page.click("#readerMoreBtn");
  await assertOverflowIndicator(page, label + " landscape");

  await page.setViewportSize({ width: 393, height: 1400 });
  await delay(200);
  const tall = await menuScrollState(page, "readerMenu");
  if (!tall.overflow && !tall.chromeHidden) fail(label + " indicator stayed visible when the menu fit");

  assertClean(label, bucket);
  await context.close();
}

async function pwaSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  await context.addInitScript(() => {
    window.__wakeRequests = 0;
    window.__wakeReleases = 0;
    const lock = {
      released: false,
      release() {
        this.released = true;
        window.__wakeReleases += 1;
        return Promise.resolve();
      },
      addEventListener() {}
    };
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: {
        request() {
          window.__wakeRequests += 1;
          return Promise.resolve(lock);
        }
      }
    });
    Object.defineProperty(window, "launchQueue", {
      configurable: true,
      value: {
        setConsumer(consumer) {
          window.__launchConsumer = consumer;
        }
      }
    });
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " pwa";

  await page.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await page.click("#libraryMoreBtn");
  await page.click('#libraryMenu [data-theme-choice="dark"]');
  if ((await page.getAttribute('meta[name="theme-color"]', "content")) !== "#111111") fail(label + " dark theme-color");
  await page.click('#libraryMenu [data-theme-choice="sepia"]');
  if ((await page.getAttribute('meta[name="theme-color"]', "content")) !== "#f4ecd8") fail(label + " sepia theme-color");
  await page.click('#libraryMenu [data-theme-choice="light"]');
  if ((await page.getAttribute('meta[name="theme-color"]', "content")) !== "#ffffff") fail(label + " light theme-color");

  if (await page.locator("#libraryMenu").isHidden()) await page.click("#libraryMoreBtn");
  await page.click("#libraryMenu [data-install-btn]");
  if (await page.locator("#installSheet").isHidden()) fail(label + " install guide did not open");
  const help = await page.locator("#installHelp").innerText();
  if (!/Share/.test(help) || !/Add to Home Screen/.test(help)) fail(label + " install guide missing steps");
  await page.click("#closeInstallBtn");

  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt");
    event.prompt = () => {
      window.__installPrompted = true;
    };
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(event);
  });
  await page.click("#libraryMoreBtn");
  const installLabel = await page.locator("#libraryMenu [data-install-btn]").innerText();
  if (installLabel !== "Install app") fail(label + " install button did not switch to native prompt: " + installLabel);
  await page.click("#libraryMenu [data-install-btn]");
  if (!(await page.evaluate(() => window.__installPrompted))) fail(label + " native install prompt was not called");

  if (await page.locator("#libraryMenu").isHidden()) await page.click("#libraryMoreBtn");
  await page.click("#libraryMenu [data-wake-btn]");
  const wakeOn = await page.evaluate(() => JSON.parse(localStorage.getItem("reader.settings")).keepAwake);
  if (wakeOn !== true) fail(label + " wake setting did not persist");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.click("#libraryMoreBtn");
  const wakeLabel = await page.locator("#libraryMenu [data-wake-btn]").innerText();
  if (!/on/.test(wakeLabel)) fail(label + " wake toggle did not survive reload: " + wakeLabel);

  await page.evaluate(async () => {
    const file = new File(["Launch queue book\nOpened from a file handler."], "launch.txt", { type: "text/plain" });
    await window.__launchConsumer({ files: [{ getFile: async () => file }] });
  });
  await page.waitForSelector("#readerScreen:not([hidden])");
  const launched = await page.locator("#bookText").innerText();
  if (!launched.includes("Launch queue book")) fail(label + " launchQueue did not open the file");
  const wakeRequests = await page.evaluate(() => window.__wakeRequests);
  if (wakeRequests < 1) fail(label + " wake lock was not requested in the reader");

  const standalonePage = await context.newPage();
  attachGuards(standalonePage, bucket);
  await standalonePage.addInitScript(() => {
    Object.defineProperty(navigator, "standalone", { configurable: true, value: true });
  });
  await standalonePage.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await standalonePage.waitForSelector("#readerScreen:not([hidden])");
  await standalonePage.click("#readerMoreBtn");
  const installed = await standalonePage.locator("#readerMenu [data-install-btn]").innerText();
  if (installed !== "Installed as app") fail(label + " standalone menu state: " + installed);
  await standalonePage.close();

  const header = await page.evaluate(() => document.getElementById("readerBar").getBoundingClientRect().height);
  if (header > 76) fail(label + " header wrapped");

  assertClean(label, bucket);
  await context.close();

  const plain = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  await plain.addInitScript(() => {
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: undefined });
  });
  const plainPage = await plain.newPage();
  const plainBucket = { console: [], pageerror: [], failed: [], remote: [] };
  attachGuards(plainPage, plainBucket);
  await plainPage.goto(BASE + "/reader/", { waitUntil: "domcontentloaded" });
  await plainPage.click("#libraryMoreBtn");
  const unavailable = await plainPage.locator("#libraryMenu [data-wake-btn]").innerText();
  if (!/unavailable/.test(unavailable)) fail(label + " missing wake lock was not marked unavailable");
  assertClean(label + " no wake lock", plainBucket);
  await plain.close();
}

async function newlineCleanSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " newline clean";

  async function openBook(text) {
    await page.goto(BASE + "/reader/?library=1", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#libraryScreen:not([hidden])");
    await page.fill("#pasteBox", text);
    await page.click("#readPasteBtn");
    await waitReady(page);
  }

  await openBook("first half\n\nWATERMARK-BOTH\n\nsecond half\n\nKeep this paragraph.");
  await selectBookPhrase(page, "WATERMARK-BOTH");
  if (await page.locator("#selectionBeforeBtn").count()) fail(label + " selection bar still has a Before toggle");
  if (await page.locator("#selectionAfterBtn").count()) fail(label + " selection bar still has an After toggle");
  await page.click("#removeSelectionBtn");
  await waitReady(page);
  await clickReaderControl(page, "#cleanBtn");
  const cleanCopy = await page.locator("#cleanSheet").innerText();
  if (!cleanCopy.includes("Also delete blank line above match") || !cleanCopy.includes("Also delete blank line below match")) {
    fail(label + " clean sheet missing plain-English line-break labels: " + cleanCopy);
  }
  if (!cleanCopy.includes("Useful when removing a repeated header or page number leaves an empty gap or splits a sentence.")) {
    fail(label + " clean sheet missing line-break helper note");
  }
  const firstBoth = page.locator("#stripRuleList li").first();
  const aboveLabel = await firstBoth.locator('button[data-flag="stripBefore"]').innerText();
  const belowLabel = await firstBoth.locator('button[data-flag="stripAfter"]').innerText();
  if (!aboveLabel.includes("Blank line above") || !belowLabel.includes("Blank line below")) {
    fail(label + " saved rule toggles were unclear: " + aboveLabel + " / " + belowLabel);
  }
  await firstBoth.locator('button[data-flag="stripBefore"]').click();
  await waitReady(page);
  await firstBoth.locator('button[data-flag="stripAfter"]').click();
  await waitReady(page);
  await page.click("#closeCleanBtn");
  const both = await page.locator("#bookText").innerText();
  if (both.includes("WATERMARK-BOTH")) fail(label + " both flags left the watermark");
  if (!both.includes("first half second half")) fail(label + " both flags glued or split the sentence: " + JSON.stringify(both));
  if (both.includes("halfsecond")) fail(label + " words were glued together");

  await openBook("Alpha line\n\nWATERMARK-BEFORE\n\nBeta line");
  await clickReaderControl(page, "#cleanBtn");
  await page.fill("#stripInput", "WATERMARK-BEFORE");
  await page.check("#stripBeforeNew");
  await page.click("#addStripBtn");
  await waitReady(page);
  await page.click("#closeCleanBtn");
  const beforeOnly = await page.locator("#bookText").innerText();
  if (beforeOnly.includes("WATERMARK-BEFORE")) fail(label + " before-only left the watermark");
  if (!beforeOnly.includes("Alpha line\n\nBeta line") && !beforeOnly.includes("Alpha line\nBeta line")) {
    fail(label + " before-only result was unexpected: " + JSON.stringify(beforeOnly));
  }

  await openBook("Alpha line\n\nWATERMARK-AFTER\n\nBeta line");
  await clickReaderControl(page, "#cleanBtn");
  await page.fill("#stripInput", "WATERMARK-AFTER");
  await page.check("#stripAfterNew");
  await page.click("#addStripBtn");
  await waitReady(page);
  await page.click("#closeCleanBtn");
  const afterOnly = await page.locator("#bookText").innerText();
  if (afterOnly.includes("WATERMARK-AFTER")) fail(label + " after-only left the watermark");

  await openBook("Stay here\n\nLEGACY-MARK\n\nAnd here\n\nSECOND-MARK\n\nDone");
  await selectBookPhrase(page, "LEGACY-MARK");
  await page.click("#removeSelectionBtn");
  await waitReady(page);
  await selectBookPhrase(page, "SECOND-MARK");
  await page.click("#removeSelectionBtn");
  await waitReady(page);
  const two = await page.locator("#bookText").innerText();
  if (two.includes("LEGACY-MARK") || two.includes("SECOND-MARK")) fail(label + " two generated cleans failed");
  if (!two.includes("Stay here") || !two.includes("Done")) fail(label + " two cleans removed body text");

  await clickReaderControl(page, "#cleanBtn");
  const firstRule = page.locator("#stripRuleList li").first();
  await firstRule.locator('button[data-flag="stripBefore"]').click();
  await waitReady(page);
  await firstRule.locator('button[data-flag="stripAfter"]').click();
  await waitReady(page);
  await page.locator("#stripRuleList .rule-text").first().click();
  const preview = await page.locator("#stripRuleList .rule-matches").first().innerText();
  if (!preview.includes("↵")) fail(label + " preview did not show stripped line breaks: " + preview);
  const cleaned = await page.locator("#bookText").innerText();
  await page.click("#closeCleanBtn");
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  const reloaded = await page.locator("#bookText").innerText();
  if (reloaded !== cleaned) fail(label + " reload changed cleaned text");
  await clickReaderControl(page, "#cleanBtn");
  const beforeOn = await page.locator('#stripRuleList button[data-flag="stripBefore"]').first().getAttribute("aria-pressed");
  const afterOn = await page.locator('#stripRuleList button[data-flag="stripAfter"]').first().getAttribute("aria-pressed");
  if (beforeOn !== "true" || afterOn !== "true") fail(label + " before/after flags did not persist");
  await page.click("#closeCleanBtn");

  assertClean(label, bucket);
  await context.close();
}

async function phraseVisible(page, phrase) {
  return page.evaluate((phrase) => {
    const book = document.getElementById("book");
    const node = document.getElementById("bookText").firstChild;
    if (!node || node.nodeType !== Node.TEXT_NODE) return false;
    const start = node.data.indexOf(phrase);
    if (start < 0) return false;
    const range = document.createRange();
    range.setStart(node, start);
    range.setEnd(node, Math.min(node.data.length, start + phrase.length));
    const rect = range.getBoundingClientRect();
    const view = book.getBoundingClientRect();
    const clip = Number(book.dataset.clipBottom || 0);
    return rect.bottom > view.top + 1 && rect.top < view.bottom - clip - 1 && rect.width + rect.height > 0;
  }, phrase);
}

async function bookmarkStore(page) {
  return page.evaluate(async () => {
    const id = new URLSearchParams(String(location.hash || "").replace(/^#/, "")).get("doc") || localStorage.getItem("reader.lastId") || "";
    const local = JSON.parse(localStorage.getItem("reader.bookmarks." + id) || "[]");
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open("nick-reader", 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const doc = await new Promise((resolve, reject) => {
      const tx = db.transaction("docs", "readonly");
      const request = tx.objectStore("docs").get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return {
      id,
      local,
      saved: doc && Array.isArray(doc.bookmarks) ? doc.bookmarks : [],
      stripRules: doc && doc.stripRules ? doc.stripRules : []
    };
  });
}

async function selectionBarDockSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " selection dock";
  const lines = ["TOP-SELECT unique highlight near the top of the reader."];
  for (let i = 0; i < 48; i++) {
    lines.push("FILLER-LINE-" + String(i).padStart(2, "0") + " keeps the page tall enough to scroll.");
  }
  lines.push("BOTTOM-SELECT unique highlight near the bottom of the reader.");
  for (let i = 0; i < 8; i++) {
    lines.push("TAIL-LINE-" + String(i).padStart(2, "0") + " stays after the lower highlight.");
  }
  await openPaste(page, lines.join("\n"));
  await setMode(page, "scroll");

  async function placeAndSelect(phrase, where) {
    await page.evaluate(({ phrase, where }) => {
      const book = document.getElementById("book");
      const node = document.getElementById("bookText").firstChild;
      const start = node.data.indexOf(phrase);
      if (start < 0) throw new Error("missing phrase " + phrase);
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + phrase.length);
      const rect = range.getBoundingClientRect();
      const view = book.getBoundingClientRect();
      if (where === "top") book.scrollTop += rect.top - (view.top + 28);
      else book.scrollTop += rect.bottom - (view.bottom - 28);
    }, { phrase, where });
    await delay(80);
    await selectBookPhrase(page, phrase);
    await delay(40);
  }

  async function assertBarClear(where) {
    const layout = await page.evaluate(() => {
      const selection = window.getSelection();
      const range = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
      const selected = range ? range.getBoundingClientRect() : null;
      const bar = document.getElementById("selectionBar").getBoundingClientRect();
      const readerBar = document.getElementById("readerBar").getBoundingClientRect();
      const overlap = selected && !(
        bar.right <= selected.left ||
        bar.left >= selected.right ||
        bar.bottom <= selected.top ||
        bar.top >= selected.bottom
      );
      return {
        dock: document.getElementById("selectionBar").dataset.dock || "",
        overlap: Boolean(overlap),
        selected: selected && { top: selected.top, bottom: selected.bottom, left: selected.left, right: selected.right },
        bar: { top: bar.top, bottom: bar.bottom, left: bar.left, right: bar.right, height: bar.height, width: bar.width },
        readerBarBottom: readerBar.bottom,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        position: getComputedStyle(document.getElementById("selectionBar")).position
      };
    });
    if (layout.position !== "fixed") fail(label + " " + where + " bar was not fixed: " + layout.position);
    if (!layout.selected) fail(label + " " + where + " lost the highlighted text");
    if (layout.selected.bottom <= 0 || layout.selected.top >= layout.viewport.height) {
      fail(label + " " + where + " highlight was not on screen: " + JSON.stringify(layout));
    }
    if (layout.overlap) fail(label + " " + where + " selection bar overlapped the highlight: " + JSON.stringify(layout));
    if (layout.bar.height > 168) fail(label + " " + where + " selection bar grew too tall: " + layout.bar.height);
    if (layout.bar.width < 380) fail(label + " " + where + " selection bar was not full width: " + layout.bar.width);
    if (where === "top") {
      if (layout.dock !== "bottom") fail(label + " top highlight did not dock the bar to the bottom: " + JSON.stringify(layout));
      if (layout.bar.bottom < layout.viewport.height - 2) fail(label + " bottom-docked bar left the viewport bottom: " + JSON.stringify(layout));
    } else {
      if (layout.dock !== "top") fail(label + " bottom highlight did not dock the bar to the top: " + JSON.stringify(layout));
      if (layout.bar.top + 1 < layout.readerBarBottom) fail(label + " top-docked bar overlapped the reader bar: " + JSON.stringify(layout));
    }
  }

  await placeAndSelect("TOP-SELECT unique highlight near the top of the reader.", "top");
  await assertBarClear("top");
  await page.click("#dismissSelectionBtn");
  await page.waitForSelector("#selectionBar", { state: "hidden" });

  await placeAndSelect("BOTTOM-SELECT unique highlight near the bottom of the reader.", "bottom");
  await assertBarClear("bottom");

  assertClean(label, bucket);
  await context.close();
}

async function bookmarksSuite(browser, engine) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true
  });
  const bucket = { console: [], pageerror: [], failed: [], remote: [] };
  const page = await context.newPage();
  attachGuards(page, bucket);
  const label = engine + " bookmarks";
  const phrase = "The lamp stayed lit while the reader kept this unique line for marker 160.";
  const otherPhrase = "The lamp stayed lit while the reader kept this unique line for marker 040.";

  await openPaste(page, LONG_TEXT);
  await setMode(page, "scroll");
  await selectBookPhrase(page, phrase);
  if (await page.locator("#bookmarkSelectionBtn").isHidden()) fail(label + " bookmark action missing from the selection bar");
  await page.evaluate(() => {
    const button = document.getElementById("bookmarkSelectionBtn");
    button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    window.getSelection().removeAllRanges();
    document.dispatchEvent(new Event("selectionchange"));
  });
  if (await page.locator("#selectionBar").isHidden()) fail(label + " selection bar vanished before the bookmark tap finished");
  await page.click("#bookmarkSelectionBtn");
  await waitReady(page);
  await page.waitForFunction(() => {
    const id = new URLSearchParams(String(location.hash || "").replace(/^#/, "")).get("doc") || "";
    const local = JSON.parse(localStorage.getItem("reader.bookmarks." + id) || "[]");
    return local.length === 1;
  });

  let stored = await bookmarkStore(page);
  if (stored.local.length !== 1 || stored.saved.length !== 1) fail(label + " bookmark was not persisted: " + JSON.stringify(stored));
  if (!stored.saved[0].snippet.includes("marker 160")) fail(label + " stored snippet missing: " + stored.saved[0].snippet);
  if (!Number.isFinite(stored.saved[0].originalOffset)) fail(label + " stored bookmark missing original offset");
  if (!stored.saved[0].createdAt) fail(label + " stored bookmark missing timestamp");

  await openReaderMenu(page);
  const menuLabel = await page.locator("#bookmarksBtn").innerText();
  if (menuLabel !== "Bookmarks · 1") fail(label + " menu count missing: " + menuLabel);
  await page.click("#bookmarksBtn");
  if (await page.locator("#bookmarksSheet").isHidden()) fail(label + " bookmarks sheet did not open");
  if (!(await page.locator("#readerMenu").isHidden())) fail(label + " menu stayed open over bookmarks");
  const listed = await page.locator("#bookmarkList li").count();
  if (listed !== 1) fail(label + " expected one listed bookmark, saw " + listed);
  const row = await page.locator("#bookmarkList .bookmark-snippet").innerText();
  if (!row.includes("marker 160") || !/Page \d+ of \d+/.test(row) || !/\d+%/.test(row)) {
    fail(label + " bookmark row missing snippet or location: " + row);
  }

  await page.click("#bookmarkList .copy-bookmark");
  await page.waitForFunction(() => Boolean((document.getElementById("bookmarkStatus").textContent || "").trim()));
  const copied = await page.locator("#bookmarkStatus").innerText();
  if (!/Copied bookmark/.test(copied) && !/unavailable/.test(copied)) fail(label + " copy did not report status: " + copied);
  if (/Copied bookmark/.test(copied)) {
    try {
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      if (clip && !clip.includes("marker 160")) fail(label + " clipboard missing bookmark text: " + clip);
    } catch {
      // Some engines allow write but not read.
    }
  }

  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  stored = await bookmarkStore(page);
  if (stored.saved.length !== 1) fail(label + " reload dropped the saved bookmark");
  await openReaderMenu(page);
  if ((await page.locator("#bookmarksBtn").innerText()) !== "Bookmarks · 1") fail(label + " reload lost the menu count");
  await page.click("#bookmarksBtn");
  if (await page.locator("#bookmarkList li").count() !== 1) fail(label + " reload lost the bookmarks list");
  await page.click("#closeBookmarksBtn");

  await page.evaluate(() => {
    const book = document.getElementById("book");
    book.scrollTop = 0;
    book.dispatchEvent(new Event("scroll"));
  });
  await delay(150);
  await openReaderMenu(page);
  await page.click("#bookmarksBtn");
  await page.click("#bookmarkList .bookmark-snippet");
  await waitReady(page);
  if (!(await page.locator("#bookmarksSheet").isHidden())) fail(label + " jump did not close the sheet");
  if (!(await phraseVisible(page, phrase))) fail(label + " scroll jump missed the bookmarked passage");

  await setMode(page, "pages");
  await page.evaluate(() => {
    const book = document.getElementById("book");
    book.scrollTop = 0;
    book.dispatchEvent(new Event("scroll"));
  });
  await delay(180);
  await waitReady(page);
  await openReaderMenu(page);
  await page.click("#bookmarksBtn");
  await page.click("#bookmarkList .bookmark-snippet");
  await waitReady(page);
  if (!(await phraseVisible(page, phrase))) fail(label + " pages jump missed the bookmarked passage");

  await clickReaderControl(page, "#largerBtn");
  await waitReady(page);
  await openReaderMenu(page);
  await page.click("#bookmarksBtn");
  await page.click("#bookmarkList .bookmark-snippet");
  await waitReady(page);
  if (!(await phraseVisible(page, phrase))) fail(label + " jump missed the passage after a font-size change");

  await selectBookPhrase(page, otherPhrase);
  await page.click("#bookmarkSelectionBtn");
  await waitReady(page);
  await page.waitForFunction(() => {
    const id = new URLSearchParams(String(location.hash || "").replace(/^#/, "")).get("doc") || "";
    const local = JSON.parse(localStorage.getItem("reader.bookmarks." + id) || "[]");
    return local.length === 2;
  });
  await clickReaderControl(page, "#cleanBtn");
  await page.fill("#stripInput", "PARA-MARKER-010");
  await page.click("#addStripBtn");
  await waitReady(page);
  await page.click("#closeCleanBtn");
  stored = await bookmarkStore(page);
  if (stored.saved.length !== 2) fail(label + " clean rules dropped bookmarks: " + stored.saved.length);
  await openReaderMenu(page);
  await page.click("#bookmarksBtn");
  await page.locator("#bookmarkList .bookmark-snippet").nth(1).click();
  await waitReady(page);
  if (!(await phraseVisible(page, phrase))) fail(label + " jump failed while a Clean rule was active");

  await openReaderMenu(page);
  await page.click("#bookmarksBtn");
  await page.click("#copyAllBookmarksBtn");
  await page.waitForFunction(() => /Copied all bookmarks|unavailable/.test(document.getElementById("bookmarkStatus").textContent || ""));
  const copiedAll = await page.locator("#bookmarkStatus").innerText();
  if (!/Copied all bookmarks/.test(copiedAll) && !/unavailable/.test(copiedAll)) {
    fail(label + " copy all did not report status: " + copiedAll);
  }
  await page.locator("#bookmarkList .delete-bookmark").first().click();
  await page.waitForFunction(() => document.querySelectorAll("#bookmarkList li").length === 1);
  if (await page.locator("#bookmarkList li").count() !== 1) fail(label + " deleting one bookmark left the wrong count");
  stored = await bookmarkStore(page);
  if (stored.saved.length !== 1) fail(label + " delete did not persist");

  const firstUrl = bookUrl(page);
  await page.click("#closeBookmarksBtn");
  await page.click("#backBtn");
  await page.waitForSelector("#libraryScreen:not([hidden])");
  await page.fill("#pasteBox", "BRAVO-BOOKMARKS\nA second book should start with no saved passages.");
  await page.click("#readPasteBtn");
  await waitReady(page);
  await openReaderMenu(page);
  if ((await page.locator("#bookmarksBtn").innerText()) !== "Bookmarks") fail(label + " second book inherited bookmarks");
  await page.goto(firstUrl, { waitUntil: "domcontentloaded" });
  await waitReady(page);
  await openReaderMenu(page);
  await page.click("#bookmarksBtn");
  await page.click("#clearBookmarksBtn");
  await page.waitForSelector("#bookmarksEmpty:not([hidden])");
  if (!(await page.locator("#bookmarksEmpty").isVisible())) fail(label + " clear all did not empty the sheet");
  stored = await bookmarkStore(page);
  if (stored.saved.length !== 0 || stored.local.length !== 0) fail(label + " clear all did not persist");
  await page.click("#closeBookmarksBtn");
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitReady(page);
  stored = await bookmarkStore(page);
  if (stored.saved.length !== 0) fail(label + " reload restored cleared bookmarks");

  const header = await page.evaluate(() => document.getElementById("readerBar").getBoundingClientRect().height);
  if (header > 76) fail(label + " header wrapped");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) fail(label + " bookmarks layout overflowed the phone viewport");

  assertClean(label, bucket);
  await context.close();
}

async function runEngine(engine, launcher) {
  const browser = await launcher.launch({ headless: true });
  const results = [];
  const turns = [];
  try {
    for (const fixture of ["text", "pdf"]) {
      for (const mode of ["scroll", "pages"]) {
        results.push(await restoreMatrix(browser, engine, fixture, mode));
      }
      turns.push(await pageTurnSuite(browser, engine, fixture));
      await stripAndReflowSuite(browser, engine, fixture);
    }
    await toolbarSuite(browser, engine);
    await selectionAndStripSuite(browser, engine);
    await multiCleanSuite(browser, engine);
    await pageCountSuite(browser, engine);
    await menuScrollSuite(browser, engine);
    await pwaSuite(browser, engine);
    await newlineCleanSuite(browser, engine);
    await selectionBarDockSuite(browser, engine);
    await bookmarksSuite(browser, engine);
    await edgeCases(browser, engine);
  } finally {
    await browser.close();
  }
  return { engine, results, turns };
}

const server = spawn("python3", [join(ROOT, "test/reader-server.py"), String(PORT)], { stdio: "ignore" });
try {
  await waitForServer();
  const out = [];
  out.push(await runEngine("chromium", chromium));
  out.push(await runEngine("webkit", webkit));
  console.log(JSON.stringify(out, null, 2));
} finally {
  server.kill("SIGTERM");
}
