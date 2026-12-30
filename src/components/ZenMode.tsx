import React from 'react';
import { Minimize2, Pause, Play, RotateCcw } from 'lucide-react';
import type { AmbientTrack, FocusStatus, StudyTask, Subject, TimerMode, TimerPhase } from '../types';
import { formatClock } from '../lib/analytics';
import { StatusBadge } from './StatusBadge';
import { AmbientPlayer } from './AmbientPlayer';

interface ZenModeProps {
  mode: TimerMode;
  phase: TimerPhase;
  isRunning: boolean;
  remainingSec: number;
  progress: number;
  status: FocusStatus;
  subject?: Subject;
  task?: StudyTask;
  ambientTrack: AmbientTrack;
  ambientVolume: number;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onChangeTrack: (track: AmbientTrack) => void;
  onChangeVolume: (vol: number) => void;
  onExit: () => void;
}

export const ZenMode: React.FC<ZenModeProps> = ({
  mode,
  phase,
  isRunning,
  remainingSec,
  progress,
  status,
  subject,
  task,
  ambientTrack,
  ambientVolume,
  onStart,
  onPause,
  onReset,
  onChangeTrack,
  onChangeVolume,
  onExit,
}) => {
  const size = 320;
  const stroke = 8;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(1, progress)));

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#060913] px-6 py-8 text-slate-100 app-backdrop">
      {/* Top minimal bar */}
      <div className="flex w-full max-w-4xl items-center justify-between">
        <StatusBadge status={status} />
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          Exit Zen Mode
        </button>
      </div>

      {/* Center focus ring + task */}
      <div className="flex flex-col items-center text-center">
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="-rotate-90">
            <defs>
              <linearGradient id="zenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={phase === 'break' ? '#06b6d4' : '#3b82f6'} />
                <stop offset="100%" stopColor={phase === 'break' ? '#10b981' : '#8b5cf6'} />
              </linearGradient>
            </defs>
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth={stroke} />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke="url(#zenGrad)"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              style={{ transition: isRunning ? 'stroke-dashoffset 0.35s linear' : 'stroke-dashoffset 0.3s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">
              {mode === 'stopwatch' ? 'Stopwatch' : phase === 'break' ? 'Break' : 'Focus'}
            </span>
            <span className="mt-2 font-mono text-6xl sm:text-7xl font-bold tracking-tight tabular-nums text-white">
              {formatClock(remainingSec)}
            </span>
          </div>
        </div>

        <div className="mt-6 max-w-md space-y-1.5">
          {subject && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 text-xs font-medium text-indigo-200">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: subject.color }} />
              {subject.name}
            </span>
          )}
          <h2 className="text-xl font-semibold text-slate-100">
            {task ? task.title : phase === 'break' ? 'Step away, stretch, and hydrate.' : 'Stay present with your current study session.'}
          </h2>
        </div>

        <div className="mt-7 flex items-center gap-3">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset timer"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-300 hover:bg-white/10"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={isRunning ? onPause : onStart}
            className="flex h-12 min-w-[152px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 px-6 text-sm font-semibold text-white shadow-lg shadow-indigo-500/30 hover:opacity-95"
          >
            {isRunning ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            {isRunning ? 'Pause' : 'Start Focus'}
          </button>
        </div>
      </div>

      {/* Bottom ambient controls */}
      <AmbientPlayer
        compact
        track={ambientTrack}
        volume={ambientVolume}
        onChangeTrack={onChangeTrack}
        onChangeVolume={onChangeVolume}
      />
    </div>
  );
};
