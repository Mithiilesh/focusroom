import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  Lock,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react';
import type { BadgeDefinition } from '../types';

interface AchievementsProps {
  badges: BadgeDefinition[];
  currentStreak: number;
  longestStreak: number;
  completedSessions: number;
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  Flame,
  Trophy,
  Clock,
  Eye,
  BookOpen,
  CheckCircle2,
  Target,
};

export const Achievements: React.FC<AchievementsProps> = ({
  badges,
  currentStreak,
  longestStreak,
  completedSessions,
}) => {
  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary">Achievements & Streaks</h1>
        <p className="mt-0.5 text-sm text-secondary">
          Build consistent study habits and unlock milestones earned from real sessions.
        </p>
      </div>

      {/* Hero summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="surface-card rounded-2xl p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/20">
            <Flame className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted">Current Streak</div>
            <div className="font-mono text-2xl font-bold text-primary">
              {currentStreak} {currentStreak === 1 ? 'day' : 'days'}
            </div>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/20">
            <Trophy className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted">Badges Earned</div>
            <div className="font-mono text-2xl font-bold text-primary">
              {unlockedCount} / {badges.length}
            </div>
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/20">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted">Longest Streak</div>
            <div className="font-mono text-2xl font-bold text-primary">
              {longestStreak} {longestStreak === 1 ? 'day' : 'days'}
            </div>
            <div className="text-[11px] text-muted">{completedSessions} completed sessions</div>
          </div>
        </div>
      </div>

      {/* Badge Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {badges.map((badge) => {
          const Icon = ICON_MAP[badge.icon] ?? Trophy;
          return (
            <div
              key={badge.id}
              className={`surface-card rounded-2xl p-5 flex flex-col transition ${
                badge.unlocked ? 'border-indigo-500/35' : 'opacity-80'
              }`}
            >
              <div className="flex items-start justify-between">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-md ${
                    badge.unlocked
                      ? `bg-gradient-to-br ${badge.accent}`
                      : 'bg-slate-500/20 text-slate-400'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                {badge.unlocked ? (
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-400">
                    Unlocked
                  </span>
                ) : (
                  <Lock className="h-4 w-4 text-muted" />
                )}
              </div>

              <h3 className="mt-4 text-sm font-bold text-primary">{badge.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-secondary flex-1">
                {badge.description}
              </p>

              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between text-[10px] font-mono text-muted">
                  <span>Progress</span>
                  <span>{badge.progressLabel}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-500/15">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      badge.unlocked
                        ? `bg-gradient-to-r ${badge.accent}`
                        : 'bg-indigo-500/60'
                    }`}
                    style={{ width: `${badge.progress}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
