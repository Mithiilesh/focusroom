import React from 'react';
import { Bell, Coffee, Sparkles, X } from 'lucide-react';
import type { ReminderItem } from '../types';

interface ReminderToastProps {
  reminder: ReminderItem | null;
  onAcknowledge: () => void;
  onDismissFalsePositive: (eventId?: string) => void;
}

export const ReminderToast: React.FC<ReminderToastProps> = ({
  reminder,
  onAcknowledge,
  onDismissFalsePositive,
}) => {
  if (!reminder) return null;

  const isBreak = reminder.reason === 'break_suggestion';
  const isComplete = reminder.reason === 'session_complete';

  const Icon = isBreak ? Coffee : isComplete ? Sparkles : Bell;
  const accentClasses = isBreak
    ? 'border-cyan-500/40 bg-cyan-950/90 text-cyan-100'
    : isComplete
    ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
    : 'border-indigo-500/40 bg-[#10182b]/95 text-slate-100';

  return (
    <div
      role="alert"
      className={`fixed left-1/2 top-5 z-50 w-[92vw] max-w-md rounded-2xl border p-4 shadow-2xl backdrop-blur-md animate-toast-in ${accentClasses}`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            isBreak
              ? 'bg-cyan-500/20 text-cyan-300'
              : isComplete
              ? 'bg-emerald-500/20 text-emerald-300'
              : 'bg-indigo-500/20 text-indigo-300'
          }`}
        >
          <Icon className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold uppercase tracking-wider opacity-75">
            {isBreak
              ? 'Break Suggestion'
              : isComplete
              ? 'Session Update'
              : 'Friendly Check-In'}
          </div>
          <p className="mt-0.5 text-sm font-medium leading-snug">{reminder.message}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAcknowledge}
              className="rounded-lg bg-white/12 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              Got it
            </button>
            {reminder.dismissible && reminder.distractionEventId && (
              <button
                type="button"
                onClick={() => onDismissFalsePositive(reminder.distractionEventId)}
                className="rounded-lg border border-white/15 px-3 py-1 text-xs font-medium text-slate-200 transition hover:bg-white/10"
              >
                I was actually studying
              </button>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onAcknowledge}
          aria-label="Close reminder"
          className="rounded-lg p-1 text-slate-300/70 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
