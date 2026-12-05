/** Lock-On rules. Armored targets need a steady hold of 2, 3, or 4 seconds. */

export function holdSeconds(index) {
  return 2 + (Math.abs(index) % 3);
}

export function lockedOn(cx, cy, tx, ty, radius) {
  return Math.hypot(cx - tx, cy - ty) <= radius;
}
