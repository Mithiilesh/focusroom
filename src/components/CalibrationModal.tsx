import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Loader2, Monitor, Target, X } from 'lucide-react';
import type { CalibrationProfile, StudyMode } from '../types';

interface CalibrationModalProps {
  open: boolean;
  mode: StudyMode;
  cameraEnabled: boolean;
  modelReady: boolean;
  existingProfile: CalibrationProfile | null;
  onCapture: (mode: StudyMode) => Promise<CalibrationProfile | null>;
  onSave: (mode: StudyMode, profile: CalibrationProfile) => void;
  onClear: (mode: StudyMode) => void;
  onStartCamera: () => void;
  onClose: () => void;
}

export const CalibrationModal: React.FC<CalibrationModalProps> = ({
  open,
  mode,
  cameraEnabled,
  modelReady,
  existingProfile,
  onCapture,
  onSave,
  onClear,
  onStartCamera,
  onClose,
}) => {
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!open) return null;

  const isBook = mode === 'book';

  const handleCalibrate = async () => {
    setError(null);
    setDone(false);
    setCapturing(true);
    try {
      const profile = await onCapture(mode);
      if (!profile) {
        setError('Could not reliably detect your face. Make sure you are well lit and in frame, then try again.');
        return;
      }
      onSave(mode, profile);
      setDone(true);
    } finally {
      setCapturing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="surface-card w-full max-w-md rounded-2xl p-6 animate-slide-up">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white">
              {isBook ? <BookOpen className="h-5 w-5" /> : <Monitor className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-primary">
                Calibrate {isBook ? 'Book Study' : 'Digital Study'} Mode
              </h2>
              <p className="text-xs text-muted">
                Personalize your neutral reading posture
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calibration dialog"
            className="rounded-lg p-1.5 text-muted hover:bg-slate-500/10 hover:text-primary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl surface-elevated p-4 text-xs leading-relaxed text-secondary space-y-2">
          {isBook ? (
            <>
              <p>
                <strong className="text-primary">Hold your natural reading pose:</strong> Look down at your physical book or notebook where it sits on your desk.
              </p>
              <p>
                FocusRoom records your baseline head tilt and gaze for about 1 second so looking down to read or take notes is recognized as focused studying.
              </p>
            </>
          ) : (
            <>
              <p>
                <strong className="text-primary">Look naturally at your screen:</strong> Sit comfortably as you normally would when studying on your laptop or monitor.
              </p>
              <p>
                FocusRoom records your neutral head position, gaze center, and open-eye ratio to reduce false distraction alerts.
              </p>
            </>
          )}
        </div>

        {existingProfile && !done && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2 text-xs">
            <span className="text-emerald-500">
              Calibrated {new Date(existingProfile.calibratedAt).toLocaleString()}
            </span>
            <button
              type="button"
              onClick={() => onClear(mode)}
              className="font-medium text-muted hover:text-rose-400"
            >
              Reset
            </button>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-400">
            {error}
          </div>
        )}

        {done && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/12 px-3 py-2.5 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Calibration saved locally for {isBook ? 'Book Study Mode' : 'Digital Study Mode'}.
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-subtle px-4 py-2 text-xs font-medium text-secondary hover:text-primary"
          >
            {done ? 'Done' : 'Cancel'}
          </button>

          {!cameraEnabled ? (
            <button
              type="button"
              onClick={onStartCamera}
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
            >
              Enable Camera First
            </button>
          ) : (
            <button
              type="button"
              disabled={capturing || !modelReady}
              onClick={() => void handleCalibrate()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
            >
              {capturing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Capturing pose...
                </>
              ) : !modelReady ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading AI model...
                </>
              ) : (
                <>
                  <Target className="h-3.5 w-3.5" />
                  Capture Baseline
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
