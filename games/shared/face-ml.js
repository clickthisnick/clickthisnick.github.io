/**
 * Local MediaPipe FaceDetector. Loads only from /games/shared/vendor/.
 * No CDN and no runtime network beyond those same-origin files.
 */

const WASM_ROOT = "/games/shared/vendor/wasm";
const MODEL = "/games/shared/vendor/blaze_face_short_range.tflite";
const BUNDLE = "/games/shared/vendor/vision_bundle.mjs";

function ensureOffscreenWebGl() {
  if (typeof OffscreenCanvas !== "function" || typeof document === "undefined") return;
  try {
    const probe = new OffscreenCanvas(2, 2).getContext("webgl");
    if (probe && typeof probe.activeTexture === "function") return;
  } catch (err) { /* WebKit may expose OffscreenCanvas without WebGL */ }
  window.OffscreenCanvas = function (width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  };
}

export async function loadFaceDetector() {
  ensureOffscreenWebGl();
  const vision = await import(BUNDLE);
  const fileset = await vision.FilesetResolver.forVisionTasks(WASM_ROOT);
  let lastError = null;
  const appleWebKit = typeof navigator !== "undefined" && /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg/.test(navigator.userAgent);
  const delegates = appleWebKit ? ["CPU", "GPU"] : ["GPU", "CPU"];
  for (const delegate of delegates) {
    try {
      return await vision.FaceDetector.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL, delegate: delegate },
        runningMode: "VIDEO",
        minDetectionConfidence: 0.55
      });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("face detector failed");
}

/** Nose or box center, plus face scale and inter-eye distance in 0..1 units. */
export function readFaceDetection(result, video) {
  const detections = result && result.detections;
  if (!detections || !detections.length || !video) return null;
  const det = detections[0];
  const box = det.boundingBox;
  if (!box) return null;
  const vw = video.videoWidth || 1;
  const vh = video.videoHeight || 1;
  const keys = det.keypoints || [];
  let cx = (box.originX + box.width / 2) / vw;
  let cy = (box.originY + box.height / 2) / vh;
  if (keys.length >= 3 && Number.isFinite(keys[2].x) && Number.isFinite(keys[2].y)) {
    cx = keys[2].x;
    cy = keys[2].y;
  }
  let eyeDist = 0;
  if (keys.length >= 2) {
    eyeDist = Math.hypot((keys[0].x || 0) - (keys[1].x || 0), (keys[0].y || 0) - (keys[1].y || 0));
  }
  const score = det.categories && det.categories[0] ? det.categories[0].score : 0;
  return {
    cx: cx,
    cy: cy,
    scale: box.width / vw,
    eyeDist: eyeDist,
    score: score
  };
}

export function faceInRing(face) {
  if (!face) return false;
  if (!(face.score >= 0.55) || !(face.scale >= 0.12)) return false;
  return Math.hypot(face.cx - 0.5, face.cy - 0.5) <= 0.24;
}
