/** Sky Glide rules. Speed starts gentle and caps. */

export function glideSpeed(elapsed) {
  return Math.min(96, 34 + elapsed * 0.85);
}

export function circlesHit(ax, ay, ar, bx, by, br) {
  return Math.hypot(ax - bx, ay - by) < ar + br;
}
