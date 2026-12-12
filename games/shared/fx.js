import { PALETTE, rgba } from "./theme.js";

/**
 * Game feel shared by every game: particle bursts, floating score pop-ups,
 * and a red flash with a small screen shake when a hit costs points.
 *
 * shell.js owns one of these per game. Call step(dt) once per frame, then
 * begin(ctx) before the game draws and end(ctx) after it. begin() shifts the
 * picture for the shake; end() draws particles and pop-ups on top and then
 * the red flash over everything.
 */

const MAX_PARTICLES = 160;
const MAX_POPS = 12;
const FLASH_SECONDS = 0.35;
const SHAKE_SECONDS = 0.3;

/** How long a negative impact freezes the playfield. Long enough to feel, short enough to stay in the flow. */
export const HITSTOP_SECONDS = 0.07;

export function prefersReducedMotion() {
  try {
    return typeof window !== "undefined" && !!window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (err) {
    return false;
  }
}

/**
 * @param {{ rand?: () => number, reduced?: boolean }} [options]
 */
export function createFx(options) {
  const opts = options || {};
  const rand = opts.rand || Math.random;
  const reduced = opts.reduced != null ? !!opts.reduced : prefersReducedMotion();
  let particles = [];
  let pops = [];
  let flash = 0;
  let shake = 0;
  let shakeX = 0;
  let shakeY = 0;

  /** Sparks fly out from a point. Colors default to mint. */
  function burst(x, y, color, count) {
    const n = Math.max(0, Math.min(count == null ? 14 : count, MAX_PARTICLES));
    const hue = color || PALETTE.mint;
    for (let i = 0; i < n; i++) {
      const angle = rand() * Math.PI * 2;
      const speed = 60 + rand() * 220;
      particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 30,
        life: 0,
        max: 0.35 + rand() * 0.4,
        size: 2 + rand() * 3,
        color: hue
      });
    }
    if (particles.length > MAX_PARTICLES) particles = particles.slice(particles.length - MAX_PARTICLES);
  }

  /** A short label that floats up and fades, like "+12". scale grows combo callouts. */
  function pop(x, y, text, color, scale) {
    const s = scale > 0 ? scale : 1;
    pops.push({
      x: x,
      y: y,
      text: String(text),
      color: color || PALETTE.mint,
      life: 0,
      max: 0.85 + Math.min(0.4, (s - 1) * 0.45),
      scale: s
    });
    if (pops.length > MAX_POPS) pops = pops.slice(pops.length - MAX_POPS);
  }

  /** Red flash and a small shake. Reduced motion keeps a softer flash and no shake. */
  function hit() {
    flash = reduced ? 0.5 : 1;
    shake = reduced ? 0 : 1;
  }

  function step(dt) {
    const d = Math.max(0, Math.min(0.1, Number(dt) || 0));
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += d;
      if (p.life >= p.max) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 260 * d;
      p.vx *= 1 - Math.min(1, 2.2 * d);
      p.x += p.vx * d;
      p.y += p.vy * d;
    }
    for (let j = pops.length - 1; j >= 0; j--) {
      pops[j].life += d;
      if (pops[j].life >= pops[j].max) pops.splice(j, 1);
    }
    flash = Math.max(0, flash - d / FLASH_SECONDS);
    shake = Math.max(0, shake - d / SHAKE_SECONDS);
    const mag = shake * shake * 9;
    shakeX = mag ? (rand() * 2 - 1) * mag : 0;
    shakeY = mag ? (rand() * 2 - 1) * mag : 0;
  }

  /** Start of a frame's drawing. Applies the shake offset. */
  function begin(ctx) {
    ctx.save();
    if (shakeX || shakeY) ctx.translate(shakeX, shakeY);
  }

  /** End of a frame's drawing. Particles, pop-ups, then the red flash. */
  function end(ctx, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const t = 1 - p.life / p.max;
      ctx.fillStyle = rgba(p.color, Math.max(0, t));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (pops.length) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      for (let j = 0; j < pops.length; j++) {
        const q = pops[j];
        const s = q.scale > 0 ? q.scale : 1;
        ctx.font = "800 " + Math.round(24 * s) + "px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.lineWidth = 4 + s;
        const t = q.life / q.max;
        const x = Math.max(28, Math.min(w - 28, q.x));
        const y = q.y - 56 * (1 - Math.pow(1 - t, 2));
        ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
        ctx.strokeStyle = "rgba(7, 7, 19, 0.85)";
        ctx.strokeText(q.text, x, y);
        ctx.fillStyle = q.color;
        ctx.fillText(q.text, x, y);
      }
      ctx.restore();
    }
    ctx.restore();
    if (flash > 0) {
      ctx.save();
      ctx.fillStyle = rgba(PALETTE.red, 0.38 * flash);
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  function reset() {
    particles = [];
    pops = [];
    flash = 0;
    shake = 0;
    shakeX = 0;
    shakeY = 0;
  }

  return {
    burst,
    pop,
    hit,
    step,
    begin,
    end,
    reset,
    state: function () {
      return { particles: particles.length, pops: pops.length, flash: flash, shake: shake, shakeX: shakeX, shakeY: shakeY };
    }
  };
}
