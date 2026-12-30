import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Camera,
  CameraOff,
  Loader2,
  Monitor,
  ShieldCheck,
  Target,
} from 'lucide-react';
import type {
  CalibrationProfile,
  FocusStatus,
  StudyMode,
  VisionMetrics,
} from '../types';
import type { CameraErrorKind } from '../hooks/useVisionMonitor';
import { StatusBadge } from './StatusBadge';

interface CameraPanelProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayRef: React.RefObject<HTMLCanvasElement | null>;
  cameraEnabled: boolean;
  modelLoading: boolean;
  modelReady: boolean;
  poseReady: boolean;
  error: CameraErrorKind;
  errorMessage: string | null;
  status: FocusStatus;
  studyMode: StudyMode;
  calibration: CalibrationProfile | null;
  metrics: VisionMetrics;
  mirrorCamera: boolean;
  poorLighting: boolean;
  distractionStreakSec: number;
  onToggleCamera: () => void;
  onChangeStudyMode: (mode: StudyMode) => void;
  onOpenCalibration: () => void;
}

export const CameraPanel: React.FC<CameraPanelProps> = ({
  videoRef,
  overlayRef,
  cameraEnabled,
  modelLoading,
  modelReady,
  poseReady,
  error,
  errorMessage,
  status,
  studyMode,
  calibration,
  metrics,
  mirrorCamera,
  poorLighting,
  distractionStreakSec,
  onToggleCamera,
  onChangeStudyMode,
  onOpenCalibration,
}) => {
  return (
    <div className="surface-card rounded-2xl p-5 flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-semibold text-primary">AI Attention Monitor</h3>
          <StatusBadge status={status} size="sm" />
        </div>

        <button
          type="button"
          onClick={onToggleCamera}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            cameraEnabled
              ? 'border border-rose-500/35 bg-rose-500/12 text-rose-500 dark:text-rose-300 hover:bg-rose-500/20'
              : 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-sm hover:opacity-95'
          }`}
        >
          {cameraEnabled ? (
            <>
              <CameraOff className="h-3.5 w-3.5" />
              Camera OFF
            </>
          ) : (
            <>
              <Camera className="h-3.5 w-3.5" />
              Camera ON
            </>
          )}
        </button>
      </div>

      {/* Mode toggle + calibration trigger */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-xl border border-subtle bg-slate-500/8 p-0.5">
          <button
            type="button"
            onClick={() => onChangeStudyMode('digital')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              studyMode === 'digital'
                ? 'bg-[var(--bg-surface)] text-primary shadow-sm border border-subtle'
                : 'text-muted hover:text-primary'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Digital
          </button>
          <button
            type="button"
            onClick={() => onChangeStudyMode('book')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              studyMode === 'book'
                ? 'bg-[var(--bg-surface)] text-primary shadow-sm border border-subtle'
                : 'text-muted hover:text-primary'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            Book Mode
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCalibration}
          className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1 text-xs font-medium text-secondary transition hover:border-indigo-500/40 hover:text-primary"
        >
          <Target className="h-3.5 w-3.5 text-indigo-400" />
          {calibration ? 'Recalibrate' : 'Calibrate'}
          {calibration && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
        </button>
      </div>

      {/* Video container */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-subtle bg-[#060913]">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            cameraEnabled ? 'opacity-100' : 'opacity-0'
          } ${mirrorCamera ? '-scale-x-100' : ''}`}
        />
        <canvas
          ref={overlayRef}
          className={`pointer-events-none absolute inset-0 h-full w-full ${
            mirrorCamera ? '-scale-x-100' : ''
          }`}
        />

        {/* Off state placeholder */}
        {!cameraEnabled && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-700/80 bg-slate-900/90 text-slate-400">
              <CameraOff className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-slate-200">
              {error ? 'Camera unavailable' : 'Webcam monitoring is off'}
            </p>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
              {errorMessage ??
                'Enable your camera for optional real-time attention estimates. All frames stay strictly on your device.'}
            </p>
          </div>
        )}

        {/* Model loading pill */}
        {cameraEnabled && modelLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45 backdrop-blur-[2px]">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/35 bg-[#0e1526]/95 px-4 py-2 text-xs font-medium text-indigo-200 shadow-lg">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
              Loading MediaPipe vision models...
            </div>
          </div>
        )}

        {/* Low lighting banner */}
        {cameraEnabled && modelReady && poorLighting && (
          <div className="absolute left-3 right-3 top-3 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-950/85 px-3 py-1.5 text-[11px] font-medium text-amber-200 backdrop-blur-sm">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            Low lighting detected — tracking reliability may be reduced.
          </div>
        )}

        {/* Bottom privacy + FPS bar */}
        {cameraEnabled && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/75 via-black/35 to-transparent px-3 pb-2.5 pt-6 text-[10px] font-medium text-slate-200">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald-400" />
              Local only · never recorded
            </span>
            <span className="font-mono text-slate-300">
              {modelReady ? `${metrics.fps} FPS${poseReady ? ' · Pose ON' : ''}` : 'Initializing'}
            </span>
          </div>
        )}
      </div>

      {/* Live telemetry grid (only real signals when active) */}
      <div className="mt-3.5 grid grid-cols-3 gap-2">
        <div className="rounded-xl surface-elevated px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted">Head Pose</div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-primary">
            {cameraEnabled && metrics.faceDetected
              ? `${Math.round(metrics.headYaw)}° / ${Math.round(metrics.headPitch)}°`
              : '—'}
          </div>
        </div>
        <div className="rounded-xl surface-elevated px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted">Posture</div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-primary">
            {cameraEnabled && metrics.postureScore !== null ? `${metrics.postureScore}/100` : '—'}
          </div>
        </div>
        <div className="rounded-xl surface-elevated px-3 py-2">
          <div className="text-[10px] font-medium uppercase tracking-wider text-muted">Lighting</div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-primary">
            {cameraEnabled ? `${metrics.lightingQuality}%` : '—'}
          </div>
        </div>
      </div>

      {cameraEnabled && distractionStreakSec >= 2 && (
        <div className="mt-2.5 flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-400">
          <span>Sustained off-focus signal</span>
          <span className="font-mono font-semibold">{distractionStreakSec.toFixed(1)}s</span>
        </div>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-muted">
        Camera signals are estimates of attention, not definitive proof of studying. Ordinary blinking and brief movements are ignored.
      </p>
    </div>
  );
};
