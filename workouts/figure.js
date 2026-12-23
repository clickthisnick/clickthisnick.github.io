/** Lifelike athletic figure with IK poses, studio lighting, and 60fps playback. */

export const JOINTS = [
  "head", "neck", "chest", "hip",
  "shL", "elL", "haL", "shR", "elR", "haR",
  "knL", "ftL", "knR", "ftR"
];

const FLOOR = 328;
const HEAD = 22;

function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function dist(a, b) { return Math.hypot(b.x - a.x, b.y - a.y); }
function add(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
function mul(a, s) { return { x: a.x * s, y: a.y * s }; }
function norm(v) {
  const m = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / m, y: v.y / m };
}
function perp(v) { return { x: -v.y, y: v.x }; }

export function smoothstep(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

function easeInOut(t) {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

/** Eccentric down, brief hold, concentric up. */
export function repCurve(phase) {
  const t = ((phase % 1) + 1) % 1;
  if (t < 0.42) return easeInOut(t / 0.42);
  if (t < 0.52) return 1;
  return 1 - easeInOut((t - 0.52) / 0.48);
}

export function phaseCue(phase, words) {
  const t = ((phase % 1) + 1) % 1;
  const labels = words || ["Lower", "Hold", "Drive"];
  if (t < 0.42) return labels[0];
  if (t < 0.52) return labels[1];
  return labels[2];
}

function ik2(root, target, len1, len2, bend) {
  const d = clamp(dist(root, target), 0.001, len1 + len2 - 0.01);
  const dir = norm(sub(target, root));
  const a = (len1 * len1 - len2 * len2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, len1 * len1 - a * a));
  const mid = add(root, mul(dir, a));
  const off = mul(perp(dir), h * (bend >= 0 ? 1 : -1));
  return add(mid, off);
}

function bone(from, angle, len) {
  return { x: from.x + Math.cos(angle) * len, y: from.y + Math.sin(angle) * len };
}

function skeleton(parts) {
  return parts;
}

function sideStand(opts) {
  const o = opts || {};
  const hip = o.hip || { x: 214, y: 214 };
  const lean = o.lean || 0;
  const chest = { x: hip.x + Math.sin(lean) * 62, y: hip.y - Math.cos(lean) * 62 };
  const neck = { x: chest.x + Math.sin(lean) * 18, y: chest.y - Math.cos(lean) * 18 };
  const head = { x: neck.x + Math.sin(lean) * 20, y: neck.y - Math.cos(lean) * 20 };
  const shN = { x: chest.x - 4, y: chest.y + 4 };
  const shF = { x: chest.x + 6, y: chest.y + 2 };
  const armN = o.armN || 1.35;
  const armF = o.armF || 1.45;
  const elN = bone(shN, armN, 36);
  const haN = o.handN || bone(elN, o.foreN || armN + 0.15, 34);
  const elF = bone(shF, armF, 36);
  const haF = o.handF || bone(elF, o.foreF || armF + 0.15, 34);
  const hipN = { x: hip.x - 3, y: hip.y + 2 };
  const hipF = { x: hip.x + 5, y: hip.y };
  const knN = o.knN || { x: hipN.x - 2, y: hipN.y + 54 };
  const knF = o.knF || { x: hipF.x + 2, y: hipF.y + 54 };
  const anN = o.anN || { x: knN.x - 2, y: FLOOR - 8 };
  const anF = o.anF || { x: knF.x + 2, y: FLOOR - 8 };
  return skeleton({
    view: "side",
    head, neck, chest, hip, shN, elN, haN, shF, elF, haF,
    hipN, knN, anN, toeN: { x: anN.x - 16, y: anN.y + 6 },
    hipF, knF, anF, toeF: { x: anF.x - 16, y: anF.y + 6 },
    effort: o.effort || 0
  });
}

function frontStand(opts) {
  const o = opts || {};
  const hip = o.hip || { x: 200, y: 214 };
  const chest = { x: hip.x, y: hip.y - 64 };
  const neck = { x: chest.x, y: chest.y - 18 };
  const head = { x: neck.x, y: neck.y - 20 };
  const shL = { x: chest.x - 28, y: chest.y + 4 };
  const shR = { x: chest.x + 28, y: chest.y + 4 };
  const elL = o.elL || { x: shL.x - 10, y: shL.y + 36 };
  const elR = o.elR || { x: shR.x + 10, y: shR.y + 36 };
  const haL = o.haL || { x: elL.x - 4, y: elL.y + 34 };
  const haR = o.haR || { x: elR.x + 4, y: elR.y + 34 };
  const hipL = { x: hip.x - 14, y: hip.y + 2 };
  const hipR = { x: hip.x + 14, y: hip.y + 2 };
  const knL = o.knL || { x: hipL.x - 2, y: hipL.y + 54 };
  const knR = o.knR || { x: hipR.x + 2, y: hipR.y + 54 };
  const anL = o.anL || { x: knL.x, y: FLOOR - 8 };
  const anR = o.anR || { x: knR.x, y: FLOOR - 8 };
  return skeleton({
    view: "front",
    head, neck, chest, hip,
    shN: shL, elN: elL, haN: haL, shF: shR, elF: elR, haF: haR,
    hipN: hipL, knN: knL, anN: anL, toeN: { x: anL.x - 12, y: anL.y + 6 },
    hipF: hipR, knF: knR, anF: anR, toeF: { x: anR.x + 12, y: anR.y + 6 },
    effort: o.effort || 0
  });
}

function plankPose(drop, knee) {
  const yBody = 236 + drop * 52;
  const head = { x: 74, y: yBody - 8 };
  const neck = { x: 96, y: yBody - 4 };
  const chest = { x: 136, y: yBody };
  const hip = { x: 214, y: yBody + 3 };
  const shN = { x: 140, y: yBody + 6 };
  const haN = { x: 140, y: FLOOR - 2 };
  const elN = ik2(shN, haN, 36, 34, 1);
  const shF = { x: 148, y: yBody + 4 };
  const haF = { x: 148, y: FLOOR - 2 };
  const elF = ik2(shF, haF, 36, 34, 1);
  const hipN = { x: hip.x, y: hip.y + 2 };
  const hipF = { x: hip.x + 6, y: hip.y };
  let knN, anN, knF, anF;
  if (knee) {
    knN = { x: 250, y: FLOOR - 12 };
    anN = { x: 278, y: FLOOR - 4 };
    knF = { x: 258, y: FLOOR - 12 };
    anF = { x: 286, y: FLOOR - 4 };
  } else {
    knN = { x: 268, y: yBody + 6 };
    knF = { x: 276, y: yBody + 5 };
    anN = { x: 322, y: FLOOR - 10 };
    anF = { x: 330, y: FLOOR - 10 };
  }
  return skeleton({
    view: "side", head, neck, chest, hip, shN, elN, haN, shF, elF, haF,
    hipN, knN, anN, toeN: { x: anN.x + 16, y: FLOOR - 2 },
    hipF, knF, anF, toeF: { x: anF.x + 16, y: FLOOR - 2 },
    effort: drop
  });
}

function squatPose(depth, jump) {
  const d = depth;
  const air = jump || 0;
  const hip = { x: 206 - d * 10, y: 214 + d * 52 - air * 46 };
  const chest = { x: hip.x + 10 + d * 8, y: hip.y - 62 + d * 4 };
  const neck = { x: chest.x + 2, y: chest.y - 18 };
  const head = { x: neck.x + 2, y: neck.y - 20 };
  const anN = { x: 188, y: FLOOR - 8 - air * 46 };
  const anF = { x: 214, y: FLOOR - 8 - air * 46 };
  const knN = ik2(hip, anN, 54, 52, 1);
  const knF = ik2({ x: hip.x + 6, y: hip.y }, anF, 54, 52, 1);
  const shN = { x: chest.x - 2, y: chest.y + 6 };
  const haN = { x: 168, y: chest.y + 28 };
  const elN = ik2(shN, haN, 34, 32, 1);
  return skeleton({
    view: "side", head, neck, chest, hip,
    shN, elN, haN, shF: { x: chest.x + 8, y: chest.y + 4 },
    elF: { x: chest.x + 28, y: chest.y + 30 }, haF: { x: chest.x + 36, y: chest.y + 52 },
    hipN: hip, knN, anN, toeN: { x: anN.x - 16, y: anN.y + 6 },
    hipF: { x: hip.x + 6, y: hip.y }, knF, anF, toeF: { x: anF.x - 16, y: anF.y + 6 },
    effort: d
  });
}

function lungePose(depth) {
  const d = depth;
  const hip = { x: 208, y: 214 + d * 28 };
  const chest = { x: 214, y: hip.y - 62 };
  const neck = { x: 216, y: chest.y - 18 };
  const head = { x: 216, y: neck.y - 20 };
  const anN = { x: 156, y: FLOOR - 8 };
  const anF = { x: 286, y: FLOOR - 8 };
  const knN = ik2(hip, anN, 54, 52, -1);
  const knF = { x: 268, y: hip.y + 58 + d * 8 };
  return skeleton({
    view: "side", head, neck, chest, hip,
    shN: { x: chest.x - 4, y: chest.y + 4 }, elN: { x: chest.x - 10, y: chest.y + 38 }, haN: { x: chest.x - 8, y: chest.y + 70 },
    shF: { x: chest.x + 8, y: chest.y + 2 }, elF: { x: chest.x + 16, y: chest.y + 36 }, haF: { x: chest.x + 18, y: chest.y + 68 },
    hipN: hip, knN, anN, toeN: { x: anN.x - 16, y: anN.y + 6 },
    hipF: { x: hip.x + 4, y: hip.y }, knF, anF, toeF: { x: anF.x + 10, y: anF.y + 4 },
    effort: d
  });
}

function bridgePose(lift) {
  const hipY = 292 - lift * 52;
  const hip = { x: 214, y: hipY };
  const chest = { x: 150, y: 286 - lift * 18 };
  const neck = { x: 112, y: 290 - lift * 8 };
  const head = { x: 86, y: 292 };
  const anN = { x: 286, y: FLOOR - 6 };
  const knN = ik2(hip, anN, 50, 48, -1);
  return skeleton({
    view: "side", head, neck, chest, hip,
    shN: { x: 142, y: 292 }, elN: { x: 128, y: 312 }, haN: { x: 118, y: FLOOR - 2 },
    shF: { x: 156, y: 290 }, elF: { x: 168, y: 312 }, haF: { x: 180, y: FLOOR - 2 },
    hipN: hip, knN, anN, toeN: { x: anN.x + 12, y: anN.y + 4 },
    hipF: { x: hip.x + 4, y: hip.y + 2 }, knF: { x: knN.x + 6, y: knN.y + 2 }, anF: { x: anN.x + 6, y: anN.y }, toeF: { x: anN.x + 18, y: anN.y + 4 },
    effort: lift
  });
}

const CLIP_FNS = {
  stand: { view: "front", pose: () => frontStand(), cue: ["Ready", "Ready", "Ready"] },
  "arm-circles": {
    view: "front",
    pose(phase) {
      const a = phase * Math.PI * 2;
      return frontStand({
        elL: { x: 150 + Math.cos(a) * 28, y: 128 + Math.sin(a) * 28 },
        haL: { x: 128 + Math.cos(a) * 46, y: 118 + Math.sin(a) * 46 },
        elR: { x: 250 - Math.cos(a) * 28, y: 128 + Math.sin(a) * 28 },
        haR: { x: 272 - Math.cos(a) * 46, y: 118 + Math.sin(a) * 46 },
        effort: 0.45
      });
    },
    cue: ["Circle", "Circle", "Circle"]
  },
  "shoulder-rolls": {
    view: "front",
    pose(phase) {
      const d = Math.sin(phase * Math.PI * 2) * 8;
      return frontStand({ hip: { x: 200, y: 214 + d * 0.2 }, effort: 0.3 });
    },
    cue: ["Roll", "Roll", "Roll"]
  },
  "torso-twist": {
    view: "front",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return frontStand({
        hip: { x: 200, y: 214 },
        haL: { x: 150 + s * 28, y: 176 },
        haR: { x: 250 + s * 28, y: 176 },
        effort: Math.abs(s)
      });
    },
    cue: ["Twist", "Switch", "Twist"]
  },
  "hip-circles": {
    view: "front",
    pose(phase) {
      const a = phase * Math.PI * 2;
      return frontStand({ hip: { x: 200 + Math.cos(a) * 10, y: 214 + Math.sin(a) * 6 }, effort: 0.4 });
    },
    cue: ["Circle", "Circle", "Circle"]
  },
  "leg-swings": {
    view: "side",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return sideStand({
        knF: { x: 230 + s * 28, y: 250 - Math.abs(s) * 10 },
        anF: { x: 248 + s * 46, y: 300 - Math.max(0, s) * 36 },
        effort: Math.abs(s)
      });
    },
    cue: ["Swing", "Switch", "Swing"]
  },
  march: {
    view: "side",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return sideStand({
        knN: { x: 200, y: 250 - Math.max(0, s) * 28 },
        anN: { x: 196, y: FLOOR - 8 - Math.max(0, s) * 28 },
        knF: { x: 228, y: 250 - Math.max(0, -s) * 28 },
        anF: { x: 232, y: FLOOR - 8 - Math.max(0, -s) * 28 },
        effort: Math.abs(s)
      });
    },
    cue: ["March", "March", "March"]
  },
  "high-knees": {
    view: "side",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return sideStand({
        hip: { x: 214, y: 206 },
        knN: { x: 198, y: 236 - Math.max(0, s) * 36 },
        anN: { x: 190, y: 300 - Math.max(0, s) * 40 },
        knF: { x: 236, y: 236 - Math.max(0, -s) * 36 },
        anF: { x: 248, y: 300 - Math.max(0, -s) * 40 },
        effort: Math.abs(s)
      });
    },
    cue: ["Drive", "Switch", "Drive"]
  },
  "jumping-jack": {
    view: "front",
    pose(phase) {
      const open = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      return frontStand({
        hip: { x: 200, y: 214 - open * 8 },
        haL: { x: 150 - open * 28, y: 176 - open * 110 },
        haR: { x: 250 + open * 28, y: 176 - open * 110 },
        elL: { x: 156 - open * 18, y: 150 - open * 50 },
        elR: { x: 244 + open * 18, y: 150 - open * 50 },
        anL: { x: 186 - open * 36, y: FLOOR - 8 },
        anR: { x: 214 + open * 36, y: FLOOR - 8 },
        knL: { x: 184 - open * 28, y: 268 },
        knR: { x: 216 + open * 28, y: 268 },
        effort: open
      });
    },
    cue: ["Open", "Hold", "Close"]
  },
  "step-jack": {
    view: "front",
    pose(phase) {
      const open = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      return frontStand({
        haL: { x: 156 - open * 18, y: 176 - open * 80 },
        haR: { x: 244 + open * 18, y: 176 - open * 80 },
        anL: { x: 186 - open * 28, y: FLOOR - 8 },
        anR: { x: 214 + open * 28, y: FLOOR - 8 },
        effort: open
      });
    },
    cue: ["Step", "Reach", "Return"]
  },
  squat: { view: "side", pose: (p) => squatPose(repCurve(p), 0), cue: ["Sit", "Hold", "Drive"] },
  "squat-pulse": { view: "side", pose: (p) => squatPose(0.72 + Math.sin(p * Math.PI * 2) * 0.12, 0), cue: ["Pulse", "Pulse", "Pulse"] },
  "jump-squat": {
    view: "side",
    pose(phase) {
      const t = ((phase % 1) + 1) % 1;
      if (t < 0.35) return squatPose(easeInOut(t / 0.35), 0);
      if (t < 0.7) return squatPose(0.15, Math.sin(((t - 0.35) / 0.35) * Math.PI));
      return squatPose(easeInOut((t - 0.7) / 0.3), 0);
    },
    cue: ["Load", "Jump", "Land"]
  },
  lunge: { view: "side", pose: (p) => lungePose(repCurve(p)), cue: ["Drop", "Hold", "Drive"] },
  "side-lunge": {
    view: "front",
    pose(phase) {
      const d = repCurve(phase);
      return frontStand({
        hip: { x: 200 - d * 28, y: 214 + d * 28 },
        knL: { x: 150 - d * 20, y: 268 + d * 8 },
        anL: { x: 132 - d * 24, y: FLOOR - 8 },
        knR: { x: 230, y: 268 },
        anR: { x: 248, y: FLOOR - 8 },
        effort: d
      });
    },
    cue: ["Sit", "Hold", "Drive"]
  },
  "glute-bridge": { view: "side", pose: (p) => bridgePose(repCurve(p)), cue: ["Lift", "Squeeze", "Lower"] },
  "calf-raise": {
    view: "side",
    pose(phase) {
      const d = repCurve(phase);
      return sideStand({
        hip: { x: 214, y: 214 - d * 16 },
        anN: { x: 196, y: FLOOR - 8 - d * 14 },
        anF: { x: 222, y: FLOOR - 8 - d * 14 },
        effort: d
      });
    },
    cue: ["Rise", "Hold", "Lower"]
  },
  "wall-sit": {
    view: "side",
    pose() {
      return squatPose(0.92, 0);
    },
    cue: ["Hold", "Hold", "Hold"]
  },
  "push-up": { view: "side", pose: (p) => plankPose(repCurve(p), false), cue: ["Lower", "Hold", "Push"] },
  "knee-push-up": { view: "side", pose: (p) => plankPose(repCurve(p), true), cue: ["Lower", "Hold", "Push"] },
  "wall-push-up": {
    view: "side",
    pose(phase) {
      const d = repCurve(phase);
      return sideStand({
        hip: { x: 214 - d * 16, y: 214 },
        lean: 0.18 + d * 0.12,
        handN: { x: 128, y: 156 },
        handF: { x: 136, y: 156 },
        effort: d
      });
    },
    cue: ["In", "Hold", "Press"]
  },
  "pike-push-up": {
    view: "side",
    pose(phase) {
      const d = repCurve(phase);
      const hip = { x: 214, y: 168 };
      const chest = { x: 156, y: 214 + d * 22 };
      return skeleton({
        view: "side",
        head: { x: 108, y: 250 + d * 28 }, neck: { x: 128, y: 236 + d * 24 }, chest, hip,
        shN: { x: 150, y: 230 + d * 18 }, haN: { x: 118, y: FLOOR - 2 },
        elN: ik2({ x: 150, y: 230 + d * 18 }, { x: 118, y: FLOOR - 2 }, 34, 32, 1),
        shF: { x: 160, y: 228 + d * 18 }, haF: { x: 128, y: FLOOR - 2 },
        elF: ik2({ x: 160, y: 228 + d * 18 }, { x: 128, y: FLOOR - 2 }, 34, 32, 1),
        hipN: hip, knN: { x: 248, y: 230 }, anN: { x: 276, y: FLOOR - 6 }, toeN: { x: 290, y: FLOOR - 2 },
        hipF: { x: 220, y: 170 }, knF: { x: 256, y: 232 }, anF: { x: 284, y: FLOOR - 6 }, toeF: { x: 298, y: FLOOR - 2 },
        effort: d
      });
    },
    cue: ["Lower", "Hold", "Press"]
  },
  "shoulder-tap": {
    view: "side",
    pose(phase) {
      const base = plankPose(0.04, false);
      const tap = Math.sin(phase * Math.PI * 2) > 0;
      if (tap) {
        base.haF = { x: 150, y: 236 };
        base.elF = { x: 168, y: 214 };
      }
      base.effort = tap ? 0.8 : 0.3;
      return base;
    },
    cue: ["Tap", "Switch", "Tap"]
  },
  plank: { view: "side", pose: (p) => plankPose(0.02 + Math.sin(p * Math.PI * 2) * 0.015, false), cue: ["Hold", "Breathe", "Hold"] },
  "side-plank": {
    view: "front",
    pose(phase) {
      const lift = 0.5 + Math.sin(phase * Math.PI * 2) * 0.04;
      return skeleton({
        view: "front",
        head: { x: 96, y: 176 }, neck: { x: 118, y: 190 }, chest: { x: 156, y: 210 }, hip: { x: 214, y: 236 - lift * 8 },
        shN: { x: 148, y: 220 }, elN: { x: 128, y: 268 }, haN: { x: 118, y: FLOOR - 2 },
        shF: { x: 168, y: 196 }, elF: { x: 176, y: 150 }, haF: { x: 184, y: 112 },
        hipN: { x: 214, y: 238 }, knN: { x: 262, y: 276 }, anN: { x: 304, y: FLOOR - 6 }, toeN: { x: 318, y: FLOOR - 2 },
        hipF: { x: 220, y: 240 }, knF: { x: 268, y: 280 }, anF: { x: 310, y: FLOOR - 6 }, toeF: { x: 324, y: FLOOR - 2 },
        effort: 0.7
      });
    },
    cue: ["Hold", "Breathe", "Hold"]
  },
  superman: {
    view: "side",
    pose(phase) {
      const d = repCurve(phase);
      return skeleton({
        view: "side",
        head: { x: 78, y: 292 - d * 24 }, neck: { x: 104, y: 292 - d * 18 }, chest: { x: 148, y: 292 - d * 10 }, hip: { x: 214, y: 296 },
        shN: { x: 136, y: 296 - d * 16 }, elN: { x: 108, y: 300 - d * 36 }, haN: { x: 82, y: 304 - d * 52 },
        shF: { x: 156, y: 296 - d * 16 }, elF: { x: 184, y: 300 - d * 36 }, haF: { x: 210, y: 304 - d * 52 },
        hipN: { x: 214, y: 298 }, knN: { x: 256, y: 300 - d * 18 }, anN: { x: 300, y: 304 - d * 36 }, toeN: { x: 314, y: 306 - d * 36 },
        hipF: { x: 220, y: 300 }, knF: { x: 262, y: 302 - d * 18 }, anF: { x: 306, y: 306 - d * 36 }, toeF: { x: 320, y: 308 - d * 36 },
        effort: d
      });
    },
    cue: ["Lift", "Hold", "Lower"]
  },
  "snow-angel": {
    view: "side",
    pose(phase) {
      const d = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
      return skeleton({
        view: "side",
        head: { x: 78, y: 288 }, neck: { x: 104, y: 290 }, chest: { x: 148, y: 292 }, hip: { x: 214, y: 296 },
        shN: { x: 136, y: 292 }, elN: { x: 112, y: 300 - d * 48 }, haN: { x: 90, y: 312 - d * 80 },
        shF: { x: 158, y: 292 }, elF: { x: 184, y: 300 - d * 48 }, haF: { x: 208, y: 312 - d * 80 },
        hipN: { x: 214, y: 298 }, knN: { x: 258, y: 300 }, anN: { x: 302, y: 304 }, toeN: { x: 316, y: 306 },
        hipF: { x: 220, y: 300 }, knF: { x: 264, y: 302 }, anF: { x: 308, y: 306 }, toeF: { x: 322, y: 308 },
        effort: d
      });
    },
    cue: ["Sweep", "Reach", "Return"]
  },
  "mountain-climber": {
    view: "side",
    pose(phase) {
      const base = plankPose(0.02, false);
      const s = Math.sin(phase * Math.PI * 2);
      if (s > 0) {
        base.knN = { x: 196, y: 292 };
        base.anN = { x: 176, y: 308 };
      } else {
        base.knF = { x: 204, y: 292 };
        base.anF = { x: 184, y: 308 };
      }
      base.effort = Math.abs(s);
      return base;
    },
    cue: ["Drive", "Switch", "Drive"]
  },
  burpee: {
    view: "side",
    pose(phase) {
      const t = ((phase % 1) + 1) % 1;
      if (t < 0.22) return squatPose(easeInOut(t / 0.22), 0);
      if (t < 0.42) return plankPose(0.05, false);
      if (t < 0.62) return squatPose(0.9, 0);
      if (t < 0.82) return squatPose(0.1, Math.sin(((t - 0.62) / 0.2) * Math.PI));
      return sideStand();
    },
    cue: ["Drop", "Plank", "Jump"]
  },
  "squat-thrust": {
    view: "side",
    pose(phase) {
      const t = ((phase % 1) + 1) % 1;
      if (t < 0.5) return plankPose(0.04, false);
      return squatPose(0.88, 0);
    },
    cue: ["Out", "Hold", "In"]
  },
  bicycle: {
    view: "side",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return skeleton({
        view: "side",
        head: { x: 96, y: 250 }, neck: { x: 118, y: 258 }, chest: { x: 156, y: 276 }, hip: { x: 214, y: 300 },
        shN: { x: 146, y: 268 }, elN: { x: 128, y: 248 }, haN: { x: 118 - s * 16, y: 236 },
        shF: { x: 164, y: 272 }, elF: { x: 176, y: 254 }, haF: { x: 168 + s * 16, y: 240 },
        hipN: { x: 214, y: 300 }, knN: { x: 246 + s * 18, y: 276 - s * 16 }, anN: { x: 278 + s * 24, y: 300 - s * 28 }, toeN: { x: 292, y: 304 },
        hipF: { x: 220, y: 302 }, knF: { x: 250 - s * 18, y: 292 + s * 10 }, anF: { x: 292 - s * 20, y: 318 }, toeF: { x: 306, y: 320 },
        effort: Math.abs(s)
      });
    },
    cue: ["Twist", "Switch", "Twist"]
  },
  "dead-bug": {
    view: "side",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return skeleton({
        view: "side",
        head: { x: 86, y: 292 }, neck: { x: 112, y: 292 }, chest: { x: 156, y: 292 }, hip: { x: 214, y: 300 },
        shN: { x: 142, y: 276 }, elN: { x: 140, y: 240 - s * 20 }, haN: { x: 140, y: 206 - s * 28 },
        shF: { x: 164, y: 276 }, elF: { x: 176, y: 286 + s * 16 }, haF: { x: 198, y: 300 + s * 16 },
        hipN: { x: 214, y: 300 }, knN: { x: 246, y: 268 + s * 20 }, anN: { x: 246, y: 220 + s * 28 }, toeN: { x: 258, y: 216 },
        hipF: { x: 220, y: 302 }, knF: { x: 262, y: 292 - s * 16 }, anF: { x: 304, y: 304 - s * 20 }, toeF: { x: 318, y: 306 },
        effort: Math.abs(s)
      });
    },
    cue: ["Reach", "Switch", "Reach"]
  },
  "bird-dog": {
    view: "side",
    pose(phase) {
      const d = repCurve(phase);
      const base = plankPose(0.08, true);
      base.haN = { x: 86, y: 196 - d * 8 };
      base.elN = { x: 112, y: 214 };
      base.anF = { x: 318, y: 230 - d * 10 };
      base.knF = { x: 276, y: 236 };
      base.effort = d;
      return base;
    },
    cue: ["Reach", "Hold", "Return"]
  },
  "hollow-hold": {
    view: "side",
    pose(phase) {
      const b = Math.sin(phase * Math.PI * 2) * 3;
      return skeleton({
        view: "side",
        head: { x: 92, y: 268 + b }, neck: { x: 116, y: 274 }, chest: { x: 156, y: 286 }, hip: { x: 214, y: 300 },
        shN: { x: 142, y: 270 }, elN: { x: 122, y: 250 }, haN: { x: 104, y: 236 },
        shF: { x: 164, y: 270 }, elF: { x: 186, y: 250 }, haF: { x: 206, y: 236 },
        hipN: { x: 214, y: 300 }, knN: { x: 256, y: 276 }, anN: { x: 300, y: 260 }, toeN: { x: 314, y: 256 },
        hipF: { x: 220, y: 302 }, knF: { x: 262, y: 280 }, anF: { x: 306, y: 264 }, toeF: { x: 320, y: 260 },
        effort: 0.75
      });
    },
    cue: ["Hold", "Breathe", "Hold"]
  },
  "russian-twist": {
    view: "front",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return frontStand({
        hip: { x: 214, y: 250 },
        haL: { x: 168 + s * 36, y: 214 },
        haR: { x: 214 + s * 36, y: 214 },
        knL: { x: 176, y: 292 },
        knR: { x: 236, y: 292 },
        anL: { x: 160, y: FLOOR - 8 },
        anR: { x: 268, y: FLOOR - 8 },
        effort: Math.abs(s)
      });
    },
    cue: ["Twist", "Switch", "Twist"]
  },
  inchworm: {
    view: "side",
    pose(phase) {
      const t = ((phase % 1) + 1) % 1;
      if (t < 0.35) return squatPose(0.2 + t, 0);
      if (t < 0.7) return plankPose(0.04, false);
      return sideStand();
    },
    cue: ["Walk", "Plank", "Return"]
  },
  "cat-cow": {
    view: "side",
    pose(phase) {
      const d = Math.sin(phase * Math.PI * 2);
      return skeleton({
        view: "side",
        head: { x: 92, y: 214 - d * 16 }, neck: { x: 116, y: 224 - d * 8 }, chest: { x: 156, y: 228 + d * 10 }, hip: { x: 214, y: 232 - d * 8 },
        shN: { x: 148, y: 236 }, elN: { x: 128, y: 278 }, haN: { x: 118, y: FLOOR - 2 },
        shF: { x: 164, y: 234 }, elF: { x: 176, y: 278 }, haF: { x: 188, y: FLOOR - 2 },
        hipN: { x: 214, y: 236 }, knN: { x: 248, y: 292 }, anN: { x: 268, y: FLOOR - 4 }, toeN: { x: 282, y: FLOOR - 2 },
        hipF: { x: 220, y: 238 }, knF: { x: 256, y: 294 }, anF: { x: 276, y: FLOOR - 4 }, toeF: { x: 290, y: FLOOR - 2 },
        effort: Math.abs(d)
      });
    },
    cue: ["Round", "Switch", "Open"]
  },
  "childs-pose": {
    view: "side",
    pose() {
      return skeleton({
        view: "side",
        head: { x: 92, y: 268 }, neck: { x: 116, y: 268 }, chest: { x: 156, y: 276 }, hip: { x: 230, y: 292 },
        shN: { x: 140, y: 286 }, elN: { x: 112, y: 300 }, haN: { x: 86, y: 312 },
        shF: { x: 168, y: 286 }, elF: { x: 196, y: 300 }, haF: { x: 230, y: 312 },
        hipN: { x: 230, y: 294 }, knN: { x: 250, y: 304 }, anN: { x: 268, y: FLOOR - 4 }, toeN: { x: 282, y: FLOOR - 2 },
        hipF: { x: 236, y: 296 }, knF: { x: 258, y: 306 }, anF: { x: 276, y: FLOOR - 4 }, toeF: { x: 290, y: FLOOR - 2 },
        effort: 0.2
      });
    },
    cue: ["Breathe", "Hold", "Breathe"]
  },
  cobra: {
    view: "side",
    pose() {
      return skeleton({
        view: "side",
        head: { x: 78, y: 250 }, neck: { x: 104, y: 262 }, chest: { x: 148, y: 280 }, hip: { x: 214, y: 300 },
        shN: { x: 136, y: 286 }, elN: { x: 118, y: 310 }, haN: { x: 108, y: FLOOR - 2 },
        shF: { x: 156, y: 286 }, elF: { x: 176, y: 310 }, haF: { x: 188, y: FLOOR - 2 },
        hipN: { x: 214, y: 302 }, knN: { x: 258, y: 306 }, anN: { x: 302, y: 312 }, toeN: { x: 316, y: 314 },
        hipF: { x: 220, y: 304 }, knF: { x: 264, y: 308 }, anF: { x: 308, y: 314 }, toeF: { x: 322, y: 316 },
        effort: 0.45
      });
    },
    cue: ["Lift", "Hold", "Breathe"]
  },
  "down-dog": {
    view: "side",
    pose() {
      return CLIP_FNS["pike-push-up"].pose(0);
    },
    cue: ["Hold", "Breathe", "Hold"]
  },
  "hip-flexor": {
    view: "side",
    pose() { return lungePose(0.85); },
    cue: ["Hold", "Breathe", "Hold"]
  },
  "hamstring-stretch": {
    view: "side",
    pose() {
      return sideStand({ lean: 0.7, hip: { x: 214, y: 236 }, effort: 0.3 });
    },
    cue: ["Fold", "Hold", "Breathe"]
  },
  "worlds-greatest": {
    view: "side",
    pose(phase) {
      const base = lungePose(0.8);
      if (Math.sin(phase * Math.PI * 2) > 0) {
        base.haF = { x: 248, y: 96 };
        base.elF = { x: 236, y: 128 };
      }
      return base;
    },
    cue: ["Lunge", "Rotate", "Return"]
  },
  skater: {
    view: "front",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return frontStand({
        hip: { x: 200 + s * 28, y: 214 },
        anL: { x: 150 + (s > 0 ? 20 : 0), y: FLOOR - 8 },
        anR: { x: 250 - (s < 0 ? 20 : 0), y: FLOOR - 8 },
        effort: Math.abs(s)
      });
    },
    cue: ["Bound", "Land", "Bound"]
  },
  "butt-kicks": {
    view: "side",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return sideStand({
        knF: { x: 230, y: 268 },
        anF: { x: 214 + Math.max(0, s) * 8, y: 292 - Math.max(0, s) * 20 },
        effort: Math.abs(s)
      });
    },
    cue: ["Kick", "Switch", "Kick"]
  },
  "flutter-kick": {
    view: "side",
    pose(phase) {
      const s = Math.sin(phase * Math.PI * 2);
      return skeleton({
        view: "side",
        head: { x: 86, y: 292 }, neck: { x: 112, y: 292 }, chest: { x: 156, y: 292 }, hip: { x: 214, y: 300 },
        shN: { x: 142, y: 300 }, elN: { x: 128, y: 316 }, haN: { x: 150, y: FLOOR - 2 },
        shF: { x: 164, y: 300 }, elF: { x: 180, y: 316 }, haF: { x: 196, y: FLOOR - 2 },
        hipN: { x: 214, y: 300 }, knN: { x: 256, y: 292 - s * 10 }, anN: { x: 300, y: 286 - s * 18 }, toeN: { x: 314, y: 284 - s * 18 },
        hipF: { x: 220, y: 302 }, knF: { x: 262, y: 300 + s * 10 }, anF: { x: 306, y: 304 + s * 18 }, toeF: { x: 320, y: 306 + s * 18 },
        effort: Math.abs(s)
      });
    },
    cue: ["Kick", "Kick", "Kick"]
  }
};

export const CLIPS = {};
for (const [name, spec] of Object.entries(CLIP_FNS)) {
  CLIPS[name] = { view: spec.view, pose: spec.pose, cue: spec.cue, frames: [{ t: 0 }, { t: 1 }] };
}

export function sampleClip(clip, phase) {
  if (clip && typeof clip.pose === "function") return clip.pose(phase);
  return frontStand();
}

function capsule(ctx, a, b, w0, w1, fill) {
  const d = sub(b, a);
  const n = norm(perp(d));
  ctx.beginPath();
  ctx.moveTo(a.x + n.x * w0, a.y + n.y * w0);
  ctx.lineTo(b.x + n.x * w1, b.y + n.y * w1);
  ctx.arc(b.x, b.y, w1, Math.atan2(n.y, n.x), Math.atan2(-n.y, -n.x));
  ctx.lineTo(a.x - n.x * w0, a.y - n.y * w0);
  ctx.arc(a.x, a.y, w0, Math.atan2(-n.y, -n.x), Math.atan2(n.y, n.x));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function shadeCapsule(ctx, a, b, w0, w1, light, dark) {
  const g = ctx.createLinearGradient(a.x - 8, a.y - 8, a.x + 10, a.y + 10);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  capsule(ctx, a, b, w0, w1, g);
}

function drawShoe(ctx, ankle, toe, dark) {
  const dir = norm(sub(toe, ankle));
  const n = perp(dir);
  ctx.fillStyle = dark ? "#1b2436" : "#243044";
  ctx.beginPath();
  ctx.moveTo(ankle.x - n.x * 6, ankle.y - n.y * 6);
  ctx.lineTo(toe.x + dir.x * 4 + n.x * 5, toe.y + dir.y * 4 + n.y * 5);
  ctx.quadraticCurveTo(toe.x + dir.x * 10, toe.y + dir.y * 10, toe.x + dir.x * 4 - n.x * 5, toe.y + dir.y * 4 - n.y * 5);
  ctx.lineTo(ankle.x + n.x * 6, ankle.y + n.y * 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#7ee0c8";
  ctx.fillRect(ankle.x - 3, ankle.y - 2, 8, 3);
}

function drawHead(ctx, skel, side) {
  const h = skel.head;
  ctx.save();
  const skin = ctx.createRadialGradient(h.x - 4, h.y - 6, 4, h.x, h.y, 20);
  skin.addColorStop(0, "#f6d3b4");
  skin.addColorStop(1, "#d7a882");
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(h.x, h.y + 1, side ? 14.5 : 16, 18.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#241c18";
  ctx.beginPath();
  ctx.ellipse(h.x - (side ? 1 : 0), h.y - 9, side ? 15 : 16.5, 12.5, side ? -0.15 : 0, Math.PI * 1.05, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(h.x + (side ? 8 : 0), h.y - 4, 7, 10, 0.2, 0, Math.PI * 2);
  ctx.fill();
  if (side) {
    ctx.fillStyle = "#e2b48f";
    ctx.beginPath();
    ctx.ellipse(h.x + 11, h.y + 2, 3.4, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2c211c";
    ctx.beginPath();
    ctx.arc(h.x + 5, h.y - 1, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 50, 40, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(h.x + 2, h.y + 8);
    ctx.quadraticCurveTo(h.x + 7, h.y + 10, h.x + 10, h.y + 7);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#2c211c";
    ctx.beginPath();
    ctx.arc(h.x - 5, h.y - 1, 1.7, 0, Math.PI * 2);
    ctx.arc(h.x + 5, h.y - 1, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 50, 40, 0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(h.x - 4, h.y + 8);
    ctx.quadraticCurveTo(h.x, h.y + 11, h.x + 4, h.y + 8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTorso(ctx, skel, far) {
  const chest = skel.chest;
  const hip = skel.hip;
  const dir = norm(sub(hip, chest));
  const n = perp(dir);
  const shoulder = skel.view === "front" ? 26 : 16;
  const waist = skel.view === "front" ? 16 : 12;
  const g = ctx.createLinearGradient(chest.x - 20, chest.y, chest.x + 20, hip.y);
  g.addColorStop(0, far ? "#2f6f86" : "#3aa0b8");
  g.addColorStop(0.55, far ? "#24586c" : "#2d8498");
  g.addColorStop(1, far ? "#1c4456" : "#24687a");
  ctx.beginPath();
  ctx.moveTo(chest.x + n.x * shoulder, chest.y + n.y * shoulder);
  ctx.quadraticCurveTo(chest.x + n.x * (shoulder - 2) + dir.x * 28, chest.y + n.y * (shoulder - 2) + dir.y * 28, hip.x + n.x * waist, hip.y + n.y * waist);
  ctx.lineTo(hip.x - n.x * waist, hip.y - n.y * waist);
  ctx.quadraticCurveTo(chest.x - n.x * (shoulder - 2) + dir.x * 28, chest.y - n.y * (shoulder - 2) + dir.y * 28, chest.x - n.x * shoulder, chest.y - n.y * shoulder);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = far ? "#1a3344" : "#1f3d4e";
  ctx.beginPath();
  ctx.ellipse(hip.x, hip.y + 6, skel.view === "front" ? 20 : 14, 12, Math.atan2(dir.y, dir.x) - Math.PI / 2, 0, Math.PI * 2);
  ctx.fill();
}

function glowMuscle(ctx, a, b, amount) {
  if (amount <= 0.05) return;
  ctx.save();
  ctx.globalAlpha = 0.18 + amount * 0.28;
  ctx.strokeStyle = "#7ee0c8";
  ctx.shadowColor = "#7ee0c8";
  ctx.shadowBlur = 18;
  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function joint(ctx, p, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawArm(ctx, sh, el, ha, far) {
  const light = far ? "#d7ae8c" : "#f0c7a4";
  const dark = far ? "#b88868" : "#d7a882";
  shadeCapsule(ctx, sh, el, far ? 7.2 : 8.6, far ? 6.2 : 7.2, light, dark);
  shadeCapsule(ctx, el, ha, far ? 5.6 : 6.6, far ? 4.6 : 5.4, light, dark);
  joint(ctx, el, far ? 6.2 : 7.2, light);
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(ha.x, ha.y, 6.2, 4.6, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLeg(ctx, hip, kn, an, toe, far) {
  shadeCapsule(ctx, hip, kn, far ? 10.5 : 12.5, far ? 8 : 9.2, far ? "#1c3344" : "#243e52", far ? "#142430" : "#1a2e3c");
  shadeCapsule(ctx, kn, an, far ? 7.2 : 8.6, far ? 5.6 : 6.6, far ? "#d7ae8c" : "#f0c7a4", far ? "#b88868" : "#d7a882");
  joint(ctx, kn, far ? 8 : 9.2, far ? "#1c3344" : "#243e52");
  drawShoe(ctx, an, toe, far);
}

export function drawScene(ctx, width, height, skel, options) {
  const opts = options || {};
  const scale = Math.min(width / 340, height / 300);
  const ox = (width - 400 * scale) / 2;
  const oy = (height - 360 * scale) / 2 + 8 * scale;
  ctx.clearRect(0, 0, width, height);

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#121a2c");
  bg.addColorStop(1, "#0b1220");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);

  ctx.fillStyle = "#151d2e";
  roundRect(ctx, 48, 300, 304, 36, 12);
  ctx.fill();
  ctx.fillStyle = "rgba(126, 224, 200, 0.12)";
  roundRect(ctx, 56, 306, 288, 24, 10);
  ctx.fill();

  const hipY = skel.hip.y;
  const shadowW = 70 + (FLOOR - hipY) * 0.15;
  ctx.fillStyle = "rgba(0, 0, 0, " + (0.22 + clamp((FLOOR - hipY) / 180, 0, 0.2)) + ")";
  ctx.beginPath();
  ctx.ellipse(skel.hip.x, 322, shadowW, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const effort = skel.effort || 0;
  const muscles = opts.muscles || [];
  if (muscles.includes("chest") || muscles.includes("core") || muscles.includes("back")) glowMuscle(ctx, skel.chest, skel.hip, effort);
  if (muscles.includes("quads") || muscles.includes("glutes") || muscles.includes("hamstrings")) {
    glowMuscle(ctx, skel.hipN, skel.knN, effort);
    glowMuscle(ctx, skel.hipF, skel.knF, effort);
  }
  if (muscles.includes("shoulders") || muscles.includes("triceps")) {
    glowMuscle(ctx, skel.shN, skel.elN, effort);
  }

  drawArm(ctx, skel.shF, skel.elF, skel.haF, true);
  drawLeg(ctx, skel.hipF, skel.knF, skel.anF, skel.toeF, true);
  shadeCapsule(ctx, skel.neck, skel.chest, 7, 10, "#e7b892", "#c99674");
  drawTorso(ctx, skel, false);
  drawHead(ctx, skel, skel.view === "side");
  drawLeg(ctx, skel.hipN, skel.knN, skel.anN, skel.toeN, false);
  drawArm(ctx, skel.shN, skel.elN, skel.haN, false);

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createFigurePlayer(canvas) {
  const ctx = canvas.getContext("2d");
  let clip = CLIPS.stand;
  let muscles = [];
  let period = 1800;
  let running = false;
  let raf = 0;
  let started = 0;
  let frozen = 0;
  let onFrame = null;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  function paint(now) {
    const size = resize();
    const elapsed = running ? now - started : frozen;
    const phase = period > 0 ? (elapsed % period) / period : 0;
    const poseNow = sampleClip(clip, phase);
    drawScene(ctx, size.w, size.h, poseNow, { muscles: muscles });
    if (onFrame) onFrame({ phase, cue: phaseCue(phase, clip.cue), effort: poseNow.effort || 0 });
  }

  function loop(now) {
    paint(now);
    if (running) raf = requestAnimationFrame(loop);
  }

  return {
    show(nextClip, nextMuscles, nextPeriod) {
      clip = CLIPS[nextClip] || CLIPS.stand;
      muscles = nextMuscles || [];
      period = nextPeriod || 1800;
      frozen = 0;
      started = performance.now();
      paint(started);
    },
    play() {
      if (running) return;
      running = true;
      started = performance.now() - frozen;
      raf = requestAnimationFrame(loop);
    },
    pause() {
      if (!running) return;
      running = false;
      frozen = performance.now() - started;
      cancelAnimationFrame(raf);
      paint(performance.now());
    },
    resize() { paint(performance.now()); },
    seek(phase) {
      frozen = Math.max(0, phase) * period;
      started = performance.now() - frozen;
      paint(performance.now());
    },
    onFrame(fn) { onFrame = fn; }
  };
}
