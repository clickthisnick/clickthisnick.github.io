import { chromium, webkit } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = 4174;
const BASE = "http://127.0.0.1:" + PORT;
const VIEWPORT = { width: 390, height: 844 };
const ARTIFACTS = "/opt/cursor/artifacts";
const FACE_WEBM = "/tmp/face-e2e/face-move.webm";
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".tflite": "application/octet-stream",
  ".webm": "video/webm"
};

function fail(message) {
  throw new Error(message);
}

function makeFaceVideo() {
  mkdirSync("/tmp/face-e2e", { recursive: true });
  const py = `
import math, subprocess, os
w,h,fps,secs=160,120,30,24
proc=subprocess.Popen([
  "ffmpeg","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{w}x{h}","-r",str(fps),"-i","-",
  "-c:v","libvpx","-b:v","400k","-an","${FACE_WEBM}"
], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
for i in range(fps*secs):
    t=i/fps
    faceX=80+22*math.sin(t*1.6)
    buf=bytearray(w*h*3)
    for y in range(h):
        for x in range(w):
            dx=x-faceX; dy=y-60
            inside=(dx*dx)/(34*34)+(dy*dy)/(42*42) <= 1.0
            eye=((x-(faceX-12))**2+(y-50)**2 <= 22) or ((x-(faceX+12))**2+(y-50)**2 <= 22)
            brow=((abs(x-(faceX-12))<8 and abs(y-42)<2) or (abs(x-(faceX+12))<8 and abs(y-42)<2))
            nose=((x-faceX)**2)/16 + ((y-64)**2)/36 <= 1
            mouth=(abs(y-78)<2 and abs(x-faceX)<12)
            if eye or brow or mouth: rgb=(28,16,12)
            elif nose: rgb=(176,112,92)
            elif inside: rgb=(232,186,150)
            else: rgb=(18,18,18)
            j=(y*w+x)*3
            buf[j:j+3]=bytes(rgb)
    proc.stdin.write(buf)
proc.stdin.close()
raise SystemExit(proc.wait())
`;
  const made = spawnSync("python3", ["-c", py], { encoding: "utf8" });
  if (made.status !== 0 || !existsSync(FACE_WEBM)) {
    fail("could not generate the moving face video: " + (made.stderr || made.stdout || made.status));
  }
}

function startServer() {
  const server = createServer((req, res) => {
    const url = decodeURIComponent((req.url || "/").split("?")[0]);
    if (url === "/__face_move.webm") {
      res.writeHead(200, { "content-type": "video/webm", "cache-control": "no-store" });
      createReadStream(FACE_WEBM).pipe(res);
      return;
    }
    let rel = url === "/" ? "/index.html" : url;
    if (rel.endsWith("/")) rel += "index.html";
    const full = normalize(join(ROOT, rel));
    if (!full.startsWith(ROOT) || !existsSync(full) || !statSync(full).isFile()) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[extname(full)] || "application/octet-stream" });
    createReadStream(full).pipe(res);
  });
  return new Promise((resolve) => server.listen(PORT, "127.0.0.1", () => resolve(server)));
}

function fakeCameraScript() {
  return `(() => {
    window.__gumCalls = 0;
    const proto = HTMLMediaElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto, "srcObject");
    Object.defineProperty(HTMLVideoElement.prototype, "srcObject", {
      configurable: true,
      get() { return desc.get.call(this); },
      set(value) {
        if (!value) {
          desc.set.call(this, null);
          this.removeAttribute("src");
          return;
        }
        this.muted = true;
        this.defaultMuted = true;
        this.playsInline = true;
        this.loop = true;
        this.src = "/__face_move.webm";
        this.addEventListener("ended", function () {
          this.currentTime = 0;
          const again = this.play();
          if (again && typeof again.catch === "function") again.catch(function () {});
        });
        const play = this.play();
        if (play && typeof play.catch === "function") play.catch(function () {});
      }
    });
    const media = navigator.mediaDevices || {};
    media.getUserMedia = async function () {
      window.__gumCalls += 1;
      return {
        active: true,
        getTracks() { return [{ kind: "video", stop() {}, addEventListener() {} }]; }
      };
    };
    navigator.mediaDevices = media;
    try {
      if (screen.orientation) {
        const proto = Object.getPrototypeOf(screen.orientation);
        Object.defineProperty(proto, "angle", { configurable: true, get() { return 0; } });
        Object.defineProperty(screen.orientation, "angle", { configurable: true, get() { return 0; } });
      }
    } catch (err) {}
    try { Object.defineProperty(window, "orientation", { configurable: true, get() { return 0; } }); } catch (err) {}
  })();`;
}

async function videoState(page) {
  return page.evaluate(() => {
    const video = document.getElementById("faceVideo");
    const align = document.getElementById("faceAlign");
    if (!video) return { missing: true };
    const style = getComputedStyle(video);
    return {
      playsInline: video.playsInline || video.hasAttribute("playsinline"),
      muted: video.muted || video.hasAttribute("muted"),
      paused: video.paused,
      readyState: video.readyState,
      videoWidth: video.videoWidth,
      currentTime: video.currentTime,
      opacity: style.opacity,
      display: style.display,
      alignHidden: !!(align && align.hidden),
      gumCalls: window.__gumCalls || 0
    };
  });
}

async function runBrowser(name, launcher) {
  const browser = await launcher.launch({ headless: true });
  const context = await browser.newContext({
    viewport: VIEWPORT,
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2
  });
  await context.addInitScript(fakeCameraScript());
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(String(err)));

  await page.goto(BASE + "/games/", { waitUntil: "domcontentloaded" });
  await page.locator("#hubFace").click();
  await page.locator('a.tile[href^="/games/color-runner/"]').click();
  await page.waitForURL(/\/games\/color-runner\//);
  await page.waitForSelector("#startBtn");

  const pressed = await page.locator("#inputFace").getAttribute("aria-pressed");
  if (pressed !== "true") fail(name + " opened Color Runner without Face Mode selected");

  await page.waitForFunction(() => (window.__gumCalls || 0) > 0, null, { timeout: 8000 });
  const loaded = await videoState(page);
  if (!loaded.playsInline) fail(name + " video is missing playsinline");
  if (!loaded.muted) fail(name + " video is not muted");
  if (loaded.alignHidden) fail(name + " camera preview stayed hidden after Face Mode load");
  if (loaded.display === "none" || loaded.opacity === "0") {
    fail(name + " active face video is hidden: " + JSON.stringify(loaded));
  }

  await page.waitForFunction(() => {
    const video = document.getElementById("faceVideo");
    return video && video.readyState >= 2 && video.videoWidth > 0 && video.currentTime > 0;
  }, null, { timeout: 15000 });
  const t1 = (await videoState(page)).currentTime;
  await delay(400);
  const after = await videoState(page);
  if (!(after.currentTime > t1)) fail(name + " camera frames did not advance: " + t1 + " -> " + after.currentTime);

  mkdirSync(ARTIFACTS, { recursive: true });
  await page.screenshot({ path: join(ARTIFACTS, "face_mode_" + name + "_camera_loaded.png") });

  await page.locator("#startBtn").click();
  await page.waitForSelector("#faceStartAnyway", { state: "visible", timeout: 15000 });
  await page.waitForFunction(() => {
    const btn = document.getElementById("faceStartAnyway");
    const status = document.getElementById("faceWaitStatus");
    return btn && !btn.disabled && status && /Tap to start/.test(status.textContent || "");
  }, null, { timeout: 20000 });

  const overlay = await page.locator("#countOverlay").isVisible().catch(() => false);
  if (overlay) fail(name + " Face Mode still showed the 3-2-1 countdown");
  await delay(2500);
  const playingEarly = await page.evaluate(() => document.getElementById("stage").classList.contains("is-playing"));
  if (playingEarly) fail(name + " Face Mode started without a tap");
  if (!(await page.locator("#faceStartAnyway").isVisible())) fail(name + " Tap to start disappeared before the tap");

  await page.screenshot({ path: join(ARTIFACTS, "face_mode_" + name + "_tap_to_start.png") });
  await page.locator("#faceStartAnyway").click();
  await page.waitForFunction(() => document.getElementById("stage").classList.contains("is-playing"), null, { timeout: 8000 });

  const samples = [];
  for (let i = 0; i < 28; i++) {
    samples.push(await page.evaluate(() => window.__colorRunner && window.__colorRunner.x));
    await delay(180);
  }
  const minX = Math.min(...samples);
  const maxX = Math.max(...samples);
  if (!(maxX - minX > 0.04)) {
    fail(name + " game did not respond to face movement: " + JSON.stringify(samples));
  }

  await page.screenshot({ path: join(ARTIFACTS, "face_mode_" + name + "_playing.png") });
  if (errors.length) fail(name + " page errors: " + errors.join(" | "));
  await browser.close();
  return { name, minX, maxX, frames: after.currentTime, gumCalls: after.gumCalls };
}

makeFaceVideo();
const server = await startServer();
try {
  const results = [];
  results.push(await runBrowser("chromium", chromium));
  results.push(await runBrowser("webkit", webkit));
  console.log(JSON.stringify(results, null, 2));
} finally {
  server.close();
}
