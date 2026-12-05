/** Spirit Level rules. The bubble is inside the zone, or it is not. */

export function insideZone(bx, by, zx, zy, radius) {
  return Math.hypot(bx - zx, by - zy) <= radius;
}

export function stepGauge(gauge, inside, dt) {
  const next = inside ? gauge + 0.42 * dt : gauge - 0.16 * dt;
  return Math.max(0, Math.min(1, next));
}

export function zoneRadius(clears) {
  return Math.max(26, 88 - clears * 5);
}

export function zoneSpeed(clears) {
  return 14 + clears * 3;
}
