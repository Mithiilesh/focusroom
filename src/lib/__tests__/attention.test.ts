import { describe, expect, it } from 'vitest';
import { classifyAttentionFrame } from '../attention';
import type { VisionMetrics } from '../../types';

const BASE_METRICS: VisionMetrics = {
  faceDetected: true,
  poseDetected: true,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  gazeX: 0,
  gazeY: 0,
  ear: 0.29,
  postureScore: 92,
  lightingQuality: 70,
  fps: 8,
};

describe('attention classification', () => {
  it('classifies neutral upright pose as focused in digital mode', () => {
    const res = classifyAttentionFrame(BASE_METRICS, 'digital', 3, null);
    expect(res.isFocused).toBe(true);
    expect(res.reason).toBeNull();
  });

  it('detects absence from desk when no face is detected', () => {
    const res = classifyAttentionFrame({ ...BASE_METRICS, faceDetected: false }, 'digital', 3, null);
    expect(res.isFocused).toBe(false);
    expect(res.reason).toBe('away_from_desk');
  });

  it('allows looking down in Book Study Mode without false distraction', () => {
    const readingDown: VisionMetrics = { ...BASE_METRICS, headPitch: 28, gazeY: 0.9 };
    const bookRes = classifyAttentionFrame(readingDown, 'book', 3, null);
    expect(bookRes.isFocused).toBe(true);
  });

  it('flags prolonged eye closure when EAR drops sharply below threshold', () => {
    const eyesShut: VisionMetrics = { ...BASE_METRICS, ear: 0.09 };
    const res = classifyAttentionFrame(eyesShut, 'digital', 3, null);
    expect(res.isFocused).toBe(false);
    expect(res.reason).toBe('eyes_closed');
  });

  it('uses personal calibration profile to avoid false head pose alerts', () => {
    const tilted: VisionMetrics = { ...BASE_METRICS, headPitch: 36 };
    const calibrated = classifyAttentionFrame(tilted, 'book', 3, {
      studyMode: 'book',
      baselinePitch: 34,
      baselineYaw: 0,
      baselineRoll: 0,
      baselineGazeX: 0,
      baselineGazeY: 0.2,
      baselineEAR: 0.27,
      calibratedAt: Date.now(),
    });
    expect(calibrated.isFocused).toBe(true);
  });

  it('flags low lighting quality without crashing', () => {
    const dark = classifyAttentionFrame({ ...BASE_METRICS, lightingQuality: 10 }, 'digital', 3, null);
    expect(dark.poorLighting).toBe(true);
  });
});
