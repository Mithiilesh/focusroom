import React, { useState } from 'react';
import {
  BarChart3,
  CalendarCheck2,
  Flame,
  LayoutDashboard,
  Maximize2,
  Menu,
  Moon,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import type { NavTab, ThemeMode } from '../types';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onEnterZen: () => void;
  currentStreak: number;
  isSessionRunning: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Focus Studio', icon: LayoutDashboard },
  { id: 'planner', label: 'Study Planner', icon: CalendarCheck2 },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export const Layout: React.FC<LayoutProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  onEnterZen,
  currentStreak,
  isSessionRunning,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderNavContent = (onAfterSelect?: () => void) => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center gap-3 px-4 pt-6 pb-7">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-blue-500 to-purple-600 text-white shadow-lg shadow-indigo-500/25">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[15px] font-bold tracking-tight text-primary">FocusRoom</div>
          <div className="truncate text-[11px] font-medium text-muted">AI Study Companion</div>
        </div>
      </div>

      {/* Navigation links */}
      <nav className="flex-1 space-y-1 px-3" aria-label="Main Navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectTab(id);
                onAfterSelect?.();
              }}
              className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 ${
                active
                  ? 'bg-gradient-to-r from-indigo-500/15 to-purple-500/10 text-indigo-500 dark:text-indigo-300 border border-indigo-500/25 shadow-sm'
                  : 'text-secondary hover:bg-slate-500/8 hover:text-primary border border-transparent'
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] transition-colors ${
                  active ? 'text-indigo-500 dark:text-indigo-400' : 'text-muted group-hover:text-primary'
                }`}
              />
              <span className="truncate">{label}</span>
              {id === 'dashboard' && isSessionRunning && (
                <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400 animate-soft-pulse" title="Session active" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Streak & Privacy Footer */}
      <div className="mt-auto space-y-3 p-3">
        <div className="surface-elevated rounded-xl p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
              Study Streak
            </span>
            <Flame className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-xl font-bold text-primary font-mono">{currentStreak}</span>
            <span className="text-xs text-muted">{currentStreak === 1 ? 'day' : 'days'}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onEnterZen();
            onAfterSelect?.();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-500/25 bg-indigo-500/10 px-3 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300 transition hover:bg-indigo-500/20"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Enter Zen Mode
        </button>

        <div className="flex items-center justify-between px-1 pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            100% Local AI
          </span>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-subtle text-secondary transition hover:bg-slate-500/10 hover:text-primary"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-app app-backdrop text-primary flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-subtle bg-[var(--bg-surface)]/85 backdrop-blur-md sticky top-0 h-screen">
        {renderNavContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--bg-surface)] border-r border-subtle shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-5 rounded-lg p-1.5 text-muted hover:bg-slate-500/10 hover:text-primary"
            >
              <X className="h-5 w-5" />
            </button>
            {renderNavContent(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-subtle bg-[var(--bg-surface)]/85 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-lg border border-subtle p-2 text-secondary hover:text-primary"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              <span className="text-sm font-bold tracking-tight">FocusRoom</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEnterZen}
              aria-label="Enter Zen Mode"
              className="rounded-lg border border-subtle p-2 text-secondary hover:text-primary"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg border border-subtle p-2 text-secondary hover:text-primary"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          {children}
        </main>
      </div>
    </div>
  );
};
