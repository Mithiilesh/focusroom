import type {
  BadgeDefinition,
  StudySession,
  StudyTask,
  Subject,
} from '../types';

export const MIN_TRACKED_SEC_FOR_SCORE = 20;

export function computeFocusScore(trackedSec: number, focusedSec: number): number | null {
  if (trackedSec < MIN_TRACKED_SEC_FOR_SCORE) return null;
  return Math.round(Math.max(0, Math.min(100, (focusedSec / trackedSec) * 100)));
}

export function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function toDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export function formatMinutesShort(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m >= 60) {
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${h}h ${rem}m` : `${h}h`;
  }
  return `${m}m`;
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeStreak(sessions: StudySession[], minDailyMinutes = 1): {
  currentStreak: number;
  longestStreak: number;
  activeDays: Set<string>;
} {
  const dayTotals = new Map<string, number>();
  for (const s of sessions) {
    const key = toDateKey(s.startedAt);
    dayTotals.set(key, (dayTotals.get(key) ?? 0) + s.durationSec / 60);
  }

  const activeDays = new Set<string>();
  for (const [k, mins] of dayTotals.entries()) {
    if (mins >= minDailyMinutes) activeDays.add(k);
  }

  // Current streak (counting back from today or yesterday)
  let currentStreak = 0;
  const cursor = new Date();
  if (!activeDays.has(toDateKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeDays.has(toDateKey(cursor.getTime()))) {
    currentStreak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Longest streak
  const sortedKeys = Array.from(activeDays).sort();
  let longestStreak = 0;
  let run = 0;
  let prevTime: number | null = null;
  for (const key of sortedKeys) {
    const [y, m, d] = key.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevTime = t;
  }

  return { currentStreak, longestStreak, activeDays };
}

export function getTodayStats(sessions: StudySession[]) {
  const todayKey = toDateKey(Date.now());
  const todaySessions = sessions.filter((s) => toDateKey(s.startedAt) === todayKey);

  let totalSec = 0;
  let trackedSec = 0;
  let focusedSec = 0;
  let distractedSec = 0;
  let reminders = 0;
  let completedSessions = 0;

  for (const s of todaySessions) {
    totalSec += s.durationSec;
    trackedSec += s.trackedSec;
    focusedSec += s.focusedSec;
    distractedSec += s.distractedSec;
    reminders += s.reminderCount;
    if (s.completed) completedSessions += 1;
  }

  return {
    totalSec,
    trackedSec,
    focusedSec,
    distractedSec,
    reminders,
    completedSessions,
    focusScore: computeFocusScore(trackedSec, focusedSec),
    sessions: todaySessions,
  };
}

export function getDailySeries(sessions: StudySession[], days: number) {
  const result: { dateKey: string; label: string; hours: number; minutes: number; focusScore: number | null; distractions: number }[] = [];
  const byDay = new Map<string, { dur: number; tracked: number; focused: number; distractions: number }>();

  for (const s of sessions) {
    const key = toDateKey(s.startedAt);
    const cur = byDay.get(key) ?? { dur: 0, tracked: 0, focused: 0, distractions: 0 };
    cur.dur += s.durationSec;
    cur.tracked += s.trackedSec;
    cur.focused += s.focusedSec;
    cur.distractions += s.distractionEvents.filter((e) => !e.dismissed).length;
    byDay.set(key, cur);
  }

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = toDateKey(d.getTime());
    const entry = byDay.get(key);
    const mins = entry ? Math.round(entry.dur / 60) : 0;
    result.push({
      dateKey: key,
      label: days <= 7
        ? d.toLocaleDateString(undefined, { weekday: 'short' })
        : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      minutes: mins,
      hours: Number((mins / 60).toFixed(2)),
      focusScore: entry ? computeFocusScore(entry.tracked, entry.focused) : null,
      distractions: entry ? entry.distractions : 0,
    });
  }

  return result;
}

export function getSubjectBreakdown(sessions: StudySession[], subjects: Subject[]) {
  const map = new Map<string, { name: string; color: string; minutes: number; sessions: number }>();
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  for (const s of sessions) {
    const key = s.subjectId ?? '__unassigned';
    const sub = s.subjectId ? subjectById.get(s.subjectId) : undefined;
    const cur = map.get(key) ?? {
      name: sub?.name ?? 'General',
      color: sub?.color ?? '#64748b',
      minutes: 0,
      sessions: 0,
    };
    cur.minutes += s.durationSec / 60;
    cur.sessions += 1;
    map.set(key, cur);
  }

  return Array.from(map.values())
    .map((item) => ({ ...item, minutes: Math.round(item.minutes) }))
    .sort((a, b) => b.minutes - a.minutes);
}

export function getProductiveHours(sessions: StudySession[]) {
  const buckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    minutes: 0,
    tracked: 0,
    focused: 0,
    focusScore: null as number | null,
  }));

  for (const s of sessions) {
    const hour = new Date(s.startedAt).getHours();
    buckets[hour].minutes += s.durationSec / 60;
    buckets[hour].tracked += s.trackedSec;
    buckets[hour].focused += s.focusedSec;
  }

  return buckets.map((b) => ({
    ...b,
    minutes: Math.round(b.minutes),
    focusScore: computeFocusScore(b.tracked, b.focused),
  }));
}

export function computeBadges(
  sessions: StudySession[],
  tasks: StudyTask[],
  dailyGoalMinutes: number
): BadgeDefinition[] {
  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationSec / 60, 0);
  const completedSessions = sessions.filter((s) => s.completed).length;
  const completedTasks = tasks.filter((t) => t.completed).length;
  const { currentStreak, longestStreak } = computeStreak(sessions, 1);

  const trackedSessions = sessions.filter((s) => s.focusScore !== null);
  const highFocusSessions = trackedSessions.filter((s) => (s.focusScore ?? 0) >= 85 && s.durationSec >= 15 * 60).length;
  const bookSessions = sessions.filter((s) => s.studyMode === 'book' && s.durationSec >= 10 * 60).length;

  const todayMinutes = getTodayStats(sessions).totalSec / 60;
  const hitDailyGoal = dailyGoalMinutes > 0 && todayMinutes >= dailyGoalMinutes;

  const badges: BadgeDefinition[] = [
    {
      id: 'first_session',
      title: 'First Focus',
      description: 'Complete your first study session in FocusRoom.',
      icon: 'Sparkles',
      accent: 'from-blue-500 to-indigo-500',
      unlocked: completedSessions >= 1,
      progress: Math.min(100, completedSessions * 100),
      progressLabel: `${Math.min(1, completedSessions)} / 1 session`,
    },
    {
      id: 'streak_3',
      title: 'Momentum Builder',
      description: 'Study for 3 consecutive days.',
      icon: 'Flame',
      accent: 'from-orange-500 to-amber-500',
      unlocked: longestStreak >= 3,
      progress: Math.min(100, (Math.max(currentStreak, longestStreak) / 3) * 100),
      progressLabel: `${Math.min(3, longestStreak)} / 3 days`,
    },
    {
      id: 'streak_7',
      title: 'Week Warrior',
      description: 'Maintain a 7-day study streak.',
      icon: 'Trophy',
      accent: 'from-amber-400 to-yellow-500',
      unlocked: longestStreak >= 7,
      progress: Math.min(100, (longestStreak / 7) * 100),
      progressLabel: `${Math.min(7, longestStreak)} / 7 days`,
    },
    {
      id: 'ten_hours',
      title: 'Deep Scholar',
      description: 'Log 10 total hours of focused study.',
      icon: 'Clock',
      accent: 'from-indigo-500 to-purple-500',
      unlocked: totalMinutes >= 600,
      progress: Math.min(100, (totalMinutes / 600) * 100),
      progressLabel: `${Math.round(Math.min(600, totalMinutes))} / 600 min`,
    },
    {
      id: 'laser_focus',
      title: 'Laser Focus',
      description: 'Achieve 85%+ estimated focus score on a 15m+ tracked session.',
      icon: 'Eye',
      accent: 'from-cyan-500 to-blue-500',
      unlocked: highFocusSessions >= 1,
      progress: highFocusSessions >= 1 ? 100 : 0,
      progressLabel: `${Math.min(1, highFocusSessions)} / 1 session`,
    },
    {
      id: 'book_scholar',
      title: 'Book Mode Master',
      description: 'Complete a 10m+ study session in Book Study Mode.',
      icon: 'BookOpen',
      accent: 'from-emerald-500 to-teal-500',
      unlocked: bookSessions >= 1,
      progress: Math.min(100, bookSessions * 100),
      progressLabel: `${Math.min(1, bookSessions)} / 1 session`,
    },
    {
      id: 'task_crusher',
      title: 'Task Crusher',
      description: 'Mark 10 study tasks as completed.',
      icon: 'CheckCircle2',
      accent: 'from-violet-500 to-fuchsia-500',
      unlocked: completedTasks >= 10,
      progress: Math.min(100, (completedTasks / 10) * 100),
      progressLabel: `${Math.min(10, completedTasks)} / 10 tasks`,
    },
    {
      id: 'daily_goal',
      title: 'Goal Getter',
      description: 'Hit 100% of your daily study goal.',
      icon: 'Target',
      accent: 'from-rose-500 to-pink-500',
      unlocked: hitDailyGoal,
      progress: dailyGoalMinutes > 0 ? Math.min(100, (todayMinutes / dailyGoalMinutes) * 100) : 0,
      progressLabel: `${Math.round(todayMinutes)} / ${dailyGoalMinutes} min today`,
    },
  ];

  return badges;
}
