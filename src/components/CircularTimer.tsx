import React from 'react';
import {
  Check,
  Coffee,
  Pause,
  Play,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import type { StudyTask, Subject, TimerMode, TimerPhase } from '../types';
import { formatClock } from '../lib/analytics';

interface CircularTimerProps {
  mode: TimerMode;
  phase: TimerPhase;
  isRunning: boolean;
  hasStarted: boolean;
  remainingSec: number;
  progress: number;
  customStudyMinutes: number;
  customBreakMinutes: number;
  subjects: Subject[];
  tasks: StudyTask[];
  selectedSubjectId: string | null;
  selectedTaskId: string | null;
  onSelectSubject: (id: string | null) => void;
  onSelectTask: (id: string | null) => void;
  onSetMode: (mode: TimerMode) => void;
  onSwitchPhase: (phase: TimerPhase) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSaveStopwatch?: () => void;
  onUpdateCustomDurations: (studyMin: number, breakMin: number) => void;
}

const MODE_OPTIONS: { id: TimerMode; label: string; hint: string }[] = [
  { id: 'pomodoro', label: 'Pomodoro', hint: '25 / 5' },
  { id: 'deep_focus', label: 'Deep Focus', hint: '50 / 10' },
  { id: 'custom', label: 'Custom', hint: 'Flexible' },
  { id: 'stopwatch', label: 'Stopwatch', hint: 'Open' },
];

export const CircularTimer: React.FC<CircularTimerProps> = ({
  mode,
  phase,
  isRunning,
  hasStarted,
  remainingSec,
  progress,
  customStudyMinutes,
  customBreakMinutes,
  subjects,
  tasks,
  selectedSubjectId,
  selectedTaskId,
  onSelectSubject,
  onSelectTask,
  onSetMode,
  onSwitchPhase,
  onStart,
  onPause,
  onReset,
  onSaveStopwatch,
  onUpdateCustomDurations,
}) => {
  const [showCustom, setShowCustom] = React.useState(false);

  const size = 252;
  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - Math.max(0, Math.min(1, progress)));

  const gradientId = phase === 'break' ? 'timerGradBreak' : 'timerGradStudy';
  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);
  const filteredTasks = tasks.filter(
    (t) => !t.completed && (!selectedSubjectId || t.subjectId === selectedSubjectId || !t.subjectId)
  );

  return (
    <div className="surface-card rounded-2xl p-5 sm:p-6 flex flex-col">
      {/* Mode selector pills */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-500/8 p-1 border border-subtle">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onSetMode(opt.id);
                if (opt.id === 'custom') setShowCustom(true);
                else setShowCustom(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                mode === opt.id
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-sm'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {opt.label}
              <span className={`ml-1.5 hidden sm:inline text-[10px] ${mode === opt.id ? 'text-indigo-100' : 'text-muted'}`}>
                {opt.hint}
              </span>
            </button>
          ))}
        </div>

        {mode === 'custom' && (
          <button
            type="button"
            onClick={() => setShowCustom((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-subtle px-2.5 py-1.5 text-xs font-medium text-secondary hover:text-primary"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Configure
          </button>
        )}
      </div>

      {/* Custom duration inline drawer */}
      {mode === 'custom' && showCustom && (
        <div className="mb-5 grid grid-cols-2 gap-3 rounded-xl surface-elevated p-3 animate-slide-up">
          <label className="block">
            <span className="text-[11px] font-medium text-muted">Study (minutes)</span>
            <input
              type="number"
              min={1}
              max={180}
              value={customStudyMinutes}
              onChange={(e) =>
                onUpdateCustomDurations(
                  Math.max(1, Math.min(180, Number(e.target.value) || 25)),
                  customBreakMinutes
                )
              }
              className="mt-1 w-full rounded-lg border border-subtle bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-mono text-primary focus:border-indigo-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-medium text-muted">Break (minutes)</span>
            <input
              type="number"
              min={1}
              max={60}
              value={customBreakMinutes}
              onChange={(e) =>
                onUpdateCustomDurations(
                  customStudyMinutes,
                  Math.max(1, Math.min(60, Number(e.target.value) || 5))
                )
              }
              className="mt-1 w-full rounded-lg border border-subtle bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-mono text-primary focus:border-indigo-500 focus:outline-none"
            />
          </label>
        </div>
      )}

      {/* Phase toggle for timed modes */}
      {mode !== 'stopwatch' && (
        <div className="mx-auto mb-3 inline-flex items-center gap-1 rounded-full border border-subtle bg-slate-500/8 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onSwitchPhase('study')}
            className={`rounded-full px-3 py-1 font-medium transition ${
              phase === 'study'
                ? 'bg-indigo-500/20 text-indigo-500 dark:text-indigo-300'
                : 'text-muted hover:text-primary'
            }`}
          >
            Focus Session
          </button>
          <button
            type="button"
            onClick={() => onSwitchPhase('break')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
              phase === 'break'
                ? 'bg-cyan-500/20 text-cyan-500 dark:text-cyan-300'
                : 'text-muted hover:text-primary'
            }`}
          >
            <Coffee className="h-3 w-3" />
            Break
          </button>
        </div>
      )}

      {/* Circular animated SVG ring */}
      <div className="relative mx-auto my-2 flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <defs>
            <linearGradient id="timerGradStudy" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="50%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
            <linearGradient id="timerGradBreak" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#10b981" />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--ring-track)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: isRunning ? 'stroke-dashoffset 0.35s linear' : 'stroke-dashoffset 0.3s ease',
              filter: isRunning
                ? phase === 'break'
                  ? 'drop-shadow(0 0 10px rgba(6,182,212,0.45))'
                  : 'drop-shadow(0 0 10px rgba(99,102,241,0.45))'
                : 'none',
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            {mode === 'stopwatch' ? 'Elapsed' : phase === 'break' ? 'Rest & Recharge' : 'Deep Study'}
          </span>
          <span className="mt-1.5 font-mono text-5xl font-bold tracking-tight text-primary tabular-nums">
            {formatClock(remainingSec)}
          </span>
          {activeSubject ? (
            <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-slate-500/10 px-2.5 py-0.5 text-[11px] font-medium text-secondary max-w-[160px] truncate">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: activeSubject.color }}
              />
              <span className="truncate">{activeSubject.name}</span>
            </span>
          ) : (
            <span className="mt-2.5 text-[11px] text-muted">
              {isRunning ? 'Tab-safe timer active' : 'Ready when you are'}
            </span>
          )}
        </div>
      </div>

      {/* Primary controls */}
      <div className="mt-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={onReset}
          disabled={!hasStarted}
          aria-label="Reset timer"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-subtle text-secondary transition hover:bg-slate-500/10 hover:text-primary disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={isRunning ? onPause : onStart}
          className={`flex h-12 min-w-[148px] items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white shadow-lg transition active:scale-[0.98] ${
            isRunning
              ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/25'
              : phase === 'break'
              ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 hover:opacity-95 shadow-cyan-500/25'
              : 'bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 hover:opacity-95 shadow-indigo-500/30'
          }`}
        >
          {isRunning ? (
            <>
              <Pause className="h-4 w-4 fill-current" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" />
              {hasStarted ? 'Resume' : 'Start Focus'}
            </>
          )}
        </button>

        {mode === 'stopwatch' && hasStarted && onSaveStopwatch ? (
          <button
            type="button"
            onClick={onSaveStopwatch}
            title="Finish and save session"
            aria-label="Save stopwatch session"
            className="flex h-11 items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/20"
          >
            <Save className="h-4 w-4" />
            Save
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onSwitchPhase(phase === 'study' ? 'break' : 'study')}
            title={phase === 'study' ? 'Skip to break' : 'Back to study'}
            aria-label="Toggle phase"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-subtle text-secondary transition hover:bg-slate-500/10 hover:text-primary"
          >
            {phase === 'study' ? <Coffee className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Subject & task selectors */}
      <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 border-t border-subtle pt-4">
        <label className="block">
          <span className="text-[11px] font-medium text-muted">Subject</span>
          <select
            value={selectedSubjectId ?? ''}
            onChange={(e) => onSelectSubject(e.target.value || null)}
            className="mt-1 w-full rounded-lg border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs font-medium text-primary focus:border-indigo-500 focus:outline-none"
          >
            <option value="">General Study</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[11px] font-medium text-muted">Active Task</span>
          <select
            value={selectedTaskId ?? ''}
            onChange={(e) => onSelectTask(e.target.value || null)}
            className="mt-1 w-full rounded-lg border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs font-medium text-primary focus:border-indigo-500 focus:outline-none"
          >
            <option value="">None selected</option>
            {filteredTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
};
