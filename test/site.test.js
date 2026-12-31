"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { pathToFileURL } = require("node:url");

const root = path.join(__dirname, "..");

function read(rel) {
  const full = path.join(root, rel);
  assert.ok(fs.existsSync(full), "missing " + rel);
  return fs.readFileSync(full, "utf8");
}

function links(html, from) {
  const found = [];
  for (const match of html.matchAll(/\b(?:href|src)="([^"]+)"/g)) {
    const url = match[1];
    const target = url.split("#", 1)[0].split("?", 1)[0];
    if (!target || /^(?:mailto:|https?:|data:|\/\/)/.test(target)) continue;
    const full = target.startsWith("/")
      ? path.join(root, target.slice(1))
      : path.resolve(path.dirname(from), target);
    found.push({ url, full });
  }
  return found;
}

test("pages do not call Google Fonts", function () {
  const files = [
    "style.css",
    "index.html",
    "projects/index.html",
    "games/index.html",
    "games/core-pilot/index.html",
    "games/shared/game.css",
    "games/marble-maze/index.html",
    "games/tilt-snake/index.html",
    "games/stacker/index.html",
    "games/trace/index.html",
    "games/lean-simon/index.html",
    "games/basket-catch/index.html",
    "games/spirit-level/index.html",
    "games/sky-glide/index.html",
    "games/beat-lean/index.html",
    "games/lock-on/index.html",
    "games/spotlight-hunt/index.html",
    "games/color-runner/index.html",
    "games/math-gate/index.html",
    "workouts/index.html",
    "workouts/app.css",
    "reader/index.html",
    "reader/app.css",
    "reader/app.js",
  ];
  for (const file of files) {
    const text = read(file);
    assert.equal(text.includes("fonts.googleapis.com"), false, file);
    assert.equal(text.includes("fonts.gstatic.com"), false, file);
  }
  for (const face of ["body-gothic-400.woff2", "body-gothic-700.woff2", "title-slab-400.woff2"]) {
    assert.ok(fs.existsSync(path.join(root, "fonts", face)), face);
  }
  for (const gone of ["poppins-400.woff2", "poppins-600.woff2", "poppins-700.woff2", "OFL-poppins.txt"]) {
    assert.equal(fs.existsSync(path.join(root, "fonts", gone)), false, gone);
  }
});

test("cname and nojekyll stay in place", function () {
  assert.equal(read("CNAME").trim(), "www.clickthisnick.com");
  assert.ok(fs.existsSync(path.join(root, ".nojekyll")));
  for (const gone of ["_config.yml", "Gemfile", "Gemfile.lock", "_layouts", "_includes", "_posts"]) {
    assert.equal(fs.existsSync(path.join(root, gone)), false, gone);
  }
});

test("pages keep their urls, names, and one stylesheet", function () {
  const pages = {
    "index.html": ["Home", "https://www.clickthisnick.com/", "I Know Software"],
    "blog/index.html": ["Blog", "https://www.clickthisnick.com/blog/", "Happy Pi Day"],
    "projects/index.html": ["Projects", "https://www.clickthisnick.com/projects/", "Real World Problems"],
    "contact/index.html": ["Contact", "https://www.clickthisnick.com/contact/", "admin@clickthisnick.com"],
    "recruiters/index.html": ["Recruiter", "https://www.clickthisnick.com/recruiters/", "recruiter-form"],
    "hyREOVPtbabaoyLOQbqaserONMvsRMlt/index.html": ["Next Steps", "/resources/Nicholas.Smith.Resume.pdf", "calendly.com/clickthisnick"],
    "2017/03/14/Pi-Day.html": ["Happy Pi Day", "https://www.clickthisnick.com/2017/03/14/Pi-Day.html", "Back To Blog"],
    "404.html": ["Page not found", 'id="back-home" href="/"', "Page not found"],
    "games/index.html": ["Games", 'href="/games/"', "Core Pilot"],
    "workouts/index.html": ["Workouts", 'href="/workouts/"', "Generate workout"],
    "reader/index.html": ["Reader", 'href="/reader/"', "Read pasted text"],
  };
  assert.equal(fs.existsSync(path.join(root, "foo.html")), false);
  for (const [file, bits] of Object.entries(pages)) {
    const html = read(file);
    for (const bit of bits) assert.ok(html.includes(bit), file + " missing " + bit);
    assert.equal(html.includes("/style.min.css"), false, file);
    assert.equal(html.includes("/lib/css/bootswatch.css"), false, file);
    if (file !== "games/index.html" && file !== "workouts/index.html" && file !== "reader/index.html") assert.ok(html.includes('href="/style.css"'), file);
  }
  const home = read("index.html");
  assert.ok(home.includes('id="nav-home" href="/" aria-current="page"'));
  assert.ok(home.includes('href="/blog"'));
  assert.ok(home.includes('href="/projects"'));
  assert.ok(home.includes('href="/contact"'));
  assert.ok(read("blog/index.html").includes("/2017/03/14/Pi-Day.html"));
  assert.ok(read("2017/03/14/Pi-Day.html").includes('href="/blog"'));
});

test("project apps and local files resolve", function () {
  const projects = read("projects/index.html");
  assert.ok(projects.includes('href="/dynamic-release-checklist/"'));
  assert.ok(projects.includes('href="/itinerary/">Itinerary</a>'));
  assert.ok(projects.includes('href="/games/"'));
  assert.ok(projects.includes('href="/workouts/"'));
  assert.ok(projects.includes('href="/reader/"'));
  assert.equal(projects.includes("Intinerary"), false);
  assert.equal(projects.match(/\/resources\/projects\//g).length, 6);
  const htmlFiles = [
    "index.html",
    "blog/index.html",
    "projects/index.html",
    "contact/index.html",
    "recruiters/index.html",
    "hyREOVPtbabaoyLOQbqaserONMvsRMlt/index.html",
    "2017/03/14/Pi-Day.html",
    "404.html",
    "games/index.html",
    "games/core-pilot/index.html",
    "games/marble-maze/index.html",
    "games/tilt-snake/index.html",
    "games/stacker/index.html",
    "games/trace/index.html",
    "games/lean-simon/index.html",
    "games/basket-catch/index.html",
    "games/spirit-level/index.html",
    "games/sky-glide/index.html",
    "games/beat-lean/index.html",
    "games/lock-on/index.html",
    "games/spotlight-hunt/index.html",
    "games/color-runner/index.html",
    "games/math-gate/index.html",
    "workouts/index.html",
    "reader/index.html",
  ];
  const hostedApps = new Set(["/itinerary/", "/dynamic-release-checklist/"]);
  for (const file of htmlFiles) {
    const full = path.join(root, file);
    for (const link of links(read(file), full)) {
      if (hostedApps.has(link.url)) continue;
      const index = path.join(link.full, "index.html");
      assert.ok(
        fs.existsSync(link.full) || fs.existsSync(index),
        file + " -> " + link.url,
      );
    }
  }
});

test("recruiter form still posts the known fields", function () {
  const html = read("recruiters/index.html");
  assert.ok(html.includes("formResponse"));
  assert.ok(html.includes('name="emailAddress"'));
  assert.ok(html.includes('name="entry.339553748"'));
  assert.ok(html.includes("window.location.assign"));
  assert.ok(html.includes("/hyREOVPtbabaoyLOQbqaserONMvsRMlt/"));
  const feed = read("feed.xml");
  assert.ok(feed.includes("https://www.clickthisnick.com/"));
  assert.equal(feed.includes("https://clickthisnick.com/"), false);
});

test("core pilot stays a plank at games/core-pilot", function () {
  assert.equal(fs.existsSync(path.join(root, "core-pilot.html")), false);

  const index = read("games/index.html");
  assert.equal(index.includes('href="/style.css"'), false);
  assert.equal(index.includes("nav-home"), false);
  assert.ok(index.includes('src="/games/shots/core-pilot.webp"'));
  assert.ok(index.includes('loading="lazy"'));
  assert.ok(index.includes('data-best-prefix="games.core-pilot.best."'));
  assert.ok(index.includes("localStorage"));

  const game = read("games/core-pilot/index.html");
  const shell = read("games/shared/shell.js");
  assert.equal(game.includes("Game Over"), false);
  assert.ok(game.includes("mountGame"));
  assert.ok(game.includes('from "/games/shared/shell.js"'));
  assert.ok(shell.includes('id="clockTime"'));
  assert.ok(read("games/shared/modes.js").includes("Time left"));
  assert.ok(read("games/shared/modes.js").includes("Elapsed"));
  assert.equal(read("games/shared/modes.js").includes("▲"), false);
  assert.equal(read("games/shared/modes.js").includes("▼"), false);
  assert.equal(shell.includes('id="startSummary"'), false);
  assert.equal(shell.includes('id="gameBlurb"'), false);
  assert.equal(read("games/shared/menu.js").includes('textContent = "Mode"'), false);
  assert.ok(game.includes('from "/games/shared/tilt.js"'));
  assert.ok(shell.includes('from "./modes.js"'));
  assert.ok(shell.includes('from "./best.js"'));
  assert.ok(shell.includes('id="recenterBtn"'));
  assert.ok(shell.includes('id="endGameBtn"'));
  assert.equal(shell.includes('id="pauseBtn"'), false);
  assert.ok(shell.includes("tilt.recenter"));
  assert.ok(shell.includes("renderOptions"));
  assert.ok(shell.includes('id="startBtn"'));
  assert.ok(shell.includes('id="copyLinkBtn"'));
  assert.ok(shell.includes("shareGameUrl"));
  assert.ok(shell.includes("Copied!"));
  assert.ok(shell.includes('id="rotateBtn"'));
  assert.ok(shell.includes('id="hapticBtn"'));
  assert.ok(shell.includes("HITSTOP_SECONDS"));
  assert.ok(shell.includes('modeHref("/games/"'));
  for (const spec of game.matchAll(/from "(\/games\/shared\/[^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(root, spec[1].slice(1))), spec[1]);
  }
  assert.ok(shell.includes("orientationchange"));
  assert.ok(shell.includes("devicePixelRatio"));
  const menu = read("games/shared/menu.js");
  assert.ok(menu.includes('setAttribute("data-seconds"'));
  assert.ok(menu.includes("60, 120, 180, 300"));
  assert.ok(menu.includes('id = "durMinus"'));
  assert.ok(menu.includes("Decrease 10 seconds"));
  assert.ok(index.includes('id="consoleRotate"'));
  assert.ok(index.includes("readConsoleRotation()"));
  assert.ok(index.includes('addEventListener("pageshow"'));
  assert.ok(read("games/shared/shell.js").includes("markGameOpened()"));
  assert.ok(game.includes("mountGame({"), "Core Pilot opens through the shared shell, which marks the game opened");
  assert.ok(index.includes('class="shot-land"'));
  assert.ok(index.includes("/games/shots/core-pilot-land.webp"));
  const buttons = shell.match(/<button\b[^>]*>/g) || [];
  assert.ok(buttons.length >= 6);
  for (const tag of buttons) assert.ok(tag.includes('type="button"'), tag);

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }
  const penalty = fnBody(game, "penalize");
  assert.equal(penalty.includes("finishSession"), false);
  assert.ok(penalty.includes("INVULN_S"));
  assert.ok(penalty.includes("HIT_PENALTY"));
  const resize = fnBody(game, "onResize");
  assert.equal(resize.includes("score"), false);
  assert.equal(resize.includes("elapsedMs"), false);
});

test("plank games share the shell", function () {
  const games = [
    ["marble-maze", "Marble Maze", "Tilt the ball through the maze"],
    ["tilt-snake", "Tilt Snake", "Lean to turn the snake"],
    ["stacker", "Stacker", "Overhang is trimmed"],
    ["trace", "Trace", "Stay on the moving line"],
    ["lean-simon", "Lean Simon", "Watch the leans"],
    ["basket-catch", "Basket Catch", "Catch the amber fruit"],
    ["spirit-level", "Spirit Level", "the bubble sits in the ring"],
    ["sky-glide", "Sky Glide", "The glider moves forward"],
    ["beat-lean", "Beat Lean", "Arrows arrive on the beat"],
    ["lock-on", "Lock-On", "Lean the crosshair"],
    ["spotlight-hunt", "Spotlight Hunt", "Study the shapes"],
    ["color-runner", "Color Runner", "Smash the matching orb"],
    ["math-gate", "Math Gate Runner", "Steer the blue squad"],
    ["core-pilot", "Core Pilot", "Collect orbs. A hit costs points"],
  ];
  const index = read("games/index.html");
  const shell = read("games/shared/shell.js");
  assert.ok(shell.includes('from "./tilt.js"'));
  assert.ok(shell.includes('from "./modes.js"'));
  assert.ok(shell.includes('from "./best.js"'));
  assert.ok(shell.includes('type="button"'));
  assert.ok(shell.includes('id="endGameBtn">End game'));
  assert.equal(shell.includes('id="pauseBtn"'), false);
  assert.equal(shell.includes('id="hudSoundBtn"'), false);
  assert.ok(shell.includes('id="pauseSoundBtn"'));
  assert.ok(shell.includes("game.preview"));
  assert.ok(read("games/shared/menu.js").includes("60, 120, 180, 300"));
  assert.ok(shell.includes("Recenter"));
  assert.ok(shell.includes("recordScore"));
  assert.ok(shell.includes("clockParts"));
  for (const [slug, name, blurb] of games) {
    const file = "games/" + slug + "/index.html";
    const html = read(file);
    assert.ok(html.includes('from "/games/shared/shell.js"'), file);
    assert.ok(html.includes('href="/games/shared/game.css"'), file);
    assert.ok(html.includes('href="/games/' + slug + '/"'), file);
    assert.ok(html.includes("<title>" + name), file);
    assert.equal(html.includes("fonts.googleapis.com"), false, file);
    assert.ok(index.includes('href="/games/' + slug + '/"'), slug);
    assert.ok(index.includes('data-best-prefix="games.' + slug + '.best."'), slug);
    assert.ok(index.includes(name), name);
    assert.ok(html.includes(blurb), file + " blurb");
  }
});

test("playfield tap pauses and end game uses the summary", async function () {
  const shell = read("games/shared/shell.js");
  const css = read("games/shared/game.css");
  assert.equal(shell.includes('id="pauseBtn"'), false);
  assert.equal(shell.includes("pause-btn"), false);
  assert.equal(css.includes(".pause-btn"), false);
  assert.ok(shell.includes('id="endGameBtn">End game'));
  assert.ok(shell.includes('bindSheet(document.getElementById("endGameBtn"), finish)'));
  assert.ok(shell.includes("audio.pulse(0, 0)"));
  assert.ok(shell.includes("audio.hum(0, 0)"));
  assert.ok(shell.includes("setPointerCapture"));
  assert.ok(shell.includes('e.key === "Escape"'));
  assert.ok(shell.includes('e.key === "p"'));
  assert.ok(shell.includes('e.key === "P"'));
  assert.ok(shell.includes("suppressTapPause"));
  assert.ok(shell.includes("blockSheetClick"));
  assert.ok(shell.includes('closest("#pauseSheet button, #pauseSheet a")'));
  assert.equal(css.includes("#hudSoundBtn"), false);
  assert.ok(css.includes("#startScreen"));
  assert.ok(css.includes("radial-gradient"));
  assert.ok(css.includes(".clock-low"));
  assert.ok(css.includes("#endGameBtn"));
  assert.ok(css.includes(".pause-card"));
  assert.ok(css.includes("overflow: hidden"));
  assert.ok(css.includes("@media (max-height: 360px)"));
  assert.ok(css.includes("env(safe-area-inset-top)"));
  assert.ok(css.includes("env(safe-area-inset-bottom)"));
  const slugs = ["marble-maze", "tilt-snake", "stacker", "trace", "lean-simon", "basket-catch", "spirit-level", "sky-glide", "beat-lean", "lock-on", "spotlight-hunt", "color-runner", "math-gate", "core-pilot"];
  assert.equal(slugs.length, 14);
  for (const slug of slugs) {
    const html = read("games/" + slug + "/index.html");
    assert.equal(/addEventListener\(\s*["'](?:pointerdown|pointerup|click|touchstart)["']/.test(html), false, slug + " binds its own tap");
    assert.equal(html.includes("onclick="), false, slug);
  }
  const mod = await import(pathToFileURL(path.join(root, "games/shared/shell.js")).href);
  const live = { running: true, paused: false, counting: false, onControl: false, suppressed: false };
  assert.equal(mod.shouldPauseOnTap(live), true);
  assert.equal(mod.shouldPauseOnTap(Object.assign({}, live, { running: false })), false);
  assert.equal(mod.shouldPauseOnTap(Object.assign({}, live, { paused: true })), false);
  assert.equal(mod.shouldPauseOnTap(Object.assign({}, live, { counting: true })), false);
  assert.equal(mod.shouldPauseOnTap(Object.assign({}, live, { onControl: true })), false);
  assert.equal(mod.shouldPauseOnTap(Object.assign({}, live, { suppressed: true })), false);
  assert.equal(mod.shouldPauseOnTap(null), false);
  assert.equal(mod.shouldPauseOnTap(), false);
  assert.ok(mod.TAP_PAUSE_IGNORE.includes("button"));
  assert.ok(mod.TAP_PAUSE_IGNORE.includes("#countOverlay"));
  assert.ok(mod.TAP_PAUSE_IGNORE.includes("#startScreen"));
  assert.ok(mod.TAP_PAUSE_IGNORE.includes("#pauseSheet"));
  assert.ok(mod.TAP_PAUSE_IGNORE.includes("#summaryScreen"));
});

test("rounds recenter after the 3-2-1 countdown", function () {
  const shell = read("games/shared/shell.js");
  const playStart = shell.indexOf("function beginCountdown(");
  const againStart = shell.indexOf('getElementById("againBtn").addEventListener("click"');
  assert.ok(playStart !== -1 && againStart > playStart);
  const play = shell.slice(playStart, againStart);

  const engageFn = shell.slice(shell.indexOf("function engage("), playStart);
  assert.ok(engageFn.includes("tilt.start()"), "motion starts before the countdown so samples are fresh");
  assert.ok(engageFn.includes("if (recenter) tilt.recenter()"));
  assert.ok(shell.includes("engage(false, true)"), "Play starts sensors without capturing the baseline yet");
  assert.equal(play.includes("engage(true)"), false);
  assert.ok(shell.includes('getElementById("startBtn").addEventListener("click"'));
  assert.ok(shell.includes("startRound();"));

  const countdown = play.indexOf("runCountdown(");
  const beep = play.indexOf('audio.play("beep")', countdown);
  assert.ok(countdown !== -1 && beep > countdown);
  const done = play.slice(countdown, beep);
  const recenterAt = done.indexOf("tilt.recenter()");
  const beginAt = done.indexOf("begin()");
  assert.ok(recenterAt !== -1, "recenter runs in the countdown completion callback");
  assert.ok(beginAt > recenterAt, "recenter runs after 3-2-1 and before begin()");
  assert.equal(play.slice(0, countdown).includes("tilt.recenter()"), false, "recenter does not run before the countdown");

  assert.ok(shell.includes('bindSheet(document.getElementById("recenterBtn"), function () { tilt.recenter(); })'));
  assert.ok(shell.includes('if (slug === "core-pilot") startRound("same");'), "Core Pilot Play again replays the theme just flown");
  assert.ok(shell.includes("else showStart();"), "other games still return to Play, which recenters after the countdown");
  const recenterFn = read("games/shared/tilt.js");
  const bodyStart = recenterFn.indexOf("function recenter()");
  const body = recenterFn.slice(bodyStart, recenterFn.indexOf("function onDevice(", bodyStart));
  const sampleAt = body.indexOf("if (haveSample)");
  assert.ok(sampleAt !== -1);
  assert.ok(body.indexOf("baseline = sampleMapped()", sampleAt) > sampleAt, "a sample already in hand becomes the zero at recenter");
  assert.ok(body.indexOf("resetSmoothing()") < sampleAt);
});

test("trace defaults to a slower path", function () {
  const html = read("games/trace/index.html");
  assert.ok(html.includes("games.trace.speed"));
  assert.ok(html.includes("return \"slow\""));
  assert.ok(html.includes("slow: { start: 0.4, cap: 0.62 }"));
  assert.ok(html.includes("fast: { start: 0.68, cap: 0.85 }"));
  assert.ok(html.includes("const OLD_X = 0.7"));
  assert.ok(html.includes("const OLD_Y = 1.4"));
  assert.ok(html.includes("bestExtra"));
  assert.ok(read("games/shared/menu.js").includes('btn.type = "button"'));
  assert.ok(read("games/shared/shell.js").includes("bestExtra"));
  assert.ok(read("games/shared/best.js").includes("function bestKey(slug, mode, durationSeconds, extra)"));
});

test("five more games keep a gentle start", async function () {
  const spirit = await import(pathToFileURL(path.join(root, "games/shared/spirit.js")).href);
  const glide = await import(pathToFileURL(path.join(root, "games/shared/glide.js")).href);
  const beat = await import(pathToFileURL(path.join(root, "games/shared/beat.js")).href);
  const lock = await import(pathToFileURL(path.join(root, "games/shared/lock.js")).href);
  const hunt = await import(pathToFileURL(path.join(root, "games/shared/hunt.js")).href);

  assert.equal(spirit.insideZone(0, 0, 3, 4, 5), true);
  assert.equal(spirit.insideZone(0, 0, 10, 0, 5), false);
  assert.ok(spirit.stepGauge(0, true, 1) > 0.4 && spirit.stepGauge(0, true, 1) < 1);
  assert.ok(spirit.stepGauge(0.5, false, 1) < 0.5);
  assert.equal(spirit.stepGauge(0, false, 5), 0);
  assert.equal(spirit.stepGauge(1, true, 5), 1);
  assert.ok(spirit.zoneRadius(0) > spirit.zoneRadius(6));
  assert.equal(spirit.zoneRadius(40), 26);
  assert.ok(spirit.zoneSpeed(4) > spirit.zoneSpeed(0));

  assert.ok(glide.glideSpeed(0) < 40);
  assert.ok(glide.glideSpeed(10) > glide.glideSpeed(0));
  assert.equal(glide.glideSpeed(1000), 78);
  assert.equal(glide.circlesHit(0, 0, 10, 15, 0, 10), true);
  assert.equal(glide.circlesHit(0, 0, 10, 30, 0, 10), false);

  assert.equal(beat.bpmAt(0, beat.BEAT_SPEEDS.slow), 60);
  assert.ok(beat.bpmAt(45, beat.BEAT_SPEEDS.slow) > 60);
  assert.ok(beat.bpmAt(90, beat.BEAT_SPEEDS.slow) <= 84);
  assert.ok(beat.BEAT_SPEEDS.fast.start < beat.BEAT_SPEEDS.fast.cap);
  assert.equal(beat.judgeLean(0.05), "perfect");
  assert.equal(beat.judgeLean(-0.12), "good");
  assert.equal(beat.judgeLean(0.2), "miss");
  assert.equal(beat.pointsFor("perfect"), 10);
  assert.equal(beat.pointsFor("good"), 5);
  assert.equal(beat.pointsFor("miss"), 0);
  const beatHtml = read("games/beat-lean/index.html");
  assert.ok(beatHtml.includes("games.beat-lean.speed"));
  assert.ok(beatHtml.includes('return "slow"'));
  assert.ok(beatHtml.includes("audio.tick"));
  assert.ok(read("games/shared/audio.js").includes("AudioContext"));
  assert.ok(beatHtml.includes("bestExtra"));
  assert.equal(beatHtml.includes(".mp3"), false);
  assert.equal(beatHtml.includes(".wav"), false);
  assert.equal(beatHtml.includes(".ogg"), false);

  assert.equal(lock.holdSeconds(0), 2);
  assert.equal(lock.holdSeconds(1), 3);
  assert.equal(lock.holdSeconds(2), 4);
  assert.equal(lock.holdSeconds(5), 4);
  assert.equal(lock.lockedOn(0, 0, 10, 0, 12), true);
  assert.equal(lock.lockedOn(0, 0, 40, 0, 12), false);

  const scene = hunt.makeScene(7);
  assert.equal(scene.objects.includes(scene.target), true);
  assert.ok(scene.target.name.indexOf(scene.target.shape) > 0);
  assert.equal(hunt.onTarget(10, 10, 20, 10, 12), true);
  assert.equal(hunt.onTarget(0, 0, 40, 0, 10), false);
  const again = hunt.makeScene(7);
  assert.equal(again.target.name, scene.target.name);
  assert.ok(read("games/spirit-level/index.html").includes('from "/games/shared/spirit.js"'));
  assert.ok(read("games/sky-glide/index.html").includes('from "/games/shared/glide.js"'));
  assert.ok(read("games/beat-lean/index.html").includes('from "/games/shared/beat.js"'));
  assert.ok(read("games/lock-on/index.html").includes('from "/games/shared/lock.js"'));
  assert.ok(read("games/spotlight-hunt/index.html").includes('from "/games/shared/hunt.js"'));
});

test("marble mazes stay solvable", async function () {
  const maze = await import(pathToFileURL(path.join(root, "games/shared/maze.js")).href);
  const html = read("games/marble-maze/index.html");
  assert.ok(html.includes('from "/games/shared/maze.js"'));
  assert.ok(html.includes("BALL_RADIUS"));
  assert.ok(maze.BALL_RADIUS > 0 && maze.BALL_RADIUS < 0.5);
  for (let level = 0; level < 6; level++) {
    for (let seed = 1; seed <= 24; seed++) {
      const grid = maze.generateMaze(seed * 17 + level, level);
      assert.ok(maze.pathIsPlayable(grid, maze.BALL_RADIUS), "level " + level + " seed " + seed);
      const path = maze.solutionPath(grid);
      const onPath = new Set(path.map(function (p) { return p[0] + "," + p[1]; }));
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] === "h") assert.equal(onPath.has(c + "," + r), false, "hole on path");
        }
      }
    }
  }
});

test("marble maze walls stop the ball", async function () {
  const maze = await import(pathToFileURL(path.join(root, "games/shared/maze.js")).href);
  const tilt = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const tuning = await import(pathToFileURL(path.join(root, "games/shared/tuning.js")).href);
  const html = read("games/marble-maze/index.html");
  const tune = tuning.tuningFor("marble-maze");
  const cap = 5 * tune.boost;
  const rad = maze.BALL_RADIUS;
  const dt = 1 / 60;

  assert.ok(html.includes("stepMarble"));
  assert.ok(html.includes("applyLockedExitBounce"));
  assert.ok(html.includes("size * BALL_RADIUS"));
  assert.ok(html.includes("moved.impact > 0.9"));
  assert.ok(html.includes("this.thud = 0.09"));
  assert.ok(html.includes("audio.tick"));
  assert.equal(html.includes("this.slide("), false);
  assert.equal(html.includes("size * 0.26"), false);

  function rows(text) {
    return text.trim().split("\n").map(function (line) { return line.trim().split(""); });
  }

  function assertFree(grid, x, y, label) {
    const clearance = maze.marbleClearance(grid, x, y);
    assert.ok(clearance + 1e-6 >= rad, label + " clearance " + clearance + " at " + x + "," + y);
    const c = Math.floor(x);
    const r = Math.floor(y);
    if (r >= 0 && c >= 0 && r < grid.length && c < grid[0].length) {
      assert.notEqual(grid[r][c], "#", label + " center inside a wall at " + x + "," + y);
    }
  }

  function drive(grid, x, y, frames, steer, stepDt) {
    let vx = 0;
    let vy = 0;
    const usedDt = stepDt || dt;
    let peak = 0;
    const samples = [];
    for (let i = 0; i < frames; i++) {
      const stick = steer(x, y, i);
      vx = tilt.rampSpeed(vx, stick.x, usedDt, cap, tune);
      vy = tilt.rampSpeed(vy, stick.y, usedDt, cap, tune);
      const step = maze.stepMarble(grid, x, y, vx, vy, usedDt, rad);
      x = step.x;
      y = step.y;
      vx = step.vx;
      vy = step.vy;
      if (step.impact > peak) peak = step.impact;
      assertFree(grid, x, y, "frame " + i);
      samples.push({ x: x, y: y, vx: vx, vy: vy, impact: step.impact });
    }
    return { x: x, y: y, vx: vx, vy: vy, peak: peak, samples: samples };
  }

  const barrier = rows(`
    ##...
    ##...
    ##...
    ##...
    ##...
  `);
  const buried = maze.stepMarble(rows("#.\n#."), 0.4, 0.6, cap, 0, 0, rad);
  assert.equal(maze.marbleClearance(rows("#.\n#."), 0.4, 0.6), 0);
  assertFree(rows("#.\n#."), buried.x, buried.y, "center buried in a wall");
  assert.ok(buried.x >= 1 + rad - 1e-4, "buried center did not reach open floor, x=" + buried.x);

  const offBoard = maze.stepMarble(rows("...\n...\n..."), 0.45, 1.5, -cap, 0, 0.2, rad);
  assertFree(rows("...\n...\n..."), offBoard.x, offBoard.y, "off the board");
  assert.ok(offBoard.x >= rad - 1e-4, "left the board at " + offBoard.x);

  const into = maze.stepMarble(barrier, 3.2, 2.5, -cap, 0, 0.2, rad);
  assertFree(barrier, into.x, into.y, "lag spike");
  assert.ok(into.impact > 0.9, "hard hit should thud, impact " + into.impact);
  assert.ok(into.x >= 2 + rad - 1e-4, "tunneled through the wall to " + into.x);
  assert.ok(into.x < 3.2, "did not move toward the wall");

  const presses = [
    { x: 3.2, y: 2.5, stick: { x: -1, y: 0 }, face: function (p) { return p.x >= 2 + rad - 1e-4 && p.x < 2.6; } },
    { x: 3.2, y: 2.5, stick: { x: -1, y: 0.2 }, face: function (p) { return p.x >= 2 + rad - 1e-4; } }
  ];
  for (let i = 0; i < presses.length; i++) {
    const press = presses[i];
    const held = drive(barrier, press.x, press.y, 70, function () { return press.stick; });
    assert.ok(press.face(held), "held press " + i + " ended at " + held.x + "," + held.y);
  }

  const pillar = [];
  for (let r = 0; r < 11; r++) {
    const row = [];
    for (let c = 0; c < 11; c++) row.push(c >= 3 && c <= 7 && r >= 3 && r <= 7 ? "#" : ".");
    pillar.push(row);
  }
  const corners = [
    { x: 2.35, y: 2.35, sx: 1, sy: 1 },
    { x: 8.65, y: 2.35, sx: -1, sy: 1 },
    { x: 2.35, y: 8.65, sx: 1, sy: -1 },
    { x: 8.65, y: 8.65, sx: -1, sy: -1 }
  ];
  for (let i = 0; i < corners.length; i++) {
    const from = corners[i];
    const slammed = maze.stepMarble(pillar, from.x, from.y, from.sx * 9, from.sy * 9, 0.16, rad);
    assertFree(pillar, slammed.x, slammed.y, "corner lag " + i);
    assert.ok(slammed.impact > 0.9, "corner " + i + " impact " + slammed.impact);
    const ridden = drive(pillar, from.x, from.y, 50, function () { return { x: from.sx, y: from.sy }; });
    assert.ok(ridden.peak > 0.9, "corner ride " + i);
    const wedgedX = from.sx > 0 ? 3 - 0.18 : 8 + 0.18;
    const wedgedY = from.sy > 0 ? 3 - 0.18 : 8 + 0.18;
    assert.ok(maze.marbleClearance(pillar, wedgedX, wedgedY) < rad, "fixture should start inside the corner");
    const freed = maze.stepMarble(pillar, wedgedX, wedgedY, from.sx * cap, from.sy * cap, 0, rad);
    assertFree(pillar, freed.x, freed.y, "unwedge " + i);
  }

  const hall = rows(`
    #########
    #.......#
    #########
  `);
  const slide = drive(hall, 1.5, 1.5, 160, function () { return { x: 1, y: 0.35 }; });
  assert.ok(slide.x > 6.4, "stuck in the corridor at " + slide.x);
  let coasting = false;
  for (let i = 0; i < slide.samples.length; i++) {
    const sample = slide.samples[i];
    if (sample.x > 3 && sample.x < 6) {
      coasting = true;
      assert.ok(sample.vx > 4, "lost slide speed at " + sample.x + " vx " + sample.vx);
    }
  }
  assert.equal(coasting, true);

  const elbow = rows(`
    ######
    #....#
    ####.#
    ####.#
    ######
  `);
  const turned = drive(elbow, 1.5, 1.5, 220, function (x, y) {
    if (y < 2.15 && x < 4.42) return { x: 1, y: 0 };
    return { x: 0.15, y: 1 };
  });
  let madeTurn = false;
  for (let i = 0; i < turned.samples.length; i++) {
    const sample = turned.samples[i];
    if (sample.y > 2.9 && sample.x > 4.2 && sample.x < 4.8) madeTurn = true;
  }
  assert.equal(madeTurn, true, "stuck on the corner at " + turned.x + "," + turned.y);

  for (let n = 0; n < 4; n++) {
    const grid = maze.generateMaze(n * 19 + 5, n);
    const path = maze.solutionPath(grid);
    let x = path[0][0] + 0.5;
    let y = path[0][1] + 0.5;
    let vx = 0;
    let vy = 0;
    for (let i = 1; i < path.length; i++) {
      const tx = path[i][0] + 0.5;
      const ty = path[i][1] + 0.5;
      let guard = 0;
      while (Math.hypot(tx - x, ty - y) > 0.15) {
        guard += 1;
        assert.ok(guard < 200, "stuck on a real maze at " + x + "," + y + " toward " + tx + "," + ty);
        const dx = tx - x;
        const dy = ty - y;
        const mag = Math.hypot(dx, dy) || 1;
        vx = tilt.rampSpeed(vx, dx / mag, dt, cap, tune);
        vy = tilt.rampSpeed(vy, dy / mag, dt, cap, tune);
        const step = maze.stepMarble(grid, x, y, vx, vy, dt, rad);
        x = step.x;
        y = step.y;
        vx = step.vx;
        vy = step.vy;
        assertFree(grid, x, y, "maze " + n);
      }
    }
  }

  const pocket = rows(`
    #####
    #G..#
    #####
  `);
  const mid = maze.lockedExitBounce(1.5, 1.5, 2, 3);
  assert.equal(mid.vx, -0.8 - 0.5);
  assert.equal(mid.vy, -0.8 - 0.75);
  const off = maze.lockedExitBounce(1.36, 1.7, 8, -4);
  assert.equal(off.x, 1.36);
  assert.equal(off.y, 1.7);
  assert.equal(off.vx, (1.36 - 1.5) * 4 - 8 * 0.25);
  assert.equal(off.vy, (1.7 - 1.5) * 4 - (-4) * 0.25);

  const popped = maze.applyLockedExitBounce(pocket, 1.1, 1.86, -cap, cap, rad);
  assertFree(pocket, popped.x, popped.y, "bounce out of the wall");
  assert.ok(popped.x >= 1 + rad - 1e-4, "still in the left wall at " + popped.x);
  assert.ok(popped.y <= 2 - rad + 1e-4, "still in the bottom wall at " + popped.y);

  let bx = 1.4;
  let by = 1.68;
  let bvx = -cap;
  let bvy = cap;
  const bumped = maze.applyLockedExitBounce(pocket, bx, by, bvx, bvy, rad);
  bx = bumped.x;
  by = bumped.y;
  bvx = bumped.vx;
  bvy = bumped.vy;
  assertFree(pocket, bx, by, "locked bounce");
  for (let i = 0; i < 12; i++) {
    const step = maze.stepMarble(pocket, bx, by, bvx, bvy, 0.2, rad);
    bx = step.x;
    by = step.y;
    bvx = step.vx;
    bvy = step.vy;
    assertFree(pocket, bx, by, "locked bounce step " + i);
  }
  const shoved = drive(pocket, 1.42, 1.62, 40, function () { return { x: -1, y: 1 }; }, 0.05);
  const again = maze.applyLockedExitBounce(pocket, shoved.x, shoved.y, shoved.vx, shoved.vy, rad);
  assertFree(pocket, again.x, again.y, "bounce while pinned");
  const after = maze.stepMarble(pocket, again.x, again.y, again.vx, again.vy, 0.2, rad);
  assertFree(pocket, after.x, after.y, "lag after a pinned bounce");
});

test("marble maze seeds are random and the exit stays locked", async function () {
  const maze = await import(pathToFileURL(path.join(root, "games/shared/maze.js")).href);
  const html = read("games/marble-maze/index.html");
  const src = read("games/shared/maze.js");
  function gridText(grid) {
    return grid.map(function (row) { return row.join(""); }).join("\n");
  }

  assert.equal(html.includes("10007"), false);
  assert.equal(html.includes("n * 97"), false);
  assert.ok(html.includes("mazeSeed(explicit)"));
  assert.equal(html.includes("this.load(this.level, this.seed)"), false);
  assert.ok(html.includes("this.respawn(view)"));
  assert.ok(html.includes("this.load(this.level);"));
  assert.ok(html.includes("placeCollectibles"));
  assert.ok(html.includes("if (!gate.win) this.nudgeLocked(view)"));
  assert.ok(html.includes("if (this.lockT > 0) return"));
  assert.ok(html.includes("unlock the exit"));
  assert.ok(html.includes('view.play("miss")'));
  assert.ok(html.includes("game.fixedSeed"));
  assert.ok(src.includes("getRandomValues"));
  assert.ok(src.includes("fallbackUint32"));
  assert.ok(src.includes("Math.random"));
  assert.ok(src.includes("Date.now"));

  const celebrate = html.slice(html.indexOf("celebrate:"), html.indexOf("nudgeLocked:"));
  assert.ok(celebrate.includes("prefersReducedMotion"));
  assert.ok(celebrate.includes("view.fx.burst"));
  assert.ok(celebrate.includes('view.play("level")'));
  assert.ok(celebrate.indexOf("!prefersReducedMotion()") < celebrate.indexOf("view.fx.burst"));

  assert.equal(maze.mazeSeed(0), 0);
  assert.equal(maze.mazeSeed(7), 7);
  assert.equal(maze.mazeSeed("11"), 11);
  assert.equal(maze.mazeSeed(null, function () { return 4; }), 4);
  assert.equal(maze.mazeSeed("", function () { return 9; }), 9);
  const legacy = [];
  for (let n = 0; n < 6; n++) legacy.push((10007 + n * 97) >>> 0);
  const drawn = [];
  for (let n = 0; n < 8; n++) drawn.push(maze.freshSeed());
  assert.equal(new Set(drawn).size, drawn.length, "fresh seeds collapsed");
  assert.notDeepEqual(drawn.slice(0, 6), legacy);

  function runLayouts(start) {
    const out = [];
    for (let level = 0; level < 4; level++) {
      const seed = maze.mazeSeed(null, function () { return start + level * 104729; });
      out.push(gridText(maze.generateMaze(seed, level)));
    }
    return out;
  }
  const firstRun = runLayouts(3);
  const secondRun = runLayouts(9);
  assert.notDeepEqual(firstRun, secondRun);
  assert.deepEqual(firstRun, runLayouts(3));
  assert.equal(gridText(maze.generateMaze(11, 2)), gridText(maze.generateMaze(11, 2)));
  assert.notEqual(gridText(maze.generateMaze(11, 0)), gridText(maze.generateMaze(12, 0)));

  const known = maze.fallbackUint32(function () { return 0.25; }, function () { return 8; });
  assert.equal(known, maze.fallbackUint32(function () { return 0.25; }, function () { return 8; }));
  assert.equal(known, known >>> 0);
  assert.notEqual(known, maze.fallbackUint32(function () { return 0; }, function () { return 0; }));

  let gemsLeft = 3;
  assert.equal(maze.exitUnlocked(gemsLeft), false);
  assert.equal(maze.arriveAtExit(gemsLeft).win, false);
  assert.equal(maze.arriveAtExit(gemsLeft).locked, true);
  assert.equal(maze.arriveAtExit(2).hint, "Collect all 2");
  assert.equal(maze.arriveAtExit(1).win, false);
  while (gemsLeft > 1) {
    const step = maze.collectGems(gemsLeft, 1);
    assert.equal(step.unlocked, false);
    gemsLeft = step.remaining;
  }
  const last = maze.collectGems(gemsLeft, 1);
  assert.equal(last.remaining, 0);
  assert.equal(last.unlocked, true);
  assert.equal(maze.collectGems(0, 1).unlocked, false);
  assert.equal(maze.exitUnlocked(last.remaining), true);
  assert.deepEqual(maze.arriveAtExit(last.remaining), { win: true, locked: false, hint: "" });

  const blocked = [
    ["#", "#", "#", "#", "#"],
    ["#", "S", ".", "G", "#"],
    ["#", ".", "#", "#", "#"],
    ["#", "h", "#", "#", "#"],
    ["#", ".", "#", "#", "#"],
    ["#", "#", "#", "#", "#"]
  ];
  const blockedGems = maze.placeCollectibles(blocked, 3);
  assert.ok(blockedGems.length >= 1 && blockedGems.length <= 2);
  for (let i = 0; i < blockedGems.length; i++) {
    assert.notDeepEqual(blockedGems[i], [1, 4]);
  }

  for (let level = 0; level < 6; level++) {
    for (let seed = 1; seed <= 16; seed++) {
      const grid = maze.generateMaze(seed * 17 + level, level);
      const reach = new Set(maze.reachableCells(grid).map(function (p) { return p[0] + "," + p[1]; }));
      const gems = maze.placeCollectibles(grid, 3);
      const used = new Set();
      let goal = null;
      assert.equal(gems.length, 3, "level " + level + " seed " + seed);
      for (let i = 0; i < gems.length; i++) {
        const c = gems[i][0];
        const r = gems[i][1];
        const id = c + "," + r;
        assert.equal(reach.has(id), true, "gem walled off " + id);
        assert.equal(grid[r][c], ".", id);
        assert.equal(used.has(id), false, "overlap " + id);
        used.add(id);
      }
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          if (grid[r][c] === "G") goal = c + "," + r;
          if (grid[r][c] === "S" || grid[r][c] === "G") assert.equal(used.has(c + "," + r), false);
        }
      }
      assert.equal(reach.has(goal), true, "exit walled off");
    }
  }
});

test("marble maze keeps gems, themes, and the personal best", async function () {
  const maze = await import(pathToFileURL(path.join(root, "games/shared/maze.js")).href);
  const bestMod = await import(pathToFileURL(path.join(root, "games/shared/best.js")).href);
  const html = read("games/marble-maze/index.html");
  const src = read("games/shared/maze.js");

  assert.ok(html.includes('readGameSettings("marble-maze")'));
  assert.ok(html.includes('bestKey("marble-maze", settings.mode, settings.duration)'));
  assert.ok(html.includes("readBest"));
  assert.equal(html.includes("drawPacer"), false);
  assert.equal(html.includes("PB "), false);
  assert.ok(html.includes('view.play("level", 1.15)'));
  assert.ok(src.includes("CLEAN! +30"));
  assert.ok(src.includes("UNDER PAR!"));
  assert.ok(html.includes("spot.text"));
  assert.ok(html.includes("levelFalls"));
  assert.ok(html.includes("BEAM_SECONDS"));
  assert.ok(html.includes("beamDraw"));
  assert.ok(html.includes("boardTheme"));
  assert.ok(html.includes("holeFall"));
  const respawn = html.slice(html.indexOf("respawn:"), html.indexOf("placeGems:"));
  assert.equal(respawn.includes("placeGems"), false);
  assert.equal(respawn.includes("this.gems ="), false);
  assert.equal(respawn.includes("gemsGot"), false);
  assert.equal(respawn.includes("this.holes"), false);
  assert.ok(respawn.includes("this.levelFalls = fell.falls"));
  assert.ok(html.includes("this.gemsGot += 1"));
  assert.ok(html.includes("this.holes += 1"));
  assert.ok(html.includes('label: "Levels"'));
  assert.ok(html.includes('label: "Gems"'));
  assert.ok(html.includes('label: "Holes"'));
  const cheer = html.slice(html.indexOf("celebrateBest:"), html.indexOf("cellAt:"));
  assert.ok(cheer.indexOf("!prefersReducedMotion()") < cheer.indexOf("view.fx.burst"));
  assert.ok(cheer.includes('view.play("level", 1.15)'));
  const beam = html.slice(html.indexOf("drawBeam:"), html.indexOf("floorKind:"));
  assert.ok(beam.includes("beamDraw"));
  assert.ok(beam.includes('style === "pulse"'));

  const first = maze.holeFall(0, 2);
  assert.equal(first.falls, 1);
  assert.equal(first.gems, 2);
  assert.equal(first.unlocked, false);
  assert.equal(first.penalty, -25);
  assert.equal(first.respawn, "S");
  const again = maze.holeFall(first.falls, 0);
  assert.equal(again.falls, 2);
  assert.equal(again.gems, 0);
  assert.equal(again.unlocked, true);

  const both = maze.rewardCallouts(0, 10, 14);
  assert.equal(both.clean, true);
  assert.equal(both.under, true);
  assert.equal(both.bonus, 30);
  assert.equal(both.cleanText, "CLEAN! +30");
  assert.equal(both.underText, "UNDER PAR!");
  const onPar = maze.rewardCallouts(0, 14, 14);
  assert.equal(onPar.under, true);
  assert.equal(onPar.bonus, 30);
  const late = maze.rewardCallouts(0, 14.01, 14);
  assert.equal(late.clean, true);
  assert.equal(late.under, false);
  assert.equal(late.bonus, 30);
  const messy = maze.rewardCallouts(2, 9, 14);
  assert.equal(messy.clean, false);
  assert.equal(messy.bonus, 0);
  assert.equal(messy.under, true);
  assert.equal(messy.cleanText, "");

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  const laid = maze.rewardLayout(220, 360, both);
  assert.equal(laid.length, 4);
  for (let i = 0; i < laid.length; i++) {
    for (let j = i + 1; j < laid.length; j++) {
      assert.equal(overlap(laid[i], laid[j]), false, laid[i].id + " overlaps " + laid[j].id);
    }
  }
  assert.equal(maze.rewardLayout(220, 360, late).some(function (box) { return box.id === "under"; }), false);
  assert.equal(maze.rewardLayout(220, 360, messy).some(function (box) { return box.text === "CLEAN! +30"; }), false);
  assert.equal(maze.rewardLayout(220, 360, messy).some(function (box) { return box.text === "UNDER PAR!"; }), true);

  assert.deepEqual(maze.BOARD_THEMES.map(function (theme) { return theme.name; }), [
    "Cyan Slate", "Deep Emerald", "Warm Brass", "Obsidian Violet"
  ]);
  assert.equal(maze.boardTheme(0).name, "Cyan Slate");
  assert.equal(maze.boardTheme(1).name, "Cyan Slate");
  assert.equal(maze.boardTheme(2).name, "Deep Emerald");
  assert.equal(maze.boardTheme(3).name, "Deep Emerald");
  assert.equal(maze.boardTheme(4).name, "Warm Brass");
  assert.equal(maze.boardTheme(5).name, "Warm Brass");
  assert.equal(maze.boardTheme(6).name, "Obsidian Violet");
  assert.equal(maze.boardTheme(7).name, "Obsidian Violet");
  assert.equal(maze.boardTheme(8).name, "Cyan Slate");
  assert.equal(maze.boardTheme(9).name, maze.boardTheme(1).name);

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function channel(c) {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }
  function relLuma(hex) {
    const parts = rgb(hex);
    return 0.2126 * channel(parts[0]) + 0.7152 * channel(parts[1]) + 0.0722 * channel(parts[2]);
  }
  function contrast(a, b) {
    const hi = Math.max(relLuma(a), relLuma(b));
    const lo = Math.min(relLuma(a), relLuma(b));
    return (hi + 0.05) / (lo + 0.05);
  }
  const sprites = { marble: "#00f0ff", gem: "#7b68ee", hole: "#ff3b4e", locked: "#ffb020", open: "#7dffe8" };
  for (let i = 0; i < maze.BOARD_THEMES.length; i++) {
    const theme = maze.BOARD_THEMES[i];
    assert.ok(contrast(sprites.marble, theme.floor) >= 4.5, theme.name + " marble");
    assert.ok(contrast(sprites.gem, theme.floor) >= 3, theme.name + " gem");
    assert.ok(contrast(sprites.hole, theme.floor) >= 3, theme.name + " hole");
    assert.ok(contrast(sprites.locked, theme.floor) >= 3, theme.name + " locked exit");
    assert.ok(contrast(sprites.open, theme.floor) >= 4.5, theme.name + " open exit");
    assert.ok(contrast(theme.edge, theme.floor) >= 3, theme.name + " accent");
    assert.notEqual(theme.floor, theme.wall);
    assert.notEqual(theme.wall, theme.wallLit);
    if (i > 0) {
      assert.notEqual(theme.floor, maze.BOARD_THEMES[i - 1].floor);
      assert.notEqual(theme.edge, maze.BOARD_THEMES[i - 1].edge);
    }
  }

  assert.equal(maze.BEAM_SECONDS, 0.55);
  assert.equal(maze.beamDraw(false), "pulse");
  assert.equal(maze.beamDraw(true), "line");

  assert.equal(maze.pacerVisible(null), false);
  assert.equal(maze.pacerVisible(0), false);
  assert.equal(maze.pacerVisible(-8), false);
  assert.equal(maze.pacerVisible(40), true);
  assert.equal(maze.takePersonalBest(null).target, null);
  assert.equal(maze.takePersonalBest(0).target, null);
  assert.equal(maze.takePersonalBest(40).target, 40);
  assert.equal(maze.takePersonalBest(40).beaten, false);
  assert.equal(maze.formatPbLabel(1450), "PB 1,450");
  assert.equal(maze.formatPbLabel(75), "PB 75");
  assert.equal(maze.formatPbLabel(0), "");
  assert.equal(maze.pacerProgress(20, 40), 0.5);
  assert.equal(maze.pacerProgress(0, 40), 0);
  assert.equal(maze.pacerProgress(-5, 40), 0);
  assert.equal(maze.pacerProgress(80, 40), 1);
  assert.equal(maze.pacerProgress(10, null), 0);
  assert.deepEqual(maze.notePersonalBest(40, 40, false), { beaten: false, fresh: false });
  assert.deepEqual(maze.notePersonalBest(41, 40, false), { beaten: true, fresh: true });
  assert.deepEqual(maze.notePersonalBest(90, 40, true), { beaten: true, fresh: false });
  assert.deepEqual(maze.notePersonalBest(90, null, false), { beaten: false, fresh: false });
  assert.equal(bestMod.bestKey("marble-maze", "free", 60), "games.marble-maze.best.free");
  assert.equal(bestMod.bestKey("marble-maze", "timed", 120), "games.marble-maze.best.timed.120");

  const views = [
    { w: 390, h: 844, safe: 88 },
    { w: 402, h: 874, safe: 88 },
    { w: 844, h: 390, safe: 88 },
    { w: 852, h: 320, safe: 88 }
  ];
  for (let v = 0; v < views.length; v++) {
    const view = views[v];
    const plate = maze.marblePacerLayout(view);
    const hud = maze.marbleHudBoxes(view);
    const call = maze.bestCalloutBox(view, plate);
    const box = { x: plate.plateX, y: plate.plateY, w: plate.plateW, h: plate.plateH };
    assert.ok(plate.label >= 16, "pacer label");
    assert.ok(call.h >= 16, "callout");
    assert.ok(box.y >= view.safe, "pacer below the level line");
    assert.equal(overlap(box, hud.level), false, "pacer overlaps Level on " + view.w + "x" + view.h);
    assert.equal(overlap(box, hud.par), false, "pacer overlaps Par on " + view.w + "x" + view.h);
    assert.equal(overlap(call, box), false, "callout overlaps the pacer");
    assert.equal(overlap(call, hud.level), false, "callout overlaps Level");
    assert.equal(overlap(call, hud.par), false, "callout overlaps Par");
    assert.ok(box.x >= 0 && box.x + box.w <= view.w);
    assert.ok(call.x >= 0 && call.x + call.w <= view.w);
    assert.ok(call.y >= view.safe);
  }
});

test("shared tilt steers from the plank baseline", async function () {
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const bestMod = await import(pathToFileURL(path.join(root, "games/shared/best.js")).href);
  const modesMod = await import(pathToFileURL(path.join(root, "games/shared/modes.js")).href);

  const flat = tiltMod.steer(tiltMod.mapToScreen(0, 0, 0), { x: 0, y: 0 }, tiltMod.DEFAULT_TILT);
  assert.deepEqual(flat, { x: 0, y: 0 });
  const oldPinned = Math.max(-1, Math.min(1, (0 - 40) / 35));
  assert.equal(oldPinned, -1);
  assert.notEqual(flat.y, oldPinned);

  const lean = tiltMod.steer(tiltMod.mapToScreen(8, 8, 0), { x: 0, y: 0 }, tiltMod.DEFAULT_TILT);
  assert.ok(lean.y > lean.x, JSON.stringify(lean));
  assert.ok(lean.y > 0.5 && lean.y < 1, JSON.stringify(lean));
  assert.equal(lean.x, 0.52);
  assert.deepEqual(tiltMod.steer({ x: 1, y: 1 }, { x: 0, y: 0 }, tiltMod.DEFAULT_TILT), { x: 0, y: 0 });
  assert.deepEqual(tiltMod.mapToScreen(0, 10, 90), { x: 0, y: -10 });
  assert.deepEqual(tiltMod.mapToScreen(0, 10, 270), { x: 0, y: 10 });
  assert.deepEqual(tiltMod.mapToScreen(4, 6, 180), { x: -6, y: -4 });
  assert.equal(tiltMod.screenAngle({ screen: { orientation: { angle: 90 } } }), 90);
  assert.equal(tiltMod.screenAngle({ orientation: 90, screen: {} }), 270);
  const unflipped = tiltMod.steer({ x: 0, y: 10 }, { x: 0, y: 0 }, Object.assign({}, tiltMod.DEFAULT_TILT, { invertY: true }));
  assert.ok(unflipped.y > 0);

  const data = new Map();
  const storage = {
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
  };
  const listeners = {};
  const screenListeners = {};
  let angle = 0;
  const clock = { t: 1000 };
  const win = {
    screen: {
      orientation: {
        get angle() { return angle; },
        addEventListener(type, fn) { (screenListeners[type] = screenListeners[type] || []).push(fn); },
      },
    },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    DeviceOrientationEvent: function DeviceOrientationEvent() {},
  };
  const tilt = tiltMod.createTilt({ storage, win, now: () => clock.t });
  tilt.attachKeyboard();
  tilt.start();
  listeners.deviceorientation.forEach((fn) => fn({ beta: 2, gamma: 1 }));
  tilt.recenter();
  clock.t += 400;
  const centered = tilt.read();
  assert.ok(Math.abs(centered.x) < 0.05 && Math.abs(centered.y) < 0.05, JSON.stringify(centered));
  listeners.deviceorientation.forEach((fn) => fn({ beta: 10, gamma: 1 }));
  let moved = { x: 0, y: 0 };
  for (let i = 0; i < 40; i++) {
    clock.t += 40;
    moved = tilt.read();
  }
  assert.ok(moved.y > 0.5, JSON.stringify(moved));
  angle = 90;
  screenListeners.change.forEach((fn) => fn());
  clock.t += 40;
  const turned = tilt.read();
  assert.ok(Math.abs(turned.x) < 0.2 && Math.abs(turned.y) < 0.2, JSON.stringify(turned));
  listeners.keydown.forEach((fn) => fn({ key: "ArrowLeft" }));
  assert.equal(tilt.read().x, -1);
  listeners.keyup.forEach((fn) => fn({ key: "ArrowLeft" }));

  data.set("games.settings.tilt", "{\"sensitivityY\":2.6,\"invertY\":true}");
  const tuned = tiltMod.createTilt({
    storage: storage,
    tuning: { sensitivity: 1, sensitivityY: 1.8 },
    win: { addEventListener() {}, screen: { orientation: { angle: 0, addEventListener() {} } } }
  });
  assert.equal(tuned.settings().sensitivityX, 1);
  assert.equal(tuned.settings().sensitivityY, 1.8);
  assert.equal(tuned.settings().invertY, undefined);
  assert.equal(data.has("games.settings.tilt"), false);
  assert.equal(tiltMod.normalizeLayout("nope"), 0);
  assert.equal(tiltMod.normalizeLayout("left"), 90);
  assert.equal(tiltMod.normalizeLayout("right"), 270);
  assert.equal(tiltMod.nextRotation(0), 90);
  assert.equal(tiltMod.nextRotation(270), 0);
  assert.deepEqual(tiltMod.mapToScreen(6, 4, 0, "portrait"), { x: 4, y: 6 });
  assert.deepEqual(tiltMod.mapToScreen(6, 4, 0, "left"), { x: 6, y: -4 });
  assert.deepEqual(tiltMod.mapToScreen(6, 4, 0, "right"), { x: -6, y: 4 });
  assert.deepEqual(tiltMod.applyLayout({ x: 3, y: -5 }, "left"), { x: -5, y: -3 });
  assert.deepEqual(tiltMod.applyLayout({ x: 3, y: -5 }, "right"), { x: 5, y: 3 });
  const placedLeft = tiltMod.stagePlacement("left", 390, 844);
  const placedRight = tiltMod.stagePlacement("right", 390, 844);
  assert.deepEqual(placedLeft, { layout: 90, w: 844, h: 390, top: 0, left: 390, transform: "rotate(90deg)", origin: "top left" });
  assert.deepEqual(placedRight, { layout: 270, w: 844, h: 390, top: 844, left: 0, transform: "rotate(270deg)", origin: "top left" });
  assert.deepEqual(tiltMod.stagePlacement(180, 390, 844).transform, "rotate(180deg)");
  assert.deepEqual(tiltMod.applyLayout({ x: 4, y: 6 }, 180), { x: -4, y: -6 });
  assert.equal(placedLeft.w > placedLeft.h, true);
  const box = { left: 0, top: 0, width: 390, height: 844 };
  assert.ok(tiltMod.pointerNorm("left", 195, 844, box).x > 0.9);
  assert.ok(tiltMod.pointerNorm("right", 195, 0, box).x > 0.9);
  assert.ok(tiltMod.pointerNorm("left", 0, 422, box).y > 0.9);
  assert.ok(tiltMod.pointerNorm("right", 390, 422, box).y > 0.9);
  angle = 0;
  screenListeners.change.forEach((fn) => fn());
  listeners.deviceorientation.forEach((fn) => fn({ beta: 10, gamma: 2 }));
  tilt.setLayout(90);
  clock.t += 400;
  const relaid = tilt.read();
  assert.equal(tilt.layout(), 90);
  assert.equal(data.get("games.settings.layout"), "90");
  assert.ok(Math.abs(relaid.x) < 0.05 && Math.abs(relaid.y) < 0.05, JSON.stringify(relaid));
  listeners.deviceorientation.forEach((fn) => fn({ beta: 26, gamma: 2 }));
  let leaned = { x: 0, y: 0 };
  for (let i = 0; i < 40; i++) {
    clock.t += 40;
    leaned = tilt.read();
  }
  assert.ok(leaned.x > 0.4, JSON.stringify(leaned));
  tilt.recenter();
  clock.t += 400;
  const recentered = tilt.read();
  assert.ok(Math.abs(recentered.x) < 0.05 && Math.abs(recentered.y) < 0.05, JSON.stringify(recentered));
  assert.equal(read("games/shared/tilt.js").includes("orientation.lock"), false);
  assert.equal(read("games/shared/shell.js").includes("orientation.lock"), false);
  assert.ok(read("games/shared/menu.js").includes("Rotated "));
  assert.ok(read("games/shared/shell.js").includes("applyStage"));
  assert.ok(read("games/shared/shell.js").includes('id="rotateBtn"'));
  assert.ok(read("games/shared/shell.js").includes('modeHref("/games/"'));
  assert.ok(read("games/shared/shell.js").includes("renderOptions"));
  assert.ok(read("games/core-pilot/index.html").includes("mountGame"));
  assert.ok(read("games/shared/shell.js").includes('stage.id = "stage"'));
  assert.ok(read("games/index.html").includes('loading="lazy"'));
  assert.equal(read("games/index.html").includes("masthead"), false);
  assert.ok(read("games/shared/tilt.js").includes('LAYOUT_KEY = "games.settings.layout"'));
  assert.ok(fs.readFileSync(path.join(root, "games/shared/tilt.js"), "utf8").includes('btn.type = "button"'));

  assert.equal(modesMod.clockParts("free", 192, 60).text, "03:12");
  assert.equal(modesMod.clockParts("timed", 15, 60).text, "00:45");
  assert.equal(modesMod.clockParts("timed", 52, 60).className, "clock-down clock-low");
  assert.equal(modesMod.clockParts("timed", 15, 60).className, "clock-down");
  assert.equal(modesMod.clockParts("timed", 60, 60).done, true);
  assert.equal(modesMod.modeName("free", 60), "Free Play");
  assert.equal(modesMod.modeName("timed", 60), "Timed 1 min");
  assert.equal(modesMod.modeName("timed", 300), "Timed 5 min");
  assert.equal(modesMod.modeName("timed", 5), "Timed 5s");
  assert.equal(bestMod.bestKey("core-pilot", "free", 60), "games.core-pilot.best.free");
  assert.equal(bestMod.bestKey("core-pilot", "timed", 60), "games.core-pilot.best.timed.60");
  const firstZero = bestMod.recordScore("core-pilot", "free", 60, 0, storage);
  assert.equal(firstZero.isNew, true);
  assert.equal(firstZero.best, 0);
  assert.equal(bestMod.readBest("games.core-pilot.best.free", storage), 0);
  const saved = bestMod.recordScore("core-pilot", "free", 60, 20, storage);
  assert.equal(saved.isNew, true);
  assert.equal(bestMod.readBest("games.core-pilot.best.free", storage), 20);
  const tied = bestMod.recordScore("core-pilot", "free", 60, 20, storage);
  assert.equal(tied.isNew, false);
  assert.equal(tied.best, 20);
  const penalty = bestMod.recordScore("core-pilot", "timed", 120, -100, storage);
  assert.equal(penalty.isNew, true);
  assert.equal(penalty.key, "games.core-pilot.best.timed.120");
  assert.equal(bestMod.readBest(penalty.key, storage), -100);
  const worse = bestMod.recordScore("core-pilot", "timed", 120, -250, storage);
  assert.equal(worse.isNew, false);
  assert.equal(worse.best, -100);
  const recovered = bestMod.recordScore("core-pilot", "timed", 120, -40, storage);
  assert.equal(recovered.isNew, true);
  assert.equal(bestMod.readBest(penalty.key, storage), -40);
  const broken = {
    getItem() { throw new Error("private"); },
    setItem() { throw new Error("private"); },
  };
  const priv = bestMod.recordScore("core-pilot", "timed", 300, -30, broken);
  assert.equal(priv.isNew, true);
  assert.equal(priv.best, -30);
  assert.equal(bestMod.readBest(priv.key, broken), -30);
  assert.equal(bestMod.recordScore("core-pilot", "timed", 300, -90, broken).best, -30);
});

test("play settings summarize in one line", async function () {
  const menu = await import(pathToFileURL(path.join(root, "games/shared/menu.js")).href);
  const memory = new Map();
  const storage = {
    getItem(key) { return memory.has(key) ? memory.get(key) : null; },
    setItem(key, value) { memory.set(key, String(value)); },
  };
  assert.equal(menu.settingsSummary(menu.readGameSettings("core-pilot", storage)), "Free Play · Portrait");
  storage.setItem("games.settings.mode", "timed");
  storage.setItem("games.settings.duration", "60");
  storage.setItem("games.settings.layout", "left");
  assert.equal(menu.settingsSummary(menu.readGameSettings("basket-catch", storage)), "Timed 60s · Rotated 90°");
  storage.setItem("games.trace.speed", "fast");
  const trace = menu.readGameSettings("trace", storage);
  assert.equal(trace.speed, "fast");
  assert.equal(menu.settingsSummary(trace, menu.gameProfile("trace")), "Timed 60s · Rotated 90° · Fast");
  menu.writeGameSettings("basket-catch", { rotation: 180, mode: "free" }, storage);
  assert.equal(menu.readGameSettings("basket-catch", storage).rotation, 180);
  assert.equal(menu.readGameSettings("lock-on", storage).rotation, 90);
  assert.equal(menu.soundOn("beat-lean", storage), true);
  storage.setItem("games.settings.sound", "off");
  assert.equal(menu.soundOn("beat-lean", storage), false);
  assert.equal(menu.nextRotation(90), 180);
  assert.equal(menu.clampDuration(36), 36);
  assert.equal(menu.clampDuration(1), 5);
  assert.equal(menu.clampDuration(900), 600);
  assert.equal(menu.clampDuration("nope", 60), 60);
  menu.writeGameSettings("trace", { duration: 36 }, storage);
  assert.equal(menu.readGameSettings("trace", storage).duration, 36);
  assert.equal(menu.readConsoleRotation(storage), 0, "no game opened yet: portrait");
  const HOUR = 60 * 60 * 1000;
  const t0 = Date.UTC(2026, 11, 12, 12, 0, 0);
  assert.equal(menu.CONSOLE_WINDOW_MS, 2 * HOUR);
  assert.equal(menu.CONSOLE_SEEN_KEY, "games.settings.consoleAt");
  menu.markGameOpened(storage, t0);
  assert.equal(storage.getItem("games.settings.consoleAt"), String(t0));
  assert.equal(menu.readConsoleRotation(storage, t0), 90);
  assert.equal(menu.readConsoleRotation(storage, t0 + 2 * HOUR - 1), 90, "still landscape just under two hours");
  assert.equal(menu.readConsoleRotation(storage, t0 + 2 * HOUR), 0, "portrait at two hours");
  assert.equal(menu.readConsoleRotation(storage, t0 + 5 * HOUR), 0);
  menu.markGameOpened(storage, t0 + HOUR);
  assert.equal(menu.readConsoleRotation(storage, t0 + 2 * HOUR + 30 * 60 * 1000), 90, "opening another game restarts the window");
  assert.equal(menu.readConsoleRotation(storage, t0 + 3 * HOUR), 0);
  for (const bad of ["", "abc", "NaN", "Infinity", "-5", "0", String(t0 + 10 * HOUR)]) {
    storage.setItem("games.settings.consoleAt", bad);
    assert.equal(menu.readConsoleRotation(storage, t0), 0, "bad time " + JSON.stringify(bad));
  }
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(menu.readConsoleRotation(blocked, t0), 0);
  assert.doesNotThrow(function () { menu.markGameOpened(blocked, t0); });
  storage.setItem("games.settings.consoleAt", String(t0));
  const tuning = await import(pathToFileURL(path.join(root, "games/shared/tuning.js")).href);
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  assert.equal(tuning.DEFAULT_TUNING.sensitivity, 1);
  assert.equal(tuning.DEFAULT_TUNING.sensitivityY, 1.8);
  assert.equal(tuning.DEFAULT_TUNING.boost, 2.5);
  assert.equal(tuning.DEFAULT_TUNING.cruise, 2.4);
  assert.equal(tuning.tuningFor("core-pilot").accel, tuning.DEFAULT_TUNING.accel);
  assert.deepEqual(tuning.tuningFor("basket-catch"), tuning.DEFAULT_TUNING);
  assert.equal(tuning.OVERRIDES.trace.sensitivityX, 1.93);
  assert.equal(tuning.tuningFor("trace").sensitivity, tuning.DEFAULT_TUNING.sensitivity);
  assert.equal(tuning.tuningFor("trace").sensitivityY, tuning.DEFAULT_TUNING.sensitivityY);
  const traceTune = tuning.tuningFor("trace");
  const traceTilt = tiltMod.createTilt({
    tuning: traceTune,
    storage: storage,
    win: { addEventListener() {}, screen: { orientation: { angle: 0, addEventListener() {} } } }
  });
  const traceSettings = traceTilt.settings();
  assert.equal(traceSettings.sensitivityX, 1.93);
  assert.equal(traceSettings.sensitivityY, 1.8);
  assert.equal(tiltMod.steer({ x: 8, y: 0 }, { x: 0, y: 0 }, traceSettings).x, 1);
  assert.equal(tiltMod.steer({ x: -8, y: 0 }, { x: 0, y: 0 }, traceSettings).x, -1);
  assert.equal(tiltMod.steer({ x: 10, y: 0 }, { x: 0, y: 0 }, traceSettings).x, 1);
  const almost = tiltMod.steer({ x: 7, y: 0 }, { x: 0, y: 0 }, traceSettings);
  assert.ok(almost.x > 0.8 && almost.x < 1, String(almost.x));
  const plain = tiltMod.steer({ x: 8, y: 0 }, { x: 0, y: 0 }, tiltMod.DEFAULT_TILT);
  assert.equal(plain.x, 0.52);
  assert.equal(tiltMod.steer({ x: 14, y: 0 }, { x: 0, y: 0 }, tiltMod.DEFAULT_TILT).x, 1);
  assert.equal(tiltMod.steer({ x: 13, y: 0 }, { x: 0, y: 0 }, tiltMod.DEFAULT_TILT).x, 0.92);
  const traceHtml = read("games/trace/index.html");
  assert.ok(traceHtml.includes("view.w * 0.28"));
  assert.ok(traceHtml.includes("view.w * 0.4"));
  assert.ok(traceHtml.includes("view.stick.x * target.rx"));
});

test("plank tilt reaches full left-right deflection at 14 degrees", async function () {
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const tuning = await import(pathToFileURL(path.join(root, "games/shared/tuning.js")).href);
  const s = tiltMod.DEFAULT_TILT;
  assert.equal(s.deadZone, 1.5);
  assert.equal(s.sensitivityX, 1);
  assert.equal(s.rangeX, 12.5);
  assert.equal(s.deadZone + s.rangeX / s.sensitivityX, 14);
  const fullY = s.deadZone + s.rangeY / s.sensitivityY;
  assert.ok(fullY > 9 && fullY < 9.5, String(fullY));

  const steer = (x) => tiltMod.steer({ x: x, y: 0 }, { x: 0, y: 0 }, s).x;
  assert.equal(steer(0), 0);
  assert.equal(steer(1.5), 0);
  assert.equal(steer(-1.5), 0);
  assert.equal(steer(8), 0.52);
  assert.equal(steer(-8), -0.52);
  assert.equal(steer(7.75), 0.5);
  assert.equal(steer(13), 0.92);
  assert.equal(steer(14), 1);
  assert.equal(steer(-14), -1);
  assert.equal(steer(20), 1);
  assert.equal(steer(13.9) < 1, true);

  const half = tiltMod.tiltResponse(0.5);
  assert.ok(half > 0.15 && half < 0.3, "half stick stays a fine adjustment, was " + half);
  assert.equal(tiltMod.tiltResponse(steer(14)), 1);
  assert.equal(tiltMod.rampSpeed(0, steer(14), 5, 100), 100);

  const win = { addEventListener() {}, screen: { orientation: { angle: 0, addEventListener() {} } } };
  const slugs = ["marble-maze", "tilt-snake", "stacker", "lean-simon", "basket-catch", "spirit-level", "sky-glide", "beat-lean", "lock-on", "spotlight-hunt", "color-runner", "math-gate", "core-pilot"];
  for (const slug of slugs) {
    assert.equal(tuning.tuningFor(slug).sensitivityX, undefined, slug);
    const tilt = tiltMod.createTilt({ tuning: tuning.tuningFor(slug), storage: memoryStorage(), win: win });
    assert.equal(tilt.settings().rangeX, 12.5, slug);
    assert.equal(tilt.settings().sensitivityX, 1, slug);
    assert.equal(tilt.settings().deadZone, 1.5, slug);
  }
  const trace = tiltMod.createTilt({ tuning: tuning.tuningFor("trace"), storage: memoryStorage(), win: win });
  assert.equal(trace.settings().sensitivityX, 1.93);
  assert.equal(tiltMod.steer({ x: 8, y: 0 }, { x: 0, y: 0 }, trace.settings()).x, 1);
});

test("tilt speed builds, then stops without overshoot", async function () {
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const speed = tiltMod.SPEED;
  assert.ok(speed.boost >= 2 && speed.boost <= 3);
  assert.equal(tiltMod.tiltResponse(0.04), 0);
  assert.equal(tiltMod.tiltResponse(1), 1);
  assert.equal(tiltMod.tiltResponse(-1), -1);
  const gentle = tiltMod.tiltResponse(0.3);
  assert.ok(gentle > 0 && gentle < 0.15, String(gentle));
  const early = tiltMod.rampSpeed(0, 1, 0.1, 100);
  assert.ok(early > 8 && early < 20, String(early));
  assert.equal(tiltMod.rampSpeed(0, 1, 5, 100), 100);
  const braking = tiltMod.rampSpeed(100, 0, 0.02, 100);
  assert.ok(braking < 100 && braking > 80, String(braking));
  assert.equal(tiltMod.rampSpeed(100, 0, 2, 100), 0);
  const reversing = tiltMod.rampSpeed(100, -1, 0.02, 100);
  assert.ok(reversing > 0 && reversing < 100, String(reversing));
  assert.equal(tiltMod.rampSpeed(-20, 1, 0.01, 100) > -20, true);
  const edge = tiltMod.containSpeed(-1, -4, 0, 1);
  assert.deepEqual(edge, { pos: 0, velocity: 0 });
  assert.deepEqual(tiltMod.containSpeed(0.4, 2, 0, 1), { pos: 0.4, velocity: 2 });
  for (const file of [
    "games/core-pilot/index.html",
    "games/basket-catch/index.html",
    "games/tilt-snake/index.html",
    "games/sky-glide/index.html",
    "games/marble-maze/index.html",
    "games/spotlight-hunt/index.html",
    "games/lock-on/index.html",
    "games/color-runner/index.html",
    "games/math-gate/index.html",
  ]) {
    assert.ok(read(file).includes("rampSpeed"), file);
  }
  assert.ok(read("games/core-pilot/index.html").includes("420 * tune.boost"));
  assert.ok(read("games/marble-maze/index.html").includes("5 * tune.boost"));
  assert.ok(read("games/tilt-snake/index.html").includes("0.16 / (1 + this.pace * (tune.boost - 1))"));
  assert.equal(read("games/shared/menu.js").includes("Invert"), false);
  assert.equal(read("games/shared/tilt.js").includes("bindTiltSettings"), false);
});

function memoryStorage() {
  const data = new Map();
  return {
    get length() { return data.size; },
    key(i) { return Array.from(data.keys())[i] || null; },
    getItem(key) { return data.has(key) ? data.get(key) : null; },
    setItem(key, value) { data.set(key, String(value)); },
    removeItem(key) { data.delete(key); },
  };
}

function mockCanvas() {
  const calls = [];
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(target, name) {
      if (name === "calls") return calls;
      if (name === "createLinearGradient" || name === "createRadialGradient") return () => gradient;
      if (name in target) return target[name];
      return (...args) => { calls.push(String(name)); };
    },
    set(target, name, value) { target[name] = value; return true; },
  });
  return ctx;
}

test("the game palette in game.css matches theme.js", async function () {
  const theme = await import(pathToFileURL(path.join(root, "games/shared/theme.js")).href);
  const css = read("games/shared/game.css");
  const vars = {};
  for (const m of css.matchAll(/--g-([a-z0-9-]+):\s*(#[0-9a-f]{6})/gi)) vars[m[1]] = m[2].toLowerCase();
  for (const [name, hex] of Object.entries(theme.PALETTE)) {
    const cssName = name.replace(/([a-z])([0-9])/g, "$1-$2");
    assert.equal(vars[cssName], hex, "--g-" + cssName + " should be " + hex);
  }
  assert.equal(theme.rgba("#ff0000", 0.5), "rgba(255, 0, 0, 0.5)");
});

test("every game uses the shared look, sound, and feedback", function () {
  const shell = read("games/shared/shell.js");
  assert.ok(shell.includes("createFx") && shell.includes("createAudio") && shell.includes("paintBackdrop"));
  assert.ok(shell.includes('id="soundBtn"'));
  const slugs = ["marble-maze", "tilt-snake", "stacker", "trace", "lean-simon", "basket-catch", "spirit-level", "sky-glide", "beat-lean", "lock-on", "spotlight-hunt", "color-runner", "math-gate", "core-pilot"];
  for (const slug of slugs) {
    const html = read("games/" + slug + "/index.html");
    assert.ok(html.includes('href="/games/shared/game.css"'), slug + " links game.css");
    assert.ok(html.includes('from "/games/shared/shell.js"'), slug + " mounts the shared shell");
  }
  assert.ok(shell.includes('id="hapticBtn"'));
  assert.ok(shell.includes("comboPitch"));
  assert.ok(shell.includes("confetti"));
  assert.ok(shell.includes("summary-card"));
  assert.ok(shell.includes('id="finalBestLine"'));
  assert.ok(shell.includes('id="runStats" hidden'));
  assert.ok(shell.includes("audio.pulse(0, 0)"));
  const css = read("games/shared/game.css");
  assert.ok(css.includes("@media (max-height: 480px), (orientation: landscape) and (max-height: 500px)"));
  assert.ok(css.includes("max-height: 100dvh"));
  assert.ok(css.includes("overflow-y: auto"));
  assert.ok(css.includes("env(safe-area-inset-bottom)"));
  assert.ok(css.includes("#summaryScreen .summary-card"));
  assert.ok(read("games/marble-maze/index.html").includes("wallBlock"));
  assert.ok(read("games/sky-glide/index.html").includes("drawSky"));
});

test("every plank game registers an end-of-run summary", function () {
  const shell = read("games/shared/shell.js");
  const css = read("games/shared/game.css");
  assert.ok(shell.includes("function summaryStats("));
  assert.ok(shell.includes("function formatHeld("));
  assert.ok(shell.includes("function bestGap("));
  assert.ok(shell.includes('id="runMetrics"'));
  assert.ok(shell.includes("NEW BEST!"));
  assert.ok(shell.includes('id="streakStat"'));
  assert.ok(shell.includes("paintStatStrip(statsEl, summaryStats(raw))"));
  assert.ok(css.includes(".stat-strip"));
  assert.ok(css.includes(".best-badge"));
  assert.ok(css.includes("#summaryScreen .stat"));
  const expected = {
    "marble-maze": ["Levels", "Gems", "Holes"],
    "tilt-snake": ["Apples", "Gold", "Crashes"],
    "stacker": ["Layers", "Perfects", "Misses"],
    "trace": ["On line", "Best run", "Breaks"],
    "lean-simon": ["Rounds", "Length", "Misses"],
    "basket-catch": ["Fruit", "Bombs", "Drops"],
    "spirit-level": ["Clears", "Quick", "Fast ×"],
    "sky-glide": ["Rings", "Bumps", "Near"],
    "beat-lean": ["Perfect", "Good", "Misses"],
    "lock-on": ["Locks", "Clutch", "Lost"],
    "spotlight-hunt": ["Found", "Fast", "Missed"],
    "color-runner": ["Matches", "Misses", "Gates"],
    "math-gate": ["Peak Army", "Bosses", "Gates"],
    "core-pilot": ["Orbs", "Best ×", "Near"]
  };
  const slugs = Object.keys(expected);
  assert.equal(slugs.length, 14);
  for (const slug of slugs) {
    const html = read("games/" + slug + "/index.html");
    assert.match(html, /mountGame\(\{[\s\S]*?\n\s*summary:\s*function/, slug + " registers summary");
    for (const label of expected[slug]) {
      assert.ok(html.includes('label: "' + label + '"'), slug + " " + label);
    }
  }
});

test("shell summary accepts stat objects and strings", async function () {
  const mod = await import(pathToFileURL(path.join(root, "games/shared/shell.js")).href);
  assert.deepEqual(mod.summaryStats([
    { label: "Orbs", value: 4 },
    { label: "Best ×", value: 0 },
    { label: "  Near  ", value: " 1 " },
    { label: "", value: 2 },
    { value: 3 },
    null
  ]), [
    { label: "Orbs", value: "4" },
    { label: "Best ×", value: "0" },
    { label: "Near", value: "1" }
  ]);
  assert.deepEqual(mod.summaryStats("Orbs 3 \u00b7 Best \u00d72 \u00b7 Near 1"), [
    { label: "Orbs", value: "3" },
    { label: "Best", value: "\u00d72" },
    { label: "Near", value: "1" }
  ]);
  assert.deepEqual(mod.summaryStats("Held steady"), [{ label: "Held steady", value: "" }]);
  assert.deepEqual(mod.summaryStats("Orbs 3 \u00b7 nice run"), [
    { label: "Orbs", value: "3" },
    { label: "nice run", value: "" }
  ]);
  assert.deepEqual(mod.summaryStats(""), []);
  assert.deepEqual(mod.summaryStats("   "), []);
  assert.deepEqual(mod.summaryStats(null), []);
  assert.deepEqual(mod.summaryStats(undefined), []);
  assert.equal(mod.formatHeld(0), "0:00");
  assert.equal(mod.formatHeld(5), "0:05");
  assert.equal(mod.formatHeld(65), "1:05");
  assert.equal(mod.formatHeld(600), "10:00");
  assert.equal(mod.formatHeld(-4), "0:00");
  assert.equal(mod.bestGap(40, { isNew: true, prev: null, best: 40 }), "");
  assert.equal(mod.bestGap(40, { isNew: true, prev: 25, best: 40 }), "+15");
  assert.equal(mod.bestGap(10, { isNew: false, prev: 25, best: 25 }), "15 to best");
  assert.equal(mod.bestGap(25, { isNew: false, prev: 25, best: 25 }), "");
  assert.equal(mod.bestGap(-40, { isNew: true, prev: -100, best: -40 }), "+60");
  assert.equal(mod.bestGap(-80, { isNew: false, prev: -40, best: -40 }), "40 to best");
  assert.equal(mod.bestGap(0, null), "");
});

test("sound waits for a tap and remembers the mute choice", async function () {
  const audioMod = await import(pathToFileURL(path.join(root, "games/shared/audio.js")).href);
  const storage = memoryStorage();
  let made = 0;
  let oscillators = 0;
  class FakeContext {
    constructor() { made += 1; this.currentTime = 0; this.state = "running"; this.destination = {}; }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() {
      oscillators += 1;
      return { frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} };
    }
  }
  const audio = audioMod.createAudio({ storage, AudioContext: FakeContext });
  assert.equal(made, 0);
  assert.equal(audio.play("catch"), false, "no sound before a tap");
  assert.equal(made, 0);
  assert.equal(audio.unlock(), true);
  assert.equal(made, 1);
  audio.unlock();
  assert.equal(made, 1);
  assert.equal(audio.play("catch"), true);
  assert.equal(oscillators, audioMod.SOUNDS.catch.length);
  assert.equal(audio.play("hit"), true);
  assert.equal(audio.play("nope"), false);
  for (const name of ["catch", "hit", "beep", "go", "level"]) assert.ok(audioMod.SOUNDS[name].length > 0, name);
  assert.equal(audio.enabled(), true);
  audio.setEnabled(false);
  assert.equal(storage.getItem("games.settings.sound"), "off");
  const before = oscillators;
  assert.equal(audio.play("catch"), false);
  assert.equal(audio.tick(440), false);
  assert.equal(oscillators, before);
  assert.equal(audioMod.createAudio({ storage, AudioContext: FakeContext }).enabled(), false);
  audio.setEnabled(true);
  assert.equal(storage.getItem("games.settings.sound"), "on");
  assert.equal(audioMod.createAudio({ AudioContext: null, storage: memoryStorage() }).unlock(), false);
  const menu = await import(pathToFileURL(path.join(root, "games/shared/menu.js")).href);
  assert.equal(menu.soundOn("beat-lean", storage), true);
  audio.setEnabled(false);
  assert.equal(menu.soundOn("beat-lean", storage), false);
});

test("iOS Safari unlocks playback audio inside the gesture", async function () {
  const audioMod = await import(pathToFileURL(path.join(root, "games/shared/audio.js")).href);
  const shells = read("games/shared/shell.js");
  assert.ok(shells.includes('addEventListener("pointerdown", armAudio)'));
  assert.ok(shells.includes('addEventListener("touchstart", armAudio'));
  assert.ok(read("games/shared/audio.js").includes('audioSession.type = "playback"'));
  assert.ok(read("games/shared/audio.js").includes('"interrupted"'));

  let resumes = 0;
  let buffers = 0;
  let started = 0;
  const made = [];
  const session = { type: "ambient" };
  class FakeContext {
    constructor() {
      made.push(this);
      this.currentTime = 0;
      this.state = "suspended";
      this.sampleRate = 44100;
      this.destination = {};
      this.events = {};
    }
    addEventListener(type, fn) { (this.events[type] = this.events[type] || []).push(fn); }
    resume() {
      resumes += 1;
      this.state = "running";
      return Promise.resolve();
    }
    createGain() {
      return { gain: { value: 1, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    }
    createBuffer() { buffers += 1; return { silence: true }; }
    createBufferSource() {
      return { connect() {}, start() { started += 1; } };
    }
    createOscillator() {
      return {
        frequency: { setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        start() {},
        stop() {},
      };
    }
  }
  const audio = audioMod.createAudio({
    storage: memoryStorage(),
    AudioContext: FakeContext,
    navigator: { audioSession: session },
  });
  assert.equal(made.length, 0);
  assert.equal(audio.unlock(), true);
  assert.equal(made.length, 1);
  assert.equal(session.type, "playback");
  assert.equal(resumes, 1);
  assert.equal(buffers, 1);
  assert.equal(started, 1);
  audio.unlock();
  assert.equal(made.length, 1);
  assert.equal(buffers, 2, "a later tap primes silence again");
  assert.equal(resumes, 1, "a running context is not resumed again");

  const ctx = made[0];
  ctx.state = "interrupted";
  ctx.events.statechange.forEach((fn) => fn());
  assert.equal(resumes, 2, "interrupted resumes on statechange");
  ctx.state = "interrupted";
  assert.equal(audio.play("beep"), true);
  assert.ok(resumes >= 3, "play wakes an interrupted context");

  const before = resumes;
  audio.setEnabled(false);
  ctx.state = "interrupted";
  assert.equal(audio.play("beep"), false);
  assert.equal(resumes, before, "mute still blocks sound");
  audio.setEnabled(true);
  assert.equal(audio.play("catch"), true);

  const stubborn = { type: "ambient" };
  Object.defineProperty(stubborn, "type", {
    set() { throw new Error("nope"); },
    get() { return "ambient"; },
  });
  let rejected = 0;
  function onReject() { rejected += 1; }
  class StuckContext extends FakeContext {
    resume() {
      return Promise.reject(new Error("needs a gesture"));
    }
  }
  const stuck = audioMod.createAudio({
    storage: memoryStorage(),
    AudioContext: StuckContext,
    navigator: { audioSession: stubborn },
  });
  process.on("unhandledRejection", onReject);
  try {
    assert.equal(stuck.unlock(), true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(rejected, 0);
  } finally {
    process.off("unhandledRejection", onReject);
  }
  assert.equal(audioMod.createAudio({ AudioContext: null, storage: memoryStorage(), navigator: {} }).unlock(), false);
});

test("hits flash and shake, catches burst and pop, then it all settles", async function () {
  const fxMod = await import(pathToFileURL(path.join(root, "games/shared/fx.js")).href);
  let seed = 3;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const fx = fxMod.createFx({ rand, reduced: false });
  fx.burst(100, 100, "#7dffe8", 14);
  fx.pop(100, 100, "+12", "#7dffe8");
  assert.equal(fx.state().particles, 14);
  assert.equal(fx.state().pops, 1);
  fx.hit();
  fx.step(0.05);
  assert.ok(fx.state().flash > 0.5);
  assert.ok(fx.state().shake > 0.5);
  assert.ok(Math.abs(fx.state().shakeX) + Math.abs(fx.state().shakeY) > 0);
  const ctx = mockCanvas();
  fx.begin(ctx);
  fx.end(ctx, 390, 844);
  const saves = ctx.calls.filter((c) => c === "save").length;
  const restores = ctx.calls.filter((c) => c === "restore").length;
  assert.equal(saves, restores, "save and restore stay balanced");
  assert.ok(ctx.calls.includes("fillRect"), "the red flash is drawn");
  for (let i = 0; i < 40; i++) fx.step(0.05);
  assert.deepEqual(fx.state(), { particles: 0, pops: 0, flash: 0, shake: 0, shakeX: 0, shakeY: 0 });
  fx.burst(0, 0, "#fff", 5000);
  assert.ok(fx.state().particles <= 160);
  const calm = fxMod.createFx({ rand, reduced: true });
  calm.hit();
  calm.step(0.05);
  assert.equal(calm.state().shake, 0);
  assert.equal(calm.state().shakeX, 0);
  assert.ok(calm.state().flash > 0);
});

test("combo pitch rises, a hum can stop, and haptics no-op without vibrate", async function () {
  const audioMod = await import(pathToFileURL(path.join(root, "games/shared/audio.js")).href);
  const fxMod = await import(pathToFileURL(path.join(root, "games/shared/fx.js")).href);
  const haptics = await import(pathToFileURL(path.join(root, "games/shared/haptics.js")).href);
  assert.equal(audioMod.comboPitch(1), 1);
  assert.ok(audioMod.comboPitch(5) > audioMod.comboPitch(2));
  assert.ok(audioMod.comboPitch(80) < 2);
  assert.equal(audioMod.comboScale(1), 1);
  assert.ok(audioMod.comboScale(5) > audioMod.comboScale(2));
  assert.ok(fxMod.HITSTOP_SECONDS >= 0.06 && fxMod.HITSTOP_SECONDS <= 0.08);

  let oscillators = 0;
  let stopped = 0;
  class FakeContext {
    constructor() { this.currentTime = 0; this.state = "running"; this.destination = {}; }
    createGain() {
      return { gain: { value: 1, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    }
    createOscillator() {
      oscillators += 1;
      return {
        frequency: { setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        start() {},
        stop() { stopped += 1; },
      };
    }
  }
  const audio = audioMod.createAudio({ storage: memoryStorage(), AudioContext: FakeContext });
  assert.equal(audio.hum(440, 0.05), false);
  assert.equal(audio.pulse(1, 0), false, "the pulse stays silent before unlock");
  audio.unlock();
  assert.equal(audio.hum(440, 0.05), true);
  assert.equal(audio.hum(520, 0.06), true);
  assert.equal(oscillators, 1);
  assert.equal(audio.hum(0, 0), false);
  assert.equal(stopped, 1);

  const silent = haptics.createHaptics({ storage: memoryStorage(), navigator: {} });
  assert.equal(silent.good(), false);
  assert.equal(silent.bad(), false);
  assert.equal(silent.miss(), false);
  const store = memoryStorage();
  let seen = null;
  const buzz = haptics.createHaptics({
    storage: store,
    navigator: { vibrate(pattern) { seen = pattern; return true; } },
  });
  assert.equal(buzz.enabled(), true);
  assert.equal(buzz.good(), true);
  assert.equal(seen, 12);
  assert.equal(buzz.bad(), true);
  assert.ok(Array.isArray(seen) && seen.reduce((a, b) => a + b, 0) > 12);
  buzz.setEnabled(false);
  assert.equal(store.getItem("games.settings.haptics"), "off");
  assert.equal(buzz.good(), false);
  assert.equal(haptics.createHaptics({ storage: store, navigator: { vibrate() { return true; } } }).enabled(), false);
  const throwing = haptics.createHaptics({
    storage: memoryStorage(),
    navigator: { vibrate() { throw new Error("unsupported"); } },
  });
  assert.equal(throwing.bad(), false);
});

test("the arcade pulse stays under the effects, follows mute, and lifts in a rush", async function () {
  const audioMod = await import(pathToFileURL(path.join(root, "games/shared/audio.js")).href);
  const heard = [];
  let stopped = 0;
  class FakeContext {
    constructor() {
      this.currentTime = 0;
      this.state = "running";
      this.destination = {};
      this.sampleRate = 44100;
    }
    createGain() {
      return { gain: { value: 1, setValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
    }
    createBuffer() { return {}; }
    createBufferSource() { return { connect() {}, start() {} }; }
    createOscillator() {
      const freq = { hz: 0, setValueAtTime(v) { freq.hz = v; }, setTargetAtTime() {}, exponentialRampToValueAtTime() {} };
      const osc = {
        type: "",
        frequency: freq,
        connect() {},
        start() { heard.push(freq.hz); },
        stop() { stopped += 1; },
      };
      return osc;
    }
  }
  const storage = memoryStorage();
  const audio = audioMod.createAudio({ storage, AudioContext: FakeContext });
  assert.equal(audio.pulse(1, 0), false);
  assert.equal(heard.length, 0);
  audio.unlock();
  assert.equal(audio.pulse(0.1, 0), true, "armed, waiting for the next beat");
  assert.equal(heard.length, 0);
  assert.equal(audio.pulse(0.4, 0, "space"), true);
  assert.ok(heard.length >= 2, "theme music plays bass and groove");
  assert.ok(heard[0] < 90);
  audio.pulse(0, 0);
  assert.ok(stopped >= 2, "pause stops the voices");
  const afterStop = heard.length;
  const restBass = heard[0];
  assert.equal(audio.pulse(1, 1, "space"), true);
  assert.ok(heard[afterStop] > restBass, "rush lifts the bass");
  audio.setEnabled(false);
  assert.equal(storage.getItem("games.settings.sound"), "off");
  const muted = heard.length;
  assert.equal(audio.pulse(1, 1), false);
  assert.equal(heard.length, muted);
  audio.setEnabled(true);
  assert.equal(audio.pulse(1, 0, "pirate"), true);
  assert.ok(heard.length > muted);
});

test("runner soundtrack stays silent until unlock and respects mute", async function () {
  const audioMod = await import(pathToFileURL(path.join(root, "games/shared/audio.js")).href);
  let oscillators = 0;
  class FakeContext {
    constructor() { this.currentTime = 0; this.state = "running"; this.destination = {}; }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    createOscillator() {
      oscillators += 1;
      return { frequency: { setValueAtTime() {} }, connect() {}, start() {}, stop() {} };
    }
  }
  const storage = memoryStorage();
  const audio = audioMod.createAudio({ storage, AudioContext: FakeContext });
  assert.equal(audio.drive(0.2, "color-runner", 0.4), false);
  audio.unlock();
  assert.equal(audio.drive(0.2, "color-runner", 0.4), true);
  assert.ok(oscillators > 0);
  audio.setEnabled(false);
  const muted = oscillators;
  assert.equal(audio.drive(0.2, "math-gate", 0.9), false);
  assert.equal(oscillators, muted);
  audio.drive(0, "math-gate", 0);
});

test("tilt smoothing calms a shaky hold and still answers a real lean", async function () {
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  function rig() {
    const listeners = {};
    const clock = { t: 0 };
    const win = {
      screen: { orientation: { angle: 0, addEventListener() {} } },
      addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
      DeviceOrientationEvent: function DeviceOrientationEvent() {},
    };
    const tilt = tiltMod.createTilt({ storage: memoryStorage(), win, now: () => clock.t });
    tilt.start();
    const emit = (beta, gamma) => listeners.deviceorientation.forEach((fn) => fn({ beta, gamma }));
    emit(0, 0);
    tilt.recenter();
    return { tilt, clock, emit };
  }
  let seed = 7;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const shaky = rig();
  const ys = [];
  for (let i = 0; i < 600; i++) {
    shaky.clock.t += 1000 / 60;
    const s = i / 60;
    const beta = 6 + 1.2 * Math.sin(2 * Math.PI * 4 * s) + 0.8 * Math.sin(2 * Math.PI * 9 * s + 1) + (rand() - 0.5);
    shaky.emit(beta, 0);
    ys.push(shaky.tilt.read().y);
  }
  const held = ys.slice(120);
  const mean = held.reduce((a, b) => a + b, 0) / held.length;
  const sd = Math.sqrt(held.reduce((a, b) => a + (b - mean) * (b - mean), 0) / held.length);
  // Before smoothing, the same shake gave a spread of about 0.0525 with a fixed low-pass.
  assert.ok(sd < 0.04, "spread while holding a shaky lean was " + sd);
  assert.ok(mean > 0.4, "the lean itself still comes through: " + mean);

  const step = rig();
  const trace = [];
  for (let i = 0; i < 120; i++) {
    step.clock.t += 1000 / 60;
    step.emit(i < 30 ? 0 : 10, 0);
    trace.push(step.tilt.read().y);
  }
  const final = trace[trace.length - 1];
  let frames = -1;
  for (let i = 30; i < trace.length; i++) {
    if (trace[i] >= 0.9 * final) { frames = i - 30; break; }
  }
  assert.ok(frames >= 0 && (frames * 1000) / 60 <= 150, "a real lean reached 90% in " + (frames * 1000) / 60 + " ms");
  const dead = rig();
  for (let i = 0; i < 60; i++) {
    dead.clock.t += 1000 / 60;
    dead.emit(1 * Math.sin(i), 1 * Math.cos(i));
    const out = dead.tilt.read();
    assert.ok(Math.abs(out.x) < 0.02 && Math.abs(out.y) < 0.02, "the small deadzone swallows a 1 degree wobble");
  }
  const euro = tiltMod.createOneEuro();
  assert.equal(euro.next(5, 0.016), 5);
  for (let i = 0; i < 300; i++) euro.next(5, 0.016);
  assert.ok(Math.abs(euro.next(5, 0.016) - 5) < 1e-6);
  euro.reset();
  assert.equal(euro.next(-3, 0.016), -3);
});

test("near misses pay after a clean pass and stay off the combo", async function () {
  const near = await import(pathToFileURL(path.join(root, "games/shared/near.js")).href);

  const pass = {};
  assert.equal(near.trackNearMiss(pass, 49, 50, true), false, "entering the band does not pay");
  assert.equal(pass.nearEligible, true);
  assert.equal(near.trackNearMiss(pass, 30, 50, true), false, "closing in still does not pay");
  assert.equal(near.trackNearMiss(pass, 50, 50, true), true, "leaving the band pays once");
  assert.equal(pass.nearDone, true);
  assert.equal(near.trackNearMiss(pass, 40, 50, true), false, "a second pass does not pay again");
  assert.equal(near.trackNearMiss(pass, 80, 50, true), false);

  const crashed = {};
  assert.equal(near.trackNearMiss(crashed, 48, 60, true), false);
  crashed.nearEligible = false;
  assert.equal(near.trackNearMiss(crashed, 80, 60, true), false, "a hit clears the arm before the exit");

  const grace = {};
  assert.equal(near.trackNearMiss(grace, 40, 50, true), false);
  assert.equal(near.trackNearMiss(grace, 35, 50, false), false, "invulnerability clears the arm");
  assert.equal(grace.nearEligible, false);
  assert.equal(near.trackNearMiss(grace, 30, 50, true), false, "still inside after grace does not rearm");
  assert.equal(near.trackNearMiss(grace, 80, 50, true), false, "leaving after a tainted pass does not pay");

  const shielded = {};
  assert.equal(near.trackNearMiss(shielded, 40, 50, false), false, "entering while invulnerable does not arm");
  assert.equal(shielded.nearEligible, false);
  assert.equal(near.trackNearMiss(shielded, 90, 50, true), false);
  assert.equal(near.trackNearMiss(shielded, 40, 50, true), false);
  assert.equal(shielded.nearEligible, true, "a later vulnerable entry can arm");
  assert.equal(near.trackNearMiss(shielded, 90, 50, true), true);

  const pilot = read("games/core-pilot/index.html");
  assert.ok(pilot.includes("if (trackNearMiss(rock, dist, nearR, invuln <= 0))"));
  assert.ok(pilot.includes("view.set(view.score + NEAR_POINTS)"));
  assert.ok(pilot.includes('view.play("whoosh")'));
  assert.ok(pilot.includes("view.fx.burst"));
  assert.ok(pilot.includes('view.fx.pop(x, y, "NEAR MISS +" + NEAR_POINTS, PALETTE.cyan)'));
  assert.equal(pilot.includes("view.add(10"), false);
  assert.equal(pilot.includes("grazed"), false);

  const glide = read("games/sky-glide/index.html");
  assert.ok(glide.includes("trackNearMiss(thing, dist, nearR, this.hurt === 0)"));
  assert.ok(glide.includes("view.set(view.score + NEAR_POINTS)"));
  assert.ok(glide.includes('view.fx.pop(x, y, "NEAR MISS +" + NEAR_POINTS, PALETTE.cyan)'));
  assert.equal(glide.includes("view.add(6"), false);
  assert.equal(glide.includes("grazed"), false);
  assert.equal(glide.includes("crossed"), false);
});

test("core pilot arcade upgrades stay tilt-only", function () {
  const game = read("games/core-pilot/index.html");
  assert.equal(game.includes("<button"), false);
  assert.ok(game.includes("const GOLD_POINTS = 150"));
  assert.ok(game.includes("const GOLD_LIFE = 4.5"));
  assert.ok(game.includes("const ORB_URGENT = 2.5"));
  assert.ok(game.includes("const MAGNET_S = 5"));
  assert.ok(game.includes("const COMET_WARN = 0.65"));
  assert.ok(game.includes("const RUSH_S = 8"));
  assert.ok(game.includes("const RUSH_EVERY = 30"));
  assert.ok(game.includes("METEOR RUSH · 2× ORBS"));
  assert.ok(game.includes("rush > 0 ? 2 : 1"));
  assert.ok(game.includes("trackNearMiss(comet, dist, nearR, invuln <= 0)"));
  assert.ok(game.includes("scaleList(comets, sx, sy)"));
  assert.ok(game.includes("scaleList(pickups, sx, sy)"));
  assert.ok(game.includes("scaleList(warnings, sx, sy)"));
  assert.ok(game.includes("const LAYERS = ["));
  assert.ok(game.includes("resolveHit(view, rock)"));
  assert.ok(game.includes("resolveHit(view, comet)"));

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }

  const hit = fnBody(game, "absorbOrPenalize");
  assert.ok(hit.includes('view.fx.pop(ship.x, ship.y - ship.size * 1.6, "SHIELD!", PALETTE.cyan, 1.15)'));
  assert.ok(hit.includes("shield > 0"));
  assert.equal(hit.includes("SHIELD_INVULN"), false);
  assert.equal(hit.includes("invuln ="), false);
  assert.ok(hit.indexOf('"SHIELD!"') < hit.indexOf("penalize"));
  assert.equal(hit.includes("view.add"), false);
  const resolve = fnBody(game, "resolveHit");
  assert.ok(resolve.includes("absorbOrPenalize"));
  assert.equal(resolve.includes("invuln ="), false);
  assert.ok(fnBody(game, "grantMilestones").includes("view.set(view.score + mark.pts)"));
  assert.equal(fnBody(game, "grantMilestones").includes("view.add"), false);
  assert.ok(game.includes("30s! +50"));
  assert.ok(game.includes("1 MINUTE! +100"));
  assert.ok(game.includes("90s! +100"));
  assert.ok(game.includes("2 MINUTES! +150"));
  assert.ok(game.includes('{ label: "Orbs", value: orbsGot }'));
  assert.ok(game.includes('{ label: "Best ×", value: bestCombo }'));
  assert.ok(game.includes('{ label: "Near", value: nearCount }'));
  assert.ok(game.includes("const SWEEP_WARN = 1.1"));
  assert.ok(game.includes("const STREAK_AURA = 4"));
  assert.ok(game.includes("view.audio.pulse(dt, rush > 0 ? 1 : 0, pilotTheme())"));
  assert.ok(game.includes("view.audio.chime"));
  assert.ok(game.includes("const CHIME_AT = [15, 30, 60, 90, 120]"));
  const resize = fnBody(game, "onResize");
  assert.ok(resize.includes("stars"));
  assert.ok(resize.includes("scaleSweeps"));
  assert.equal(resize.includes("score"), false);
  assert.equal(resize.includes("elapsedMs"), false);
});

test("a shield absorbs one hazard and the next still costs 100", function () {
  const game = read("games/core-pilot/index.html");
  assert.equal(game.includes("SHIELD_INVULN"), false);

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }

  function constDecl(source, name) {
    const marker = "const " + name + " = ";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    return source.slice(start, source.indexOf(";", start) + 1);
  }

  const run = new Function(
    "const PALETTE = { cyan: '#00f0ff', ink: '#ffffff', amber: '#ffb020', red: '#ff3b4e', violet: '#7b68ee' };\n" +
    "let invuln = 0;\nlet shield = 0;\nlet debris = [];\nlet live = null;\n" +
    "let age = 0;\nlet milestoneAt = 0;\nlet chimeAt = 0;\n" +
    "const ship = { x: 80, y: 120, size: 28 };\n" +
    "const HIT_PENALTY = 100;\nconst INVULN_S = 1.6;\n" +
    constDecl(game, "MILESTONES") + "\n" +
    constDecl(game, "CHIME_AT") + "\n" +
    fnBody(game, "penalize") + "\n" +
    fnBody(game, "shatter") + "\n" +
    fnBody(game, "absorbOrPenalize") + "\n" +
    fnBody(game, "resolveHit") + "\n" +
    fnBody(game, "inSweep") + "\n" +
    fnBody(game, "grantMilestones") + "\n" +
    "return function () {\n" +
    "  const pops = [];\n" +
    "  const view = {\n" +
    "    score: 250,\n" +
    "    streak: 6,\n" +
    "    breakCombo: function () { this.streak = 0; },\n" +
    "    add: function (n) { this.score += n; },\n" +
    "    set: function (n) { this.score = n; },\n" +
    "    play: function () {},\n" +
    "    fx: { burst: function () {}, pop: function (x, y, text) { pops.push(text); } }\n" +
    "  };\n" +
    "  live = view;\n" +
    "  shield = 1;\n" +
    "  invuln = 0;\n" +
    "  const rock = function () { return { x: 80, y: 120, vx: 0, vy: 0, size: 20, rot: 0, nearEligible: true }; };\n" +
    "  resolveHit(view, rock());\n" +
    "  const first = { shield: shield, invuln: invuln, score: view.score, streak: view.streak, pops: pops.slice() };\n" +
    "  resolveHit(view, rock());\n" +
    "  const second = { shield: shield, invuln: invuln, score: view.score };\n" +
    "  resolveHit(view, rock());\n" +
    "  const duringGrace = view.score;\n" +
    "  const sweep = { phase: 'fire', spent: false, axis: 'h', gap0: 240, gap1: 420 };\n" +
    "  const blocked = inSweep(sweep, 80, 120, 12);\n" +
    "  const safe = inSweep(sweep, 300, 300, 12);\n" +
    "  const clear = inSweep(sweep, 80, 20, 12);\n" +
    "  const warned = inSweep({ phase: 'warn', spent: false, axis: 'h', gap0: 240, gap1: 420 }, 80, 120, 12);\n" +
    "  shield = 1;\n" +
    "  invuln = 0;\n" +
    "  const beforeSweep = view.score;\n" +
    "  const absorbed = absorbOrPenalize(view, ship.x, ship.y);\n" +
    "  const sweepShield = { absorbed: absorbed, shield: shield, invuln: invuln, score: view.score };\n" +
    "  if (absorbed) sweep.spent = true;\n" +
    "  const afterShield = inSweep(sweep, 80, 120, 12);\n" +
    "  absorbOrPenalize(view, ship.x, ship.y);\n" +
    "  const penalized = view.score;\n" +
    "  age = 30;\n" +
    "  const beforeMark = view.score;\n" +
    "  grantMilestones(view);\n" +
    "  const at30 = { score: view.score - beforeMark, pops: pops.slice() };\n" +
    "  age = 120;\n" +
    "  grantMilestones(view);\n" +
    "  return {\n" +
    "    first: first,\n" +
    "    second: second,\n" +
    "    duringGrace: duringGrace,\n" +
    "    blocked: blocked,\n" +
    "    safe: safe,\n" +
    "    clear: clear,\n" +
    "    warned: warned,\n" +
    "    sweepShield: sweepShield,\n" +
    "    beforeSweep: beforeSweep,\n" +
    "    afterShield: afterShield,\n" +
    "    penalized: penalized,\n" +
    "    at30: at30,\n" +
    "    marks: pops.filter(function (text) { return text.indexOf('!') !== -1; })\n" +
    "  };\n" +
    "};"
  )();

  const got = run();
  assert.equal(got.first.shield, 0);
  assert.equal(got.first.invuln, 0);
  assert.equal(got.first.score, 250);
  assert.equal(got.first.streak, 0);
  assert.ok(got.first.pops.includes("SHIELD!"));
  assert.equal(got.second.score, 150);
  assert.equal(got.second.invuln, 1.6);
  assert.equal(got.duringGrace, 150, "invulnerability still blocks the next hit");
  assert.equal(got.blocked, true);
  assert.equal(got.safe, false);
  assert.equal(got.clear, true, "outside the safe lane is plasma");
  assert.equal(got.warned, false);
  assert.equal(got.sweepShield.absorbed, true);
  assert.equal(got.sweepShield.invuln, 0);
  assert.equal(got.sweepShield.shield, 0);
  assert.equal(got.sweepShield.score, got.beforeSweep);
  assert.equal(got.afterShield, false, "a spent sweep does not hit again");
  assert.equal(got.penalized, got.beforeSweep - 100);
  assert.equal(got.at30.score, 50);
  assert.ok(got.at30.pops.includes("30s! +50"));
  assert.deepEqual(got.marks, ["SHIELD!", "SHIELD!", "30s! +50", "1 MINUTE! +100", "90s! +100", "2 MINUTES! +150"]);
});

test("core pilot shifts biomes and paces the saved personal best", async function () {
  const game = read("games/core-pilot/index.html");
  const bestMod = await import(pathToFileURL(path.join(root, "games/shared/best.js")).href);
  const shell = read("games/shared/shell.js");

  assert.ok(game.includes('import { bestKey, readBest } from "/games/shared/best.js"'));
  assert.ok(game.includes('import { readGameSettings } from "/games/shared/menu.js"'));
  assert.ok(shell.includes('from "./best.js"'));
  assert.ok(shell.includes("recordScore"));
  assert.ok(game.includes('snapshotPersonalBest(readBest(personalBestKey(readGameSettings("core-pilot"))))'));
  assert.ok(game.includes("biomeMix(age, reducedMotion)"));
  assert.ok(game.indexOf("drawBiome(ctx, view, mix)") < game.indexOf("drawStars(ctx, view, mix)"));
  assert.equal(game.includes("drawPacer(ctx, view)"), false);
  assert.equal(game.includes("function drawPacer("), false);
  assert.ok(game.indexOf("noteBest(view)") < game.indexOf("draw(view)"));
  assert.ok(game.includes("30s! +50"));
  assert.ok(game.includes("METEOR RUSH · 2× ORBS"));
  assert.ok(shell.includes("New Best"));

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }

  function constDecl(source, name) {
    const marker = "const " + name + " = ";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    return source.slice(start, source.indexOf(";", start) + 1);
  }

  const cheer = fnBody(game, "celebratePersonalBest");
  assert.ok(cheer.includes("!reducedMotion"));
  assert.ok(cheer.includes("view.fx.burst"));
  assert.ok(cheer.includes('view.play("level", 1.15)'));
  assert.ok(fnBody(game, "noteBest").includes("if (!next.fresh) return"));
  assert.ok(fnBody(game, "biomeMix").includes("!reduced"));

  const api = new Function(
    "bestKey",
    constDecl(game, "BIOME_SPAN") + "\n" +
    constDecl(game, "BIOME_BLEND") + "\n" +
    constDecl(game, "BIOME_GLOW") + "\n" +
    constDecl(game, "BEST_CALLOUT_S") + "\n" +
    constDecl(game, "RUSH_LABEL") + "\n" +
    constDecl(game, "BIOMES") + "\n" +
    fnBody(game, "hexRgb") + "\n" +
    fnBody(game, "mixHex") + "\n" +
    fnBody(game, "biomeMix") + "\n" +
    fnBody(game, "starTint") + "\n" +
    fnBody(game, "pacerVisible") + "\n" +
    fnBody(game, "formatPbLabel") + "\n" +
    fnBody(game, "pacerProgress") + "\n" +
    fnBody(game, "notePersonalBest") + "\n" +
    fnBody(game, "snapshotPersonalBest") + "\n" +
    fnBody(game, "personalBestKey") + "\n" +
    fnBody(game, "rectsHit") + "\n" +
    fnBody(game, "bannerBlock") + "\n" +
    fnBody(game, "pacerLayout") + "\n" +
    fnBody(game, "calloutLayout") + "\n" +
    "let pbTarget = null;\nlet pbBeaten = false;\nlet bestCallout = 0;\n" +
    "return {\n" +
    "  BIOMES: BIOMES, BIOME_SPAN: BIOME_SPAN, BIOME_BLEND: BIOME_BLEND, BIOME_GLOW: BIOME_GLOW,\n" +
    "  biomeMix: biomeMix, mixHex: mixHex, starTint: starTint,\n" +
    "  pacerVisible: pacerVisible, formatPbLabel: formatPbLabel, pacerProgress: pacerProgress,\n" +
    "  notePersonalBest: notePersonalBest, snapshotPersonalBest: snapshotPersonalBest,\n" +
    "  personalBestKey: personalBestKey, bannerBlock: bannerBlock, pacerLayout: pacerLayout,\n" +
    "  calloutLayout: calloutLayout,\n" +
    "  state: function () { return { pbTarget: pbTarget, pbBeaten: pbBeaten, bestCallout: bestCallout }; }\n" +
    "};"
  )(bestMod.bestKey);

  assert.deepEqual(api.BIOMES.map(function (biome) { return biome.name; }), [
    "Deep Space", "Violet Nebula", "Solar Gold", "Crimson Warp"
  ]);
  assert.equal(api.BIOME_SPAN, 30);
  assert.equal(api.BIOME_BLEND, 2.5);
  assert.ok(api.BIOME_GLOW > 0 && api.BIOME_GLOW <= 0.16);

  function rgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function channel(c) {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }
  function relLuma(hex) {
    const parts = rgb(hex);
    return 0.2126 * channel(parts[0]) + 0.7152 * channel(parts[1]) + 0.0722 * channel(parts[2]);
  }
  function contrast(a, b) {
    const hi = Math.max(relLuma(a), relLuma(b));
    const lo = Math.min(relLuma(a), relLuma(b));
    return (hi + 0.05) / (lo + 0.05);
  }

  const sprites = { ship: "#00f0ff", orb: "#7dffe8", gold: "#ffb020", magnet: "#ff4ec9", stroke: "#8899aa" };
  for (let i = 0; i < api.BIOMES.length; i++) {
    const biome = api.BIOMES[i];
    assert.ok(contrast(sprites.ship, biome.top) >= 3, biome.name + " ship");
    assert.ok(contrast(sprites.orb, biome.top) >= 3, biome.name + " orb");
    assert.ok(contrast(sprites.gold, biome.top) >= 3, biome.name + " gold");
    assert.ok(contrast(sprites.magnet, biome.top) >= 3, biome.name + " magnet");
    assert.ok(contrast(sprites.stroke, biome.top) >= 4.5, biome.name + " asteroid stroke");
    if (i > 0) {
      assert.notEqual(biome.top, api.BIOMES[i - 1].top);
      assert.notEqual(biome.glow, api.BIOMES[i - 1].glow);
      assert.notEqual(biome.star, api.BIOMES[i - 1].star);
    }
  }

  assert.equal(api.biomeMix(0, false).name, "Deep Space");
  assert.equal(api.biomeMix(0, false).top, api.BIOMES[0].top);
  assert.equal(api.biomeMix(29.9, false).index, 0);
  assert.equal(api.biomeMix(29.9, true).top, api.BIOMES[0].top);

  const boundaries = [
    [30, 0, 1],
    [60, 1, 2],
    [90, 2, 3]
  ];
  for (const [at, from, to] of boundaries) {
    const start = api.biomeMix(at, false);
    const mid = api.biomeMix(at + api.BIOME_BLEND / 2, false);
    const end = api.biomeMix(at + api.BIOME_BLEND, false);
    assert.equal(start.u, 0, "blend opens at " + at);
    assert.equal(start.index, to);
    assert.equal(start.top, api.BIOMES[from].top);
    assert.equal(start.glow, api.BIOMES[from].glow);
    assert.equal(start.star, api.BIOMES[from].star);
    assert.equal(mid.u, 0.5);
    assert.equal(mid.top, api.mixHex(api.BIOMES[from].top, api.BIOMES[to].top, 0.5));
    assert.equal(mid.glow, api.mixHex(api.BIOMES[from].glow, api.BIOMES[to].glow, 0.5));
    assert.equal(mid.star, api.mixHex(api.BIOMES[from].star, api.BIOMES[to].star, 0.5));
    assert.notEqual(mid.top, api.BIOMES[from].top);
    assert.notEqual(mid.top, api.BIOMES[to].top);
    assert.equal(end.u, 1);
    assert.equal(end.top, api.BIOMES[to].top);
    assert.equal(end.bottom, api.BIOMES[to].bottom);
    assert.equal(end.name, api.BIOMES[to].name);
    const snapped = api.biomeMix(at, true);
    assert.equal(snapped.u, 1, "reduced motion snaps at " + at);
    assert.equal(snapped.top, api.BIOMES[to].top);
    assert.equal(snapped.glow, api.BIOMES[to].glow);
    assert.equal(snapped.star, api.BIOMES[to].star);
    let prev = rgb(api.BIOMES[from].top);
    const target = rgb(api.BIOMES[to].top);
    const origin = rgb(api.BIOMES[from].top);
    for (let step = 0; step <= api.BIOME_BLEND; step += 0.25) {
      const cur = rgb(api.biomeMix(at + step, false).top);
      for (let c = 0; c < 3; c++) {
        if (cur[c] === prev[c] || target[c] === origin[c]) continue;
        assert.equal(Math.sign(cur[c] - prev[c]), Math.sign(target[c] - origin[c]));
      }
      prev = cur;
    }
  }

  assert.equal(api.biomeMix(45, false).name, "Violet Nebula");
  assert.equal(api.biomeMix(45, false).top, api.BIOMES[1].top);
  assert.equal(api.biomeMix(75, false).top, api.BIOMES[2].top);
  assert.equal(api.biomeMix(120, false).name, "Crimson Warp");
  assert.equal(api.biomeMix(200, false).top, api.BIOMES[3].top);
  assert.equal(api.biomeMix(120, true).top, api.BIOMES[3].top);
  const deepStars = api.biomeMix(10, false);
  const solarStars = api.biomeMix(75, false);
  assert.equal(api.starTint(deepStars, false), api.BIOMES[0].star);
  assert.equal(api.starTint(solarStars, false), api.BIOMES[2].star);
  assert.equal(api.starTint(deepStars, true), api.mixHex(api.BIOMES[0].star, "#ffe7c4", 0.7));
  assert.notEqual(api.starTint(deepStars, false), api.starTint(solarStars, false));

  assert.equal(api.personalBestKey({ mode: "free", duration: 60 }), bestMod.bestKey("core-pilot", "free", 60));
  assert.equal(api.personalBestKey({ mode: "timed", duration: 60 }), "games.core-pilot.best.timed.60");
  assert.equal(api.personalBestKey({ mode: "timed", duration: 120 }), bestMod.bestKey("core-pilot", "timed", 120));

  api.snapshotPersonalBest(null);
  assert.equal(api.state().pbTarget, null);
  api.snapshotPersonalBest(0);
  assert.equal(api.state().pbTarget, null);
  api.snapshotPersonalBest(-40);
  assert.equal(api.state().pbTarget, null);
  assert.equal(api.state().pbBeaten, false);
  api.snapshotPersonalBest(1450);
  assert.equal(api.state().pbTarget, 1450);
  assert.equal(api.state().pbBeaten, false);
  assert.equal(api.state().bestCallout, 0);

  assert.equal(api.formatPbLabel(1450), "PB 1,450");
  assert.equal(api.formatPbLabel(75), "PB 75");
  assert.equal(api.formatPbLabel(1000), "PB 1,000");
  assert.equal(api.formatPbLabel(1000000), "PB 1,000,000");
  assert.equal(api.formatPbLabel(0), "");
  assert.equal(api.formatPbLabel(null), "");
  assert.equal(api.pacerProgress(0, 1450), 0);
  assert.equal(api.pacerProgress(-80, 1450), 0);
  assert.equal(api.pacerProgress(725, 1450), 0.5);
  assert.equal(api.pacerProgress(1450, 1450), 1);
  assert.equal(api.pacerProgress(1800, 1450), 1);
  assert.equal(api.pacerProgress(50, null), 0);
  assert.deepEqual(api.notePersonalBest(1450, 1450, false), { beaten: false, fresh: false });
  assert.deepEqual(api.notePersonalBest(1451, 1450, false), { beaten: true, fresh: true });
  assert.deepEqual(api.notePersonalBest(2000, 1450, true), { beaten: true, fresh: false });
  assert.deepEqual(api.notePersonalBest(20, null, false), { beaten: false, fresh: false });
  assert.deepEqual(api.notePersonalBest(20, 0, false), { beaten: false, fresh: false });
  assert.deepEqual(api.notePersonalBest(20, -10, false), { beaten: false, fresh: false });

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }
  const views = [
    { w: 390, h: 844, safe: 88 },
    { w: 402, h: 874, safe: 88 },
    { w: 852, h: 393, safe: 88 },
    { w: 852, h: 320, safe: 88 },
    { w: 480, h: 300, safe: 88 }
  ];
  for (const view of views) {
    for (const bannerOn of [false, true]) {
      for (const rushOn of [false, true]) {
        const box = api.pacerLayout(view, rushOn, bannerOn);
        const plate = { x: box.plateX, y: box.plateY, w: box.plateW, h: box.plateH };
        const banner = api.bannerBlock(view);
        const text = { x: banner.left, y: banner.top, w: banner.right - banner.left, h: banner.bottom - banner.top };
        const meter = { x: banner.meterX, y: banner.meterY, w: banner.meterW, h: banner.meterH };
        const callout = api.calloutLayout(view, box);
        assert.ok(box.label >= 16, "pacer label is readable");
        assert.ok(callout.h >= 16, "new-best callout is readable");
        assert.ok(plate.y >= view.safe, "pacer sits below the HUD safe area");
        assert.ok(plate.y + plate.h < view.h * 0.62, "pacer stays in the top play area");
        if (bannerOn) assert.equal(overlap(plate, text), false, "pacer overlaps the rush banner on " + view.w + "x" + view.h);
        if (rushOn) assert.equal(overlap(plate, meter), false, "pacer overlaps the rush meter on " + view.w + "x" + view.h);
        assert.equal(overlap(callout, plate), false, "callout overlaps the pacer");
        if (bannerOn) assert.equal(overlap(callout, text), false, "callout overlaps the rush banner");
        if (rushOn) assert.equal(overlap(callout, meter), false, "callout overlaps the rush meter");
        assert.ok(callout.y >= view.safe);
      }
    }
  }
});

test("marble maze gates, floors, portals, bumpers, and the daily board", async function () {
  const maze = await import(pathToFileURL(path.join(root, "games/shared/maze.js")).href);
  const tilt = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const tuning = await import(pathToFileURL(path.join(root, "games/shared/tuning.js")).href);
  const menu = await import(pathToFileURL(path.join(root, "games/shared/menu.js")).href);
  const html = read("games/marble-maze/index.html");
  const tune = tuning.tuningFor("marble-maze");
  const cap = 5 * tune.boost;
  const rad = maze.BALL_RADIUS;
  const dt = 1 / 60;

  assert.ok(maze.GATE_PERIOD >= 2.5 && maze.GATE_PERIOD <= 3);
  assert.ok(maze.GATE_WARN >= 0.35 && maze.GATE_WARN <= 0.6);
  let prev = null;
  let warnSamples = 0;
  for (let t = 0; t <= maze.GATE_PERIOD + 0.001; t += 0.05) {
    const state = maze.gateState(t, 0);
    if (state.warn) warnSamples += 1;
    if (prev && prev.passable && !state.passable) assert.equal(prev.warn, true, "warning sits on the toggle");
    prev = state;
  }
  assert.ok(warnSamples >= 6 && warnSamples <= 12, "warn window " + warnSamples);
  assert.equal(maze.gateState(0.2, 0).phase, "open");
  assert.equal(maze.gateState(1.5, 0).warn, true);
  assert.equal(maze.gateState(1.5, 0).passable, true);
  assert.equal(maze.gateState(2.2, 0).passable, false);
  assert.equal(maze.gateState(0, 2.2).passable, maze.gateState(2.2, 0).passable);
  assert.equal(maze.gateAperture(maze.gateState(0.2, 0)), 1);
  assert.equal(maze.gateAperture(maze.gateState(2.2, 0)), 0);

  function rows(text) {
    return text.trim().split("\n").map(function (line) { return line.trim().split(""); });
  }
  function free(grid, x, y, space) {
    const clearance = maze.marbleClearance(grid, x, y, space);
    assert.ok(clearance + 1e-6 >= rad, "clearance " + clearance + " at " + x + "," + y);
  }
  const hall = rows(`
    #####
    #...#
    #####
  `);
  let x = 1.5;
  let y = 1.5;
  let vx = 5;
  let vy = 0;
  const shut = { blocks: [[2, 1]] };
  for (let i = 0; i < 50; i++) {
    const step = maze.stepMarble(hall, x, y, vx, vy, dt, rad, shut);
    x = step.x;
    y = step.y;
    vx = step.vx;
    vy = step.vy;
    free(hall, x, y, shut);
  }
  assert.ok(x < 2, "closed gate let the marble through at " + x);
  for (let i = 0; i < 40; i++) {
    const step = maze.stepMarble(hall, x, y, 5, 0, dt, rad);
    x = step.x;
    y = step.y;
    free(hall, x, y);
  }
  assert.ok(x > 2.4, "open gate still blocked at " + x);

  function coast(kind, frames, stick, v0) {
    let speed = v0;
    for (let i = 0; i < frames; i++) {
      speed = tilt.rampSpeed(speed, stick, dt, cap, maze.floorTune(tune, kind));
      speed = maze.applyFloor(speed, 0, kind, "e", dt).vx;
    }
    return speed;
  }
  const ice = coast("ice", 25, 0, 8);
  const plain = coast("", 25, 0, 8);
  const sandCoast = coast("sand", 25, 0, 8);
  assert.ok(ice > 3, "ice did not glide, " + ice);
  assert.ok(plain < 0.5, "plain floor kept sliding, " + plain);
  assert.ok(ice > plain);
  assert.ok(sandCoast <= plain + 0.2);
  const sandRun = coast("sand", 120, 1, 0);
  const plainRun = coast("", 120, 1, 0);
  assert.ok(sandRun < plainRun - 3, "sand " + sandRun + " plain " + plainRun);
  const belt = maze.applyFloor(0, 2, "conveyor", "e", 0.8);
  assert.ok(belt.vx > 0.45 && belt.vx < maze.GATE_PERIOD, "conveyor tug " + belt.vx);
  assert.ok(Math.abs(belt.vy - 2) < 0.05, "conveyor changed the cross axis");

  const rooms = rows(`
    #######
    #..#..#
    #..#..#
    #######
  `);
  let sx = 1.6;
  let sy = 1.5;
  let svx = 6;
  let svy = 0;
  for (let i = 0; i < 30; i++) {
    const step = maze.stepMarble(rooms, sx, sy, svx, svy, dt, rad);
    sx = step.x;
    sy = step.y;
    svx = step.vx;
    svy = step.vy;
    free(rooms, sx, sy);
  }
  assert.ok(sx < 3, "shortcut opened while shut at " + sx);
  const plate = maze.switchTouched([{ c: 1, r: 1, x: 1.5, y: 1.5, id: "violet" }], 1.55, 1.5);
  assert.equal(plate.id, "violet");
  assert.equal(maze.switchTouched([{ c: 1, r: 1, x: 1.5, y: 1.5, id: "violet" }], 4.5, 1.5), null);
  const opened = { openings: [[3, 1]] };
  sx = 2.2;
  sy = 1.5;
  svx = 6;
  svy = 0;
  for (let i = 0; i < 40; i++) {
    const step = maze.stepMarble(rooms, sx, sy, svx, svy, dt, rad, opened);
    sx = step.x;
    sy = step.y;
    svx = step.vx;
    svy = step.vy;
    free(rooms, sx, sy, opened);
  }
  assert.ok(sx > 4, "open shortcut did not connect at " + sx);

  const yard = rows(`
    #######
    #.....#
    #.....#
    #######
  `);
  const portals = [
    { c: 1, r: 1, x: 1.5, y: 1.5, id: "cyan", color: "cyan" },
    { c: 5, r: 1, x: 5.5, y: 1.5, id: "cyan", color: "cyan" }
  ];
  const hop = maze.tryPortal(yard, portals, 1.5, 1.5, 0);
  assert.ok(hop, "portal did not fire");
  assert.ok(hop.cooldown > 0.4);
  assert.ok(Math.hypot(hop.x - 5.5, hop.y - 1.5) > maze.PORTAL_REACH, "exit still inside the portal");
  assert.equal(hop.clear, true);
  free(yard, hop.x, hop.y);
  assert.equal(maze.tryPortal(yard, portals, hop.x, hop.y, hop.cooldown), null);
  assert.equal(maze.tryPortal(yard, portals, 5.5, 1.5, 0.2), null);
  assert.equal(maze.tryPortal(yard, portals, hop.x, hop.y, 0), null);

  const pocket = rows(`
    #####
    #...#
    #...#
    #####
  `);
  const bumper = { x: 3.55, y: 1.5, radius: maze.BUMPER_RADIUS };
  const slammed = maze.stepMarble(pocket, 3.72, 1.5, 8, 0.4, 0.08, rad, { bumpers: [bumper] });
  assert.equal(slammed.bumped, true);
  free(pocket, slammed.x, slammed.y);
  assert.ok(slammed.x < 4 - rad + 1e-4, "bumper left the marble in the wall at " + slammed.x);
  const buried = maze.stepMarble(pocket, 3.86, 1.62, 7, 2, 0.05, rad, { bumpers: [{ x: 3.62, y: 1.5, radius: maze.BUMPER_RADIUS }] });
  free(pocket, buried.x, buried.y);

  assert.equal(maze.localDateKey(new Date(2026, 11, 13)), "2026-12-13");
  assert.equal(maze.localDateKey(new Date(2026, 0, 5)), "2026-01-05");
  const dayA = maze.dailySeed("2026-12-13");
  const dayB = maze.dailySeed("2026-12-14");
  assert.equal(dayA, maze.dailySeed("2026-12-13"));
  assert.notEqual(dayA, dayB);
  assert.equal(dayA, dayA >>> 0);
  const memory = new Map();
  const storage = {
    getItem: function (key) { return memory.has(key) ? memory.get(key) : null; },
    setItem: function (key, value) { memory.set(key, String(value)); }
  };
  const first = maze.recordDailyBest("2026-12-13", 20.2, 40, storage);
  assert.equal(first.improvedTime, true);
  assert.equal(first.improvedScore, true);
  assert.equal(first.key, "games.marble-maze.daily.2026-12-13");
  const faster = maze.recordDailyBest("2026-12-13", 15.25, 10, storage);
  assert.equal(faster.improvedTime, true);
  assert.equal(faster.improvedScore, false);
  assert.equal(faster.time, 15.25);
  assert.equal(faster.score, 40);
  const richer = maze.recordDailyBest("2026-12-13", 30, 90, storage);
  assert.equal(richer.improvedTime, false);
  assert.equal(richer.improvedScore, true);
  assert.equal(richer.time, 15.25);
  assert.equal(richer.score, 90);
  const kept = maze.readDailyBest("2026-12-13", storage);
  assert.equal(kept.time, 15.25);
  assert.equal(kept.score, 90);
  assert.equal(maze.recordDailyBest("2026-12-13", 15.25, 90, storage).improvedTime, false);

  assert.equal(menu.readGameSettings("marble-maze", storage).board, "random");
  menu.writeGameSettings("marble-maze", { board: "daily" }, storage);
  const picked = menu.readGameSettings("marble-maze", storage);
  assert.equal(picked.board, "daily");
  assert.ok(menu.settingsSummary(picked, menu.gameProfile("marble-maze")).indexOf("Daily") > 0);
  menu.writeGameSettings("marble-maze", { board: "nope" }, storage);
  assert.equal(menu.readGameSettings("marble-maze", storage).board, "random");

  assert.equal(maze.exitUnlocked(3), false);
  assert.equal(maze.collectGems(3, 0).remaining, 3);
  assert.equal(maze.collectGems(3, 0).unlocked, false);
  assert.equal(maze.exitUnlocked(0), true);
  assert.equal(maze.arriveAtExit(0).win, true);
  assert.ok(maze.RISK_SCORE >= 30);

  const early = maze.mechanicPlan(0, "random");
  assert.ok(early.ice >= 1);
  assert.equal(early.portal, 0);
  assert.equal(early.bumper, 0);
  const today = maze.mechanicPlan(4, "daily");
  assert.equal(today.ice, 1);
  assert.equal(today.sand, 1);
  assert.equal(today.conveyor, 1);
  assert.equal(today.slide, 1);
  assert.equal(today.blink, 1);
  assert.equal(today.switch, 1);
  assert.equal(today.portal, 1);
  assert.equal(today.bumper, 1);
  assert.equal(today.risk, 1);

  function hasKind(floors, kind) {
    return floors.some(function (tile) { return tile.kind === kind; });
  }
  for (let n = 1; n <= 10; n++) {
    const built = maze.buildMaze(n * 13 + 5, 0, "daily");
    assert.equal(maze.courseIsClearable(built.grid, built.features), true, "daily " + (n * 13 + 5));
    assert.equal(built.gems.length, 3, "gems");
    const riskId = built.features.risk ? built.features.risk.c + "," + built.features.risk.r : "";
    for (let i = 0; i < built.gems.length; i++) {
      assert.notEqual(built.gems[i][0] + "," + built.gems[i][1], riskId);
    }
    if (n * 13 + 5 === 44) continue;
    const features = built.features;
    assert.equal(hasKind(features.floors, "ice"), true);
    assert.equal(hasKind(features.floors, "sand"), true);
    assert.equal(hasKind(features.floors, "conveyor"), true);
    assert.equal(features.slides.length, 1);
    assert.equal(features.blinks.length, 1);
    assert.equal(features.switches.length, 1);
    assert.equal(features.gates.length, 1);
    assert.equal(features.portals.length, 2);
    assert.equal(features.bumpers.length, 1);
    assert.ok(features.risk);
    const again = maze.buildMaze(maze.dailySeed("2026-12-13"), 0, "daily");
    const twin = maze.buildMaze(maze.dailySeed("2026-12-13"), 0, "daily");
    assert.equal(JSON.stringify(again.grid), JSON.stringify(twin.grid));
    assert.equal(JSON.stringify(again.features), JSON.stringify(twin.features));
  }
  for (let level = 0; level <= 5; level++) {
    for (let n = 1; n <= 4; n++) {
      const built = maze.buildMaze(n * 19 + level, level, "random");
      assert.equal(maze.courseIsClearable(built.grid, built.features), true, "level " + level + " seed " + n);
      assert.equal(built.gems.length, 3);
      if (built.features.risk) {
        assert.equal(maze.exitUnlocked(0), true);
        assert.equal(maze.exitUnlocked(built.gems.length), false);
      }
    }
  }

  assert.ok(html.includes("dailySeed"));
  assert.ok(html.includes("recordDailyBest"));
  assert.ok(html.includes("gateState"));
  assert.ok(html.includes("tryPortal"));
  assert.ok(html.includes("blinkHazard"));
  assert.ok(html.includes("RISK_SCORE"));
  assert.ok(html.includes("floorTune"));
  assert.ok(html.includes('boardMode === "daily"'));
  assert.ok(read("games/shared/menu.js").includes('choices: [["random", "Random"], ["daily", "Daily"]]'));
});

test("shared hud shows score and best in one pill", function () {
  const shell = read("games/shared/shell.js");
  const css = read("games/shared/game.css");
  assert.ok(shell.includes('id="hudScore"'));
  assert.ok(shell.includes('id="score"'));
  assert.ok(shell.includes('id="best"'));
  assert.equal(shell.includes('<p class="hud-stat">Score <span id="score">0</span></p>'), false);
  assert.equal(shell.includes('<p class="hud-stat">Best <span id="best">None yet</span></p>'), false);
  assert.ok(shell.includes("cachedBest"));
  assert.ok(shell.includes("function paintHud("));
  assert.ok(shell.includes('id="hudPb"'));
  assert.ok(shell.includes('id="hudPbFill"'));
  assert.ok(shell.includes("hudPb !== pct"));
  assert.ok(shell.includes("New Best"));
  assert.ok(css.includes(".hud-now"));
  assert.ok(css.includes(".hud-best"));
  assert.ok(css.includes(".hud-pb"));
  assert.ok(css.includes(".hud-stat.is-best"));
  assert.ok(css.includes("#score.score-pop"));
  assert.equal(read("games/core-pilot/index.html").includes("drawPacer(ctx, view)"), false);
  assert.equal(read("games/marble-maze/index.html").includes("drawPacer"), false);
});

test("core pilot theme picker lives on the play screen", function () {
  const shell = read("games/shared/shell.js");
  const game = read("games/core-pilot/index.html");
  const css = read("games/shared/game.css");
  assert.ok(shell.includes('id="themePick"'));
  assert.ok(shell.includes('id="themeSelect"'));
  assert.ok(shell.includes('new Option("Random", "random")'));
  assert.ok(shell.includes('"Cyberpunk Neon"'));
  assert.ok(shell.includes('"Midnight Express"'));
  assert.ok(shell.includes("applyRoundTheme(themePick)"));
  assert.ok(shell.includes('id="randomAgainBtn"'));
  assert.ok(shell.includes('startRound("random")'));
  assert.ok(shell.includes("lastPlayTheme"));
  assert.equal(shell.includes("hudThemeBtn"), false);
  assert.equal(css.includes("#hudThemeBtn"), false);
  assert.ok(css.includes("#themeSelect"));
  assert.ok(shell.includes("games.core-pilot.theme"));
  assert.ok(shell.includes('themePick.hidden = false'));
  assert.ok(game.includes("games.core-pilot.theme"));
  assert.ok(game.includes('from "./themes.js"'));
  const themes = read("games/core-pilot/themes.js");
  assert.ok(themes.includes('["space", "Space"]'));
  assert.ok(themes.includes('["express", "Midnight Express"]'));
  assert.equal((themes.match(/\["[a-z]+", "/g) || []).length, 30);
  assert.ok(themes.includes("drawThemeWorld"));
  assert.ok(themes.includes("drawThemeCraft"));
  assert.ok(game.includes("drawDoubloon"));
  assert.ok(game.includes("drawLantern"));
  assert.ok(game.includes("function rockPath("));
  assert.ok(game.includes("#ffb060"));
  assert.ok(themes.includes("function spikedMine("));
  assert.ok(themes.includes("function dinoBody("));
  assert.ok(themes.includes("function drone("));
  assert.ok(game.includes("drawOcean"));
  assert.ok(game.includes("preview: function"));
  assert.ok(shell.includes("randomPreview"));
  assert.equal(game.includes("<button"), false);
  assert.equal(game.includes("const ORB_POINTS = 50"), true);
  assert.ok(game.includes("420 * tune.boost"));
});

test("countdown zero waits for the first orientation sample", async function () {
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const listeners = {};
  const clock = { t: 0 };
  const win = {
    screen: { orientation: { angle: 0, addEventListener() {} } },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    DeviceOrientationEvent: function DeviceOrientationEvent() {},
  };
  const tilt = tiltMod.createTilt({ storage: memoryStorage(), win, now: () => clock.t });
  tilt.start();
  tilt.recenter();
  clock.t += 16;
  const before = tilt.read();
  assert.ok(Math.abs(before.x) < 0.02 && Math.abs(before.y) < 0.02);
  listeners.deviceorientation.forEach((fn) => fn({ beta: 8, gamma: 6 }));
  clock.t += 16;
  const zeroed = tilt.read();
  assert.ok(Math.abs(zeroed.x) < 0.08 && Math.abs(zeroed.y) < 0.08, JSON.stringify(zeroed));
  const shell = read("games/shared/shell.js");
  assert.ok(shell.includes("tilt.recenter()"));
  assert.ok(shell.includes('bindSheet(document.getElementById("recenterBtn"), function () { tilt.recenter(); })'));
});

test("plank history tracks a daily streak and rolling weekly time", async function () {
  const streak = await import(pathToFileURL(path.join(root, "games/shared/streak.js")).href);
  const storage = memoryStorage();
  const day = (iso) => new Date(iso + "T12:00:00");
  streak.recordPlank(45, storage, day("2026-12-17"));
  streak.recordPlank(70, storage, day("2026-12-18"));
  streak.recordPlank(20, storage, day("2026-12-19"));
  const today = streak.plankSummary(storage, day("2026-12-19"));
  assert.equal(today.streak, 3);
  assert.equal(today.streakLabel, "3-day streak");
  assert.equal(today.week, 135);
  assert.equal(today.weekLabel, "2m 15s this week");
  streak.recordPlank(0.4, storage, day("2026-12-19"));
  assert.equal(streak.plankSummary(storage, day("2026-12-19")).week, 135);
  const gap = streak.plankSummary(storage, day("2026-12-21"));
  assert.equal(gap.streak, 0);
  assert.equal(streak.formatWeek(45), "45s this week");
  assert.equal(streak.formatWeek(360), "6m this week");
  assert.equal(streak.formatStreak(1), "1-day streak");
  const shell = read("games/shared/shell.js");
  assert.ok(shell.includes('from "./streak.js"'));
  assert.ok(shell.includes("recordPlank"));
  assert.ok(shell.includes('id="plankStreakStat"'));
  assert.ok(shell.includes('id="weekTimeStat"'));
  assert.ok(shell.includes("audio.finale"));
});

test("core pilot themes each have a compact music score", async function () {
  const audioMod = await import(pathToFileURL(path.join(root, "games/shared/audio.js")).href);
  const themes = await import(pathToFileURL(path.join(root, "games/core-pilot/themes.js")).href);
  const ids = themes.PILOT_THEMES.map(function (row) { return row[0]; });
  assert.equal(ids.length, 30);
  const seen = new Set();
  for (const id of ids) {
    const score = audioMod.THEME_SCORES[id];
    assert.ok(score, id);
    assert.equal(score.length, 6, id);
    seen.add(score.join(","));
  }
  assert.equal(seen.size, 30, "every theme score is unique");
  assert.ok(audioMod.SOUNDS.mark15 && audioMod.SOUNDS.mark120 && audioMod.SOUNDS.finale);
  assert.ok(audioMod.SOUNDS.shatter && audioMod.SOUNDS.clash && audioMod.SOUNDS.fanfare);
  const game = read("games/core-pilot/index.html");
  assert.ok(game.includes("function spawnTrail("));
  assert.ok(game.includes("count = 5 +"));
  assert.ok(game.includes("trailClear"));
  assert.ok(game.includes("hazardNear"));
  assert.ok(game.includes("const TRAIL_SPEED = 146"));
  assert.ok(game.includes("function trailStreamPoints("));
  assert.ok(game.includes("function stepTrailStream("));
});

test("oblique trail chains reward in-order collects and never block a grab", function () {
  const game = read("games/core-pilot/index.html");
  assert.ok(game.includes("function trailStep("));
  assert.ok(game.includes("CHAIN! +"));
  assert.ok(game.includes("drawTrailTarget"));
  assert.ok(game.includes("noteTrailCollect"));
  assert.ok(game.includes("function trailLinkOk("));
  assert.ok(game.includes("function orbGrabReach("));
  assert.ok(game.includes("if (orb.trail) continue"));
  assert.equal(game.includes("makeOrb(pts[i].x, pts[i].y, false, 8.2)"), false);
  assert.equal(game.includes("orb.y + (orb.y < (world.h || 400) * 0.5 ? 26 : -26)"), false);

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }

  const trailStep = new Function(fnBody(game, "trailStep") + "\nreturn trailStep;")();
  const chain = { next: 0, count: 3, live: true };
  assert.deepEqual(trailStep(chain, 0), { next: 1, complete: false, broken: false, advanced: true });
  chain.next = 1;
  assert.deepEqual(trailStep(chain, 2), { next: 1, complete: false, broken: true, advanced: false });
  chain.next = 2;
  assert.deepEqual(trailStep(chain, 2), { next: 3, complete: true, broken: false, advanced: true });
  assert.equal(game.includes("view.add(pts, orb.x, orb.y, color)"), true);

  const trailLinkOk = new Function(
    fnBody(game, "trailLinkGap") + "\n" +
    fnBody(game, "trailLinkOk") + "\n" +
    "return trailLinkOk;"
  )();
  assert.equal(trailLinkOk({ x: 10, y: 10, order: 0 }, { x: 40, y: 18, order: 1 }, 96), true);
  assert.equal(trailLinkOk({ x: 10, y: 10, order: 0 }, { x: 40, y: 18, order: 2 }, 96), false, "skip a collected gap");
  assert.equal(trailLinkOk({ x: 10, y: 10, order: 1 }, { x: 220, y: 180, order: 2 }, 96), false, "break a magnet-stretched link");

  const stream = new Function(
    "const ship = { size: 28 };\n" +
    fnBody(game, "trailStreamPoints") + "\n" +
    "return trailStreamPoints;"
  )();
  const pts = stream({ w: 390, h: 844 }, 6, false, true, 82);
  assert.equal(pts.length, 6);
  assert.ok(pts[0].y < 0 && pts[5].y < pts[0].y, "order 0 is the lowest leading orb above the top edge");
  for (let i = 1; i < pts.length; i++) {
    const gap = pts[i - 1].y - pts[i].y;
    assert.ok(gap >= 70 && gap <= 95, "vertical spacing stays in the 70-95px band");
  }
  assert.ok(game.includes("if (!orb.trail)"));
  assert.ok(game.includes("orb.y > view.h + 40"));
});

test("orb strings warn ahead of time and mark where they will enter", function () {
  const game = read("games/core-pilot/index.html");
  assert.ok(game.includes("const TRAIL_WARN = 2.4"));
  assert.ok(game.includes("function planTrail("));
  assert.ok(game.includes("function stepTrailWarn("));
  assert.ok(game.includes("function drawTrailWarn("));
  assert.ok(game.includes("view.play(\"beep\")"));
  assert.ok(game.includes("drawTrailWarn(ctx, view)"));
  assert.ok(game.includes("trailTimer = planTrail(view)"));
  assert.equal(game.includes("trailTimer = spawnTrail(view) ?"), false);
  assert.ok(game.includes("CHAIN! +"));
  assert.ok(game.includes("const TRAIL_SPEED = 146"));

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }

  const stream = new Function(
    "const ship = { size: 28 };\n" +
    fnBody(game, "trailStreamPoints") + "\n" +
    "return trailStreamPoints;"
  )();
  const pts = stream({ w: 390, h: 844 }, 6, false, true, 82);
  const trailWarnLane = new Function(fnBody(game, "trailWarnLane") + "\nreturn trailWarnLane;")();
  const lane = trailWarnLane({ pts: pts, x: pts[0].x });
  assert.equal(lane.x, pts[0].x, "warning sits on the first orb's entry x");
  assert.ok(lane.minX <= lane.x && lane.maxX >= lane.x);
  for (let i = 0; i < pts.length; i++) {
    assert.ok(pts[i].x >= lane.minX && pts[i].x <= lane.maxX);
  }

  const stepTrailWarn = new Function(
    "let trailWarn = { pts: [{ x: 80, y: -36 }], x: 80, life: 2.4, max: 2.4, heard: false };\n" +
    "let spawned = 0;\n" +
    "function spawnTrail(view, planned) { spawned += 1; return !!(planned && planned.x === 80); }\n" +
    fnBody(game, "stepTrailWarn") + "\n" +
    "return function (dt, view) { return { done: stepTrailWarn(dt, view), warn: trailWarn, spawned: spawned }; };"
  )();
  const heard = [];
  const view = { play: function (name) { heard.push(name); } };
  const mid = stepTrailWarn(1.1, view);
  assert.equal(mid.done, false);
  assert.ok(mid.warn && mid.warn.life > 1.2);
  assert.deepEqual(heard, ["beep"]);
  const later = stepTrailWarn(1.4, view);
  assert.equal(later.done, true);
  assert.equal(later.warn, null);
  assert.equal(later.spawned, 1);
  assert.deepEqual(heard, ["beep"]);
});

test("discarding a run and resetting stats restore saved bests and plank history", async function () {
  const bestMod = await import(pathToFileURL(path.join(root, "games/shared/best.js")).href);
  const streak = await import(pathToFileURL(path.join(root, "games/shared/streak.js")).href);
  const storage = memoryStorage();
  const day = (iso) => new Date(iso + "T12:00:00");
  bestMod.recordScore("core-pilot", "free", 60, 40, storage);
  streak.recordPlank(30, storage, day("2026-12-18"));
  const snapBest = bestMod.readBest("games.core-pilot.best.free", storage);
  const snapPlank = streak.snapshotPlank(storage);
  bestMod.recordScore("core-pilot", "free", 60, 90, storage);
  streak.recordPlank(25, storage, day("2026-12-19"));
  assert.equal(bestMod.readBest("games.core-pilot.best.free", storage), 90);
  bestMod.restoreBest("games.core-pilot.best.free", snapBest, storage);
  streak.restorePlank(snapPlank, storage);
  assert.equal(bestMod.readBest("games.core-pilot.best.free", storage), 40);
  assert.equal(streak.plankSummary(storage, day("2026-12-19")).week, 30);
  bestMod.recordScore("marble-maze", "free", 60, 12, storage);
  bestMod.clearGameBests("core-pilot", storage);
  streak.clearPlank(storage);
  assert.equal(bestMod.readBest("games.core-pilot.best.free", storage), null);
  assert.equal(bestMod.readBest("games.marble-maze.best.free", storage), 12);
  assert.equal(streak.plankSummary(storage, day("2026-12-19")).week, 0);
  const shell = read("games/shared/shell.js");
  assert.ok(shell.includes('id="discardRunBtn"'));
  assert.ok(shell.includes('id="resetStatsBtn"'));
  assert.ok(shell.includes("Tap again to reset"));
  assert.ok(shell.includes("Run discarded"));
  assert.ok(shell.includes("snapshotPlank"));
  assert.ok(shell.includes("restoreBest"));
});

test("turret blaster aim, bolt hits, pickup expiry, and exit grace", async function () {
  const game = read("games/core-pilot/index.html");
  const audioMod = await import(pathToFileURL(path.join(root, "games/shared/audio.js")).href);

  assert.ok(game.includes("const TURRET_S = 10"));
  assert.ok(game.includes("const TURRET_GRACE_S = 1.5"));
  assert.ok(game.includes("const PICKUP_LIFE = 9"));
  assert.ok(game.includes("TURRET MODE · 10s!"));
  assert.ok(game.includes('view.play("pew")'));
  assert.ok(game.includes('view.play("pop")'));
  assert.ok(game.includes("life: PICKUP_LIFE"));
  assert.ok(game.includes("pickup.life = pickupLifeLeft(pickup.life, dt)"));
  assert.ok(game.includes('if (pickup.kind === "turret" && turret > 0) continue'));
  assert.ok(game.includes("function drawTurretBadge("));
  assert.ok(game.includes("function drawTurretRing("));
  assert.ok(audioMod.SOUNDS.pew && audioMod.SOUNDS.pew[0].vol <= 0.05);
  assert.ok(audioMod.SOUNDS.pop && audioMod.SOUNDS.pop.length > 0);

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }

  function constDecl(source, name) {
    const marker = "const " + name + " = ";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    return source.slice(start, source.indexOf(";", start) + 1);
  }

  const api = new Function(
    constDecl(game, "TURRET_S") + "\n" +
    constDecl(game, "TURRET_GRACE_S") + "\n" +
    constDecl(game, "TURRET_FORWARD") + "\n" +
    constDecl(game, "TURRET_ARC") + "\n" +
    constDecl(game, "TURRET_AIM_GAIN") + "\n" +
    constDecl(game, "TURRET_WHEEL_DEG") + "\n" +
    constDecl(game, "TURRET_WHEEL_DEAD") + "\n" +
    constDecl(game, "TURRET_AIM_FOLLOW") + "\n" +
    constDecl(game, "TURRET_POINTS") + "\n" +
    constDecl(game, "PICKUP_LIFE") + "\n" +
    fnBody(game, "nextPickupKind") + "\n" +
    fnBody(game, "pickupLifeLeft") + "\n" +
    fnBody(game, "wrapAngle") + "\n" +
    fnBody(game, "clampTurretAim") + "\n" +
    fnBody(game, "aimFromStick") + "\n" +
    fnBody(game, "aimFromWheel") + "\n" +
    fnBody(game, "turretSteer") + "\n" +
    fnBody(game, "followTurretAim") + "\n" +
    fnBody(game, "boltHazardHit") + "\n" +
    fnBody(game, "turretBlastPoints") + "\n" +
    fnBody(game, "turretGraceLeft") + "\n" +
    "return {\n" +
    "  nextPickupKind: nextPickupKind,\n" +
    "  pickupLifeLeft: pickupLifeLeft,\n" +
    "  wrapAngle: wrapAngle,\n" +
    "  clampTurretAim: clampTurretAim,\n" +
    "  aimFromStick: aimFromStick,\n" +
    "  aimFromWheel: aimFromWheel,\n" +
    "  turretSteer: turretSteer,\n" +
    "  followTurretAim: followTurretAim,\n" +
    "  TURRET_FORWARD: TURRET_FORWARD,\n" +
    "  TURRET_ARC: TURRET_ARC,\n" +
    "  TURRET_AIM_GAIN: TURRET_AIM_GAIN,\n" +
    "  TURRET_WHEEL_DEG: TURRET_WHEEL_DEG,\n" +
    "  boltHazardHit: boltHazardHit,\n" +
    "  turretBlastPoints: turretBlastPoints,\n" +
    "  turretGraceLeft: turretGraceLeft,\n" +
    "  TURRET_S: TURRET_S,\n" +
    "  TURRET_GRACE_S: TURRET_GRACE_S,\n" +
    "  PICKUP_LIFE: PICKUP_LIFE\n" +
    "};"
  )();

  assert.equal(api.nextPickupKind(0, false, 0, false), "shield");
  assert.equal(api.nextPickupKind(1, false, 0, false), "magnet");
  assert.equal(api.nextPickupKind(2, false, 0, false), "turret");
  assert.equal(api.nextPickupKind(2, false, 0, true), "shield", "turret pickup stays away while turret mode is live");
  assert.equal(api.nextPickupKind(0, true, 0, false), "magnet");
  assert.notEqual(api.nextPickupKind(2, false, 0, true), "turret");

  let life = api.PICKUP_LIFE;
  for (let i = 0; i < 90; i++) life = api.pickupLifeLeft(life, 0.1);
  assert.ok(life < 1e-9, "an uncollected turret pickup expires on the same 9s clock");
  assert.equal(api.pickupLifeLeft(life, 0.1), 0);
  assert.equal(api.pickupLifeLeft(1.6, 0.2) > 0, true);
  assert.equal(api.pickupLifeLeft(0.1, 0.2), 0);

  const startAim = api.TURRET_FORWARD;
  assert.equal(api.aimFromStick(0), startAim, "a centered stick aims forward");
  assert.equal(api.aimFromStick(1), 0, "full right tilt stops at the right sideways limit");
  assert.equal(api.aimFromStick(-1), -Math.PI, "full left tilt stops at the left sideways limit");
  const modest = api.aimFromStick(0.25);
  assert.ok(modest - startAim > Math.PI / 4, "a modest right tilt swings the aim well across the forward arc");
  assert.ok(api.aimFromStick(-0.25) < startAim - Math.PI / 4, "a modest left tilt swings the other way");
  assert.equal(api.aimFromWheel(0), startAim, "a centered wheel aims forward");
  assert.equal(api.aimFromWheel(api.TURRET_WHEEL_DEG * Math.PI / 180), 0, "a comfortable clockwise turn reaches the right limit");
  assert.equal(api.aimFromWheel(-api.TURRET_WHEEL_DEG * Math.PI / 180), -Math.PI, "a comfortable counterclockwise turn reaches the left limit");
  const wheelModest = api.aimFromWheel(14 * Math.PI / 180);
  assert.ok(wheelModest - startAim > Math.PI / 5, "a modest clockwise twist swings aim well right of forward");
  assert.ok(api.aimFromWheel(-14 * Math.PI / 180) < startAim - Math.PI / 5, "a modest counterclockwise twist swings aim left");
  assert.equal(api.turretSteer({ manual: false, motion: true, wheelLive: true, wheel: 14 * Math.PI / 180, stick: { x: -1 } }), wheelModest);
  assert.equal(api.turretSteer({ manual: true, motion: true, wheelLive: true, wheel: 14 * Math.PI / 180, stick: { x: 0 } }), startAim);
  assert.equal(api.turretSteer({ manual: false, motion: false, wheelLive: true, wheel: 14 * Math.PI / 180, stick: { x: 0 } }), startAim);
  assert.equal(api.turretSteer({ manual: false, motion: true, wheelLive: false, wheel: 14 * Math.PI / 180, stick: { x: 0 } }), startAim);
  const backward = api.clampTurretAim(Math.PI / 2);
  assert.ok(backward === 0 || Math.abs(backward + Math.PI) < 1e-9, "a backward aim clamps to a sideways limit");
  assert.ok(Math.abs(api.clampTurretAim(Math.PI) + Math.PI) < 1e-9 || api.clampTurretAim(Math.PI) === 0);
  const eased = api.followTurretAim(startAim, api.aimFromWheel(api.TURRET_WHEEL_DEG * Math.PI / 180), 0.05);
  assert.ok(eased > startAim && eased < 0, "aim eases toward the limit without jumping past it");
  assert.ok(fnBody(game, "stepTurret").includes("followTurretAim"));
  assert.ok(fnBody(game, "stepTurret").includes("turretSteer"));
  assert.ok(fnBody(game, "beginTurret").includes("calibrateWheel"));
  assert.ok(fnBody(game, "spawnTurretHazard").includes("edge === 2") === false);
  assert.ok(game.includes("bringHazardsForward"));

  const bolt = { x: 40, y: 40, r: 5 };
  assert.equal(api.boltHazardHit(bolt, { x: 44, y: 42, size: 18 }), true);
  assert.equal(api.boltHazardHit(bolt, { x: 120, y: 120, size: 18 }), false);
  assert.equal(api.boltHazardHit(null, { x: 40, y: 40, size: 18 }), false);

  assert.equal(api.turretBlastPoints(0), 25);
  assert.equal(api.turretBlastPoints(1), 30);
  assert.equal(api.turretBlastPoints(8), 45);

  assert.equal(api.TURRET_S, 10);
  assert.equal(api.TURRET_GRACE_S, 1.5);
  assert.equal(api.turretGraceLeft(1.5, 0.4), 1.1);
  assert.equal(api.turretGraceLeft(0.2, 0.4), 0);
  assert.ok(fnBody(game, "endTurret").includes("TURRET_GRACE_S"));
  assert.ok(fnBody(game, "endTurret").includes("pushHazardsFromShip"));
  assert.ok(fnBody(game, "endTurret").includes("invuln = Math.max(invuln, TURRET_GRACE_S)"));
  assert.ok(fnBody(game, "beginTurret").includes("TURRET_S"));
  assert.ok(fnBody(game, "stepTurret").includes("turretSteer"));
  assert.ok(game.includes("invuln = Math.max(invuln, turretGrace)"));
});

test("turret aim follows steering-wheel rotation in the screen plane", async function () {
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const game = read("games/core-pilot/index.html");

  function fnBody(source, name) {
    const marker = "function " + name + "(";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    const brace = source.indexOf("{", start);
    let depth = 0;
    for (let i = brace; i < source.length; i++) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) return source.slice(start, i + 1);
      }
    }
    assert.fail("no end for " + name);
  }
  function constDecl(source, name) {
    const marker = "const " + name + " = ";
    const start = source.indexOf(marker);
    assert.ok(start !== -1, marker);
    return source.slice(start, source.indexOf(";", start) + 1);
  }

  const aimFromWheel = new Function(
    constDecl(game, "TURRET_FORWARD") + "\n" +
    constDecl(game, "TURRET_ARC") + "\n" +
    constDecl(game, "TURRET_WHEEL_DEG") + "\n" +
    constDecl(game, "TURRET_WHEEL_DEAD") + "\n" +
    fnBody(game, "clampTurretAim") + "\n" +
    fnBody(game, "aimFromWheel") + "\n" +
    "return aimFromWheel;"
  )();

  function mul(A, B) {
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) C[i][j] = A[i][0] * B[0][j] + A[i][1] * B[1][j] + A[i][2] * B[2][j];
    }
    return C;
  }
  function Rz(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
  }
  function Rx(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [[1, 0, 0], [0, c, -s], [0, s, c]];
  }
  function Ry(a) {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
  }
  function rotation(alpha, beta, gamma) {
    const d2r = Math.PI / 180;
    return mul(mul(Rz(alpha * d2r), Rx(beta * d2r)), Ry(gamma * d2r));
  }
  function extract(R) {
    const sb = Math.max(-1, Math.min(1, R[2][1]));
    const beta = Math.asin(sb);
    const cb = Math.cos(beta);
    let alpha;
    let gamma;
    if (Math.abs(cb) > 1e-6) {
      alpha = Math.atan2(-R[0][1], R[1][1]);
      gamma = Math.atan2(-R[2][0], R[2][2]);
    } else {
      alpha = Math.atan2(R[1][0], R[0][0]);
      gamma = 0;
    }
    const r2d = 180 / Math.PI;
    return { alpha: alpha * r2d, beta: beta * r2d, gamma: gamma * r2d };
  }
  function twistPose(pose, clockwiseDeg) {
    return extract(mul(rotation(pose.alpha, pose.beta, pose.gamma), Rz(-clockwiseDeg * Math.PI / 180)));
  }

  const holds = [
    ["flat plank", { alpha: 18, beta: 1, gamma: -2 }],
    ["30° handheld", { alpha: -12, beta: 30, gamma: 4 }],
    ["45° handheld", { alpha: 25, beta: 45, gamma: -5 }],
    ["60° handheld", { alpha: 7, beta: 60, gamma: 3 }]
  ];

  for (const [name, pose] of holds) {
    const rightPose = twistPose(pose, 16);
    const leftPose = twistPose(pose, -16);
    const right = tiltMod.screenTwist(pose, rightPose);
    const left = tiltMod.screenTwist(pose, leftPose);
    assert.ok(Math.abs(right - 16) < 0.05, name + " clockwise twist " + right);
    assert.ok(Math.abs(left + 16) < 0.05, name + " counterclockwise twist " + left);
    const rightAim = aimFromWheel(right * Math.PI / 180);
    const leftAim = aimFromWheel(left * Math.PI / 180);
    assert.ok(rightAim > -Math.PI / 2 + Math.PI / 5, name + " clockwise twist aims right");
    assert.ok(leftAim < -Math.PI / 2 - Math.PI / 5, name + " counterclockwise twist aims left");
    assert.ok(rightAim <= 0 && leftAim >= -Math.PI, name + " aim stays in the forward arc");
    const leaned = { alpha: pose.alpha, beta: pose.beta, gamma: pose.gamma + 12 };
    assert.ok(Math.abs(tiltMod.screenTwist(pose, leaned)) < 0.05, name + " side tilt is not a steering-wheel turn");
  }

  const handheld = holds[2][1];
  const gravityRight = tiltMod.gravityTwist(handheld, twistPose(handheld, 16));
  assert.ok(Math.abs(gravityRight - 16) < 0.05, "tilted gravity fallback still reads a steering-wheel turn");
  assert.equal(tiltMod.gravityTwist(holds[0][1], twistPose(holds[0][1], 16)), null, "a flat phone needs alpha for in-plane spin");
  assert.equal(tiltMod.layoutTwist(14, 180), -14);
  assert.equal(tiltMod.layoutTwist(14, 0), 14);

  const hard = aimFromWheel(80 * Math.PI / 180);
  assert.equal(hard, 0, "a hard clockwise twist clamps at sideways and never faces backward");
  assert.equal(aimFromWheel(-80 * Math.PI / 180), -Math.PI, "a hard counterclockwise twist clamps at the left limit");

  const listeners = {};
  const clock = { t: 1000 };
  const win = {
    screen: { orientation: { angle: 0, addEventListener() {} } },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    DeviceOrientationEvent: function DeviceOrientationEvent() {}
  };
  const tilt = tiltMod.createTilt({ storage: { getItem() { return null; }, setItem() {}, removeItem() {} }, win, now: () => clock.t });
  tilt.start();
  const start = { alpha: 10, beta: 48, gamma: -3 };
  listeners.deviceorientation.forEach((fn) => fn(start));
  tilt.calibrateWheel();
  clock.t += 40;
  assert.equal(tilt.wheelLive(), true);
  assert.ok(Math.abs(tilt.wheel()) < 0.02, "turret calibration treats the current hold as straight ahead");
  const turned = twistPose(start, 18);
  listeners.deviceorientation.forEach((fn) => fn(turned));
  let wheel = 0;
  for (let i = 0; i < 40; i++) {
    clock.t += 40;
    wheel = tilt.wheel();
  }
  assert.ok(wheel > 12 * Math.PI / 180, "live wheel reading follows an 18° clockwise hold, got " + wheel);
  const flight = tilt.read();
  assert.equal(typeof flight.x, "number");
  listeners.keydown = listeners.keydown || [];
  tilt.attachKeyboard();
  listeners.keydown.forEach((fn) => fn({ key: "ArrowRight" }));
  assert.equal(tilt.manual(), true);
  assert.equal(tilt.read().x, 1);
});


test("screen wake lock acquires during a run and releases on pause or exit", async function () {
  const shell = await import(pathToFileURL(path.join(root, "games/shared/shell.js")).href);
  assert.equal(shell.wakeLockSupported(null), false);
  assert.equal(shell.wakeLockSupported({}), false);
  assert.equal(shell.wakeLockSupported({ wakeLock: {} }), false);

  let requests = 0;
  let releases = 0;
  const fakeNav = {
    wakeLock: {
      request: async function (kind) {
        requests += 1;
        assert.equal(kind, "screen");
        return {
          release: async function () { releases += 1; },
          addEventListener: function () {}
        };
      }
    }
  };
  assert.equal(shell.wakeLockSupported(fakeNav), true);
  const wake = shell.createWakeLock({ navigator: fakeNav });
  assert.equal(await wake.acquire(), true);
  assert.equal(wake.held(), true);
  assert.equal(requests, 1);
  assert.equal(await wake.acquire(), true);
  assert.equal(requests, 1, "a held lock is not requested twice");
  assert.equal(await wake.release(), true);
  assert.equal(wake.held(), false);
  assert.equal(releases, 1);

  const denied = shell.createWakeLock({
    navigator: { wakeLock: { request: async function () { throw new Error("denied"); } } }
  });
  assert.equal(await denied.acquire(), false);
  assert.equal(denied.held(), false);

  const missing = shell.createWakeLock({ navigator: {} });
  assert.equal(await missing.acquire(), false);
  assert.equal(await missing.release(), false);

  const source = read("games/shared/shell.js");
  assert.ok(source.includes("holdScreen()"));
  assert.ok(source.includes("freeScreen()"));
  assert.ok(source.includes('wakeLock.request("screen")'));
  assert.ok(source.includes('document.addEventListener("visibilitychange"'));
  assert.ok(source.includes("countingDown()) holdScreen()"));
});

test("workouts page is a guided bodyweight player", async function () {
  const html = read("workouts/index.html");
  const app = read("workouts/app.js");
  const figure = read("workouts/figure.js");
  assert.ok(html.includes('href="/workouts/app.css"'));
  assert.ok(html.includes('src="/workouts/app.js"'));
  assert.ok(html.includes('data-orient="portrait"'));
  assert.ok(html.includes('data-orient="landscape"'));
  assert.ok(html.includes("Quiet / Low-Impact"));
  assert.ok(html.includes("Copy WHOOP Log"));
  assert.ok(html.includes("Discard Run"));
  assert.ok(html.includes("Reset Stats"));
  assert.ok(app.includes("workouts.settings"));
  assert.ok(app.includes("wakeLock.request"));
  assert.ok(app.includes("speechSynthesis"));
  assert.ok(figure.includes("sampleClip"));
  assert.ok(figure.includes('"push-up"'));
  assert.ok(figure.includes("drawScene"));
  assert.ok(html.includes('id="musclePill"'));
  assert.ok(html.includes('id="muteBtn"'));
  assert.ok(read("workouts/app.css").includes("100dvh"));
  assert.equal(html.includes("fonts.googleapis.com"), false);

  const { EXERCISES } = await import(pathToFileURL(path.join(root, "workouts/exercises.js")).href);
  const { CLIPS } = await import(pathToFileURL(path.join(root, "workouts/figure.js")).href);
  const generator = await import(pathToFileURL(path.join(root, "workouts/generator.js")).href);
  assert.ok(EXERCISES.length >= 40);
  for (const exercise of EXERCISES) {
    assert.ok(CLIPS[exercise.anim], exercise.id + " missing clip " + exercise.anim);
  }

  const workout = generator.generateWorkout({
    duration: 15,
    focus: "full",
    difficulty: "intermediate",
    quiet: true,
    seed: 42
  });
  assert.equal(workout.exercises[0].phase, "warmup");
  assert.equal(workout.exercises[workout.exercises.length - 1].phase, "cooldown");
  assert.ok(workout.exercises.some((item) => item.phase === "main"));
  assert.equal(generator.consecutiveGroupClash(workout), false);
  for (const slot of workout.exercises) {
    const info = EXERCISES.find((item) => item.id === slot.id);
    assert.ok(info, slot.id);
    assert.equal(info.quiet, true, slot.id + " should be quiet");
  }

  const swapped = generator.swapExercise(workout, 2, { nonce: 9 });
  assert.equal(swapped.exercises.length, workout.exercises.length);
  assert.notEqual(swapped.exercises[2].id, workout.exercises[2].id);
});

test("color runner and math gate runner use the shared highway", async function () {
  const road = await import(pathToFileURL(path.join(root, "games/shared/road.js")).href);
  assert.equal(road.nearestLane(-0.6), 0);
  assert.equal(road.nearestLane(0), 1);
  assert.equal(road.nearestLane(0.6), 2);
  assert.ok(road.COLOR_THEME.skyTop);
  assert.ok(road.BRIDGE_THEME.roadDark);
  const color = read("games/color-runner/index.html");
  const math = read("games/math-gate/index.html");
  assert.ok(color.includes('from "/games/shared/road.js"'));
  assert.ok(math.includes('from "/games/shared/road.js"'));
  assert.ok(color.includes("Smash the matching orb"));
  assert.ok(math.includes("math gates"));
  assert.ok(color.includes("this.invuln"));
  assert.ok(math.includes("this.refill"));
  assert.ok(color.includes('view.audio.drive(dt, "color-runner"'));
  assert.ok(math.includes('view.audio.drive(dt, "math-gate"'));
  assert.ok(color.includes("STREAK"));
  assert.ok(math.includes("drawBoss"));
  assert.ok(math.includes("resolveContact"));
  assert.ok(math.includes("SHOT_SPEED"));
  assert.ok(math.includes("CONTACT"));
  assert.ok(math.includes("drawDeck"));
  assert.ok(math.includes("SQUAD!"));
  assert.ok(math.includes("MARINES"));
  assert.ok(math.includes("/games/assets/math-gate/"));
  assert.ok(math.includes("marine.png"));
  assert.ok(fs.existsSync(path.join(root, "games/assets/math-gate/bg.jpg")));
  assert.ok(fs.existsSync(path.join(root, "games/assets/math-gate/bg-landscape.jpg")));
  assert.ok(math.includes("bg-landscape.jpg"));
  assert.ok(math.includes("w > h"));
  assert.ok(fs.existsSync(path.join(root, "games/assets/math-gate/boss.png")));
  assert.ok(color.includes("/games/assets/color-runner/"));
  assert.ok(color.includes("racer.png"));
  assert.ok(color.includes("orb-blue.png"));
  assert.ok(color.includes("drawGate"));
  assert.ok(color.includes("YOU ARE "));
  assert.ok(color.includes("WRONG COLOR! -10"));
  assert.ok(color.includes("OFF TRACK! -10"));
  assert.ok(color.includes("A miss scores nothing"));
  assert.ok(color.includes("colorRunnerHelp"));
  assert.ok(color.includes("leaving the road costs 10 points"));
  assert.ok(color.includes("source-atop"));
  assert.ok(color.includes("bg-landscape.jpg"));
  assert.ok(fs.existsSync(path.join(root, "games/assets/color-runner/bg.jpg")));
  assert.ok(fs.existsSync(path.join(root, "games/assets/color-runner/bg-landscape.jpg")));
  assert.ok(fs.existsSync(path.join(root, "games/assets/color-runner/racer.png")));
  assert.ok(fs.existsSync(path.join(root, "games/assets/color-runner/orb-blue.png")));
  assert.ok(fs.existsSync(path.join(root, "games/assets/color-runner/orb-yellow.png")));
  assert.ok(fs.existsSync(path.join(root, "games/assets/color-runner/orb-green.png")));
  assert.ok(fs.existsSync(path.join(root, "games/assets/color-runner/orb-red.png")));
  assert.equal(math.includes("drawBridgeDress"), false);
  assert.equal(color.includes("Game Over"), false);
  assert.equal(math.includes("Game Over"), false);
  const index = read("games/index.html");
  assert.ok(index.includes('src="/games/shots/color-runner.webp"'));
  assert.ok(index.includes("/games/shots/math-gate-land.webp"));
});

test("html pages send a compatible content security policy", function () {
  const htmlFiles = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".html")) htmlFiles.push(path.relative(root, full));
    }
  }
  walk(root);
  assert.ok(htmlFiles.length >= 24);
  for (const file of htmlFiles) {
    const html = read(file);
    assert.ok(html.includes('http-equiv="Content-Security-Policy"'), file);
    assert.ok(html.includes("default-src 'self'"), file);
    assert.ok(html.includes("object-src 'none'"), file);
    assert.ok(html.includes("img-src 'self' data:"), file);
  }
  const recruiter = read("recruiters/index.html");
  assert.ok(recruiter.includes("https://docs.google.com"));
  assert.ok(recruiter.includes("script-src 'self' 'unsafe-inline'"));
  const calendly = read("hyREOVPtbabaoyLOQbqaserONMvsRMlt/index.html");
  assert.ok(calendly.includes("https://assets.calendly.com"));
  assert.ok(calendly.includes("frame-src https://calendly.com"));
  assert.ok(read("games/core-pilot/index.html").includes("script-src 'self' 'unsafe-inline'"));
  assert.ok(read("workouts/index.html").includes("script-src 'self'"));
  assert.ok(fs.existsSync(path.join(root, "resources/Nicholas.Smith.Resume.pdf")));
  assert.ok(fs.existsSync(path.join(root, "resources/Nicholas.Smith.Resume.2017.pdf")));
  assert.ok(fs.existsSync(path.join(root, "resources/Nicholas.Smith.Resume - Open Office Editable.odt")));
});

test("games pages install as an offline app scoped to /games/", function () {
  const manifest = JSON.parse(read("games/manifest.webmanifest"));
  assert.equal(manifest.name, "ClickThisNick Games");
  assert.equal(manifest.short_name, "Games");
  assert.equal(manifest.start_url, "/games/");
  assert.equal(manifest.scope, "/games/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#070712");
  assert.equal(manifest.background_color, "#070712");
  assert.ok(read("games/index.html").includes("background: #070712"));
  const iconSrcs = manifest.icons.map(function (icon) { return icon.src; });
  assert.ok(iconSrcs.includes("/games/icon.svg"));
  assert.ok(iconSrcs.includes("/games/icon-192.png"));
  assert.ok(iconSrcs.includes("/games/icon-512.png"));
  for (const src of iconSrcs) {
    assert.ok(src.startsWith("/games/"), src);
    assert.ok(fs.existsSync(path.join(root, src.slice(1))), src);
  }
  assert.ok(fs.existsSync(path.join(root, "games/apple-touch-icon.png")));
  const png = fs.readFileSync(path.join(root, "games/icon-192.png"));
  assert.equal(png[0], 0x89);
  assert.equal(png.toString("ascii", 1, 4), "PNG");

  const pages = ["games/index.html"];
  for (const entry of fs.readdirSync(path.join(root, "games"), { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "shared" || entry.name === "shots" || entry.name === "assets") continue;
    pages.push("games/" + entry.name + "/index.html");
  }
  assert.ok(pages.length >= 15);
  for (const file of pages) {
    const html = read(file);
    assert.ok(html.includes('<link rel="manifest" href="/games/manifest.webmanifest">'), file);
    assert.ok(html.includes('<link rel="apple-touch-icon" href="/games/apple-touch-icon.png"'), file);
    assert.ok(html.includes('<meta name="apple-mobile-web-app-capable" content="yes">'), file);
    assert.ok(html.includes('<meta name="theme-color" content="#070712">'), file);
    assert.ok(html.includes('<script src="/games/shared/pwa.js"></script>'), file);
    assert.equal(html.includes("serviceWorker.register"), false, file);
    assert.equal(/on(click|load|error)\s*=/.test(html), false, file);
  }

  const register = read("games/shared/pwa.js");
  assert.ok(register.includes('navigator.serviceWorker.register("/games/sw.js"'));
  assert.ok(register.includes('scope: "/games/"'));
  assert.equal(register.includes("<script"), false);

  const worker = read("games/sw.js");
  assert.ok(worker.includes('const CACHE = "games-offline-v22"'));
  assert.ok(worker.includes("/games/assets/math-gate/bg.jpg"));
  assert.ok(worker.includes("/games/assets/math-gate/bg-landscape.jpg"));
  assert.ok(worker.includes("/games/assets/math-gate/marine.png"));
  assert.ok(worker.includes("/games/assets/math-gate/swarmer.png"));
  assert.ok(worker.includes("/games/assets/math-gate/boss.png"));
  assert.ok(worker.includes("/games/assets/color-runner/bg.jpg"));
  assert.ok(worker.includes("/games/assets/color-runner/bg-landscape.jpg"));
  assert.ok(worker.includes("/games/assets/color-runner/racer.png"));
  assert.ok(worker.includes("/games/assets/color-runner/orb-blue.png"));
  assert.ok(worker.includes("/games/assets/color-runner/orb-yellow.png"));
  assert.ok(worker.includes("/games/assets/color-runner/orb-green.png"));
  assert.ok(worker.includes("/games/assets/color-runner/orb-red.png"));
  assert.ok(worker.includes("ignoreSearch: true"));
  assert.ok(worker.includes("skipWaiting"));
  assert.ok(worker.includes("clients.claim"));
  assert.ok(worker.includes("caches.delete"));
  assert.ok(worker.includes("networkFirst"));
  assert.ok(worker.includes("staleWhileRevalidate"));
  const precache = [];
  const block = worker.split("const PRECACHE = [", 2)[1].split("];", 1)[0];
  for (const match of block.matchAll(/"([^"]+)"/g)) precache.push(match[1]);
  for (const url of ["/games/", "/games/index.html", "/games/manifest.webmanifest"]) {
    assert.ok(precache.includes(url), url);
  }
  for (const file of pages) {
    const url = "/" + file;
    assert.ok(precache.includes(url), url);
    if (file !== "games/index.html") {
      assert.ok(precache.includes(url.replace(/index\.html$/, "")), file);
    }
  }
  for (const entry of fs.readdirSync(path.join(root, "games/shared"))) {
    if (!/\.(?:js|css)$/.test(entry)) continue;
    assert.ok(precache.includes("/games/shared/" + entry), entry);
  }
  assert.ok(precache.includes("/games/core-pilot/themes.js"));
  for (const url of precache) {
    assert.ok(url.startsWith("/games/"), url);
    const rel = url.slice(1);
    const full = path.join(root, rel);
    const index = path.join(full, "index.html");
    assert.ok(fs.existsSync(full) || fs.existsSync(index), url);
  }
});

test("ci pins actions and uses node 26", function () {
  const workflow = read(".github/workflows/ci.yml");
  assert.equal(read(".node-version").trim(), "26");
  assert.ok(workflow.includes("actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1"));
  assert.ok(workflow.includes("actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0"));
  assert.ok(workflow.includes("persist-credentials: false"));
  assert.ok(workflow.includes("cancel-in-progress: true"));
  assert.ok(workflow.includes("timeout-minutes: 30"));
  assert.ok(workflow.includes("playwright install --with-deps chromium webkit"));
  assert.equal(workflow.includes("actions/checkout@v"), false);
  assert.equal(workflow.includes("actions/setup-node@v"), false);
});

function faceBlob(cx, cy, w, h) {
  const width = w || 64;
  const height = h || 48;
  const gray = new Float32Array(width * height);
  gray.fill(28);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const blob = Math.exp(-(dx * dx) / 50 - (dy * dy) / 36);
      gray[y * width + x] = 28 + blob * 170 + ((x * 13 + y * 7) % 9);
    }
  }
  return gray;
}

test("face tracker recovers a shifted template and ignores a blank frame", async function () {
  const face = await import(pathToFileURL(path.join(root, "games/shared/face.js")).href);
  const tracker = face.createFaceTracker();
  const rest = faceBlob(32, 24);
  assert.equal(tracker.calibrate(rest, 64, 48), true);
  const shifted = tracker.track(faceBlob(36, 21), 64, 48);
  assert.ok(Math.abs(shifted.rawDx - 4) <= 1, JSON.stringify(shifted));
  assert.ok(Math.abs(shifted.rawDy + 3) <= 1, JSON.stringify(shifted));
  assert.ok(shifted.dx < 0, "front camera is mirrored so image-right is player-left");
  const blank = new Float32Array(64 * 48);
  blank.fill(4);
  const lost = tracker.track(blank, 64, 48);
  assert.equal(lost.confidence, 0);
  assert.ok(Math.abs(lost.dx) < Math.abs(shifted.dx) + 0.01);
  assert.equal(face.frameUsable(blank), false);
  assert.equal(face.readInputMode({ getItem() { return null; } }), "board");
  const stored = memoryStorage();
  assert.equal(face.writeInputMode("face", stored), "face");
  assert.equal(stored.getItem("games.settings.inputMode"), "face");
  assert.equal(face.readInputMode(stored), "face");
  assert.equal(face.writeInputMode("board", stored), "board");
});

test("face stick dead zone, clamp, and layout mapping stay plank-correct", async function () {
  const face = await import(pathToFileURL(path.join(root, "games/shared/face.js")).href);
  assert.deepEqual(face.faceStick(0.2, -0.2), { x: 0, y: 0 });
  const mid = face.faceStick(5, 0);
  assert.ok(mid.x > 0.3 && mid.x < 0.7, JSON.stringify(mid));
  assert.equal(face.faceStick(20, 0).x, 1);
  assert.equal(face.faceStick(-20, 0).x, -1);
  assert.equal(face.faceStick(0, 20).y, 1);
  assert.equal(face.faceStick(0, -20).y, -1);
  assert.deepEqual(face.mapFaceToScreen(6, 0, 0, 0), { x: 6, y: 0 });
  assert.deepEqual(face.mapFaceToScreen(6, 0, 90, 0), { x: 0, y: -6 });
  assert.deepEqual(face.mapFaceToScreen(6, 0, 270, 0), { x: 0, y: 6 });
  assert.deepEqual(face.mapFaceToScreen(6, 0, 180, 0), { x: -6, y: 0 });
  assert.deepEqual(face.mapFaceToScreen(6, 0, 0, 90), { x: 0, y: -6 });
  assert.deepEqual(face.mapFaceToScreen(6, 0, 0, 270), { x: 0, y: 6 });
  assert.deepEqual(face.mapFaceToScreen(6, 0, 0, 180), { x: -6, y: 0 });
  assert.ok(face.faceNoticeText("denied").includes("Camera permission"));
  assert.ok(face.faceNoticeText("unavailable").includes("No front camera"));
  assert.ok(face.faceNoticeText("prompt").includes("Tap Play"));
  assert.equal(face.faceNoticeText("live"), "");
});

test("face camera fails soft when mediaDevices is missing or permission is denied", async function () {
  const face = await import(pathToFileURL(path.join(root, "games/shared/face.js")).href);
  const missing = face.createFaceInput({ navigator: {}, document: null, win: { addEventListener() {}, removeEventListener() {} } });
  assert.equal(await missing.start(), false);
  assert.equal(missing.status(), "unavailable");
  assert.equal(missing.pose().dx, 0);
  assert.equal(missing.pose().dy, 0);
  assert.equal(missing.usingMl(), false);
  missing.stop();

  const denied = face.createFaceInput({
    navigator: {
      mediaDevices: {
        getUserMedia() {
          const err = new Error("denied");
          err.name = "NotAllowedError";
          return Promise.reject(err);
        }
      }
    },
    document: null,
    win: { addEventListener() {}, removeEventListener() {} }
  });
  assert.equal(await denied.start(), false);
  assert.equal(denied.status(), "prompt");
  assert.equal(await denied.start({ gesture: true }), false);
  assert.equal(denied.status(), "denied");
  denied.stop();

  const stopped = [];
  const live = face.createFaceInput({
    navigator: {
      mediaDevices: {
        getUserMedia() {
          return Promise.resolve({
            getTracks() {
              return [{ stop() { stopped.push("track"); } }];
            }
          });
        }
      }
    },
    document: null,
    win: { addEventListener() {}, removeEventListener() {} }
  });
  assert.equal(await live.start(), true);
  assert.equal(live.status(), "live");
  live.stop();
  assert.deepEqual(stopped, ["track"]);
  assert.equal(live.status(), "idle");
});

test("createTilt Face Mode keeps the stick contract and Board stays default", async function () {
  const tiltMod = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const face = await import(pathToFileURL(path.join(root, "games/shared/face.js")).href);
  const storage = memoryStorage();
  const clock = { t: 1000 };
  const listeners = {};
  const win = {
    screen: { orientation: { angle: 0, addEventListener() {} } },
    addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    DeviceOrientationEvent: function DeviceOrientationEvent() {},
  };
  const board = tiltMod.createTilt({ storage, win, now: () => clock.t, navigator: {} });
  assert.equal(board.inputMode(), "board");
  board.start();
  listeners.deviceorientation.forEach((fn) => fn({ beta: 2, gamma: 1 }));
  board.recenter();
  clock.t += 400;
  const centered = board.read();
  assert.ok(Math.abs(centered.x) < 0.05 && Math.abs(centered.y) < 0.05, JSON.stringify(centered));

  const pose = { dx: 0, dy: 0, confidence: 1, rawDx: 0, rawDy: 0 };
  let live = true;
  const fake = {
    start: async function () { live = true; return true; },
    stop: function () { live = false; },
    calibrate: function () { pose.dx = 0; pose.dy = 0; },
    pose: function () { return pose; },
    live: function () { return live; },
    status: function () { return live ? "live" : "idle"; },
    ready: function () { return true; },
  };
  storage.setItem(face.INPUT_MODE_KEY, "face");
  const tilt = tiltMod.createTilt({ storage, win, now: () => clock.t, face: fake });
  assert.equal(tilt.inputMode(), "face");
  tilt.start();
  tilt.recenter();
  pose.dx = 10;
  pose.dy = 0;
  let moved = { x: 0, y: 0 };
  for (let i = 0; i < 40; i++) {
    clock.t += 40;
    moved = tilt.read();
  }
  assert.ok(moved.x > 0.5, JSON.stringify(moved));
  tilt.attachKeyboard();
  listeners.keydown.forEach((fn) => fn({ key: "ArrowLeft" }));
  assert.equal(tilt.read().x, -1);
  listeners.keyup.forEach((fn) => fn({ key: "ArrowLeft" }));
  tilt.setInputMode("board");
  assert.equal(tilt.inputMode(), "board");
  assert.equal(storage.getItem("games.settings.inputMode"), "board");
  assert.equal(live, false);

  const shell = read("games/shared/shell.js");
  const menu = read("games/shared/menu.js");
  const css = read("games/shared/game.css");
  assert.ok(menu.includes('id = "inputBoard"') || menu.includes('boardBtn.id = "inputBoard"'));
  assert.ok(menu.includes("inputFace"));
  assert.ok(menu.includes("Board"));
  assert.ok(shell.includes('id="faceAlign"'));
  assert.ok(shell.includes('id="faceNotice"'));
  assert.ok(shell.includes("tilt.stopFace()"));
  assert.ok(css.includes(".face-align"));
  assert.ok(css.includes(".face-video"));
  assert.equal(/\.face-video\s*\{[^}]*opacity:\s*0/.test(css), false);
  assert.ok(/\.face-video\s*\{[^}]*opacity:\s*1/.test(css));
  assert.ok(css.includes("object-fit: cover"));
  assert.ok(shell.includes('id="faceVideo"'));
  assert.ok(read("games/shared/face.js").includes('getElementById("faceAlign")'));
  assert.ok(read("games/shared/face.js").includes("webkit-playsinline"));
  assert.ok(read("games/shared/face.js").includes("video.videoWidth > 0"));
  assert.ok(read("games/shared/face.js").includes("loadedmetadata"));
  assert.ok(read("games/sw.js").includes("/games/shared/face.js"));
  assert.ok(read("games/core-pilot/index.html").includes("media-src 'self' blob:"));
  assert.ok(read("games/core-pilot/index.html").includes("wasm-unsafe-eval"));
  const faceSrc = read("games/shared/face.js") + read("games/shared/face-ml.js");
  assert.equal(/https?:\/\//.test(faceSrc), false);
  assert.ok(faceSrc.includes("/games/shared/vendor/wasm"));
  assert.ok(faceSrc.includes("blaze_face_short_range.tflite"));
  assert.ok(fs.existsSync(path.join(root, "games/shared/vendor/wasm/vision_wasm_internal.wasm")));
  assert.ok(fs.existsSync(path.join(root, "games/shared/vendor/blaze_face_short_range.tflite")));
  const bundle = read("games/shared/vendor/vision_bundle.mjs");
  assert.equal(bundle.includes("odml.pa.googleapis.com"), false);
  assert.ok(bundle.includes("flush(t,e){t?.();return;"));
  assert.ok(read("games/shared/face-ml.js").includes("ensureOffscreenWebGl"));
  assert.equal(css.includes("display: none"), true);
  assert.equal(/\.face-video\s*\{[^}]*display:\s*none/.test(css), false);
  assert.ok(shell.includes("playsinline"));
  assert.ok(shell.includes("muted"));
});

test("Face Mode instructions stay hidden in Board Mode and landscape mapping stays even", async function () {
  const face = await import(pathToFileURL(path.join(root, "games/shared/face.js")).href);
  const shell = read("games/shared/shell.js");
  const css = read("games/shared/game.css");
  const menu = read("games/index.html");
  assert.ok(face.FACE_HELP.includes("flat under your face"));
  assert.ok(face.FACE_HELP.includes("Center your face"));
  assert.ok(face.FACE_HELP.includes("Lean to steer"));
  assert.equal(shell.includes('id="faceHelp"'), false);
  assert.ok(shell.includes('id="faceWait"'));
  assert.ok(shell.includes("Camera ready. Tap to start"));
  assert.ok(shell.includes("Tap to start"));
  assert.equal(shell.includes("Start anyway"), false);
  assert.ok(shell.includes("waitForFace"));
  assert.ok(shell.includes('id="faceCalPrompt"'));
  assert.ok(shell.includes("Center your face"));
  assert.ok(shell.includes("face-calibrating"));
  assert.ok(shell.includes('stage.classList.remove("face-calibrating")'));
  assert.ok(css.includes(".face-wait"));
  assert.ok(css.includes("#stage.face-calibrating .face-align"));
  assert.ok(css.includes("orientation: landscape"));
  assert.equal(face.faceFrameAngle({ videoWidth: 160, videoHeight: 120 }, { innerWidth: 852, innerHeight: 393, screen: { orientation: { angle: 90 } } }), 0);
  assert.equal(face.faceFrameAngle({ videoWidth: 120, videoHeight: 160 }, { innerWidth: 852, innerHeight: 393, screen: { orientation: { angle: 90 } } }), 90);
  assert.equal(menu.includes('id="faceMenuHelp"'), false);
  assert.equal(menu.includes("Face Mode:"), false);
  assert.ok(menu.includes('id="hubBoard"'));
  assert.ok(menu.includes('id="hubFace"'));
  assert.ok(menu.includes("Board Mode"));
  assert.equal(menu.includes("Plank Board"), false);
  assert.ok(menu.includes("Face Mode"));
  assert.ok(menu.includes("side-to-side games"));
  assert.equal(face.faceSteerAllowed("basket-catch"), true);
  assert.equal(face.faceSteerAllowed("sky-glide"), true);
  assert.equal(face.faceSteerAllowed("color-runner"), true);
  assert.equal(face.faceSteerAllowed("math-gate"), true);
  assert.equal(face.faceSteerAllowed("stacker"), true);
  assert.equal(face.faceSteerAllowed("core-pilot"), false);
  assert.equal(face.faceSteerAllowed("marble-maze"), false);
  assert.equal(face.faceSteerAllowed("tilt-snake"), false);
  assert.ok(read("games/shared/shell.js").includes("faceSteerAllowed(slug)"));
  assert.ok(read("games/shared/menu.js").includes("faceSteerAllowed(slug)"));
  assert.ok(menu.includes('data-steer="lateral"'));
  assert.ok(menu.includes('data-steer="2d"'));
  assert.deepEqual(face.LATERAL_GAMES, ["color-runner", "math-gate", "sky-glide", "basket-catch", "stacker"]);
  assert.ok(menu.includes('FACE_ORDER = ["color-runner", "math-gate", "sky-glide", "basket-catch", "stacker"]'));
  assert.ok(menu.includes('BOARD_ORDER = ["core-pilot"'));
  assert.ok(menu.includes("applyModeSearch"));
  assert.ok(menu.includes("hubGameRedirect"));
  assert.ok(menu.includes("syncModeUrl"));
  assert.ok(read("games/shared/shell.js").includes("paintShareLinks"));
  assert.equal(face.modeFromSearch("?mode=face"), "face");
  assert.equal(face.modeFromSearch("?mode=board"), "board");
  assert.equal(face.modeFromSearch("?mode=tilt"), null);
  assert.equal(face.gameFromSearch("?game=math-gate-runner&mode=face"), "math-gate");
  assert.equal(face.hubGameRedirect("?mode=face&game=color-runner", "board"), "/games/color-runner/?mode=face");
  assert.equal(face.hubGameRedirect("?game=core-pilot&mode=face", "board"), "/games/core-pilot/?mode=board");
  assert.equal(face.modeHref("/games/sky-glide/", "face"), "/games/sky-glide/?mode=face");
  assert.equal(face.shareGameUrl("color-runner", "face", "https://www.clickthisnick.com"), "https://www.clickthisnick.com/games/color-runner/?mode=face");
  assert.equal(face.shareGameUrl("math-gate", "board", "https://www.clickthisnick.com"), "https://www.clickthisnick.com/games/math-gate/?mode=board");
  assert.equal(face.shareGameUrl("math-gate-runner", "face", "https://www.clickthisnick.com"), "https://www.clickthisnick.com/games/math-gate/?mode=face");
  assert.ok(read("games/shared/shell.js").includes("https://www.clickthisnick.com"));
  const shared = { data: { "games.settings.inputMode": "board" }, getItem(key) { return this.data[key] || null; }, setItem(key, value) { this.data[key] = String(value); } };
  assert.equal(face.applyModeSearch("?mode=face", shared), "face");
  assert.equal(shared.getItem("games.settings.inputMode"), "face");
  assert.equal(face.applyModeSearch("", shared), "face");
  assert.ok(read("games/math-gate-runner/index.html").includes("/games/math-gate/"));
  const colorGame = read("games/color-runner/index.html");
  assert.ok(colorGame.includes("colorAt"));
  assert.ok(colorGame.includes("plannedColor"));
  assert.ok(read("games/math-gate/index.html").includes("goodGate(pair.left)"));
  assert.ok(read("games/basket-catch/index.html").includes("PERFECT"));
  assert.ok(read("games/stacker/index.html").includes("PERFECT_SLIP = 0.035"));
  assert.equal(colorGame.includes("fitRows"), false);
  assert.ok(colorGame.includes("faceDrive"));
  assert.ok(colorGame.includes("brake: 14"));
  assert.equal(face.FACE_STICK.rangeX, face.FACE_STICK.rangeY);
  assert.deepEqual(face.faceAxes(4, 3), { x: 4, y: 4 });
  assert.deepEqual(face.mapFaceStick(6, 0, 0, 0), { x: 6, y: 0 });
  assert.deepEqual(face.mapFaceStick(6, 0, 0, 90), { x: 0, y: -6 });
  assert.deepEqual(face.mapFaceStick(6, 0, 0, 270), { x: 0, y: 6 });
  assert.deepEqual(face.mapFaceStick(0, 6, 90, 0), face.mapFaceToScreen(0, 8, 90, 0));
  const rightMapped = face.mapFaceStick(9, 0, 0, 90);
  const leftMapped = face.mapFaceStick(-9, 0, 0, 90);
  assert.deepEqual(rightMapped, { x: 0, y: -9 });
  assert.deepEqual(leftMapped, { x: 0, y: 9 });
  const right = face.faceStick(rightMapped.x, rightMapped.y);
  const left = face.faceStick(leftMapped.x, leftMapped.y);
  assert.ok(right.y < -0.5 && left.y > 0.5, JSON.stringify({ right: right, left: left }));
  assert.ok(Math.abs(right.y + left.y) < 1e-9);
  assert.equal(right.x, 0);
  assert.equal(left.x, 0);
  const landRight = face.faceStick(face.mapFaceStick(9, 0, 90, 0).x, face.mapFaceStick(9, 0, 90, 0).y);
  assert.ok(Math.abs(landRight.y) > 0.5, JSON.stringify(landRight));
  const flat = new Float32Array(64 * 48);
  flat.fill(40);
  assert.equal(face.centerSubject(flat, 64, 48), false);
  const dark = new Float32Array(64 * 48);
  dark.fill(6);
  assert.equal(face.centerSubject(dark, 64, 48), false);
  const faceBlob = new Float32Array(64 * 48);
  faceBlob.fill(30);
  for (let y = 14; y < 34; y++) {
    for (let x = 22; x < 42; x++) faceBlob[y * 64 + x] = 90 + ((x * 5 + y * 3) % 40);
  }
  assert.equal(face.centerSubject(faceBlob, 64, 48), true);
  const hold = face.createFaceHold(500);
  assert.equal(hold.update(true, 1000), false);
  assert.equal(hold.update(true, 1400), false);
  assert.equal(hold.update(true, 1500), true);
  assert.equal(hold.update(false, 1600), false);
});

function storedZip(files) {
  const chunks = [];
  const centrals = [];
  let offset = 0;
  const encoder = new TextEncoder();
  for (const [name, content] of Object.entries(files)) {
    const nameBytes = encoder.encode(name);
    const data = typeof content === "string" ? encoder.encode(content) : content;
    const local = new Uint8Array(30 + nameBytes.length + data.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(8, 0, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(data, 30 + nameBytes.length);
    chunks.push(local);
    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const eocdView = new DataView(eocd.buffer);
  eocdView.setUint32(0, 0x06054b50, true);
  eocdView.setUint16(8, centrals.length, true);
  eocdView.setUint16(10, centrals.length, true);
  eocdView.setUint32(12, centralSize, true);
  eocdView.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + 22);
  let cursor = 0;
  for (const part of chunks.concat(centrals, [eocd])) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

test("reader stays local, phone-sized, and remembers a library", async function () {
  const html = read("reader/index.html");
  const css = read("reader/app.css");
  const app = read("reader/app.js");
  const store = read("reader/store.js");
  const parse = read("reader/parse.js");
  const worker = read("reader/sw.js");
  assert.ok(html.includes('href="/reader/app.css"'));
  assert.ok(html.includes('src="/reader/app.js"'));
  assert.ok(html.includes("viewport-fit=cover"));
  assert.equal(/maximum-scale|user-scalable\s*=\s*["']?0/i.test(html), false);
  assert.ok(html.includes("worker-src 'self'"));
  assert.ok(html.includes('accept="application/pdf,.pdf,text/plain,.txt,application/epub+zip,.epub"'));
  assert.ok(html.includes('id="pasteBox"'));
  assert.ok(html.includes('id="libraryList"'));
  assert.ok(html.includes('id="fileInput"'));
  assert.equal(html.includes("cdn."), false);
  assert.equal(html.includes("https://"), false);
  assert.ok(css.includes("100dvh"));
  assert.ok(css.includes("overflow: auto"));
  assert.ok(css.includes("env(safe-area-inset-top)"));
  assert.ok(css.includes("env(safe-area-inset-bottom)"));
  assert.ok(css.includes("font-size: 16px"));
  assert.ok(css.includes("min-height: 44px"));
  assert.equal(css.includes("100vh"), false);
  assert.ok(app.includes("history.replaceState"));
  assert.ok(app.includes("fileOpenSeq"));
  assert.ok(app.includes("currentPage + direction"));
  assert.ok(app.includes("ArrowRight"));
  assert.ok(app.includes("measureLines"));
  assert.ok(app.includes("page-clip-bottom"));
  assert.ok(read("reader/app.css").includes("clip-path"));
  assert.ok(read("test/reader.e2e.mjs").includes("swipeBook"));
  assert.ok(app.includes("document.fonts.ready"));
  assert.ok(app.includes("writePosition"));
  assert.ok(app.includes("pageshow"));
  assert.ok(app.includes("visibilitychange"));
  assert.ok(app.includes("pagehide"));
  assert.ok(app.includes("#doc="));
  assert.equal(app.includes("history.pushState"), false);
  assert.equal(/#doc=.*offset|#doc=.*page=/.test(app), false);
  assert.ok(store.includes("indexedDB.open"));
  assert.ok(store.includes("localStorage"));
  assert.ok(store.includes("reader.library"));
  assert.ok(parse.includes("/reader/pdfjs/pdf.worker.min.js"));
  assert.ok(parse.includes("/reader/pdfjs/pdf.min.js"));
  assert.equal(parse.includes("cdn.jsdelivr.net"), false);
  assert.equal(parse.includes("cdnjs.cloudflare.com"), false);
  assert.ok(fs.existsSync(path.join(root, "reader/pdfjs/pdf.min.js")));
  assert.ok(fs.existsSync(path.join(root, "reader/pdfjs/pdf.worker.min.js")));
  assert.ok(fs.existsSync(path.join(root, "reader/pdfjs/LICENSE")));
  assert.ok(worker.includes("/reader/pdfjs/pdf.min.js"));
  assert.ok(worker.includes("/reader/pdfjs/pdf.worker.min.js"));
  assert.ok(read("reader/pwa.js").includes('scope: "/reader/"'));
  assert.equal(html.includes("fonts.googleapis.com"), false);

  const parseMod = await import(pathToFileURL(path.join(root, "reader/parse.js")).href);
  const storeMod = await import(pathToFileURL(path.join(root, "reader/store.js")).href);
  assert.equal(parseMod.parsePaste("Hello reader\n\nSecond paragraph").kind, "paste");
  assert.equal(parseMod.titleFromText("A quiet chapter\nMore", "Fallback"), "A quiet chapter");
  assert.equal(storeMod.progressPercent(25, 100), 25);
  assert.equal(storeMod.progressPercent(0, 0), 0);
  assert.equal(storeMod.bookmarkSnippet("  Keep   this\npassage  "), "Keep this passage");
  assert.equal(storeMod.normalizeBookmark(null), null);
  assert.equal(storeMod.normalizeBookmark({ snippet: "   " }), null);
  const bookmark = storeMod.normalizeBookmark({
    id: "bm-1",
    text: "A saved passage",
    originalOffset: 42,
    originalEnd: 57,
    charOffset: 40,
    length: 15,
    createdAt: 1700000000000
  });
  assert.equal(bookmark.id, "bm-1");
  assert.equal(bookmark.originalOffset, 42);
  assert.equal(bookmark.originalEnd, 57);
  assert.equal(bookmark.snippet, "A saved passage");
  assert.equal(bookmark.createdAt, 1700000000000);
  const ordered = storeMod.normalizeBookmarks([
    { id: "b2", snippet: "Later", originalOffset: 80, createdAt: 2 },
    { id: "b1", snippet: "Earlier", originalOffset: 10, createdAt: 1 },
    { id: "b1", snippet: "Duplicate id", originalOffset: 12, createdAt: 3 },
    { snippet: "" }
  ]);
  assert.equal(ordered.length, 2);
  assert.equal(ordered[0].id, "b1");
  assert.equal(ordered[1].id, "b2");
  assert.deepEqual(storeMod.normalizeBookmarks(null), []);
  assert.deepEqual(storeMod.bookmarksForDoc({ id: "doc-1" }), []);
  assert.equal(storeMod.bookmarksForDoc({ id: "doc-1", bookmarks: [{ id: "keep", snippet: "Stay", originalOffset: 3 }] })[0].snippet, "Stay");

  const epub = storedZip({
    "META-INF/container.xml": '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    "OEBPS/content.opf": '<?xml version="1.0"?><package><metadata><dc:title>Sample Epub</dc:title></metadata><manifest><item id="c1" href="chap.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>',
    "OEBPS/chap.xhtml": "<html><body><h1>Chapter One</h1><p>The lamp was still burning.</p></body></html>"
  });
  const parsed = await parseMod.parseEpub(epub);
  assert.equal(parsed.title, "Sample Epub");
  assert.ok(parsed.text.includes("The lamp was still burning."));

  const fixtureText = read("test/fixtures/reader-long.txt");
  assert.equal((fixtureText.match(/PARA-MARKER-\d+/g) || []).length, 220);
  const fixturePdf = fs.readFileSync(path.join(root, "test/fixtures/reader-long.pdf"));
  assert.ok(fixturePdf.length > 1000);
  assert.equal(fixturePdf.subarray(0, 5).toString(), "%PDF-");
  assert.equal((fixturePdf.toString("latin1").match(/PAGE-MARKER-\d+/g) || []).length, 55);
  assert.ok(read("test/reader.e2e.mjs").includes("reader-long.pdf"));
  assert.ok(read("reader/sw.js").includes('reader-v12'));
  assert.ok(html.includes("Also delete blank line above match"));
  assert.ok(html.includes("Also delete blank line below match"));
  assert.ok(html.includes("Useful when removing a repeated header or page number leaves an empty gap or splits a sentence."));
  assert.equal(html.includes("Remove line breaks before"), false);
  assert.equal(html.includes("Remove line breaks after"), false);
  assert.equal(html.includes("Before ↵"), false);
  assert.equal(html.includes("After ↵"), false);
  assert.equal(html.includes('id="selectionBeforeBtn"'), false);
  assert.equal(html.includes('id="selectionAfterBtn"'), false);
  assert.ok(css.includes("position: fixed"));
  assert.ok(css.includes("#selectionBar.dock-top"));
  assert.ok(css.includes("padding: 8px max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom))"));
  assert.ok(app.includes("placeSelectionBar"));
  assert.ok(app.includes("getBoundingClientRect"));
  assert.ok(app.includes("liveSelectionClientRect"));
  assert.ok(app.includes("Blank line above"));
  assert.ok(app.includes("Blank line below"));
  const readerManifest = JSON.parse(read("reader/manifest.webmanifest"));
  assert.equal(readerManifest.start_url, "/reader/");
  assert.equal(readerManifest.scope, "/reader/");
  assert.equal(readerManifest.display, "standalone");
  assert.ok(readerManifest.name && readerManifest.short_name && readerManifest.description);
  assert.ok(readerManifest.background_color && readerManifest.theme_color);
  assert.ok(readerManifest.file_handlers && readerManifest.file_handlers.length);
  assert.ok(readerManifest.shortcuts && readerManifest.shortcuts.length >= 2);
  for (const icon of readerManifest.icons) {
    assert.ok(fs.existsSync(path.join(root, icon.src.replace(/^\//, ""))), icon.src);
  }
  assert.ok(html.includes('rel="apple-touch-icon"'));
  assert.ok(html.includes("viewport-fit=cover"));
  assert.ok(html.includes("apple-mobile-web-app-status-bar-style"));
  assert.ok(html.includes("apple-mobile-web-app-title"));
  assert.ok(html.includes('id="readerMenuTrack"'));
  assert.ok(html.includes("More below"));
  assert.ok(html.includes('id="pageLabel"'));
  assert.ok(html.includes('id="selectionPreview"'));
  assert.ok(html.includes('id="selectAcrossBtn"'));
  assert.ok(app.includes("cachedSelection"));
  assert.ok(html.includes('id="stripInput"'));
  assert.ok(html.includes('id="removeSelectionBtn"'));
  assert.ok(html.includes('id="bookmarkSelectionBtn"'));
  assert.ok(html.includes('id="bookmarksBtn"'));
  assert.ok(html.includes('id="bookmarksSheet"'));
  assert.ok(html.includes('id="bookmarkList"'));
  assert.ok(html.includes('id="copyAllBookmarksBtn"'));
  assert.ok(html.includes('id="clearBookmarksBtn"'));
  assert.ok(html.includes("script-src 'self'"));
  assert.equal(html.includes("unsafe-inline"), false);
  assert.equal(/<script(?![^>]*\bsrc=)/i.test(html), false);
  assert.equal(/\sstyle\s*=/.test(html), false);
  assert.ok(store.includes("reader.bookmarks."));
  assert.ok(store.includes("normalizeBookmarks"));
  assert.ok(app.includes("cachedSelectionRange"));
  assert.ok(app.includes("originalOffset"));
  assert.ok(app.includes("jumpToBookmark"));
  assert.ok(app.includes("writeBookmarks"));
  assert.ok(read("reader/app.css").includes("#bookmarksSheet"));
  assert.ok(read("reader/app.css").includes("user-select: none"));
  assert.ok(read("reader/app.css").includes("user-select: text"));
  assert.equal(html.includes("page-hit"), false);
  assert.ok(html.includes('id="cleanBtn"'));
  assert.ok(html.includes('id="readerMoreBtn"'));
  assert.ok(html.includes('id="libraryMoreBtn"'));
  assert.ok(html.includes('aria-controls="readerMenu"'));
  assert.ok(app.includes("aria-expanded"));
  assert.ok(read("reader/app.css").includes("flex-wrap: nowrap"));
  assert.ok(app.includes("applyStripRules"));
  assert.ok(app.includes("reflowKeepingAnchor"));
  const stripped = parseMod.applyStripRules("Keep this\nWATERMARK\nAnd watermark inline\nTail", ["watermark"]);
  assert.equal(stripped.text.includes("WATERMARK"), false);
  assert.equal(stripped.text.includes("watermark"), false);
  assert.ok(stripped.text.includes("Keep this"));
  assert.ok(stripped.text.includes("And  inline") || stripped.text.includes("And inline"));
  assert.ok(stripped.text.includes("Tail"));
  const wrapped = parseMod.applyStripRules(
    "Keep\nGenerated by ABC Amber LIT Converter,\nhttp://www.processtext.com/abcl\nit.html\nBody (draft)\nGenerated by ABC Amber LIT Converter, http://www.processtext.com/abcl it.html\nEnd",
    ["Generated by ABC Amber LIT Converter,\nhttp://www.processtext.com/abcl\nit.html"]
  );
  assert.equal(wrapped.text.includes("ABC Amber"), false);
  assert.equal(wrapped.text.includes("processtext"), false);
  assert.ok(wrapped.text.includes("Keep"));
  assert.ok(wrapped.text.includes("Body (draft)"));
  assert.ok(wrapped.text.includes("End"));
  const literal = parseMod.applyStripRules("See (draft) and (draft).", ["(draft)"]);
  assert.equal(literal.text.includes("(draft)"), false);
  assert.ok(literal.text.includes("See"));
  const legacy = parseMod.normalizeStripRules(["WATERMARK"]);
  assert.equal(legacy[0].text, "WATERMARK");
  assert.equal(legacy[0].stripBefore, false);
  assert.equal(legacy[0].stripAfter, false);
  assert.equal(
    parseMod.applyStripRules("first half\n\nWATERMARK\n\nsecond half", [{ text: "WATERMARK", stripBefore: true, stripAfter: true }]).text,
    "first half second half"
  );
  assert.equal(
    parseMod.applyStripRules("end of sentence.\n\nWATERMARK\n\nNext paragraph", [{ text: "WATERMARK", stripBefore: true, stripAfter: true }]).text,
    "end of sentence.\nNext paragraph"
  );
  assert.equal(
    parseMod.applyStripRules("WATERMARK\n\nBody", [{ text: "WATERMARK", stripBefore: true, stripAfter: true }]).text,
    "Body"
  );
  assert.ok(parseMod.stripRuleMatches("A\n\nWATERMARK\n\nB", { text: "WATERMARK", stripBefore: true, stripAfter: true })[0].includes("\n"));
});



async function colorRunnerHarness() {
  const vm = require("node:vm");
  const road = await import(pathToFileURL(path.join(root, "games/shared/road.js")).href);
  const theme = await import(pathToFileURL(path.join(root, "games/shared/theme.js")).href);
  const tilt = await import(pathToFileURL(path.join(root, "games/shared/tilt.js")).href);
  const tuning = await import(pathToFileURL(path.join(root, "games/shared/tuning.js")).href);
  const html = read("games/color-runner/index.html");
  const script = html.split('<script type="module">')[1].split("</script>")[0]
    .replace(/^import .*;$/gm, "");
  const events = { scores: [], pops: [], misses: 0, highway: null, texts: [] };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === "createLinearGradient" || key === "createRadialGradient") return () => gradient;
      if (key === "measureText") return () => ({ width: 40 });
      if (key === "fillText") return (text) => { events.texts.push(String(text)); };
      return function () {};
    },
    set(target, key, value) { target[key] = value; return true; }
  });
  let options;
  const window = {};
  const context = Object.assign({
    window: window,
    Image: function () { this.setAttribute = function () {}; },
    document: {},
    mountGame(opts) { options = opts; },
    readInputMode() { return "board"; }
  }, road, theme, tilt, tuning);
  context.drawHighway = function (c, view, z, x, roadTheme) {
    events.highway = roadTheme;
    return road.drawHighway(c, view, z, x, roadTheme);
  };
  vm.runInNewContext(script + "\nwindow.alignedLane = alignedLane;\nwindow.offTrack = offTrack;", context);
  const game = window.__colorRunner;
  const view = {
    ctx: ctx, w: 390, h: 844, dt: 0.016, safe: 88,
    stick: { x: 0, y: 0 }, score: 0, streak: 0,
    fx: {
      burst() {},
      pop(x, y, text) { events.pops.push(text); }
    },
    add(n) { this.score += n; events.scores.push(n); this.streak = n > 0 ? this.streak + 1 : 0; },
    miss() { events.misses += 1; this.streak = 0; },
    boost() {}, play() {}
  };
  game.begin(view);
  function frame(x, colors) {
    game.spawnAhead = function () {};
    game.x = x;
    game.vx = 0;
    game.z = 400;
    game.rows = colors ? [{ z: 400 + 1450 * view.dt + 40, colors: colors, hit: false }] : [];
    game.step(view);
  }
  return { game, view, events, frame, road, alignedLane: window.alignedLane, offTrack: window.offTrack, summary: () => options.summary() };
}

test("color runner scores the nearest lane inside the alignment tolerance", async function () {
  const h = await colorRunnerHarness();
  for (let lane = 0; lane < 3; lane++) {
    for (const offset of [-0.33, 0, 0.33, 0.34]) {
      const x = h.road.laneOffset(lane) + offset * 0.52;
      assert.equal(h.alignedLane(x), lane);
      h.game.begin(h.view);
      h.frame(x, ["green", "green", "green"]);
      assert.equal(h.game.matches, 1);
      assert.equal(h.game.misses, 0);
    }
  }
  h.game.begin(h.view);
  h.view.streak = 4;
  h.frame(0.1, ["red", "green", "red"]);
  assert.equal(h.events.scores[h.events.scores.length - 1], 15);
  // A matching gem in an adjacent lane must not override the highlighted lane.
  h.frame(0.15, ["red", "red", "green"]);
  assert.equal(h.events.scores[h.events.scores.length - 1], -10);
  assert.equal(h.game.wrongColors, 1);
  assert.equal(h.game.misses, 0);
  assert.equal(h.game.lastFeedback, "WRONG COLOR! -10");
  h.frame(-0.1, ["green", "red", "green"]);
  assert.equal(h.game.wrongColors, 1, "wrong-color invulnerability is preserved");
});

test("color runner treats between-lane gems as neutral misses", async function () {
  const h = await colorRunnerHarness();
  const positions = [-0.86, -0.26, -0.19, 0.19, 0.26, 0.33, 0.86];
  h.view.score = 20;
  h.view.streak = 5;
  for (const x of positions) {
    assert.equal(h.alignedLane(x), -1);
    assert.equal(h.offTrack(x), false);
    h.frame(x, ["red", "red", "red"]);
    assert.equal(h.view.score, 20, "a miss leaves the score unchanged");
    assert.equal(h.view.streak, 5, "a miss does not drop the streak");
    assert.equal(h.game.lastFeedback, "MISS");
    assert.equal(h.game.invuln, 0);
    assert.equal(h.game.flash, 0);
  }
  assert.deepEqual(h.events.scores, []);
  assert.equal(h.events.misses, 0, "a miss does not use the streak-breaking miss sting");
  assert.equal(h.events.pops.filter((text) => text === "MISS").length, positions.length);
  assert.equal(h.events.pops.some((text) => /-\s*10|WRONG|OFF TRACK|MINUS/i.test(text)), false);
  h.frame(0, ["red", "red", "red"]);
  const stats = Object.fromEntries(h.summary().map((item) => [item.label, item.value]));
  assert.deepEqual(stats, { Matches: 0, Misses: positions.length, "Wrong colors": 1, "Off track": 0, Gates: 0 });
  h.frame(0.26, ["green", "green", "green"]);
  assert.equal(h.game.misses, positions.length + 1, "misses still count during invulnerability");
  assert.equal(h.view.score, 10, "the wrong-color hit is the only score change");
  h.game.begin(h.view);
  assert.equal(h.game.misses, 0);
  assert.equal(h.game.wrongColors, 0);
  assert.equal(h.game.offTracks, 0);
});

test("color runner miss leaves the score unchanged", async function () {
  const h = await colorRunnerHarness();
  h.view.score = 40;
  h.view.streak = 3;
  h.frame(0.26, ["green", "green", "green"]);
  assert.equal(h.game.matches, 0);
  assert.equal(h.game.misses, 1);
  assert.equal(h.view.score, 40);
  assert.equal(h.view.streak, 3);
  assert.deepEqual(h.events.scores, []);
  assert.equal(h.events.misses, 0);
});

test("color runner wrong-color hit loses points", async function () {
  const h = await colorRunnerHarness();
  h.view.score = 40;
  h.view.streak = 3;
  h.frame(0, ["red", "red", "red"]);
  assert.equal(h.game.wrongColors, 1);
  assert.equal(h.view.score, 30);
  assert.equal(h.events.scores[h.events.scores.length - 1], -10);
  assert.equal(h.game.lastFeedback, "WRONG COLOR! -10");
  assert.equal(h.view.streak, 0);
});

test("color runner going too far outside the edges loses points", async function () {
  const h = await colorRunnerHarness();
  assert.equal(h.offTrack(1), false);
  assert.equal(h.offTrack(-1), false);
  assert.equal(h.offTrack(1.01), true);
  assert.equal(h.offTrack(-1.05), true);
  h.view.score = 40;
  h.view.streak = 4;
  h.frame(1.05, ["green", "green", "green"]);
  assert.equal(h.game.offTracks, 1);
  assert.equal(h.game.matches, 0, "an off-track racer does not collect the gem");
  assert.equal(h.game.misses, 0);
  assert.equal(h.view.score, 30);
  assert.equal(h.events.scores[h.events.scores.length - 1], -10);
  assert.equal(h.game.lastFeedback, "OFF TRACK! -10");
  assert.equal(h.view.streak, 0);
  h.frame(-1.08, ["green", "green", "green"]);
  assert.equal(h.game.offTracks, 1, "off-track invulnerability is preserved");
  assert.equal(h.view.score, 30);
  h.game.invuln = 0;
  h.frame(-1.08, []);
  assert.equal(h.game.offTracks, 2);
  assert.equal(h.view.score, 20);
});

test("color runner highlights only the aligned lane in portrait and landscape", async function () {
  const h = await colorRunnerHarness();
  for (const [w, height] of [[390, 844], [844, 390]]) {
    h.view.w = w;
    h.view.h = height;
    for (const color of ["green", "blue", "yellow", "red"]) {
      h.game.begin(h.view);
      h.game.color = color;
      for (let lane = 0; lane < 3; lane++) {
        h.game.gates = [];
        h.frame(h.road.laneOffset(lane) + 0.1);
        assert.equal(h.game.highlightedLane, lane);
        assert.equal(typeof h.events.highway.paintLane, "function");
        const points = [];
        const styles = [];
        const recorder = {
          save() {}, restore() {}, beginPath() {}, closePath() {}, stroke() {},
          moveTo(x, y) { points.push(x); },
          lineTo(x, y) { points.push(x); },
          fill() { styles.push(this.fillStyle); }
        };
        h.events.highway.paintLane(recorder, {
          p1: { x: 0, y: 100, w: 100 }, p2: { x: 0, y: 0, w: 50 }, fog: 0
        });
        assert.ok(Math.abs((points[0] + points[1]) / 2 - h.road.laneOffset(lane) * 100) < 1e-8);
        const theme = await import(pathToFileURL(path.join(root, "games/shared/theme.js")).href);
        const hex = { green: "#3dff9a", blue: "#3d7bff", yellow: "#ffe14a", red: "#ff3b6a" }[color];
        assert.equal(styles[0], theme.rgba(hex, 0.34));
        h.frame(0.26);
        assert.equal(h.game.highlightedLane, -1);
        assert.equal(h.events.highway.paintLane, undefined);
      }
    }
  }
  h.game.gates = [{ z: 400, color: "red", hit: false }];
  h.game.x = 0.26;
  h.frame(0.26);
  assert.equal(h.game.color, "red", "full-width color gates still change the active color");
});

function colorRunnerRacerY(view) {
  const pr = Math.max(26, Math.min(view.w, view.h) * 0.072);
  return view.h - Math.max(pr + 28, view.h * 0.14);
}

function colorRunnerGateY(road, game, view, gateZ) {
  const look = {
    cam: road.cameraFor(game.z, game.x * 0.18, view.w, view.h),
    base: Math.floor(game.z / road.ROAD.segLen)
  };
  const point = road.placeOnRoad(0, gateZ, game.z, look, view.w, view.h);
  return point ? point.y : Infinity;
}

test("color runner switches active color on the gate crossing frame", async function () {
  const h = await colorRunnerHarness();
  const theme = await import(pathToFileURL(path.join(root, "games/shared/theme.js")).href);
  const hex = { green: "#3dff9a", red: "#ff3b6a" };
  for (const [w, height] of [[390, 844], [844, 390]]) {
    h.view.w = w;
    h.view.h = height;
    h.view.dt = 0.016;
    h.game.begin(h.view);
    h.game.spawnAhead = function () {};
    h.game.color = "green";
    h.game.x = 0;
    h.game.vx = 0;
    h.game.rows = [];
    const gateZ = h.game.z + 4200;
    h.game.gates = [{ z: gateZ, color: "red", hit: false }];
    let crossed = false;
    let framesBefore = 0;
    for (let i = 0; i < 400; i++) {
      h.events.texts.length = 0;
      const beforeY = colorRunnerGateY(h.road, h.game, h.view, gateZ);
      const beforeCrossed = beforeY >= colorRunnerRacerY(h.view);
      h.game.x = 0;
      h.game.vx = 0;
      h.game.step(h.view);
      const afterY = colorRunnerGateY(h.road, h.game, h.view, gateZ);
      const visuallyCrossed = afterY >= colorRunnerRacerY(h.view);
      if (!visuallyCrossed) {
        framesBefore += 1;
        assert.equal(beforeCrossed, false);
        assert.equal(h.game.color, "green", "color stays put until the gate reaches the racer");
        assert.equal(h.events.highway.rail, hex.green);
        assert.ok(h.events.texts.includes("YOU ARE GREEN"));
        assert.equal(h.game.shifts, 0);
        continue;
      }
      assert.equal(crossed, false, "color switches on the first crossing frame");
      crossed = true;
      assert.equal(h.game.color, "red");
      assert.equal(h.game.shifts, 1);
      assert.equal(h.game.lastFeedback, "RED!");
      assert.equal(h.events.highway.rail, hex.red);
      assert.equal(h.game.highlightedLane, 1);
      assert.equal(typeof h.events.highway.paintLane, "function");
      const styles = [];
      h.events.highway.paintLane({
        save() {}, restore() {}, beginPath() {}, closePath() {}, stroke() {},
        moveTo() {}, lineTo() {},
        fill() { styles.push(this.fillStyle); }
      }, { p1: { x: 0, y: 100, w: 100 }, p2: { x: 0, y: 0, w: 50 }, fog: 0 });
      assert.equal(styles[0], theme.rgba(hex.red, 0.34));
      assert.ok(h.events.texts.includes("YOU ARE RED"));
      assert.ok(h.events.texts.includes("RED"));
      assert.ok(framesBefore > 10, "the gate is visible for several frames before the switch");
      assert.ok(h.game.z < gateZ - 40, "the switch happens at the visual crossing, before the old gate-exit threshold");

      h.game.rows = [{ z: h.game.z + 1450 * h.view.dt + 40, colors: ["red", "red", "red"], hit: false }];
      h.game.x = 0;
      h.game.step(h.view);
      assert.equal(h.game.color, "red");
      assert.equal(h.game.matches, 1, "a gem right after the gate scores against the new color");
      assert.equal(h.game.lastFeedback, "+10");

      h.game.invuln = 0;
      h.game.rows = [{ z: h.game.z + 1450 * h.view.dt + 40, colors: ["green", "green", "green"], hit: false }];
      h.game.step(h.view);
      assert.equal(h.game.wrongColors, 1, "the previous color is scored as wrong immediately after the gate");
      break;
    }
    assert.equal(crossed, true, w + "x" + height + " crosses the color gate");
  }
});

test("Face Mode waits for Tap to start and does not run the 3-2-1 countdown", function () {
  const shell = read("games/shared/shell.js");
  const startRound = shell.slice(shell.indexOf("function startRound("), shell.indexOf('getElementById("startBtn").addEventListener("click"'));
  assert.ok(startRound.includes('waitForFace(beginFaceRound)'), "Face Mode arms a tap instead of the countdown");
  assert.ok(startRound.includes("else beginCountdown()"), "Board Mode still uses the 3-2-1 countdown");
  assert.equal(startRound.includes("waitForFace(beginCountdown)"), false);
  const wait = shell.slice(shell.indexOf("function waitForFace("), shell.indexOf("function startRound("));
  assert.ok(wait.includes("Tap to start"));
  assert.ok(wait.includes("Camera ready. Tap to start"));
  assert.ok(wait.includes("tapBtn.disabled = !ready"));
  assert.ok(wait.includes("if (!cameraReady()) return"));
  assert.equal(wait.includes("hold.update"), false, "Face Mode no longer auto-starts after a face hold");
  assert.equal(wait.includes("beginCountdown"), false);
  assert.equal(wait.includes("runCountdown"), false);
  const faceBegin = shell.slice(shell.indexOf("function beginFaceRound("), shell.indexOf("function waitForFace("));
  assert.ok(faceBegin.includes("tilt.recenter()"));
  assert.ok(faceBegin.includes("begin()"));
  assert.equal(faceBegin.includes("runCountdown"), false);
});

test("Face Mode starts the camera on game load and warms the model from the hub", async function () {
  const shell = read("games/shared/shell.js");
  const menu = read("games/index.html");
  assert.ok(shell.includes('if (tilt.inputMode() === "face") {\n    warmFaceAssets();\n    engage(false, false);\n  }'), "opening a Face Mode game requests the camera immediately");
  assert.ok(shell.includes("engage(false, true)"), "Play retries the camera from a user gesture");
  assert.ok(menu.includes("warmFaceAssets"));
  assert.ok(menu.includes("requestFacePermission"));
  assert.ok(menu.includes('readInputMode() !== "face"'));
  const face = await import(pathToFileURL(path.join(root, "games/shared/face.js")).href);
  const fetched = [];
  await face.warmFaceAssets(function (url) {
    fetched.push(url);
    return Promise.resolve({ ok: true });
  });
  assert.deepEqual(fetched, face.FACE_MODEL_ASSETS);
  const stopped = [];
  const granted = await face.requestFacePermission({
    mediaDevices: {
      getUserMedia() {
        return Promise.resolve({
          getTracks() {
            return [{ stop() { stopped.push("track"); } }];
          }
        });
      }
    }
  });
  assert.equal(granted, true);
  assert.deepEqual(stopped, ["track"]);
  const denied = await face.requestFacePermission({
    mediaDevices: {
      getUserMedia() {
        const err = new Error("denied");
        err.name = "NotAllowedError";
        return Promise.reject(err);
      }
    }
  });
  assert.equal(denied, false);
});

test("Face Mode video stays inline, muted, and visible for iOS Safari", function () {
  const shell = read("games/shared/shell.js");
  const face = read("games/shared/face.js");
  const css = read("games/shared/game.css");
  assert.ok(shell.includes('playsinline webkit-playsinline muted autoplay'));
  assert.ok(face.includes('video.setAttribute("playsinline", "")'));
  assert.ok(face.includes('video.setAttribute("webkit-playsinline", "")'));
  assert.ok(face.includes('video.setAttribute("muted", "")'));
  assert.ok(face.includes("video.playsInline = true"));
  assert.ok(face.includes("video.muted = true"));
  assert.equal(/\.face-video\s*\{[^}]*opacity:\s*0/.test(css), false);
  assert.equal(/\.face-video\s*\{[^}]*display:\s*none/.test(css), false);
  assert.ok(/\.face-video\s*\{[^}]*opacity:\s*1/.test(css));
  assert.ok(shell.includes('align.hidden = !showPreview'), "the preview host hides only when Face Mode is idle");
});
