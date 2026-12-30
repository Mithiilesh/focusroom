import type { CalibrationProfile, DistractionReason, StudyMode, VisionMetrics } from '../types';

export interface NormalizedLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

// Key MediaPipe Face Landmarker indices
const LEFT_EYE_INDICES = {
  outer: 33,
  inner: 133,
  upper: [159, 158, 160],
  lower: [145, 144, 153],
  irisCenter: 468,
};

const RIGHT_EYE_INDICES = {
  outer: 263,
  inner: 362,
  upper: [386, 385, 387],
  lower: [374, 373, 380],
  irisCenter: 473,
};

function dist(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function avgPoint(landmarks: NormalizedLandmark[], indices: number[]): NormalizedLandmark {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const idx of indices) {
    const p = landmarks[idx];
    if (p) {
      x += p.x;
      y += p.y;
      z += p.z;
    }
  }
  const n = indices.length || 1;
  return { x: x / n, y: y / n, z: z / n };
}

function computeEyeEAR(
  lm: NormalizedLandmark[],
  eye: { outer: number; inner: number; upper: number[]; lower: number[] }
): number {
  const outer = lm[eye.outer];
  const inner = lm[eye.inner];
  if (!outer || !inner) return 0.28;
  const horiz = dist(outer, inner);
  if (horiz < 1e-5) return 0.28;

  const top = avgPoint(lm, eye.upper);
  const bottom = avgPoint(lm, eye.lower);
  const vert = dist(top, bottom);
  return vert / horiz;
}

function computeIrisGaze(
  lm: NormalizedLandmark[],
  eye: { outer: number; inner: number; upper: number[]; lower: number[]; irisCenter: number }
): { x: number; y: number } {
  const iris = lm[eye.irisCenter];
  const outer = lm[eye.outer];
  const inner = lm[eye.inner];
  const top = avgPoint(lm, eye.upper);
  const bottom = avgPoint(lm, eye.lower);
  if (!iris || !outer || !inner) return { x: 0, y: 0 };

  const minX = Math.min(outer.x, inner.x);
  const maxX = Math.max(outer.x, inner.x);
  const spanX = Math.max(maxX - minX, 1e-4);
  const centerX = (minX + maxX) / 2;

  const minY = Math.min(top.y, bottom.y);
  const maxY = Math.max(top.y, bottom.y);
  const spanY = Math.max(maxY - minY, 1e-4);
  const centerY = (minY + maxY) / 2;

  const gx = ((iris.x - centerX) / (spanX * 0.5));
  const gy = ((iris.y - centerY) / (spanY * 0.5));
  return {
    x: Math.max(-1.5, Math.min(1.5, gx)),
    y: Math.max(-1.5, Math.min(1.5, gy)),
  };
}

/**
 * Estimates head pose angles (normalized degrees-like) from face landmarks.
 * Positive pitch = looking down, negative pitch = looking up.
 * Positive yaw = turning right (in unmirrored coords), negative yaw = turning left.
 */
export function extractVisionMetrics(
  faceLandmarks: NormalizedLandmark[] | null,
  poseLandmarks: NormalizedLandmark[] | null,
  lightingQuality: number,
  fps: number
): VisionMetrics {
  let postureScore: number | null = null;
  const poseDetected = Boolean(poseLandmarks && poseLandmarks.length >= 13);

  if (poseDetected && poseLandmarks) {
    const ls = poseLandmarks[11];
    const rs = poseLandmarks[12];
    const nose = poseLandmarks[0];
    if (ls && rs && nose && (ls.visibility ?? 1) > 0.3 && (rs.visibility ?? 1) > 0.3) {
      const shoulderTilt = Math.abs(ls.y - rs.y); // 0 is perfectly level
      const shoulderWidth = Math.max(dist(ls, rs), 1e-3);
      const tiltPenalty = Math.min(50, (shoulderTilt / shoulderWidth) * 140);

      const midShoulderY = (ls.y + rs.y) / 2;
      const neckRatio = (midShoulderY - nose.y) / shoulderWidth;
      // Healthy upright neck ratio is roughly 0.48 - 0.85
      const slouchPenalty = neckRatio < 0.40 ? Math.min(45, (0.40 - neckRatio) * 160) : 0;

      postureScore = Math.round(Math.max(15, Math.min(100, 100 - tiltPenalty - slouchPenalty)));
    }
  }

  if (!faceLandmarks || faceLandmarks.length < 400) {
    return {
      faceDetected: false,
      poseDetected,
      headPitch: 0,
      headYaw: 0,
      headRoll: 0,
      gazeX: 0,
      gazeY: 0,
      ear: 0,
      postureScore,
      lightingQuality,
      fps,
    };
  }

  const nose = faceLandmarks[1];
  const forehead = faceLandmarks[10];
  const chin = faceLandmarks[152];
  const leftCheek = faceLandmarks[234];
  const rightCheek = faceLandmarks[454];
  const leftEyeOuter = faceLandmarks[33];
  const rightEyeOuter = faceLandmarks[263];

  const faceWidth = Math.max(dist(leftCheek, rightCheek), 1e-4);
  const faceHeight = Math.max(dist(forehead, chin), 1e-4);

  // Yaw estimate: horizontal offset of nose relative to cheeks midpoint
  const midCheekX = (leftCheek.x + rightCheek.x) / 2;
  const yawNorm = (nose.x - midCheekX) / (faceWidth * 0.5);
  const headYaw = yawNorm * 58; // approx degrees

  // Pitch estimate: vertical nose position between forehead and chin
  const noseRelY = (nose.y - forehead.y) / faceHeight;
  // Typically ~0.58 when facing straight ahead; higher means looking down
  const headPitch = (noseRelY - 0.56) * 115;

  // Roll estimate: eye line tilt
  const headRoll = Math.atan2(rightEyeOuter.y - leftEyeOuter.y, rightEyeOuter.x - leftEyeOuter.x) * (180 / Math.PI);

  const leftEAR = computeEyeEAR(faceLandmarks, LEFT_EYE_INDICES);
  const rightEAR = computeEyeEAR(faceLandmarks, RIGHT_EYE_INDICES);
  const ear = (leftEAR + rightEAR) / 2;

  const leftGaze = computeIrisGaze(faceLandmarks, LEFT_EYE_INDICES);
  const rightGaze = computeIrisGaze(faceLandmarks, RIGHT_EYE_INDICES);
  const gazeX = (leftGaze.x + rightGaze.x) / 2;
  const gazeY = (leftGaze.y + rightGaze.y) / 2;

  return {
    faceDetected: true,
    poseDetected,
    headPitch,
    headYaw,
    headRoll,
    gazeX,
    gazeY,
    ear,
    postureScore,
    lightingQuality,
    fps,
  };
}

export interface FrameClassification {
  isFocused: boolean;
  reason: DistractionReason | null;
  confidence: number;
  poorLighting: boolean;
}

/**
 * Classifies a single frame using sensitivity (1..5), studyMode, and optional calibration baseline.
 * Never treats blinking or subtle movements as distraction — only sustained deviations trigger in the worker/state machine.
 */
export function classifyAttentionFrame(
  metrics: VisionMetrics,
  studyMode: StudyMode,
  sensitivity: number,
  calibration: CalibrationProfile | null
): FrameClassification {
  const poorLighting = metrics.lightingQuality < 22;

  if (!metrics.faceDetected) {
    return {
      isFocused: false,
      reason: 'away_from_desk',
      confidence: poorLighting ? 0.3 : 0.85,
      poorLighting,
    };
  }

  // Higher sensitivity => tighter thresholds
  // sensitivity 1 (relaxed) .. 5 (strict)
  const s = Math.max(1, Math.min(5, sensitivity));
  const sensFactor = 1.28 - (s - 1) * 0.14; // 1.28 down to 0.72

  const basePitch = calibration?.baselinePitch ?? (studyMode === 'book' ? 22 : 0);
  const baseYaw = calibration?.baselineYaw ?? 0;
  const baseGazeX = calibration?.baselineGazeX ?? 0;
  const baseGazeY = calibration?.baselineGazeY ?? 0;
  const baseEAR = calibration?.baselineEAR ?? 0.28;

  const deltaPitch = metrics.headPitch - basePitch;
  const deltaYaw = metrics.headYaw - baseYaw;
  const deltaGazeX = metrics.gazeX - baseGazeX;
  const deltaGazeY = metrics.gazeY - baseGazeY;

  // Prolonged eye closure threshold (normal blink lasts <350ms, filtered by state machine duration)
  // In Book mode, looking down naturally lowers EAR slightly, so be gentler
  const earFloorRatio = studyMode === 'book' ? 0.42 : 0.50;
  const earThreshold = Math.min(0.19, Math.max(0.11, baseEAR * earFloorRatio));
  const eyesClosed = metrics.ear > 0 && metrics.ear < earThreshold;
  if (eyesClosed) {
    return {
      isFocused: false,
      reason: 'eyes_closed',
      confidence: 0.78,
      poorLighting,
    };
  }

  // Head pose thresholds
  const yawLimit = (studyMode === 'book' ? 30 : 24) * sensFactor;
  const pitchUpLimit = (studyMode === 'book' ? -22 : -22) * sensFactor;
  // In Book mode, looking down generously is expected and allowed
  const pitchDownLimit = (studyMode === 'book' ? 40 : 26) * sensFactor;

  if (Math.abs(deltaYaw) > yawLimit || deltaPitch < pitchUpLimit || deltaPitch > pitchDownLimit) {
    return {
      isFocused: false,
      reason: 'head_pose',
      confidence: 0.75,
      poorLighting,
    };
  }

  // Gaze thresholds (skip harsh vertical check in book mode)
  const gazeXLimit = (studyMode === 'book' ? 0.85 : 0.62) * sensFactor;
  const gazeYLimit = (studyMode === 'book' ? 1.25 : 0.75) * sensFactor;

  if (Math.abs(deltaGazeX) > gazeXLimit || (studyMode === 'digital' && Math.abs(deltaGazeY) > gazeYLimit)) {
    return {
      isFocused: false,
      reason: 'looking_away',
      confidence: 0.65,
      poorLighting,
    };
  }

  return {
    isFocused: true,
    reason: null,
    confidence: poorLighting ? 0.5 : 0.85,
    poorLighting,
  };
}

export function averageBrightnessFromVideo(
  video: HTMLVideoElement,
  sampleCanvas: HTMLCanvasElement
): number {
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || video.videoWidth === 0 || video.videoHeight === 0) return 60;
  const w = 32;
  const h = 24;
  sampleCanvas.width = w;
  sampleCanvas.height = h;
  ctx.drawImage(video, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  let sum = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  const avg = sum / pixels; // 0..255
  return Math.round(Math.min(100, (avg / 145) * 100));
}

export const REMINDER_MESSAGES: Record<DistractionReason, string[]> = {
  looking_away: [
    'You seem to be looking away.',
    "Let's get back to studying.",
    "Stay focused. You've got this!",
  ],
  head_pose: [
    'You seem to be looking away.',
    'Ready to continue your study session?',
    "Let's bring your attention back to the task.",
  ],
  eyes_closed: [
    'Eyes getting heavy? Take a quick breath or stretch.',
    "Stay focused. You've got this!",
    'Ready to continue your study session?',
  ],
  away_from_desk: [
    'Ready to continue your study session?',
    "Welcome back soon — let's keep the momentum going.",
    "Let's get back to studying.",
  ],
  tab_switch: [
    'Switched away from FocusRoom — ready to dive back in?',
    "Stay focused. You've got this!",
    "Let's get back to studying.",
  ],
};

export function pickReminderMessage(reason: DistractionReason): string {
  const pool = REMINDER_MESSAGES[reason];
  return pool[Math.floor(Math.random() * pool.length)];
}

export const REASON_LABELS: Record<DistractionReason, string> = {
  looking_away: 'Looking away',
  head_pose: 'Head turned away',
  eyes_closed: 'Prolonged eye closure',
  away_from_desk: 'Away from desk',
  tab_switch: 'Browser tab switch',
};
