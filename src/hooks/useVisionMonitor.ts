import { useCallback, useEffect, useRef, useState } from 'react';
import type { FaceLandmarker, PoseLandmarker } from '@mediapipe/tasks-vision';
import type {
  CalibrationProfile,
  DistractionReason,
  PerformanceMode,
  StudyMode,
  VisionMetrics,
} from '../types';
import {
  averageBrightnessFromVideo,
  classifyAttentionFrame,
  extractVisionMetrics,
  type NormalizedLandmark,
} from '../lib/attention';
import { detectBrowserCapabilities } from '../lib/compatibility';
import type { WorkerOutput } from '../workers/attention.worker';

const WASM_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const POSE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

export type CameraErrorKind =
  | null
  | 'permission_denied'
  | 'no_camera'
  | 'model_failed'
  | 'unsupported';

interface UseVisionMonitorOptions {
  studyMode: StudyMode;
  performanceMode: PerformanceMode;
  sensitivity: number;
  reminderDelaySec: number;
  reminderCooldownSec: number;
  calibration: CalibrationProfile | null;
  showLandmarksOverlay: boolean;
  mirrorCamera: boolean;
  isSessionActive: boolean;
  isBreak: boolean;
  onDistractionAlert: (reason: DistractionReason, durationSec: number) => void;
}

const DEFAULT_METRICS: VisionMetrics = {
  faceDetected: false,
  poseDetected: false,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  gazeX: 0,
  gazeY: 0,
  ear: 0,
  postureScore: null,
  lightingQuality: 0,
  fps: 0,
};

function getTargetIntervals(mode: PerformanceMode) {
  if (mode === 'low') {
    return { baseFrameMs: 320, poseFrameMs: 0, enablePose: false, videoW: 480, videoH: 360 };
  }
  if (mode === 'high') {
    return { baseFrameMs: 95, poseFrameMs: 450, enablePose: true, videoW: 640, videoH: 480 };
  }
  return { baseFrameMs: 150, poseFrameMs: 900, enablePose: true, videoW: 640, videoH: 480 };
}

export function useVisionMonitor(options: UseVisionMonitorOptions) {
  const {
    studyMode,
    performanceMode,
    sensitivity,
    reminderDelaySec,
    reminderCooldownSec,
    calibration,
    showLandmarksOverlay,
    mirrorCamera,
    isSessionActive,
    isBreak,
    onDistractionAlert,
  } = options;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const lightCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const poseLandmarkerRef = useRef<PoseLandmarker | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastProcessMsRef = useRef(0);
  const lastPoseMsRef = useRef(0);
  const adaptivePenaltyMsRef = useRef(0);
  const cachedPoseRef = useRef<NormalizedLandmark[] | null>(null);
  const fpsCounterRef = useRef({ frames: 0, lastAt: 0, fps: 0 });
  const latestMetricsRef = useRef<VisionMetrics>(DEFAULT_METRICS);

  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [modelLoading, setModelLoading] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [poseReady, setPoseReady] = useState(false);
  const [error, setError] = useState<CameraErrorKind>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<VisionMetrics>(DEFAULT_METRICS);
  const [smoothedFocused, setSmoothedFocused] = useState<boolean>(true);
  const [activeReason, setActiveReason] = useState<DistractionReason | null>(null);
  const [distractionStreakSec, setDistractionStreakSec] = useState(0);
  const [poorLighting, setPoorLighting] = useState(false);

  const optsRef = useRef({
    studyMode,
    performanceMode,
    sensitivity,
    reminderDelaySec,
    reminderCooldownSec,
    calibration,
    showLandmarksOverlay,
    mirrorCamera,
    isSessionActive,
    isBreak,
    onDistractionAlert,
  });
  useEffect(() => {
    optsRef.current = {
      studyMode,
      performanceMode,
      sensitivity,
      reminderDelaySec,
      reminderCooldownSec,
      calibration,
      showLandmarksOverlay,
      mirrorCamera,
      isSessionActive,
      isBreak,
      onDistractionAlert,
    };
  }, [
    studyMode,
    performanceMode,
    sensitivity,
    reminderDelaySec,
    reminderCooldownSec,
    calibration,
    showLandmarksOverlay,
    mirrorCamera,
    isSessionActive,
    isBreak,
    onDistractionAlert,
  ]);

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    try {
      const worker = new Worker(new URL('../workers/attention.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (event: MessageEvent<WorkerOutput>) => {
        const msg = event.data;
        if (msg.type !== 'state') return;
        setSmoothedFocused(msg.smoothedFocused);
        setActiveReason(msg.activeReason);
        setDistractionStreakSec(msg.distractionStreakSec);
        setPoorLighting(msg.poorLighting);
        if (msg.triggerReminder && msg.reminderReason) {
          optsRef.current.onDistractionAlert(msg.reminderReason, msg.reminderDurationSec);
        }
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }

    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    workerRef.current?.postMessage({ type: 'reset' });
  }, [isSessionActive, isBreak, studyMode]);

  const drawOverlay = useCallback(
    (
      faceLandmarks: NormalizedLandmark[] | null,
      poseLandmarks: NormalizedLandmark[] | null,
      isFocusedNow: boolean
    ) => {
      const canvas = overlayRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = video.videoWidth || 640;
      const h = video.videoHeight || 480;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);

      if (!optsRef.current.showLandmarksOverlay) return;

      const accent = isFocusedNow ? 'rgba(56, 189, 248, 0.85)' : 'rgba(251, 146, 60, 0.9)';
      const irisColor = isFocusedNow ? 'rgba(129, 140, 248, 0.95)' : 'rgba(248, 113, 113, 0.95)';

      if (poseLandmarks && poseLandmarks.length > 12) {
        const ls = poseLandmarks[11];
        const rs = poseLandmarks[12];
        if (ls && rs && (ls.visibility ?? 1) > 0.3 && (rs.visibility ?? 1) > 0.3) {
          ctx.strokeStyle = 'rgba(139, 92, 246, 0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(ls.x * w, ls.y * h);
          ctx.lineTo(rs.x * w, rs.y * h);
          ctx.stroke();

          for (const p of [ls, rs]) {
            ctx.fillStyle = 'rgba(167, 139, 250, 0.8)';
            ctx.beginPath();
            ctx.arc(p.x * w, p.y * h, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      if (!faceLandmarks || faceLandmarks.length < 400) return;

      const eyeOutline = [33, 159, 133, 145, 263, 386, 362, 374];
      ctx.fillStyle = accent;
      for (const idx of eyeOutline) {
        const p = faceLandmarks[idx];
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = irisColor;
      for (const idx of [468, 473]) {
        const p = faceLandmarks[idx];
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }

      const forehead = faceLandmarks[10];
      const chin = faceLandmarks[152];
      const leftC = faceLandmarks[234];
      const rightC = faceLandmarks[454];
      if (forehead && chin && leftC && rightC) {
        const minX = Math.min(leftC.x, rightC.x) * w - 12;
        const maxX = Math.max(leftC.x, rightC.x) * w + 12;
        const minY = forehead.y * h - 18;
        const maxY = chin.y * h + 14;
        const len = 18;

        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(minX, minY + len); ctx.lineTo(minX, minY); ctx.lineTo(minX + len, minY);
        ctx.moveTo(maxX - len, minY); ctx.lineTo(maxX, minY); ctx.lineTo(maxX, minY + len);
        ctx.moveTo(minX, maxY - len); ctx.lineTo(minX, maxY); ctx.lineTo(minX + len, maxY);
        ctx.moveTo(maxX - len, maxY); ctx.lineTo(maxX, maxY); ctx.lineTo(maxX, maxY - len);
        ctx.stroke();
      }
    },
    []
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    const overlay = overlayRef.current;
    if (overlay) {
      overlay.getContext('2d')?.clearRect(0, 0, overlay.width, overlay.height);
    }
    cachedPoseRef.current = null;
    adaptivePenaltyMsRef.current = 0;
    workerRef.current?.postMessage({ type: 'reset' });
    setCameraEnabled(false);
    setActiveReason(null);
    setDistractionStreakSec(0);
    setMetrics(DEFAULT_METRICS);
    latestMetricsRef.current = DEFAULT_METRICS;
  }, []);

  /**
   * Lazy-loads MediaPipe WASM and models only when the user actually enables the camera.
   * Automatically uses CPU delegate fallback when GPU/WebGL is unavailable or in Low performance mode.
   */
  const loadModels = useCallback(async (): Promise<boolean> => {
    if (faceLandmarkerRef.current) return true;
    setModelLoading(true);
    try {
      const caps = detectBrowserCapabilities();
      const { FaceLandmarker: FaceLM, FilesetResolver, PoseLandmarker: PoseLM } = await import(
        '@mediapipe/tasks-vision'
      );
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);

      const preferGPU = caps.hasWebGL && optsRef.current.performanceMode !== 'low';
      let face: FaceLandmarker;
      if (preferGPU) {
        try {
          face = await FaceLM.createFromOptions(vision, {
            baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
            outputFaceBlendshapes: false,
            runningMode: 'VIDEO',
            numFaces: 1,
          });
        } catch {
          face = await FaceLM.createFromOptions(vision, {
            baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
            outputFaceBlendshapes: false,
            runningMode: 'VIDEO',
            numFaces: 1,
          });
        }
      } else {
        face = await FaceLM.createFromOptions(vision, {
          baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
          outputFaceBlendshapes: false,
          runningMode: 'VIDEO',
          numFaces: 1,
        });
      }
      faceLandmarkerRef.current = face;
      setModelReady(true);

      // Load lightweight PoseLandmarker only on Balanced/High modes
      if (getTargetIntervals(optsRef.current.performanceMode).enablePose) {
        void (async () => {
          try {
            const pose = await PoseLM.createFromOptions(vision, {
              baseOptions: { modelAssetPath: POSE_MODEL_URL, delegate: 'CPU' },
              runningMode: 'VIDEO',
              numPoses: 1,
            });
            poseLandmarkerRef.current = pose;
            setPoseReady(true);
          } catch {
            setPoseReady(false);
          }
        })();
      }

      return true;
    } catch {
      setError('model_failed');
      setErrorMessage(
        'Could not load the MediaPipe vision models. Check your internet connection for first-time model loading, or continue using the timer without camera monitoring.'
      );
      return false;
    } finally {
      setModelLoading(false);
    }
  }, []);

  const runLoop = useCallback(() => {
    const tick = (nowMs: number) => {
      const video = videoRef.current;
      const face = faceLandmarkerRef.current;
      if (!video || !streamRef.current) return;

      const o = optsRef.current;
      const tier = getTargetIntervals(o.performanceMode);
      const effectiveInterval = tier.baseFrameMs + adaptivePenaltyMsRef.current;

      if (face && video.readyState >= 2 && nowMs - lastProcessMsRef.current >= effectiveInterval) {
        const inferStart = performance.now();
        lastProcessMsRef.current = nowMs;

        fpsCounterRef.current.frames += 1;
        if (nowMs - fpsCounterRef.current.lastAt >= 1000) {
          fpsCounterRef.current.fps = fpsCounterRef.current.frames;
          fpsCounterRef.current.frames = 0;
          fpsCounterRef.current.lastAt = nowMs;
        }

        let faceLandmarks: NormalizedLandmark[] | null = null;
        try {
          const faceResult = face.detectForVideo(video, nowMs);
          if (faceResult.faceLandmarks && faceResult.faceLandmarks.length > 0) {
            faceLandmarks = faceResult.faceLandmarks[0] as NormalizedLandmark[];
          }
        } catch {
          faceLandmarks = null;
        }

        const pose = poseLandmarkerRef.current;
        if (tier.enablePose && pose && nowMs - lastPoseMsRef.current >= tier.poseFrameMs) {
          lastPoseMsRef.current = nowMs;
          try {
            const poseResult = pose.detectForVideo(video, nowMs);
            if (poseResult.landmarks && poseResult.landmarks.length > 0) {
              cachedPoseRef.current = poseResult.landmarks[0] as NormalizedLandmark[];
            } else {
              cachedPoseRef.current = null;
            }
          } catch {
            // ignore transient pose errors
          }
        } else if (!tier.enablePose) {
          cachedPoseRef.current = null;
        }

        if (!lightCanvasRef.current) {
          lightCanvasRef.current = document.createElement('canvas');
        }
        const lightingQuality = averageBrightnessFromVideo(video, lightCanvasRef.current);

        const extracted = extractVisionMetrics(
          faceLandmarks,
          cachedPoseRef.current,
          lightingQuality,
          fpsCounterRef.current.fps
        );
        latestMetricsRef.current = extracted;
        setMetrics(extracted);

        const classification = classifyAttentionFrame(
          extracted,
          o.studyMode,
          o.sensitivity,
          o.calibration
        );

        drawOverlay(faceLandmarks, cachedPoseRef.current, classification.isFocused);

        if (workerRef.current) {
          workerRef.current.postMessage({
            type: 'frame',
            timestamp: Date.now(),
            isFocused: classification.isFocused,
            reason: classification.reason,
            poorLighting: classification.poorLighting,
            isSessionActive: o.isSessionActive,
            isBreak: o.isBreak,
            reminderDelaySec: o.reminderDelaySec,
            reminderCooldownSec: o.reminderCooldownSec,
          });
        } else {
          setSmoothedFocused(classification.isFocused);
          setActiveReason(classification.reason);
          setPoorLighting(classification.poorLighting);
        }

        // Adapt frame rate down automatically if inference takes too long on low-end laptops
        const inferCostMs = performance.now() - inferStart;
        if (inferCostMs > 70) {
          adaptivePenaltyMsRef.current = Math.min(350, adaptivePenaltyMsRef.current + 30);
        } else if (inferCostMs < 35 && adaptivePenaltyMsRef.current > 0) {
          adaptivePenaltyMsRef.current = Math.max(0, adaptivePenaltyMsRef.current - 15);
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [drawOverlay]);

  const startCamera = useCallback(async () => {
    setError(null);
    setErrorMessage(null);

    const caps = detectBrowserCapabilities();
    if (!caps.cameraSupported) {
      setError('unsupported');
      setErrorMessage(
        caps.unsupportedReasons.join(' ') ||
          'Camera monitoring is not supported in this browser. The study timer and planner remain fully functional.'
      );
      return;
    }

    const tier = getTargetIntervals(optsRef.current.performanceMode);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: tier.videoW },
          height: { ideal: tier.videoH },
          facingMode: 'user',
        },
        audio: false,
      });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }

      setCameraEnabled(true);
      const loaded = await loadModels();
      if (loaded) {
        runLoop();
      }
    } catch (err) {
      const domErr = err as DOMException;
      if (domErr.name === 'NotAllowedError' || domErr.name === 'PermissionDeniedError') {
        setError('permission_denied');
        setErrorMessage(
          'Camera permission was denied. You can still use the full study timer, planner, and analytics without camera access.'
        );
      } else if (domErr.name === 'NotFoundError' || domErr.name === 'DevicesNotFoundError') {
        setError('no_camera');
        setErrorMessage('No webcam was detected on this device.');
      } else {
        setError('unsupported');
        setErrorMessage('Unable to start webcam. Please check that no other app is using it.');
      }
      stopCamera();
    }
  }, [loadModels, runLoop, stopCamera]);

  const toggleCamera = useCallback(() => {
    if (cameraEnabled) stopCamera();
    else void startCamera();
  }, [cameraEnabled, startCamera, stopCamera]);

  const captureCalibrationSample = useCallback(
    async (mode: StudyMode): Promise<CalibrationProfile | null> => {
      if (!cameraEnabled || !modelReady) return null;
      const samples: VisionMetrics[] = [];
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 150));
        if (latestMetricsRef.current.faceDetected) {
          samples.push({ ...latestMetricsRef.current });
        }
      }
      if (samples.length < 3) return null;
      const avg = (fn: (m: VisionMetrics) => number) =>
        samples.reduce((acc, s) => acc + fn(s), 0) / samples.length;

      return {
        studyMode: mode,
        baselinePitch: avg((m) => m.headPitch),
        baselineYaw: avg((m) => m.headYaw),
        baselineRoll: avg((m) => m.headRoll),
        baselineGazeX: avg((m) => m.gazeX),
        baselineGazeY: avg((m) => m.gazeY),
        baselineEAR: Math.max(0.18, avg((m) => m.ear)),
        calibratedAt: Date.now(),
      };
    },
    [cameraEnabled, modelReady]
  );

  useEffect(() => {
    return () => {
      stopCamera();
      faceLandmarkerRef.current?.close();
      poseLandmarkerRef.current?.close();
      faceLandmarkerRef.current = null;
      poseLandmarkerRef.current = null;
    };
  }, [stopCamera]);

  return {
    videoRef,
    overlayRef,
    cameraEnabled,
    modelLoading,
    modelReady,
    poseReady,
    error,
    errorMessage,
    metrics,
    smoothedFocused,
    activeReason,
    distractionStreakSec,
    poorLighting,
    startCamera,
    stopCamera,
    toggleCamera,
    captureCalibrationSample,
  };
}
