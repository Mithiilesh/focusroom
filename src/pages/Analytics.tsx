import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Download,
  FileText,
  Flame,
  History,
  Trash2,
} from 'lucide-react';
import type { StudySession, Subject } from '../types';
import {
  computeFocusScore,
  formatDuration,
  getDailySeries,
  getProductiveHours,
  getSubjectBreakdown,
} from '../lib/analytics';
import { downloadAllSessionsCSV, downloadSessionMarkdownReport } from '../lib/report';

interface AnalyticsProps {
  sessions: StudySession[];
  subjects: Subject[];
  dailyGoalMinutes: number;
  currentStreak: number;
  longestStreak: number;
  onDeleteSession: (id: string) => void;
}

export const Analytics: React.FC<AnalyticsProps> = ({
  sessions,
  subjects,
  dailyGoalMinutes,
  currentStreak,
  longestStreak,
  onDeleteSession,
}) => {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const dailySeries = useMemo(() => getDailySeries(sessions, rangeDays), [sessions, rangeDays]);
  const subjectData = useMemo(() => getSubjectBreakdown(sessions, subjects), [sessions, subjects]);
  const hourData = useMemo(() => getProductiveHours(sessions), [sessions]);

  const totalSec = sessions.reduce((a, s) => a + s.durationSec, 0);
  const trackedSec = sessions.reduce((a, s) => a + s.trackedSec, 0);
  const focusedSec = sessions.reduce((a, s) => a + s.focusedSec, 0);
  const overallScore = computeFocusScore(trackedSec, focusedSec);

  const daysMeetingGoal = useMemo(() => {
    const target = Math.max(1, dailyGoalMinutes);
    return dailySeries.filter((d) => d.minutes >= target).length;
  }, [dailySeries, dailyGoalMinutes]);
  const goalCompletionPct = Math.round((daysMeetingGoal / dailySeries.length) * 100);

  const peakHour = useMemo(() => {
    const best = [...hourData].sort((a, b) => b.minutes - a.minutes)[0];
    return best && best.minutes > 0 ? best.label : null;
  }, [hourData]);

  const activeHours = useMemo(() => hourData.filter((h) => h.minutes > 0), [hourData]);

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">Performance Analytics</h1>
          <p className="mt-0.5 text-sm text-secondary">
            Computed exclusively from your locally saved study sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-subtle bg-slate-500/8 p-0.5 text-xs">
            {([7, 14, 30] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setRangeDays(d)}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  rangeDays === d
                    ? 'bg-gradient-to-r from-indigo-500 to-purple-600 text-white'
                    : 'text-secondary hover:text-primary'
                }`}
              >
                {d === 7 ? 'Weekly' : d === 14 ? '14 Days' : 'Monthly'}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={sessions.length === 0}
            onClick={() => downloadAllSessionsCSV(sessions, subjects)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-secondary transition hover:text-primary disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="surface-card rounded-2xl p-4">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Total Logged</span>
          <div className="mt-2 font-mono text-2xl font-bold text-primary">
            {(totalSec / 3600).toFixed(1)}h
          </div>
          <div className="mt-1 text-[11px] text-muted">{sessions.length} sessions</div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Avg Focus Score</span>
          <div className="mt-2 font-mono text-2xl font-bold text-primary">
            {overallScore !== null ? (
              `${overallScore}/100`
            ) : (
              <span className="text-sm font-sans font-semibold text-muted">Insufficient data</span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {trackedSec >= 20 ? `${formatDuration(trackedSec)} tracked` : 'Use camera to track'}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Goal Completion</span>
          <div className="mt-2 font-mono text-2xl font-bold text-primary">{goalCompletionPct}%</div>
          <div className="mt-1 text-[11px] text-muted">
            {daysMeetingGoal}/{rangeDays} days hit goal
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Study Streak</span>
          <div className="mt-2 flex items-center gap-1.5 font-mono text-2xl font-bold text-primary">
            <Flame className="h-5 w-5 text-amber-400" />
            {currentStreak}d
          </div>
          <div className="mt-1 text-[11px] text-muted">Longest: {longestStreak} days</div>
        </div>

        <div className="surface-card rounded-2xl p-4 col-span-2 lg:col-span-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">Peak Hour</span>
          <div className="mt-2 font-mono text-2xl font-bold text-primary">
            {peakHour ?? '—'}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {peakHour ? 'Most study logged' : 'No sessions yet'}
          </div>
        </div>
      </div>

      {/* Empty state banner when no sessions exist yet */}
      {sessions.length === 0 ? (
        <div className="surface-card rounded-2xl px-6 py-16 text-center">
          <BarChart3 className="mx-auto h-10 w-10 text-indigo-400/70" />
          <h2 className="mt-3 text-base font-semibold text-primary">No study data recorded yet</h2>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-secondary">
            FocusRoom never displays fake or pre-seeded analytics. Start a study session in Focus Studio to unlock real charts, focus trends, and subject breakdowns.
          </p>
        </div>
      ) : (
        <>
          {/* Charts row 1 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8 surface-card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-primary mb-4">
                Study Duration ({rangeDays === 7 ? 'Last 7 Days' : rangeDays === 14 ? 'Last 14 Days' : 'Last 30 Days'})
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} unit="m" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0e1526',
                        borderColor: 'rgba(148,163,184,0.2)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f1f5f9',
                      }}
                    />
                    <Bar dataKey="minutes" name="Minutes" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lg:col-span-4 surface-card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-primary mb-4">Subject Breakdown</h3>
              {subjectData.length === 0 ? (
                <p className="py-16 text-center text-xs text-muted">No subject data yet.</p>
              ) : (
                <>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={subjectData}
                          dataKey="minutes"
                          nameKey="name"
                          innerRadius={46}
                          outerRadius={72}
                          paddingAngle={3}
                        >
                          {subjectData.map((entry, idx) => (
                            <Cell key={`${entry.name}-${idx}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0e1526',
                            borderColor: 'rgba(148,163,184,0.2)',
                            borderRadius: '12px',
                            fontSize: '12px',
                            color: '#f1f5f9',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {subjectData.slice(0, 5).map((item) => (
                      <div key={item.name} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 truncate text-secondary">
                          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                          <span className="truncate">{item.name}</span>
                        </span>
                        <span className="font-mono text-primary">{item.minutes}m</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Charts row 2 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="surface-card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-primary mb-4">Focus Score Trend</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dailySeries.filter((d) => d.focusScore !== null)}>
                    <defs>
                      <linearGradient id="focusTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                        <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0e1526',
                        borderColor: 'rgba(148,163,184,0.2)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f1f5f9',
                      }}
                    />
                    <Area type="monotone" dataKey="focusScore" name="Focus Score" stroke="#8b5cf6" strokeWidth={2.5} fill="url(#focusTrendFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              {dailySeries.every((d) => d.focusScore === null) && (
                <p className="text-center text-xs text-muted mt-1">
                  Enable the webcam during a study session to track focus trends.
                </p>
              )}
            </div>

            <div className="surface-card rounded-2xl p-5">
              <h3 className="text-sm font-semibold text-primary mb-4">Distraction Frequency & Peak Hours</h3>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={activeHours.length > 0 ? activeHours : dailySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0e1526',
                        borderColor: 'rgba(148,163,184,0.2)',
                        borderRadius: '12px',
                        fontSize: '12px',
                        color: '#f1f5f9',
                      }}
                    />
                    <Bar dataKey={activeHours.length > 0 ? 'minutes' : 'distractions'} name={activeHours.length > 0 ? 'Study Minutes' : 'Distractions'} fill="#3b82f6" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Session History */}
          <div className="surface-card rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <History className="h-4 w-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-primary">Session History</h3>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-subtle text-[11px] uppercase tracking-wider text-muted">
                    <th className="py-2.5 pr-4 font-medium">Date</th>
                    <th className="py-2.5 pr-4 font-medium">Subject</th>
                    <th className="py-2.5 pr-4 font-medium">Mode</th>
                    <th className="py-2.5 pr-4 font-medium">Duration</th>
                    <th className="py-2.5 pr-4 font-medium">Focus Score</th>
                    <th className="py-2.5 pr-4 font-medium">Alerts</th>
                    <th className="py-2.5 text-right font-medium">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {sessions.slice(0, 25).map((s) => {
                    const sub = s.subjectId ? subjectMap.get(s.subjectId) : undefined;
                    return (
                      <tr key={s.id} className="hover:bg-slate-500/5 transition">
                        <td className="py-3 pr-4 whitespace-nowrap text-secondary">
                          {new Date(s.startedAt).toLocaleDateString()} ·{' '}
                          <span className="font-mono text-[11px] text-muted">
                            {new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <span className="inline-flex items-center gap-1.5 font-medium text-primary">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: sub?.color ?? '#64748b' }}
                            />
                            {sub?.name ?? 'General'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 capitalize text-secondary">
                          {s.studyMode === 'book' ? 'Book' : 'Digital'}
                        </td>
                        <td className="py-3 pr-4 font-mono text-primary">{formatDuration(s.durationSec)}</td>
                        <td className="py-3 pr-4 font-mono">
                          {s.focusScore !== null ? (
                            <span className="text-emerald-400 font-semibold">{s.focusScore}/100</span>
                          ) : (
                            <span className="text-muted font-sans">Insufficient data</span>
                          )}
                        </td>
                        <td className="py-3 pr-4 font-mono text-secondary">{s.reminderCount}</td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => downloadSessionMarkdownReport(s, sub)}
                            title="Download Markdown report"
                            className="inline-flex items-center gap-1 rounded-lg border border-subtle px-2 py-1 text-[11px] font-medium text-secondary hover:text-primary mr-1.5"
                          >
                            <FileText className="h-3 w-3" />
                            Report
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSession(s.id)}
                            title="Delete session"
                            className="rounded-lg p-1 text-muted hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
