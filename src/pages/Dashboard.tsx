import React from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Eye,
  Target,
  Zap,
} from 'lucide-react';
import type {
  ActiveSessionSnapshot,
  AppSettings,
  FocusStatus,
  StudyNote,
  StudyTask,
  Subject,
  TimerMode,
  TimerPhase,
  VisionMetrics,
} from '../types';
import type { CameraErrorKind } from '../hooks/useVisionMonitor';
import { computeFocusScore, formatDuration } from '../lib/analytics';
import { CircularTimer } from '../components/CircularTimer';
import { CameraPanel } from '../components/CameraPanel';
import { DistractionTimeline } from '../components/DistractionTimeline';
import { QuickNotesPanel } from '../components/QuickNotesPanel';
import { AmbientPlayer } from '../components/AmbientPlayer';
import { StatusBadge } from '../components/StatusBadge';

interface DashboardProps {
  // Timer
  mode: TimerMode;
  phase: TimerPhase;
  isRunning: boolean;
  hasStarted: boolean;
  remainingSec: number;
  progress: number;
  onSetMode: (mode: TimerMode) => void;
  onSwitchPhase: (phase: TimerPhase) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSaveStopwatch: () => void;
  // Selection
  subjects: Subject[];
  tasks: StudyTask[];
  notes: StudyNote[];
  settings: AppSettings;
  selectedSubjectId: string | null;
  selectedTaskId: string | null;
  onSelectSubject: (id: string | null) => void;
  onSelectTask: (id: string | null) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddNote: (content: string, subjectId: string | null) => void;
  onDeleteNote: (id: string) => void;
  onToggleTask: (id: string) => void;
  // Vision
  videoRef: React.RefObject<HTMLVideoElement | null>;
  overlayRef: React.RefObject<HTMLCanvasElement | null>;
  cameraEnabled: boolean;
  modelLoading: boolean;
  modelReady: boolean;
  poseReady: boolean;
  cameraError: CameraErrorKind;
  cameraErrorMessage: string | null;
  focusStatus: FocusStatus;
  visionMetrics: VisionMetrics;
  poorLighting: boolean;
  distractionStreakSec: number;
  onToggleCamera: () => void;
  onOpenCalibration: () => void;
  // Stats
  activeSession: ActiveSessionSnapshot | null;
  onDismissActiveEvent: (eventId: string) => void;
  todayStats: {
    totalSec: number;
    trackedSec: number;
    focusedSec: number;
    distractedSec: number;
    reminders: number;
    completedSessions: number;
    focusScore: number | null;
  };
}

export const Dashboard: React.FC<DashboardProps> = (props) => {
  const {
    settings,
    todayStats,
    activeSession,
    tasks,
    subjects,
    onToggleTask,
    onUpdateSettings,
  } = props;

  // Live merged today metrics including the active in-progress session
  const liveTotalSec = todayStats.totalSec + (activeSession?.elapsedStudySec ?? 0);
  const liveTrackedSec = todayStats.trackedSec + (activeSession?.trackedSec ?? 0);
  const liveFocusedSec = todayStats.focusedSec + (activeSession?.focusedSec ?? 0);
  const liveDistractedSec = todayStats.distractedSec + (activeSession?.distractedSec ?? 0);
  const liveReminders = todayStats.reminders + (activeSession?.reminderCount ?? 0);
  const liveScore = computeFocusScore(liveTrackedSec, liveFocusedSec);

  const goalSec = Math.max(60, settings.dailyGoalMinutes * 60);
  const goalPct = Math.min(100, Math.round((liveTotalSec / goalSec) * 100));

  const upcomingTasks = tasks.filter((t) => !t.completed).slice(0, 5);
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-primary">Focus Studio</h1>
          <p className="mt-0.5 text-sm text-secondary">
            Real-time local attention monitoring and distraction-free study sessions.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <StatusBadge status={props.focusStatus} />
        </div>
      </div>

      {/* Top KPI Grid */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-[11px] font-medium uppercase tracking-wider">Study Today</span>
            <Clock className="h-3.5 w-3.5 text-blue-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-primary">
            {formatDuration(liveTotalSec)}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            Goal: {settings.dailyGoalMinutes}m
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-[11px] font-medium uppercase tracking-wider">Focused Time</span>
            <Eye className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-primary">
            {liveTrackedSec >= 5 ? formatDuration(liveFocusedSec) : '—'}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {liveTrackedSec >= 5 ? `of ${formatDuration(liveTrackedSec)} tracked` : 'Camera not tracked'}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-[11px] font-medium uppercase tracking-wider">Distraction</span>
            <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-primary">
            {liveDistractedSec > 0 ? formatDuration(liveDistractedSec) : '0s'}
          </div>
          <div className="mt-1 text-[11px] text-muted">Estimated off-focus</div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-[11px] font-medium uppercase tracking-wider">Focus Score</span>
            <Zap className="h-3.5 w-3.5 text-indigo-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-primary">
            {liveScore !== null ? (
              <>
                {liveScore}
                <span className="text-xs font-normal text-muted">/100</span>
              </>
            ) : (
              <span className="text-xs font-sans font-semibold text-muted">Insufficient data</span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            {liveScore !== null ? 'Real tracked ratio' : 'Track ≥20s to score'}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-[11px] font-medium uppercase tracking-wider">Reminders</span>
            <Bell className="h-3.5 w-3.5 text-purple-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-primary">{liveReminders}</div>
          <div className="mt-1 text-[11px] text-muted">
            {todayStats.completedSessions} completed
          </div>
        </div>

        <div className="surface-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-muted">
            <span className="text-[11px] font-medium uppercase tracking-wider">Daily Goal</span>
            <Target className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-bold text-primary">{goalPct}%</div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-500/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Timer + Camera */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7 flex flex-col gap-5">
          <CircularTimer
            mode={props.mode}
            phase={props.phase}
            isRunning={props.isRunning}
            hasStarted={props.hasStarted}
            remainingSec={props.remainingSec}
            progress={props.progress}
            customStudyMinutes={settings.customStudyMinutes}
            customBreakMinutes={settings.customBreakMinutes}
            subjects={subjects}
            tasks={tasks}
            selectedSubjectId={props.selectedSubjectId}
            selectedTaskId={props.selectedTaskId}
            onSelectSubject={props.onSelectSubject}
            onSelectTask={props.onSelectTask}
            onSetMode={props.onSetMode}
            onSwitchPhase={props.onSwitchPhase}
            onStart={props.onStart}
            onPause={props.onPause}
            onReset={props.onReset}
            onSaveStopwatch={props.onSaveStopwatch}
            onUpdateCustomDurations={(studyMin, breakMin) =>
              onUpdateSettings({ customStudyMinutes: studyMin, customBreakMinutes: breakMin })
            }
          />

          <DistractionTimeline
            events={activeSession?.distractionEvents ?? []}
            sessionDurationSec={activeSession?.elapsedStudySec ?? 60}
            onDismissEvent={props.onDismissActiveEvent}
          />
        </div>

        <div className="xl:col-span-5 flex flex-col gap-5">
          <CameraPanel
            videoRef={props.videoRef}
            overlayRef={props.overlayRef}
            cameraEnabled={props.cameraEnabled}
            modelLoading={props.modelLoading}
            modelReady={props.modelReady}
            poseReady={props.poseReady}
            error={props.cameraError}
            errorMessage={props.cameraErrorMessage}
            status={props.focusStatus}
            studyMode={settings.studyMode}
            calibration={settings.calibrations[settings.studyMode]}
            metrics={props.visionMetrics}
            mirrorCamera={settings.mirrorCamera}
            poorLighting={props.poorLighting}
            distractionStreakSec={props.distractionStreakSec}
            onToggleCamera={props.onToggleCamera}
            onChangeStudyMode={(m) => onUpdateSettings({ studyMode: m })}
            onOpenCalibration={props.onOpenCalibration}
          />

          <AmbientPlayer
            track={settings.ambientTrack}
            volume={settings.ambientVolume}
            onChangeTrack={(ambientTrack) => onUpdateSettings({ ambientTrack })}
            onChangeVolume={(ambientVolume) => onUpdateSettings({ ambientVolume })}
          />
        </div>
      </div>

      {/* Bottom Row: Quick Notes + Active Tasks */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <QuickNotesPanel
          notes={props.notes}
          subjects={subjects}
          activeSubjectId={props.selectedSubjectId}
          onAddNote={props.onAddNote}
          onDeleteNote={props.onDeleteNote}
        />

        <div className="surface-card rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-primary">Up Next</h3>
            </div>
            <span className="text-[11px] font-mono text-muted">
              {upcomingTasks.length} pending
            </span>
          </div>

          {upcomingTasks.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted">
              No pending tasks yet. Add study tasks in the Study Planner to stay organized.
            </p>
          ) : (
            <div className="space-y-2">
              {upcomingTasks.map((task) => {
                const sub = task.subjectId ? subjectMap.get(task.subjectId) : undefined;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    className="flex w-full items-center gap-3 rounded-xl surface-elevated px-3.5 py-2.5 text-left transition hover:border-indigo-500/35"
                  >
                    <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border border-strong" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-primary">{task.title}</div>
                      <div className="mt-0.5 flex items-center gap-2 text-[10px] text-muted">
                        {sub && (
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: sub.color }}
                            />
                            {sub.name}
                          </span>
                        )}
                        {task.deadline && <span>Due {task.deadline}</span>}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        task.priority === 'high'
                          ? 'bg-rose-500/15 text-rose-400'
                          : task.priority === 'medium'
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {task.priority}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
