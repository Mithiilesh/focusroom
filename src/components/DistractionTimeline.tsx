import React from 'react';
import { Activity, X } from 'lucide-react';
import type { DistractionEvent } from '../types';
import { REASON_LABELS } from '../lib/attention';
import { formatDuration } from '../lib/analytics';

interface DistractionTimelineProps {
  events: DistractionEvent[];
  sessionDurationSec: number;
  onDismissEvent?: (eventId: string) => void;
}

export const DistractionTimeline: React.FC<DistractionTimelineProps> = ({
  events,
  sessionDurationSec,
  onDismissEvent,
}) => {
  const activeEvents = events.filter((e) => !e.dismissed);
  const spanSec = Math.max(60, sessionDurationSec);

  return (
    <div className="surface-card rounded-2xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-purple-400" />
          <h3 className="text-sm font-semibold text-primary">Distraction Timeline</h3>
        </div>
        <span className="text-[11px] font-mono text-muted">
          {activeEvents.length} {activeEvents.length === 1 ? 'event' : 'events'}
        </span>
      </div>

      {/* Visual timeline bar */}
      <div className="relative h-8 w-full overflow-hidden rounded-lg bg-slate-500/12 border border-subtle">
        <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/10 via-indigo-500/10 to-purple-500/10" />
        {activeEvents.map((ev) => {
          const leftPct = Math.min(97, Math.max(0, (ev.offsetSec / spanSec) * 100));
          const widthPct = Math.max(1.6, Math.min(18, (ev.durationSec / spanSec) * 100));
          return (
            <div
              key={ev.id}
              title={`${REASON_LABELS[ev.reason]} at ${formatDuration(ev.offsetSec)} (${ev.durationSec}s)`}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              className={`absolute top-1.5 bottom-1.5 rounded-sm transition-all ${
                ev.reason === 'tab_switch'
                  ? 'bg-amber-400/85'
                  : ev.reason === 'eyes_closed'
                  ? 'bg-rose-400/85'
                  : 'bg-orange-400/85'
              }`}
            />
          );
        })}
        {activeEvents.length === 0 && (
          <div className="flex h-full items-center justify-center text-[11px] text-muted">
            No distraction events recorded in this session
          </div>
        )}
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-muted">
        <span>0:00</span>
        <span>{formatDuration(spanSec)}</span>
      </div>

      {/* Recent event list */}
      {activeEvents.length > 0 && (
        <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto pr-1">
          {activeEvents
            .slice()
            .reverse()
            .slice(0, 8)
            .map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded-lg surface-elevated px-3 py-1.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      ev.reason === 'tab_switch'
                        ? 'bg-amber-400'
                        : ev.reason === 'eyes_closed'
                        ? 'bg-rose-400'
                        : 'bg-orange-400'
                    }`}
                  />
                  <span className="truncate font-medium text-primary">
                    {REASON_LABELS[ev.reason]}
                  </span>
                  <span className="font-mono text-[11px] text-muted">
                    @{formatDuration(ev.offsetSec)}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] text-secondary">{ev.durationSec}s</span>
                  {onDismissEvent && (
                    <button
                      type="button"
                      onClick={() => onDismissEvent(ev.id)}
                      title="Dismiss as false reminder"
                      className="rounded p-0.5 text-muted hover:bg-slate-500/15 hover:text-primary"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
