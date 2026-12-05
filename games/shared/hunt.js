/** Spotlight Hunt scenes. Seeded so a test can name the target. */

export const HUNT_SHAPES = ["circle", "square", "diamond", "triangle"];
export const HUNT_COLORS = [
  { name: "red", hex: "#ff3b30" },
  { name: "gold", hex: "#ffb020" },
  { name: "cyan", hex: "#7dffe8" },
  { name: "violet", hex: "#c9a6ff" }
];

function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeScene(seed) {
  const rand = rng(seed || 1);
  const objects = [];
  const used = new Set();
  for (let i = 0; i < 5; i++) {
    let shape = HUNT_SHAPES[Math.floor(rand() * HUNT_SHAPES.length)];
    let color = HUNT_COLORS[Math.floor(rand() * HUNT_COLORS.length)];
    let key = shape + color.name;
    let guard = 0;
    while (used.has(key) && guard < 8) {
      shape = HUNT_SHAPES[Math.floor(rand() * HUNT_SHAPES.length)];
      color = HUNT_COLORS[Math.floor(rand() * HUNT_COLORS.length)];
      key = shape + color.name;
      guard += 1;
    }
    used.add(key);
    objects.push({
      shape: shape,
      color: color.hex,
      name: color.name + " " + shape,
      x: 0.18 + rand() * 0.64,
      y: 0.28 + rand() * 0.5
    });
  }
  const target = objects[Math.floor(rand() * objects.length)];
  return { objects: objects, target: target };
}

export function onTarget(sx, sy, tx, ty, radius) {
  return Math.hypot(sx - tx, sy - ty) <= radius;
}
