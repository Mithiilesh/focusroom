import React, { useMemo, useState } from 'react';
import {
  Bell,
  Cloud,
  Cpu,
  Download,
  Eye,
  LogOut,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import type { AppSettings, PerformanceMode, StudyNote, StudySession, StudyTask, Subject, ScheduleBlock } from '../types';
import { requestNotificationPermission } from '../lib/audio';
import { detectBrowserCapabilities } from '../lib/compatibility';
import { downloadFullBackupJSON } from '../lib/report';

interface SettingsProps {
  settings: AppSettings;
  userEmail: string | null;
  cloudConfigured: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  lastSyncedAt: number | null;
  onSignInGoogle: () => Promise<{ error: string | null }>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  exportPayload: {
    subjects: Subject[];
    tasks: StudyTask[];
    schedule: ScheduleBlock[];
    sessions: StudySession[];
    notes: StudyNote[];
    settings: AppSettings;
  };
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetAllData: () => Promise<void>;
}

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-4 py-3 border-b border-subtle last:border-b-0">
    <div>
      <div className="text-xs font-semibold text-primary">{label}</div>
      <div className="text-[11px] text-muted">{description}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? 'bg-indigo-500' : 'bg-slate-500/30'
      }`}
    >
      <span
        className={`block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

export const Settings: React.FC<SettingsProps> = ({
  settings,
  userEmail,
  cloudConfigured,
  syncStatus,
  lastSyncedAt,
  onSignInGoogle,
  onSignOut,
  onSyncNow,
  exportPayload,
  onUpdateSettings,
  onResetAllData,
}) => {
  const [notifStatus, setNotifStatus] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');
  const [confirmReset, setConfirmReset] = useState(false);
  const caps = useMemo(() => detectBrowserCapabilities(), []);

  const handleBrowserNotifToggle = async (next: boolean) => {
    if (next) {
      const perm = await requestNotificationPermission();
      setNotifStatus(`Browser permission: ${perm}`);
      onUpdateSettings({ browserNotifications: perm === 'granted' });
    } else {
      onUpdateSettings({ browserNotifications: false });
    }
  };

  const perfOptions: { id: PerformanceMode; label: string; detail: string }[] = [
    { id: 'low', label: 'Low', detail: 'Battery saver · ~3 FPS · CPU · no pose model' },
    { id: 'balanced', label: 'Balanced', detail: 'Recommended · ~6 FPS · face + light pose' },
    { id: 'high', label: 'High', detail: 'Desktop/GPU · ~10 FPS · full precision' },
  ];

  return (
    <div className="space-y-6 animate-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-primary">Settings</h1>
        <p className="mt-0.5 text-sm text-secondary">
          Tune AI monitoring sensitivity, distraction reminders, appearance, and local privacy.
        </p>
      </div>

      {/* Monitoring & Sensitivity */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Eye className="h-4 w-4 text-indigo-400" />
          <h2 className="text-sm font-semibold text-primary">AI Monitoring & Sensitivity</h2>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-primary">Detection Sensitivity</span>
              <span className="font-mono text-indigo-400">
                {settings.sensitivity}/5{' '}
                {settings.sensitivity <= 2 ? '(Relaxed)' : settings.sensitivity === 3 ? '(Balanced)' : '(Strict)'}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={settings.sensitivity}
              onChange={(e) => onUpdateSettings({ sensitivity: Number(e.target.value) })}
              className="w-full h-1.5 cursor-pointer appearance-none rounded-lg bg-slate-500/20 accent-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Reminder Delay (sec)</span>
              <input
                type="number"
                min={3}
                max={60}
                value={settings.reminderDelaySec}
                onChange={(e) =>
                  onUpdateSettings({ reminderDelaySec: Math.max(3, Math.min(60, Number(e.target.value) || 10)) })
                }
                className="mt-1 w-full rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 font-mono text-xs text-primary"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Cooldown (sec)</span>
              <input
                type="number"
                min={10}
                max={300}
                value={settings.reminderCooldownSec}
                onChange={(e) =>
                  onUpdateSettings({ reminderCooldownSec: Math.max(10, Math.min(300, Number(e.target.value) || 45)) })
                }
                className="mt-1 w-full rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 font-mono text-xs text-primary"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-medium text-muted">Break Reminder (min)</span>
              <input
                type="number"
                min={0}
                max={180}
                value={settings.breakReminderIntervalMin}
                onChange={(e) =>
                  onUpdateSettings({ breakReminderIntervalMin: Math.max(0, Math.min(180, Number(e.target.value) || 0)) })
                }
                className="mt-1 w-full rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-3 py-2 font-mono text-xs text-primary"
              />
            </label>
          </div>

          <div className="pt-2">
            <ToggleRow
              label="Show Landmark Overlay"
              description="Draw subtle eye, iris, and shoulder guides on the webcam preview."
              checked={settings.showLandmarksOverlay}
              onChange={(val) => onUpdateSettings({ showLandmarksOverlay: val })}
            />
            <ToggleRow
              label="Mirror Camera Preview"
              description="Flip the webcam preview horizontally like a mirror."
              checked={settings.mirrorCamera}
              onChange={(val) => onUpdateSettings({ mirrorCamera: val })}
            />
            <ToggleRow
              label="Browser Tab-Switch Detection"
              description="Log a distraction note when you leave FocusRoom during an active study session."
              checked={settings.tabSwitchDetection}
              onChange={(val) => onUpdateSettings({ tabSwitchDetection: val })}
            />
            <ToggleRow
              label="Auto-start Break Timer"
              description="Automatically begin your break when a study interval completes."
              checked={settings.autoStartBreak}
              onChange={(val) => onUpdateSettings({ autoStartBreak: val })}
            />
          </div>
        </div>
      </div>

      {/* Reminders */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Bell className="h-4 w-4 text-purple-400" />
          <h2 className="text-sm font-semibold text-primary">Smart Alerts & Notifications</h2>
        </div>

        <ToggleRow
          label="Visual Alerts"
          description="Show gentle encouraging reminder banners during active study sessions."
          checked={settings.visualAlerts}
          onChange={(val) => onUpdateSettings({ visualAlerts: val })}
        />
        <ToggleRow
          label="Sound Alerts"
          description="Play a soft chime when a reminder or session completion occurs."
          checked={settings.soundAlerts}
          onChange={(val) => onUpdateSettings({ soundAlerts: val })}
        />
        <ToggleRow
          label="Voice Reminders (Text-to-Speech)"
          description="Speak reminders softly using your browser's built-in speech engine."
          checked={settings.voiceAlerts}
          onChange={(val) => onUpdateSettings({ voiceAlerts: val })}
        />
        <ToggleRow
          label="Browser Notifications"
          description="Send system notifications when sessions finish or breaks begin."
          checked={settings.browserNotifications}
          onChange={(val) => void handleBrowserNotifToggle(val)}
        />
        {notifStatus && <p className="mt-2 text-[11px] text-indigo-400">{notifStatus}</p>}
      </div>

      {/* Performance & Browser Compatibility */}
      <div className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-primary">Performance Mode</h2>
          </div>
          <span className="text-[11px] font-mono text-muted">
            Detected: {caps.browserName} · {caps.hasWebGL ? 'WebGL' : 'CPU'} · Rec: {caps.recommendedPerformanceMode}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {perfOptions.map((opt) => {
            const active = settings.performanceMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ performanceMode: opt.id })}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-indigo-500/50 bg-indigo-500/12'
                    : 'border-subtle bg-[var(--bg-surface-elevated)] hover:border-strong'
                }`}
              >
                <div className="text-xs font-bold text-primary">{opt.label}</div>
                <div className="mt-0.5 text-[11px] text-muted">{opt.detail}</div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className={`rounded-full px-2.5 py-0.5 border ${caps.cameraSupported ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'}`}>
            Camera API: {caps.cameraSupported ? 'Supported' : 'Fallback'}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 border ${caps.hasWebAssembly ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-rose-500/30 bg-rose-500/10 text-rose-400'}`}>
            WASM: {caps.hasWebAssembly ? 'OK' : 'Unavailable'}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 border ${caps.hasWebWorker ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'}`}>
            Web Worker: {caps.hasWebWorker ? 'OK' : 'Main thread'}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 border ${caps.hasIndexedDB ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' : 'border-amber-500/30 bg-amber-500/10 text-amber-400'}`}>
            Storage: {caps.hasIndexedDB ? 'IndexedDB' : 'localStorage'}
          </span>
        </div>
      </div>

      {/* Multi-User Account & Optional Cloud Sync */}
      <div className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-primary">Account & Cloud Sync</h2>
          </div>
          <span className="rounded-full border border-subtle bg-slate-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-secondary">
            {userEmail ? syncStatus : 'Guest Mode'}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-secondary">
          {userEmail
            ? `Signed in as ${userEmail}. Your study stats, subjects, tasks, and notes sync across devices. Webcam footage is never uploaded.`
            : 'You are using FocusRoom in isolated Guest Mode with no registration required. Optionally sign in with Google via Supabase to sync your study history across devices.'}
        </p>

        {!cloudConfigured && !userEmail && (
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 px-3 py-2 text-[11px] text-amber-300">
            Optional Google sign-in requires <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> environment variables (see README). Guest Mode works completely out of the box.
          </div>
        )}

        {authError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-400">
            {authError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          {userEmail ? (
            <>
              <button
                type="button"
                onClick={() => void onSyncNow()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/15 border border-indigo-500/30 px-3.5 py-2 text-xs font-semibold text-indigo-400 hover:bg-indigo-500/25"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-subtle px-3.5 py-2 text-xs font-medium text-secondary hover:text-primary"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
              {lastSyncedAt && (
                <span className="text-[11px] text-muted">
                  Last synced {new Date(lastSyncedAt).toLocaleTimeString()}
                </span>
              )}
            </>
          ) : (
            <button
              type="button"
              disabled={!cloudConfigured}
              onClick={() => {
                setAuthError('');
                void onSignInGoogle().then(({ error }) => {
                  if (error) setAuthError(error);
                });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-45"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </div>

      {/* Appearance */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-primary">Theme</h2>
            <p className="text-[11px] text-muted">Choose your preferred FocusRoom workspace appearance.</p>
          </div>
          <div className="inline-flex rounded-xl border border-subtle bg-slate-500/8 p-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                settings.theme === 'dark' ? 'bg-indigo-500 text-white' : 'text-secondary hover:text-primary'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                settings.theme === 'light' ? 'bg-indigo-500 text-white' : 'text-secondary hover:text-primary'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
          </div>
        </div>
      </div>

      {/* Privacy & Data */}
      <div className="surface-card rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-primary">Privacy & Local Data</h2>
        </div>

        <p className="text-xs leading-relaxed text-secondary mb-4">
          All webcam frames are processed entirely in your browser with MediaPipe. FocusRoom never records, uploads, or stores any video or images. All study logs, tasks, notes, and preferences live strictly in your local browser storage (IndexedDB).
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => downloadFullBackupJSON(exportPayload)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-subtle bg-[var(--bg-surface-elevated)] px-4 py-2 text-xs font-semibold text-primary hover:border-indigo-500/40"
          >
            <Download className="h-3.5 w-3.5" />
            Export Full Backup (JSON)
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reset All Local Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void onResetAllData();
                  setConfirmReset(false);
                }}
                className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirm Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-subtle px-3 py-2 text-xs font-medium text-secondary"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
