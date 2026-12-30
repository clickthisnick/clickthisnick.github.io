const PDF_WORKER = "/reader/pdfjs/pdf.worker.min.js";

export function titleFromText(text, fallback) {
  const line = String(text || "")
    .split(/\r?\n/)
    .map((part) => part.trim())
    .find(Boolean);
  if (!line) return fallback;
  return line.length > 80 ? line.slice(0, 77) + "..." : line;
}

export function normalizeText(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function decodeEntities(text) {
  return String(text || "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}

export function htmlToText(html) {
  const stripped = String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr|\/section|\/article)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return normalizeText(decodeEntities(stripped).replace(/[ \t]{2,}/g, " "));
}

function xmlAttr(tag, name) {
  const match = tag.match(new RegExp(name + "\\s*=\\s*['\"]([^'\"]+)['\"]", "i"));
  return match ? match[1] : "";
}

function dirname(path) {
  const cut = path.lastIndexOf("/");
  return cut === -1 ? "" : path.slice(0, cut + 1);
}

function resolvePath(base, href) {
  const raw = String(href || "").split("#")[0];
  if (!raw) return "";
  if (raw.startsWith("/")) return raw.slice(1);
  const parts = (base + raw).split("/");
  const out = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

function findEocd(bytes) {
  const min = Math.max(0, bytes.length - 22 - 65535);
  for (let i = bytes.length - 22; i >= min; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      return i;
    }
  }
  throw new Error("This file is not a readable EPUB archive.");
}

function u16(bytes, offset) {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function u32(bytes, offset) {
  return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== "function") {
    throw new Error("This browser cannot unpack EPUB files.");
  }
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzip(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const eocd = findEocd(bytes);
  const count = u16(bytes, eocd + 10);
  let offset = u32(bytes, eocd + 16);
  const files = new Map();
  const decoder = new TextDecoder("utf-8");
  for (let i = 0; i < count; i++) {
    if (u32(bytes, offset) !== 0x02014b50) throw new Error("This EPUB archive is damaged.");
    const method = u16(bytes, offset + 10);
    const compressed = u32(bytes, offset + 20);
    const nameLen = u16(bytes, offset + 28);
    const extraLen = u16(bytes, offset + 30);
    const commentLen = u16(bytes, offset + 32);
    const localOff = u32(bytes, offset + 42);
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLen));
    const localNameLen = u16(bytes, localOff + 26);
    const localExtraLen = u16(bytes, localOff + 28);
    const dataStart = localOff + 30 + localNameLen + localExtraLen;
    const packed = bytes.subarray(dataStart, dataStart + compressed);
    let data;
    if (method === 0) data = packed;
    else if (method === 8) data = await inflateRaw(packed);
    else throw new Error("This EPUB uses an unsupported compression method.");
    files.set(name.replace(/\\/g, "/"), data);
    offset += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

function fileText(files, path) {
  const data = files.get(path) || files.get(decodeURIComponent(path));
  if (!data) return "";
  return new TextDecoder("utf-8").decode(data);
}

export async function parseEpub(buffer) {
  const files = await unzip(buffer);
  const container = fileText(files, "META-INF/container.xml");
  const rootTag = container.match(/<rootfile\b[^>]*>/i);
  const opfPath = rootTag ? xmlAttr(rootTag[0], "full-path") : "";
  if (!opfPath) throw new Error("This EPUB is missing its package file.");
  const opf = fileText(files, opfPath);
  if (!opf) throw new Error("This EPUB package file could not be read.");
  const titleMatch = opf.match(/<dc:title\b[^>]*>([\s\S]*?)<\/dc:title>/i);
  const title = titleMatch ? htmlToText(titleMatch[1]) : "";
  const manifest = new Map();
  for (const tag of opf.match(/<item\b[^>]*>/gi) || []) {
    const id = xmlAttr(tag, "id");
    const href = xmlAttr(tag, "href");
    if (id && href) manifest.set(id, href);
  }
  const base = dirname(opfPath);
  const chunks = [];
  for (const tag of opf.match(/<itemref\b[^>]*>/gi) || []) {
    const idref = xmlAttr(tag, "idref");
    const href = manifest.get(idref);
    if (!href) continue;
    const html = fileText(files, resolvePath(base, href));
    const text = htmlToText(html);
    if (text) chunks.push(text);
  }
  const text = normalizeText(chunks.join("\n\n"));
  if (!text) throw new Error("This EPUB has no readable text.");
  return { title: title || "EPUB", text, kind: "epub" };
}

function pageText(items) {
  let out = "";
  for (const item of items) {
    if (!item || typeof item.str !== "string") continue;
    out += item.str;
    if (item.hasEOL) out += "\n";
    else if (item.str && !/\s$/.test(item.str)) out += " ";
  }
  return out;
}

export async function parsePdf(buffer, pdfjs) {
  const lib = pdfjs || (await import("/reader/pdfjs/pdf.min.js"));
  lib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let pdf;
  try {
    const loading = lib.getDocument({
      data,
      disableAutoFetch: true,
      disableStream: true,
      isEvalSupported: false,
      useSystemFonts: true,
      verbosity: 0
    });
    pdf = await loading.promise;
  } catch (error) {
    const message = String((error && error.message) || error || "");
    if (/password|encrypted/i.test(message)) {
      throw new Error("This PDF is locked or encrypted, so it cannot be opened here.");
    }
    throw new Error("This PDF could not be read. It may be damaged or incomplete.");
  }
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    pages.push(pageText(content.items).trim());
  }
  const text = normalizeText(pages.filter(Boolean).join("\n\n"));
  if (!text) {
    throw new Error("This PDF has no extractable text. Scanned or image-only PDFs cannot be read here.");
  }
  let title = "";
  try {
    const meta = await pdf.getMetadata();
    title = (meta && meta.info && meta.info.Title) || "";
  } catch {
    title = "";
  }
  return { title: titleFromText(title, "PDF"), text, kind: "pdf", pages: pdf.numPages };
}

export async function parseFile(file) {
  const name = file.name || "Document";
  const lower = name.toLowerCase();
  const type = (file.type || "").toLowerCase();
  if (lower.endsWith(".txt") || type === "text/plain") {
    const text = normalizeText(await file.text());
    if (!text) throw new Error("That text file is empty.");
    return { title: titleFromText(text, name.replace(/\.txt$/i, "")), text, kind: "txt" };
  }
  if (lower.endsWith(".epub") || type === "application/epub+zip") {
    const parsed = await parseEpub(await file.arrayBuffer());
    if (!parsed.title || parsed.title === "EPUB") parsed.title = name.replace(/\.epub$/i, "");
    return parsed;
  }
  if (lower.endsWith(".pdf") || type === "application/pdf") {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length < 5 || String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== "%PDF") {
      throw new Error("This PDF could not be read. It may be damaged or incomplete.");
    }
    const parsed = await parsePdf(bytes);
    if (!parsed.title || parsed.title === "PDF") parsed.title = name.replace(/\.pdf$/i, "");
    return parsed;
  }
  throw new Error("Open a PDF, TXT, or EPUB file.");
}

export function normalizeStripRules(rules) {
  const list = Array.isArray(rules) ? rules : [rules];
  const seen = new Map();
  const out = [];
  for (const rule of list) {
    const source = rule && typeof rule === "object" ? rule : { text: rule };
    const text = String(source.text || "")
      .replace(/\\n/g, "\n")
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .trim();
    if (!text) continue;
    const key = text.toLowerCase().replace(/\s+/g, " ");
    const next = {
      text,
      stripBefore: source.stripBefore === true,
      stripAfter: source.stripAfter === true
    };
    if (seen.has(key)) {
      out[seen.get(key)] = next;
      continue;
    }
    seen.set(key, out.length);
    out.push(next);
  }
  return out;
}

export function stripRuleText(rule) {
  return rule && typeof rule === "object" ? String(rule.text || "") : String(rule || "");
}

function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripPattern(rule) {
  const parts = stripRuleText(rule).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return null;
  return new RegExp(parts.map(escapeRegExp).join("\\s+"), "gi");
}

function expandStripRange(source, start, end, rule) {
  const flags = rule && typeof rule === "object" ? rule : {};
  let from = start;
  let to = end;
  if (flags.stripBefore) {
    const before = source.slice(0, start).match(/(?:[ \t]*\n)+[ \t]*$/);
    if (before) from = start - before[0].length;
  }
  if (flags.stripAfter) {
    const after = source.slice(end).match(/^[ \t]*(?:\n[ \t]*)+/);
    if (after) to = end + after[0].length;
  }
  return { start: from, end: to };
}

export function stripRuleMatches(original, rule) {
  const source = String(original || "");
  const normalized = normalizeStripRules([rule])[0];
  const pattern = stripPattern(normalized || rule);
  if (!pattern) return [];
  return Array.from(source.matchAll(pattern), (match) => {
    const range = expandStripRange(source, match.index, match.index + match[0].length, normalized);
    return source.slice(range.start, range.end);
  });
}

export function applyStripRules(original, rules) {
  const source = String(original || "");
  const active = normalizeStripRules(rules);
  if (!active.length) {
    return {
      text: source,
      map: Array.from(source, (_, index) => index)
    };
  }
  const removed = new Array(source.length).fill(false);
  const joins = [];
  for (const rule of active) {
    const pattern = stripPattern(rule);
    if (!pattern) continue;
    let match = pattern.exec(source);
    while (match) {
      const range = expandStripRange(source, match.index, match.index + match[0].length, rule);
      for (let i = range.start; i < range.end; i++) removed[i] = true;
      if (rule.stripBefore && rule.stripAfter) joins.push(range);
      if (!match[0].length) pattern.lastIndex += 1;
      match = pattern.exec(source);
    }
  }
  const lines = source.split("\n");
  const kept = [];
  let offset = 0;
  let wrote = 0;
  for (const line of lines) {
    const chars = [];
    for (let i = 0; i < line.length; i++) {
      if (!removed[offset + i]) chars.push({ ch: line[i], i: offset + i });
    }
    const originalHasText = /\S/.test(line);
    const keptHasText = chars.some((item) => /\S/.test(item.ch));
    const blankRemoved = !originalHasText && (
      line.length ? chars.length === 0 : offset > 0 && removed[offset - 1]
    );
    if ((keptHasText || !originalHasText) && !blankRemoved) {
      if (wrote) kept.push({ ch: "\n", i: Math.max(0, offset - 1) });
      kept.push(...chars);
      wrote += 1;
    }
    offset += line.length + 1;
  }
  let text = kept.map((item) => item.ch).join("");
  let map = kept.map((item) => item.i);
  for (const range of joins) {
    let leftIndex = -1;
    let rightIndex = -1;
    for (let i = 0; i < map.length; i++) {
      if (map[i] < range.start) leftIndex = i;
      if (rightIndex === -1 && map[i] >= range.end) rightIndex = i;
    }
    if (leftIndex < 0 || rightIndex < 0) continue;
    const left = text[leftIndex];
    const right = text[rightIndex];
    const gap = text.slice(leftIndex + 1, rightIndex);
    if (!/^\s*$/.test(gap) && gap !== "") continue;
    if (!text.slice(0, leftIndex + 1).trim()) continue;
    let insert = gap;
    if (/\w/.test(left) && /\w/.test(right)) insert = " ";
    else if (/\n/.test(gap) || gap === "") insert = "\n";
    if (insert === gap) continue;
    text = text.slice(0, leftIndex + 1) + insert + text.slice(rightIndex);
    map = map.slice(0, leftIndex + 1).concat(Array.from(insert, () => map[leftIndex]), map.slice(rightIndex));
  }
  return { text, map };
}

export function displayOffsetToOriginal(map, displayOffset) {
  if (!map || !map.length) return Math.max(0, displayOffset || 0);
  const index = Math.min(map.length - 1, Math.max(0, displayOffset || 0));
  return map[index];
}

export function originalOffsetToDisplay(map, originalOffset) {
  if (!map || !map.length) return 0;
  const target = Math.max(0, originalOffset || 0);
  for (let i = 0; i < map.length; i++) {
    if (map[i] >= target) return i;
  }
  return map.length ? map.length - 1 : 0;
}

export function parsePaste(text) {
  const clean = normalizeText(text);
  if (!clean) throw new Error("Paste some text first.");
  return { title: titleFromText(clean, "Pasted text"), text: clean, kind: "paste" };
}
