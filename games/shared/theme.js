/**
 * One palette for every game. The same values are CSS variables on :root
 * in game.css (--g-bg-0 and so on); a test keeps the two lists in sync.
 * Canvas code cannot read CSS variables cheaply, so games import PALETTE.
 */
export const PALETTE = {
  bg0: "#070713",
  bg1: "#0a0a1a",
  bg2: "#151338",
  cyan: "#00f0ff",
  violet: "#7b68ee",
  mint: "#7dffe8",
  amber: "#ffb020",
  red: "#ff3b4e",
  green: "#5dff9a",
  ink: "#ffffff",
  wall: "#243044",
  floor: "#12182a"
};

/** "#rrggbb" and an alpha 0..1 become "rgba(r, g, b, a)". */
export function rgba(hex, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  const a = alpha == null ? 1 : Math.max(0, Math.min(1, alpha));
  if (!m) return "rgba(255, 255, 255, " + a + ")";
  const n = parseInt(m[1], 16);
  return "rgba(" + ((n >> 16) & 255) + ", " + ((n >> 8) & 255) + ", " + (n & 255) + ", " + a + ")";
}

let backdrop = null;

/**
 * The shared gradient behind every game: deep blue at the top fading to
 * near black, with a soft violet bloom. The gradient is rebuilt only when
 * the size changes.
 */
export function paintBackdrop(ctx, w, h) {
  if (!backdrop || backdrop.ctx !== ctx || backdrop.w !== w || backdrop.h !== h) {
    const base = ctx.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, PALETTE.bg2);
    base.addColorStop(0.55, PALETTE.bg1);
    base.addColorStop(1, PALETTE.bg0);
    const bloom = ctx.createRadialGradient(w * 0.5, h * 0.38, 0, w * 0.5, h * 0.38, Math.max(w, h) * 0.7);
    bloom.addColorStop(0, rgba(PALETTE.violet, 0.16));
    bloom.addColorStop(1, rgba(PALETTE.violet, 0));
    backdrop = { ctx: ctx, w: w, h: h, base: base, bloom: bloom };
  }
  ctx.fillStyle = backdrop.base;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = backdrop.bloom;
  ctx.fillRect(0, 0, w, h);
}

/** Soft round glow without shadowBlur, so it stays cheap on phones. */
export function halo(ctx, x, y, radius, color, strength) {
  const k = strength == null ? 0.55 : strength;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, rgba(color, k));
  g.addColorStop(0.45, rgba(color, k * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Run draw() with a soft shadow glow around whatever it paints. Use it on
 * the few moving objects, not on every tile.
 */
export function glow(ctx, color, blur, draw) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  draw();
  ctx.restore();
}
