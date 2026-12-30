import { describe, expect, it } from 'vitest';
import {
  computeBadges,
  computeFocusScore,
  computeStreak,
  formatClock,
  formatDuration,
  getDailySeries,
  getSubjectBreakdown,
} from '../analytics';
import type { StudySession, StudyTask, Subject } from '../../types';

function makeSession(overrides: Partial<StudySession> = {}): StudySession {
  const now = Date.now();
  return {
    id: `s_${Math.random()}`,
    subjectId: 'dsa',
    taskId: null,
    studyMode: 'digital',
    timerMode: 'pomodoro',
    startedAt: now,
    endedAt: now + 1500_000,
    durationSec: 1500,
    trackedSec: 1500,
    focusedSec: 1350,
    distractedSec: 150,
    reminderCount: 1,
    tabSwitchCount: 0,
    focusScore: 90,
    completed: true,
    distractionEvents: [],
    ...overrides,
  };
}

describe('analytics', () => {
  it('returns null (Insufficient data) when tracked time is below threshold', () => {
    expect(computeFocusScore(0, 0)).toBeNull();
    expect(computeFocusScore(19, 19)).toBeNull();
    expect(computeFocusScore(20, 15)).toBe(75);
    expect(computeFocusScore(100, 120)).toBe(100);
  });

  it('formats durations and clocks accurately', () => {
    expect(formatClock(0)).toBe('00:00');
    expect(formatClock(125)).toBe('02:05');
    expect(formatClock(3661)).toBe('01:01:01');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(150)).toBe('2m 30s');
    expect(formatDuration(3660)).toBe('1h 1m');
  });

  it('computes consecutive study streaks accurately', () => {
    const day = 86400_000;
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const sessions = [
      makeSession({ startedAt: now.getTime(), durationSec: 600 }),
      makeSession({ startedAt: now.getTime() - day, durationSec: 600 }),
      makeSession({ startedAt: now.getTime() - 2 * day, durationSec: 600 }),
    ];
    const { currentStreak, longestStreak } = computeStreak(sessions, 1);
    expect(currentStreak).toBe(3);
    expect(longestStreak).toBe(3);
  });

  it('breaks down study duration by subject and returns empty series when no data', () => {
    const subjects: Subject[] = [
      { id: 'dsa', name: 'DSA', color: '#6366f1', weeklyTargetMinutes: 300, createdAt: 0 },
      { id: 'math', name: 'Math', color: '#3b82f6', weeklyTargetMinutes: 200, createdAt: 0 },
    ];
    const sessions = [
      makeSession({ subjectId: 'dsa', durationSec: 1800 }),
      makeSession({ subjectId: 'math', durationSec: 600 }),
    ];
    const breakdown = getSubjectBreakdown(sessions, subjects);
    expect(breakdown[0].name).toBe('DSA');
    expect(breakdown[0].minutes).toBe(30);
    expect(breakdown[1].name).toBe('Math');
    expect(breakdown[1].minutes).toBe(10);

    const series = getDailySeries([], 7);
    expect(series).toHaveLength(7);
    expect(series.every((d) => d.minutes === 0 && d.focusScore === null)).toBe(true);
  });

  it('unlocks achievement badges strictly from real milestones', () => {
    const emptyBadges = computeBadges([], [], 180);
    expect(emptyBadges.every((b) => !b.unlocked)).toBe(true);

    const tasks: StudyTask[] = [];
    const badges = computeBadges(
      [makeSession({ durationSec: 1200, focusScore: 92, studyMode: 'book' })],
      tasks,
      20
    );
    expect(badges.find((b) => b.id === 'first_session')?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === 'laser_focus')?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === 'book_scholar')?.unlocked).toBe(true);
    expect(badges.find((b) => b.id === 'daily_goal')?.unlocked).toBe(true);
  });
});
