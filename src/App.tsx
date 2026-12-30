import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FocusRoomProvider, useFocusRoom } from './hooks/useFocusRoomStore';
import { useStudyTimer } from './hooks/useStudyTimer';
import { useVisionMonitor } from './hooks/useVisionMonitor';
import type {
  ActiveSessionSnapshot,
  DistractionEvent,
  DistractionReason,
  FocusStatus,
  NavTab,
  ReminderItem,
  StudySession,
  TimerMode,
} from './types';
import { computeFocusScore } from './lib/analytics';
import { pickReminderMessage } from './lib/attention';
import { audioEngine, sendBrowserNotification, speakReminder } from './lib/audio';
import { Layout } from './components/Layout';
import { ReminderToast } from './components/ReminderToast';
import { CalibrationModal } from './components/CalibrationModal';
import { Dashboard } from './pages/Dashboard';

// Lazy-load secondary views for faster initial page load
const Planner = lazy(() => import('./pages/Planner').then((m) => ({ default: m.Planner })));
const Analytics = lazy(() => import('./pages/Analytics').then((m) => ({ default: m.Analytics })));
const Achievements = lazy(() => import('./pages/Achievements').then((m) => ({ default: m.Achievements })));
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })));
const ZenMode = lazy(() => import('./components/ZenMode').then((m) => ({ default: m.ZenMode })));

function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

const FocusRoomApp: React.FC = () => {
  const store = useFocusRoom();
  const { settings } = store;

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [zenMode, setZenMode] = useState(false);
  const [calibrationOpen, setCalibrationOpen] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [activeReminder, setActiveReminder] = useState<ReminderItem | null>(null);
  const [tabAway, setTabAway] = useState(false);

  const [activeSession, setActiveSession] = useState<ActiveSessionSnapshot | null>(null);
  const activeSessionRef = useRef<ActiveSessionSnapshot | null>(null);
  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  const tabHiddenAtRef = useRef<number | null>(null);
  const lastBreakPromptRef = useRef(0);
  const reminderAutoClearRef = useRef<number | null>(null);

  const pushReminder = useCallback(
    (item: ReminderItem, playChimeKind: 'gentle' | 'complete' = 'gentle') => {
      if (settings.visualAlerts || item.reason === 'session_complete' || item.reason === 'break_suggestion') {
        setActiveReminder(item);
        if (reminderAutoClearRef.current) window.clearTimeout(reminderAutoClearRef.current);
        reminderAutoClearRef.current = window.setTimeout(() => {
          setActiveReminder((prev) => (prev?.id === item.id ? null : prev));
        }, 9000);
      }
      if (settings.soundAlerts) {
        audioEngine.playAlertChime(playChimeKind);
      }
      if (settings.voiceAlerts && item.reason !== 'session_complete') {
        speakReminder(item.message);
      }
      if (settings.browserNotifications) {
        sendBrowserNotification('FocusRoom', item.message);
      }
    },
    [settings.visualAlerts, settings.soundAlerts, settings.voiceAlerts, settings.browserNotifications]
  );

  const commitSession = useCallback(
    (completed: boolean, overrideDurationSec?: number, modeOverride?: TimerMode) => {
      const snap = activeSessionRef.current;
      if (!snap) return;
      const durationSec = overrideDurationSec ?? snap.elapsedStudySec;
      if (durationSec >= 5) {
        const session: StudySession = {
          id: snap.sessionId,
          subjectId: snap.subjectId,
          taskId: snap.taskId,
          studyMode: settings.studyMode,
          timerMode: modeOverride ?? 'pomodoro',
          startedAt: snap.startedAt,
          endedAt: Date.now(),
          durationSec,
          trackedSec: snap.trackedSec,
          focusedSec: snap.focusedSec,
          distractedSec: snap.distractedSec,
          reminderCount: snap.reminderCount,
          tabSwitchCount: snap.tabSwitchCount,
          focusScore: computeFocusScore(snap.trackedSec, snap.focusedSec),
          completed,
          distractionEvents: snap.distractionEvents,
        };
        store.saveSession(session);
      }
      setActiveSession(null);
      lastBreakPromptRef.current = 0;
    },
    [settings.studyMode, store]
  );

  const handleStudyComplete = useCallback(
    (elapsedSec: number, mode: TimerMode) => {
      commitSession(true, elapsedSec, mode);
      pushReminder(
        {
          id: newId('rem'),
          message: 'Great work! Study session complete — enjoy a well-earned break.',
          reason: 'session_complete',
          timestamp: Date.now(),
          dismissible: false,
        },
        'complete'
      );
    },
    [commitSession, pushReminder]
  );

  const handleBreakComplete = useCallback(() => {
    pushReminder(
      {
        id: newId('rem'),
        message: 'Break finished! Ready to start your next focused study session?',
        reason: 'session_complete',
        timestamp: Date.now(),
        dismissible: false,
      },
      'complete'
    );
  }, [pushReminder]);

  const timer = useStudyTimer({
    customStudyMinutes: settings.customStudyMinutes,
    customBreakMinutes: settings.customBreakMinutes,
    autoStartBreak: settings.autoStartBreak,
    autoStartNextStudy: settings.autoStartNextStudy,
    onStudyComplete: handleStudyComplete,
    onBreakComplete: handleBreakComplete,
  });

  const isStudyActive = timer.isRunning && timer.phase === 'study';

  const handleDistractionAlert = useCallback(
    (reason: DistractionReason, durationSec: number) => {
      if (!isStudyActive) return;
      const snap = activeSessionRef.current;
      if (!snap) return;

      const eventId = newId('ev');
      const event: DistractionEvent = {
        id: eventId,
        sessionId: snap.sessionId,
        timestamp: Date.now(),
        offsetSec: snap.elapsedStudySec,
        durationSec: Math.max(1, durationSec),
        reason,
        dismissed: false,
        studyMode: settings.studyMode,
      };

      setActiveSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          reminderCount: prev.reminderCount + 1,
          distractionEvents: [...prev.distractionEvents, event],
        };
      });

      pushReminder({
        id: newId('rem'),
        message: pickReminderMessage(reason),
        reason,
        timestamp: Date.now(),
        distractionEventId: eventId,
        dismissible: true,
      });
    },
    [isStudyActive, settings.studyMode, pushReminder]
  );

  const vision = useVisionMonitor({
    studyMode: settings.studyMode,
    performanceMode: settings.performanceMode,
    sensitivity: settings.sensitivity,
    reminderDelaySec: settings.reminderDelaySec,
    reminderCooldownSec: settings.reminderCooldownSec,
    calibration: settings.calibrations[settings.studyMode],
    showLandmarksOverlay: settings.showLandmarksOverlay,
    mirrorCamera: settings.mirrorCamera,
    isSessionActive: isStudyActive,
    isBreak: timer.phase === 'break',
    onDistractionAlert: handleDistractionAlert,
  });

  // Start tracking snapshot when study timer begins
  const handleStartTimer = useCallback(() => {
    if (timer.phase === 'study' && !activeSessionRef.current) {
      setActiveSession({
        sessionId: newId('ses'),
        startedAt: Date.now(),
        subjectId: selectedSubjectId,
        taskId: selectedTaskId,
        elapsedStudySec: 0,
        trackedSec: 0,
        focusedSec: 0,
        distractedSec: 0,
        reminderCount: 0,
        tabSwitchCount: 0,
        distractionEvents: [],
      });
    }
    timer.start();
  }, [timer, selectedSubjectId, selectedTaskId]);

  const handleResetTimer = useCallback(() => {
    if (activeSessionRef.current && activeSessionRef.current.elapsedStudySec >= 15) {
      commitSession(false, undefined, timer.mode);
    } else {
      setActiveSession(null);
    }
    timer.reset();
  }, [commitSession, timer]);

  const handleSaveStopwatch = useCallback(() => {
    commitSession(true, undefined, timer.mode);
    timer.reset('study');
    pushReminder(
      {
        id: newId('rem'),
        message: 'Stopwatch study session saved to your analytics!',
        reason: 'session_complete',
        timestamp: Date.now(),
        dismissible: false,
      },
      'complete'
    );
  }, [commitSession, timer, pushReminder]);

  // Keep latest vision flags in ref for the 1Hz stats accumulator
  const visionStateRef = useRef({
    cameraEnabled: vision.cameraEnabled,
    modelReady: vision.modelReady,
    smoothedFocused: vision.smoothedFocused,
    poorLighting: vision.poorLighting,
    tabAway,
  });
  useEffect(() => {
    visionStateRef.current = {
      cameraEnabled: vision.cameraEnabled,
      modelReady: vision.modelReady,
      smoothedFocused: vision.smoothedFocused,
      poorLighting: vision.poorLighting,
      tabAway,
    };
  }, [vision.cameraEnabled, vision.modelReady, vision.smoothedFocused, vision.poorLighting, tabAway]);

  // 1-second real accumulator for active study session
  useEffect(() => {
    if (!isStudyActive) return;
    const id = window.setInterval(() => {
      const vs = visionStateRef.current;
      setActiveSession((prev) => {
        if (!prev) return prev;
        const nextElapsed = prev.elapsedStudySec + 1;
        const canTrack = vs.cameraEnabled && vs.modelReady && !vs.poorLighting && !vs.tabAway;
        const nextTracked = canTrack ? prev.trackedSec + 1 : prev.trackedSec;
        const nextFocused = canTrack && vs.smoothedFocused ? prev.focusedSec + 1 : prev.focusedSec;
        const nextDistracted =
          (canTrack && !vs.smoothedFocused) || vs.tabAway
            ? prev.distractedSec + 1
            : prev.distractedSec;

        // Break reminder check for long sessions
        const intervalMin = settings.breakReminderIntervalMin;
        if (
          intervalMin > 0 &&
          nextElapsed > 0 &&
          nextElapsed % (intervalMin * 60) === 0 &&
          nextElapsed !== lastBreakPromptRef.current
        ) {
          lastBreakPromptRef.current = nextElapsed;
          pushReminder({
            id: newId('rem'),
            message: `You've studied for ${intervalMin} minutes straight — consider a short stretch break.`,
            reason: 'break_suggestion',
            timestamp: Date.now(),
            dismissible: false,
          });
        }

        return {
          ...prev,
          elapsedStudySec: nextElapsed,
          trackedSec: nextTracked,
          focusedSec: nextFocused,
          distractedSec: nextDistracted,
        };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isStudyActive, settings.breakReminderIntervalMin, pushReminder]);

  // Browser tab-switch detection during active study sessions
  useEffect(() => {
    const onVisibilityChange = () => {
      if (!settings.tabSwitchDetection || !isStudyActive) {
        setTabAway(false);
        return;
      }
      if (document.hidden) {
        tabHiddenAtRef.current = Date.now();
        setTabAway(true);
      } else {
        setTabAway(false);
        if (tabHiddenAtRef.current && activeSessionRef.current) {
          const awaySec = Math.round((Date.now() - tabHiddenAtRef.current) / 1000);
          tabHiddenAtRef.current = null;
          if (awaySec >= 4) {
            const eventId = newId('ev');
            const snap = activeSessionRef.current;
            const event: DistractionEvent = {
              id: eventId,
              sessionId: snap.sessionId,
              timestamp: Date.now(),
              offsetSec: snap.elapsedStudySec,
              durationSec: awaySec,
              reason: 'tab_switch',
              dismissed: false,
              studyMode: settings.studyMode,
            };
            setActiveSession((prev) =>
              prev
                ? {
                    ...prev,
                    tabSwitchCount: prev.tabSwitchCount + 1,
                    reminderCount: prev.reminderCount + 1,
                    distractionEvents: [...prev.distractionEvents, event],
                  }
                : prev
            );
            pushReminder({
              id: newId('rem'),
              message: pickReminderMessage('tab_switch'),
              reason: 'tab_switch',
              timestamp: Date.now(),
              distractionEventId: eventId,
              dismissible: true,
            });
          }
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [settings.tabSwitchDetection, settings.studyMode, isStudyActive, pushReminder]);

  // Escape exits Zen Mode / Calibration
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (calibrationOpen) setCalibrationOpen(false);
        else if (zenMode) setZenMode(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calibrationOpen, zenMode]);

  const handleDismissActiveEvent = useCallback((eventId?: string) => {
    if (eventId) {
      setActiveSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          distractionEvents: prev.distractionEvents.map((e) =>
            e.id === eventId ? { ...e, dismissed: true } : e
          ),
        };
      });
    }
    setActiveReminder(null);
  }, []);

  // Derive clear, honest FocusStatus
  const focusStatus: FocusStatus = useMemo(() => {
    if (calibrationOpen) return 'calibrating';
    if (timer.phase === 'break' && timer.isRunning) return 'break';
    if (!timer.isRunning && timer.hasStarted) return 'paused';
    if (tabAway && isStudyActive) return 'tab_away';
    if (!vision.cameraEnabled) return timer.isRunning ? 'no_camera' : 'idle';
    if (vision.modelLoading) return 'loading';
    if (!vision.modelReady) return 'idle';
    if (vision.poorLighting) return 'poor_lighting';
    if (vision.smoothedFocused) return 'focused';
    if (vision.activeReason === 'eyes_closed') return 'eyes_closed';
    if (vision.activeReason === 'away_from_desk') return 'away';
    if (vision.activeReason === 'looking_away' || vision.activeReason === 'head_pose') return 'looking_away';
    return 'possible_distraction';
  }, [
    calibrationOpen,
    timer.phase,
    timer.isRunning,
    timer.hasStarted,
    tabAway,
    isStudyActive,
    vision.cameraEnabled,
    vision.modelLoading,
    vision.modelReady,
    vision.poorLighting,
    vision.smoothedFocused,
    vision.activeReason,
  ]);

  const activeSubject = store.subjects.find((s) => s.id === selectedSubjectId);
  const activeTask = store.tasks.find((t) => t.id === selectedTaskId);

  if (!store.loaded) {
    return (
      <div className="min-h-screen bg-app flex items-center justify-center text-sm text-secondary">
        Loading FocusRoom...
      </div>
    );
  }

  return (
    <>
      <ReminderToast
        reminder={activeReminder}
        onAcknowledge={() => setActiveReminder(null)}
        onDismissFalsePositive={handleDismissActiveEvent}
      />

      <CalibrationModal
        open={calibrationOpen}
        mode={settings.studyMode}
        cameraEnabled={vision.cameraEnabled}
        modelReady={vision.modelReady}
        existingProfile={settings.calibrations[settings.studyMode]}
        onCapture={vision.captureCalibrationSample}
        onSave={store.saveCalibration}
        onClear={store.clearCalibration}
        onStartCamera={() => void vision.startCamera()}
        onClose={() => setCalibrationOpen(false)}
      />

      {zenMode ? (
        <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060913] text-sm text-slate-300">Loading Zen Mode...</div>}>
          <ZenMode
            mode={timer.mode}
            phase={timer.phase}
            isRunning={timer.isRunning}
            remainingSec={timer.remainingSec}
            progress={timer.progress}
            status={focusStatus}
            subject={activeSubject}
            task={activeTask}
            ambientTrack={settings.ambientTrack}
            ambientVolume={settings.ambientVolume}
            onStart={handleStartTimer}
            onPause={timer.pause}
            onReset={handleResetTimer}
            onChangeTrack={(ambientTrack) => store.updateSettings({ ambientTrack })}
            onChangeVolume={(ambientVolume) => store.updateSettings({ ambientVolume })}
            onExit={() => setZenMode(false)}
          />
        </Suspense>
      ) : (
        <Layout
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          theme={settings.theme}
          onToggleTheme={() =>
            store.updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          onEnterZen={() => setZenMode(true)}
          currentStreak={store.currentStreak}
          isSessionRunning={isStudyActive}
        >
          {activeTab === 'dashboard' && (
            <Dashboard
              mode={timer.mode}
              phase={timer.phase}
              isRunning={timer.isRunning}
              hasStarted={timer.hasStarted}
              remainingSec={timer.remainingSec}
              progress={timer.progress}
              onSetMode={timer.setMode}
              onSwitchPhase={timer.switchPhase}
              onStart={handleStartTimer}
              onPause={timer.pause}
              onReset={handleResetTimer}
              onSaveStopwatch={handleSaveStopwatch}
              subjects={store.subjects}
              tasks={store.tasks}
              notes={store.notes}
              settings={settings}
              selectedSubjectId={selectedSubjectId}
              selectedTaskId={selectedTaskId}
              onSelectSubject={setSelectedSubjectId}
              onSelectTask={setSelectedTaskId}
              onUpdateSettings={store.updateSettings}
              onAddNote={store.addNote}
              onDeleteNote={store.deleteNote}
              onToggleTask={store.toggleTask}
              videoRef={vision.videoRef}
              overlayRef={vision.overlayRef}
              cameraEnabled={vision.cameraEnabled}
              modelLoading={vision.modelLoading}
              modelReady={vision.modelReady}
              poseReady={vision.poseReady}
              cameraError={vision.error}
              cameraErrorMessage={vision.errorMessage}
              focusStatus={focusStatus}
              visionMetrics={vision.metrics}
              poorLighting={vision.poorLighting}
              distractionStreakSec={vision.distractionStreakSec}
              onToggleCamera={vision.toggleCamera}
              onOpenCalibration={() => setCalibrationOpen(true)}
              activeSession={activeSession}
              onDismissActiveEvent={handleDismissActiveEvent}
              todayStats={store.todayStats}
            />
          )}

          <Suspense fallback={<div className="py-16 text-center text-sm text-muted">Loading view...</div>}>
          {activeTab === 'planner' && (
            <Planner
              subjects={store.subjects}
              tasks={store.tasks}
              schedule={store.schedule}
              settings={settings}
              onAddSubject={store.addSubject}
              onDeleteSubject={store.deleteSubject}
              onAddTask={store.addTask}
              onToggleTask={store.toggleTask}
              onDeleteTask={store.deleteTask}
              onAddScheduleBlock={store.addScheduleBlock}
              onDeleteScheduleBlock={store.deleteScheduleBlock}
              onUpdateSettings={store.updateSettings}
            />
          )}

          {activeTab === 'analytics' && (
            <Analytics
              sessions={store.sessions}
              subjects={store.subjects}
              dailyGoalMinutes={settings.dailyGoalMinutes}
              currentStreak={store.currentStreak}
              longestStreak={store.longestStreak}
              onDeleteSession={store.deleteSession}
            />
          )}

          {activeTab === 'achievements' && (
            <Achievements
              badges={store.badges}
              currentStreak={store.currentStreak}
              longestStreak={store.longestStreak}
              completedSessions={store.sessions.filter((s) => s.completed).length}
            />
          )}

          {activeTab === 'settings' && (
            <Settings
              settings={settings}
              userEmail={store.userEmail}
              cloudConfigured={store.cloudConfigured}
              syncStatus={store.syncStatus}
              lastSyncedAt={store.lastSyncedAt}
              onSignInGoogle={store.signInGoogle}
              onSignOut={store.signOut}
              onSyncNow={store.syncNow}
              exportPayload={{
                subjects: store.subjects,
                tasks: store.tasks,
                schedule: store.schedule,
                sessions: store.sessions,
                notes: store.notes,
                settings: store.settings,
              }}
              onUpdateSettings={store.updateSettings}
              onResetAllData={store.resetAllData}
            />
          )}
          </Suspense>
        </Layout>
      )}
    </>
  );
};

export function App() {
  return (
    <FocusRoomProvider>
      <FocusRoomApp />
    </FocusRoomProvider>
  );
}

export default App;
