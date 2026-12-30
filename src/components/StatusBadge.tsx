import React from 'react';
import type { FocusStatus } from '../types';

const STATUS_META: Record<
  FocusStatus,
  { label: string; dot: string; bg: string; text: string; pulse: boolean }
> = {
  focused: {
    label: 'Likely Focused',
    dot: 'bg-emerald-400',
    bg: 'bg-emerald-500/12 border-emerald-500/30',
    text: 'text-emerald-400',
    pulse: true,
  },
  possible_distraction: {
    label: 'Possible Distraction',
    dot: 'bg-amber-400',
    bg: 'bg-amber-500/12 border-amber-500/30',
    text: 'text-amber-400',
    pulse: true,
  },
  looking_away: {
    label: 'Looking Away',
    dot: 'bg-amber-400',
    bg: 'bg-amber-500/12 border-amber-500/30',
    text: 'text-amber-400',
    pulse: true,
  },
  eyes_closed: {
    label: 'Eyes Closed',
    dot: 'bg-rose-400',
    bg: 'bg-rose-500/12 border-rose-500/30',
    text: 'text-rose-400',
    pulse: true,
  },
  away: {
    label: 'Away from Desk',
    dot: 'bg-orange-400',
    bg: 'bg-orange-500/12 border-orange-500/30',
    text: 'text-orange-400',
    pulse: true,
  },
  tab_away: {
    label: 'Tab Inactive',
    dot: 'bg-amber-400',
    bg: 'bg-amber-500/12 border-amber-500/30',
    text: 'text-amber-400',
    pulse: false,
  },
  poor_lighting: {
    label: 'Low Lighting',
    dot: 'bg-yellow-400',
    bg: 'bg-yellow-500/12 border-yellow-500/30',
    text: 'text-yellow-400',
    pulse: false,
  },
  no_camera: {
    label: 'Camera Off',
    dot: 'bg-slate-400',
    bg: 'bg-slate-500/12 border-slate-500/25',
    text: 'text-slate-400',
    pulse: false,
  },
  paused: {
    label: 'Paused',
    dot: 'bg-indigo-400',
    bg: 'bg-indigo-500/12 border-indigo-500/25',
    text: 'text-indigo-400',
    pulse: false,
  },
  break: {
    label: 'On Break',
    dot: 'bg-cyan-400',
    bg: 'bg-cyan-500/12 border-cyan-500/30',
    text: 'text-cyan-400',
    pulse: true,
  },
  loading: {
    label: 'Loading Model',
    dot: 'bg-indigo-400',
    bg: 'bg-indigo-500/12 border-indigo-500/30',
    text: 'text-indigo-400',
    pulse: true,
  },
  calibrating: {
    label: 'Calibrating',
    dot: 'bg-purple-400',
    bg: 'bg-purple-500/12 border-purple-500/30',
    text: 'text-purple-400',
    pulse: true,
  },
  idle: {
    label: 'Ready',
    dot: 'bg-slate-400',
    bg: 'bg-slate-500/12 border-slate-500/25',
    text: 'text-slate-400',
    pulse: false,
  },
};

export const StatusBadge: React.FC<{ status: FocusStatus; size?: 'sm' | 'md' }> = ({
  status,
  size = 'md',
}) => {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border font-medium ${meta.bg} ${meta.text} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs'
      }`}
    >
      <span
        className={`h-2 w-2 rounded-full ${meta.dot} ${meta.pulse ? 'animate-soft-pulse' : ''}`}
      />
      {meta.label}
    </span>
  );
};
