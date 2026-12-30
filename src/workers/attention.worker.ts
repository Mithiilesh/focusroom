/// <reference lib="webworker" />

import type { DistractionReason } from '../types';

export interface WorkerFrameInput {
  type: 'frame';
  timestamp: number;
  isFocused: boolean;
  reason: DistractionReason | null;
  poorLighting: boolean;
  isSessionActive: boolean;
  isBreak: boolean;
  reminderDelaySec: number;
  reminderCooldownSec: number;
}

export interface WorkerResetInput {
  type: 'reset';
}

export type WorkerInput = WorkerFrameInput | WorkerResetInput;

export interface WorkerOutput {
  type: 'state';
  smoothedFocused: boolean;
  activeReason: DistractionReason | null;
  distractionStreakSec: number;
  triggerReminder: boolean;
  reminderReason: DistractionReason | null;
  reminderDurationSec: number;
  poorLighting: boolean;
}

const WINDOW_SIZE = 10;
const recentFocused: boolean[] = [];
const recentReasons: (DistractionReason | null)[] = [];

let distractedSinceMs: number | null = null;
let lastReminderMs = 0;
let lastFrameMs = 0;

function resetState() {
  recentFocused.length = 0;
  recentReasons.length = 0;
  distractedSinceMs = null;
  lastReminderMs = 0;
  lastFrameMs = 0;
}

function dominantReason(): DistractionReason {
  const counts = new Map<DistractionReason, number>();
  for (const r of recentReasons) {
    if (!r) continue;
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  let best: DistractionReason = 'looking_away';
  let bestCount = 0;
  for (const [reason, count] of counts.entries()) {
    if (count > bestCount) {
      best = reason;
      bestCount = count;
    }
  }
  return best;
}

self.onmessage = (event: MessageEvent<WorkerInput>) => {
  const data = event.data;
  if (data.type === 'reset') {
    resetState();
    return;
  }

  if (data.type !== 'frame') return;

  // Prevent stale gap jumps
  if (lastFrameMs > 0 && data.timestamp - lastFrameMs > 3000) {
    distractedSinceMs = null;
  }
  lastFrameMs = data.timestamp;

  recentFocused.push(data.isFocused);
  recentReasons.push(data.reason);
  if (recentFocused.length > WINDOW_SIZE) recentFocused.shift();
  if (recentReasons.length > WINDOW_SIZE) recentReasons.shift();

  const focusedCount = recentFocused.filter(Boolean).length;
  const smoothedFocused = focusedCount >= Math.ceil(recentFocused.length * 0.45);

  let distractionStreakSec = 0;
  let triggerReminder = false;
  let reminderReason: DistractionReason | null = null;
  let reminderDurationSec = 0;
  let activeReason: DistractionReason | null = null;

  if (!smoothedFocused) {
    activeReason = data.reason ?? dominantReason();
    if (distractedSinceMs === null) {
      distractedSinceMs = data.timestamp;
    }
    distractionStreakSec = Math.max(0, (data.timestamp - distractedSinceMs) / 1000);

    // Only trigger reminders during active study sessions (never breaks or paused)
    if (data.isSessionActive && !data.isBreak && !data.poorLighting) {
      const delayMs = Math.max(3, data.reminderDelaySec) * 1000;
      const cooldownMs = Math.max(10, data.reminderCooldownSec) * 1000;
      if (
        data.timestamp - distractedSinceMs >= delayMs &&
        data.timestamp - lastReminderMs >= cooldownMs
      ) {
        triggerReminder = true;
        reminderReason = activeReason;
        reminderDurationSec = Math.round(distractionStreakSec);
        lastReminderMs = data.timestamp;
      }
    }
  } else {
    // Allow brief recovery without immediately resetting if just a single blink,
    // which is already smoothed by the rolling window above.
    distractedSinceMs = null;
  }

  const output: WorkerOutput = {
    type: 'state',
    smoothedFocused,
    activeReason,
    distractionStreakSec: Math.round(distractionStreakSec * 10) / 10,
    triggerReminder,
    reminderReason,
    reminderDurationSec,
    poorLighting: data.poorLighting,
  };

  self.postMessage(output);
};
