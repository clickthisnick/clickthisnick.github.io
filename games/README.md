# Adding a game

Exercise games live in this folder. GitHub Pages serves the files as they are. There is no build step. Follow this when you add a game.

## Folder layout

- One game, one folder: `games/<slug>/index.html`.
- Markup, style, and the game rules go in that file. Import tilt, the clock, and best scores from `games/shared/`. Do not copy them.
- Do not add a bundler, a second stylesheet, an image CDN, or a font request. `games/shared/package.json` only marks that folder as ES modules for the test runner.
- The public URL is `/games/<slug>/`. Do not also publish the game as a root HTML file.
- On a page the site links to, make the canonical tag root-relative (`href="/games/<slug>/"`). The link checker requests absolute `https://www.clickthisnick.com/...` URLs from the live site, and a new path 404s there until it is published. A root-relative canonical is checked against the local files instead. Do not put that absolute URL in `og:url` either.

## Register the game

Add one card to the list in `games/index.html`. The whole card is the link. Include:

- the name
- one sentence describing the game
- the exercise it trains, for example `Exercise: plank`
- the player's best score

Give the card `data-best-prefix="games.<slug>.best."`. The script already on the index reads every `localStorage` key that starts with that prefix and shows the highest number. It shows `None yet` when nothing is stored. Do not add another script for a single game.

`/games/` is already linked from the Projects page. Leave that link in place.

## Shared modules

Import these from the game page. Paths start with `/games/shared/` so they resolve on GitHub Pages.

- `tilt.js` turns a flat phone into screen-relative steering. Control is the lean away from a baseline captured at Start (and again on Recenter, when the screen rotates, or when the rotation changes), not an absolute angle. It maps beta/gamma through `screen.orientation.angle`, applies a small dead zone, and keeps the gain from `tuning.js`. Right on the rotated screen stays right. There is no invert control. Games that slide or fly use `rampSpeed` with that same tuning: a power curve keeps small leans slow, speed builds while the lean is held, and release or reverse stops without passing the new target. Keyboard and touch override the sensor. Core Pilot turret mode reads `wheel()` instead: clockwise or counterclockwise rotation in the screen plane, calibrated when the turret starts, so a steering-wheel twist aims left or right even when the phone is held at a viewing angle.
- `tilt.js` also smooths the angle before the dead zone with a one-euro filter (`createOneEuro`, `SMOOTHING`: `minCutoff` 1.0 Hz, `beta` 0.15, `dCutoff` 0.3 Hz). A shaky plank hold is calmed, and a real lean still arrives in about 100 ms. The filter resets on Recenter, rotation, and layout changes.
- `face.js` is Face Mode: a front-camera tracker for a floor plank with the phone lying flat under the face. It lazy-loads a local MediaPipe BlazeFace detector from `games/shared/vendor/` and falls back to the plain-JS tracker if that runtime cannot start. The shared setting `games.settings.inputMode` is `board` (default) or `face`. `/games/` has Board Mode and Face Mode buttons. Face Mode lists only side-to-side games, in this order: Color Runner, Math Gate Runner, Sky Glide, Basket Catch, and Stacker. Board Mode lists every game with Core Pilot first. A 2D game opened while Face Mode is saved plays with Board Mode for that visit and leaves the saved choice alone. Lateral games keep the Board / Face chips on the start screen. When Face Mode is selected, opening a lateral game starts the camera and face model on page load. Choosing Face Mode on `/games/` prefetches the local face model, and tapping a game tile asks for camera permission, then stops those tracks so the camera is not left running on the list. If the browser needs a user gesture, Play retries the camera. Play then shows a large live preview and waits until the camera and tracker are ready. The round starts only after the player taps Tap to start. There is no automatic 3-2-1 countdown in Face Mode. Board Mode still uses 3-2-1. At the tap, the neutral pose locks and the preview shrinks to a corner thumbnail. Face Mode maps head shift to the same `createTilt` stick, recenters on the existing Recenter flow, and stops the camera when leaving Face Mode, on `pagehide`, or when the page is hidden.
- `theme.js` is the one palette (`PALETTE`) with the canvas helpers `paintBackdrop`, `halo` (soft glow on a moving object, no `shadowBlur`), and `glow`. The same colors are the `--g-*` variables at the top of `game.css`. Change both together; a test checks they match. Use these instead of new hex colors.
- `near.js` is the near-miss gate. `trackNearMiss(body, dist, nearR, vulnerable)` arms `body` when it enters `nearR` while `vulnerable` is true, and returns true once when that body leaves the radius still armed. Pass `vulnerable` false while the player is invulnerable so the arm clears. Score a true result with `view.set`, a whoosh, and a pop-up. Do not use `view.add` for it: that climbs the combo streak.
- `fx.js` is the shared game feel: particle bursts, floating score pop-ups (they can take a scale), and the red flash with a small screen shake on a hit. `shell.js` owns it. Call `view.add(n, x, y)` with the spot where it happened (and an optional burst color as a fourth argument) and a catch or hit shows and sounds right there. A negative `n` is a hit: it resets the combo, plays the hit sound, and freezes the playfield for `HITSTOP_SECONDS` (70 ms). Positive adds climb a combo, raise the catch pitch, and from ×2 show a growing `×n` pop. `view.miss()` resets the combo with a miss sound. `view.breakCombo()` resets it quietly. `view.boost(x, y)` is the positive juice when a game sets the score itself. `view.set(n)` stays silent. `view.hum(hz, vol)` holds a rising tone; pass `0` to release it. Reduced-motion drops the shake, softens the flash, and skips confetti.
- `audio.js` makes the short Web Audio tones (`catch`, `hit`, `beep`, `go`, `level`, `miss`, `whoosh`, and `tick(hz)`). `play(name, pitch)` scales a tone. The audio context is only created inside a pointerdown, touchstart, or click (Play, the speaker button, or any later tap), never before a gesture. That unlock resumes a `suspended` or `interrupted` context, plays a silent buffer, and sets `navigator.audioSession.type` to `playback` when the API exists so iOS Safari is not silenced by the mute switch. The mute choice is stored at `games.settings.sound` (`off` or `on`), shared by every game. Use `view.play(name)` for an extra sound.
- `haptics.js` is an optional `navigator.vibrate()` pulse: light on a positive event, heavier on a hit. The start screen has a haptics toggle stored at `games.settings.haptics`. Where vibrate is missing (iOS Safari) or throws, the call is a no-op.
- `tuning.js` holds `DEFAULT_TUNING`. Every game uses it. `OVERRIDES` is a small per-slug map for the few numbers that should differ. `sensitivity` is `1` and `sensitivityY` is `1.8`. Left/right tilt in `tilt.js` is full at 14° (`deadZone` 1.5° plus `rangeX` 12.5°). Up/down is full at about 9.3° (`rangeY` 14° with `sensitivityY` 1.8). Trace is the only override: `sensitivityX` 1.93 so a position cursor still saturates at ±8°. The speed ramp lives there too: `power` 1.8, `dead` 0.06, `accel` 1.15, `brake` 5.5, `boost` 2.5, `cruise` 2.4. A full stick is full speed; the power curve keeps a half stick near a quarter of that speed.
- `modes.js` builds the Free Play count-up and Timed count-down clock. The visible time is `03:12`; the accessible name is `Elapsed` or `Time left`.
- `best.js` reads and writes `games.<slug>.best.free` and `games.<slug>.best.timed.<seconds>`. The first finished score is stored even when it is 0 or negative.
- `menu.js` keeps the games list in portrait until a game opens. `shell.js` calls `markGameOpened()` for every tilt game, including Core Pilot, which stores the time at `games.settings.consoleAt`. For the next two hours `readConsoleRotation()` returns the last rotation (`games.settings.console`), and opening another game restarts the window. With no time stored, a missing or corrupt time, a time in the future, or two hours gone, the list is portrait again. The list's own Rotate button still turns it for the current visit.
- `menu.js` stores each game at `games.<slug>.settings`. A game with no record yet inherits `games.settings.mode`, `games.settings.duration`, and `games.settings.layout` (`left` is 90°, `right` is 270°). `settingsSummary` renders a line such as `Timed 60s · Rotated 90°`.
- `shell.js` and `game.css` are the shared start screen, HUD, pause sheet, and summary. Every tilt game, including Core Pilot, calls `mountGame`. The start screen has Play, Rotate (90° clockwise), sound, haptics, and Board / Face. During a round, tap the playfield to pause. Escape and P do the same. The sound button in the HUD does not pause. The pause sheet has Resume, End game, Rotate, Recenter, Restart, and Back to games. End game opens the same summary as the timer running out, in Free Play and Timed. Gameplay must not require a tap during the round. The summary counts the score up, and a new best throws confetti.

```javascript
import { mountGame } from "/games/shared/shell.js";

mountGame({
  slug: "your-slug",
  title: "Your Game",
  blurb: "One sentence. Name the exercise.",
  game: {
    begin(view) {},
    layout(view) {},
    step(view) {
      view.add(1);
      view.ctx.fillText(view.stick.x, 16, view.safe);
    }
  }
});
```

`view` has `w`, `h`, `safe`, `dt`, `stick` (`x` and `y` in -1..1), `score`, `add(n)`, and `set(n)`. Link `/games/shared/game.css`. Register the card on `games/index.html`.

Current plank games: Core Pilot, Marble Maze, Tilt Snake, Stacker, Trace, Lean Simon, Basket Catch, Spirit Level, Sky Glide, Beat Lean, Lock-On, Spotlight Hunt, Color Runner, and Math Gate Runner. Color Runner and Math Gate Runner share the looping highway in `games/shared/road.js`. Marble Maze builds each level with `generateMaze` in `games/shared/maze.js`. Random mode draws a fresh seed, so a new game is not one fixed sequence. Daily Maze repeats the board for the local calendar day and keeps that day's best time and score in `localStorage`. That is a perfect maze: one corridor from start to exit, wide enough for the ball, and holes only off that path. Later levels add ice, sand, conveyors, timed gates, a switch shortcut, warp portals, and bumpers. Three gems unlock the exit. A fourth risk gem is optional. A hole returns the marble to the start and keeps those gems. Wall colors change every two levels, and a personal-best pacer appears once a best is saved.

```javascript
import { createTilt } from "/games/shared/tilt.js";
import { tuningFor } from "/games/shared/tuning.js";
import { clockParts } from "/games/shared/modes.js";
import { recordScore } from "/games/shared/best.js";

const tilt = createTilt({ tuning: tuningFor("your-slug") });
tilt.attachKeyboard();
tilt.attachPointer(document.querySelector("canvas"));

document.getElementById("startBtn").addEventListener("click", () => {
  tilt.requestPermission().then(() => {
    tilt.start();
    tilt.recenter();
  });
});
document.getElementById("recenterBtn").addEventListener("click", () => tilt.recenter());

function frame(mode, elapsed, duration) {
  const stick = tilt.read(); // stick.x and stick.y are -1..1
  const clock = clockParts(mode, elapsed, duration);
  clock.text; // "03:12" or "00:45"
}
```

`createTilt()` also returns `calibrate` (same as `recenter`), `settings`, and `usingMotion`. Put a `type="button"` Recenter control in the pause sheet. Gain lives in `games/shared/tuning.js`.

## Required behavior

Portrait and landscape both have to work.

- Listen for `resize`, `orientationchange`, and `screen.orientation` changes.
- Resize the canvas to the viewport and scale the backing store with `devicePixelRatio`.
- A resize must not reset the score, the clock, or the mode. Move existing objects into the new viewport.
- Keep the HUD on screen in both orientations, including notches (`viewport-fit=cover` and `env(safe-area-inset-*)`). The pause sheet and the summary have to fit without scrolling, including iPhone 16 landscape (`852×393` and about `852×320` once Safari chrome is in) with safe-area insets.
- Text that the player reads is at least 16px. Buttons are at least 44 by 44 pixels.
- Every `<button>` has `type="button"`.

Two modes, chosen on the start screen before play:

- **Free Play** has no limit. The clock counts up from `00:00` and shows the time alone, such as `03:12`. The player stops it by tapping the playfield and choosing End game.
- **Timed** counts down from a duration the player picks (1, 2, 3, and 5 minutes is the set Core Pilot uses; default 1). It shows the time left, such as `00:45`, and ends at `00:00`. The last 10 seconds use a quiet amber cue on the same dark pill.
- The clock pill matches the score pill. Screen readers still hear `Elapsed` or `Time left` with the time.

Best scores:

- Store them in `localStorage`.
- Free Play: `games.<slug>.best.free`
- Timed: `games.<slug>.best.timed.<seconds>` so each duration has its own best. A 60 second game uses `games.<slug>.best.timed.60`.
- Show the best for the selected mode on the start screen and in the HUD.
- When the session ends, show the score, the time, and the best on the summary, and show that best on the start screen and the HUD. The first finished score is the best even when it is 0 or negative. A later score replaces it only when it is higher.

Exercise games do not end when the player makes a mistake. A hit subtracts points, flashes or shakes the screen, and opens a short invulnerability window. Play continues. Ending the session is End game on the pause sheet, or the Timed clock reaching `00:00`. Both open the same summary.

Do not request fonts from Google or any other CDN. `test/site.test.js` fails if a page contains `fonts.googleapis.com` or `fonts.gstatic.com`. Use a system font stack. The site faces (`Body Gothic`, `Title Slab`) are only available to pages that link `/style.css`. A self-contained game does not.

No remote script, image, or stylesheet.

## Offline

`/games/` is an installable web app. `games/manifest.webmanifest` scopes it to `/games/`. `games/sw.js` precaches the list, every game page, shared modules, shots, and the icons, then keeps later `/games/` files in that cache. HTML navigations are network-first with a cache fallback. Other same-origin `/games/` assets use stale-while-revalidate. `games/shared/pwa.js` registers the worker with `{ scope: "/games/" }`. Load that file with `<script src="/games/shared/pwa.js"></script>`. Do not register the worker from an inline script.

Each games HTML page includes:

```html
<meta name="theme-color" content="#070712">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="/games/manifest.webmanifest">
<link rel="apple-touch-icon" href="/games/apple-touch-icon.png" sizes="180x180">
```

When you add a game, add its page, directory URL, and shots to the `PRECACHE` list in `games/sw.js`, and bump `CACHE` if the offline set changes.

## Checklist

- [ ] `games/<slug>/index.html` calls `mountGame` from `/games/shared/shell.js`, or imports tilt, modes, and best itself.
- [ ] The game page has the offline manifest tags and loads `/games/shared/pwa.js`. Its URLs are in the `games/sw.js` precache list.
- [ ] The game is a card on `games/index.html` with name, description, exercise, and `data-best-prefix`.
- [ ] Portrait and landscape both work, and a live resize does not wipe the session.
- [ ] Free Play counts up and Timed counts down. The HUD shows the time alone on a dark pill.
- [ ] Best scores use `games.<slug>.best.free` and `games.<slug>.best.timed.<seconds>`.
- [ ] A mistake is a penalty, not a game over.
- [ ] Every button has `type="button"`.
- [ ] No Google Fonts, no CDN.
- [ ] `npm ci` then `npm run check` passes.
- [ ] If `test/site.test.js` lists pages or URLs, add the new page.

## Starter skeleton

`mountGame` games pause from a playfield tap and end from the pause sheet. This skeleton is the manual frame, with its own End button, for a page that does not call `mountGame`.

Replace `SLUG` and the copy, then fill in the playfield.

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Game name</title>
<link rel="canonical" href="/games/SLUG/">
<meta name="theme-color" content="#070712">
<meta name="apple-mobile-web-app-capable" content="yes">
<link rel="manifest" href="/games/manifest.webmanifest">
<link rel="apple-touch-icon" href="/games/apple-touch-icon.png" sizes="180x180">
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    height: 100%;
    height: 100dvh;
    overflow: hidden;
    background: #0a0a1a;
    color: #fff;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  canvas { display: block; width: 100%; height: 100%; }
  #hud {
    position: absolute;
    top: 0; left: 0; right: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding: max(8px, env(safe-area-inset-top)) 10px 8px;
    pointer-events: none;
  }
  .clock-up, .clock-down { color: #f4f7ff; background: rgba(10, 12, 24, 0.55); }
  .clock-low { color: #ffe2a0; }
  .clock-up, .clock-down {
    border-radius: 999px;
    padding: 6px 12px;
    font-size: 20px;
    font-weight: 800;
  }
  button {
    min-width: 44px;
    min-height: 44px;
    font-size: 18px;
  }
  #endBtn { pointer-events: auto; margin-left: auto; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<canvas id="gameCanvas">Game name draws here.</canvas>
<div id="hud">
  <p>Score <span id="score">0</span></p>
  <p>Best <span id="best">None yet</span></p>
  <p id="clock" class="clock-up">00:00</p>
  <button type="button" id="endBtn" hidden>End</button>
</div>
<div id="startScreen">
  <h1>Game name</h1>
  <p>One sentence. Name the exercise.</p>
  <div role="group" aria-label="Mode">
    <button type="button" id="modeFree" aria-pressed="true">Free Play</button>
    <button type="button" id="modeTimed" aria-pressed="false">Timed</button>
  </div>
  <div id="durationRow" role="group" aria-label="Duration" hidden>
    <button type="button" data-seconds="60" aria-pressed="true">1 min</button>
    <button type="button" data-seconds="120">2 min</button>
    <button type="button" data-seconds="180">3 min</button>
    <button type="button" data-seconds="300">5 min</button>
  </div>
  <p id="clockPreview" class="clock-up">00:00</p>
  <p>Best <span id="startBest">None yet</span></p>
  <button type="button" id="startBtn">Start</button>
  <a href="/games/">All games</a>
</div>
<div id="summaryScreen" hidden>
  <h1 id="summaryTitle" tabindex="-1">Session complete</h1>
  <p id="newBest" hidden>New best!</p>
  <p>Score <span id="finalScore">0</span></p>
  <p id="finalTime">Time 00:00</p>
  <p>Best <span id="finalBest">None yet</span></p>
  <button type="button" id="againBtn">Play again</button>
</div>
<script type="module">
import { createTilt } from "/games/shared/tilt.js";
import { tuningFor } from "/games/shared/tuning.js";
import { clockParts } from "/games/shared/modes.js";
import { recordScore } from "/games/shared/best.js";

const SLUG = "SLUG";
let mode = "free";
let duration = 60;
let running = false;
let score = 0;
let elapsedMs = 0;
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const tilt = createTilt({ tuning: tuningFor(SLUG) });
tilt.attachKeyboard();
tilt.attachPointer(canvas);

function onResize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  /* Reposition the playfield. Do not reset score, elapsedMs, or mode. */
}

function penalize() {
  score = Math.max(0, score - 100);
  /* Flash or shake, then a short invulnerability window. Do not end the session. */
}

function finishSession() {
  if (!running) return;
  running = false;
  recordScore(SLUG, mode, duration, score);
  document.getElementById("summaryScreen").hidden = false;
}

document.getElementById("endBtn").addEventListener("click", finishSession);
document.getElementById("recenterBtn").addEventListener("click", () => tilt.recenter());
document.getElementById("startBtn").addEventListener("click", () => {
  tilt.requestPermission().then(() => {
    tilt.start();
    tilt.recenter();
    running = true;
    elapsedMs = 0;
    score = 0;
    document.getElementById("endBtn").hidden = false;
    document.getElementById("startScreen").hidden = true;
  });
});
window.addEventListener("resize", onResize);
window.addEventListener("orientationchange", onResize);
if (screen.orientation) screen.orientation.addEventListener("change", onResize);
onResize();

let last = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (running && !document.hidden) {
    const stick = tilt.read();
    elapsedMs += dt * 1000;
    const clock = clockParts(mode, elapsedMs / 1000, duration);
    if (clock.done) finishSession();
    const el = document.getElementById("clock");
    el.className = clock.className;
    el.textContent = clock.text;
    /* Move the player with stick.x and stick.y. Both are -1..1. */
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
</script>
<script src="/games/shared/pwa.js"></script>
</body>
</html>
```
