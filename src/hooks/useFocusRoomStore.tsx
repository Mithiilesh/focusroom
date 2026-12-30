import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AppSettings,
  BadgeDefinition,
  CalibrationProfile,
  Priority,
  ScheduleBlock,
  StudyMode,
  StudyNote,
  StudySession,
  StudyTask,
  Subject,
} from '../types';
import {
  clearPersistedData,
  DEFAULT_SETTINGS,
  loadPersistedData,
  savePersistedData,
} from '../lib/storage';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  pullCloudState,
  pushCloudState,
  signInWithGoogle,
  signOutUser,
} from '../lib/supabase';
import { computeBadges, computeStreak, getTodayStats } from '../lib/analytics';
import { audioEngine } from '../lib/audio';

function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

const SUBJECT_PALETTE = [
  '#6366f1',
  '#3b82f6',
  '#8b5cf6',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#ef4444',
];

interface FocusRoomContextValue {
  loaded: boolean;
  userId: string | null;
  userEmail: string | null;
  cloudConfigured: boolean;
  syncStatus: 'idle' | 'syncing' | 'synced' | 'offline' | 'error';
  lastSyncedAt: number | null;
  signInGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  subjects: Subject[];
  tasks: StudyTask[];
  schedule: ScheduleBlock[];
  sessions: StudySession[];
  notes: StudyNote[];
  settings: AppSettings;
  badges: BadgeDefinition[];
  currentStreak: number;
  longestStreak: number;
  todayStats: ReturnType<typeof getTodayStats>;

  // Subject actions
  addSubject: (name: string, color?: string, weeklyTargetMinutes?: number) => Subject;
  updateSubject: (id: string, patch: Partial<Omit<Subject, 'id' | 'createdAt'>>) => void;
  deleteSubject: (id: string) => void;

  // Task actions
  addTask: (input: {
    title: string;
    subjectId: string | null;
    priority: Priority;
    deadline: string;
    estimatedMinutes: number;
  }) => StudyTask;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;

  // Schedule actions
  addScheduleBlock: (block: Omit<ScheduleBlock, 'id'>) => void;
  deleteScheduleBlock: (id: string) => void;

  // Session actions
  saveSession: (session: StudySession) => void;
  deleteSession: (id: string) => void;
  dismissDistractionEvent: (sessionId: string, eventId: string) => void;

  // Note actions
  addNote: (content: string, subjectId: string | null, sessionId?: string | null) => StudyNote;
  updateNote: (id: string, content: string) => void;
  deleteNote: (id: string) => void;

  // Settings actions
  updateSettings: (patch: Partial<AppSettings>) => void;
  saveCalibration: (mode: StudyMode, profile: CalibrationProfile) => void;
  clearCalibration: (mode: StudyMode) => void;
  resetAllData: () => Promise<void>;
}

const FocusRoomContext = createContext<FocusRoomContextValue | null>(null);

export const FocusRoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loaded, setLoaded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'synced' | 'offline' | 'error'>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [schedule, setSchedule] = useState<ScheduleBlock[]>([]);
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  // Listen for optional Supabase Auth session changes
  useEffect(() => {
    const sb = getSupabaseClient();
    if (!sb) return;
    let active = true;
    void sb.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUserId(data.user?.id ?? null);
      setUserEmail(data.user?.email ?? null);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
      setUserEmail(session?.user?.email ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Load isolated local environment for current user (guest or authenticated userId)
  useEffect(() => {
    let active = true;
    void (async () => {
      const localData = await loadPersistedData(userId);
      if (!active) return;
      let merged = localData;
      if (userId && isSupabaseConfigured && navigator.onLine) {
        setSyncStatus('syncing');
        const cloud = await pullCloudState(userId);
        if (cloud && active) {
          const localHasData = localData.sessions.length > 0 || localData.subjects.length > 0 || localData.tasks.length > 0;
          if (!localHasData || cloud.sessions.length >= localData.sessions.length) {
            merged = cloud;
            await savePersistedData(cloud, userId);
          }
          setSyncStatus('synced');
          setLastSyncedAt(Date.now());
        } else if (active) {
          setSyncStatus('idle');
        }
      }
      setSubjects(merged.subjects);
      setTasks(merged.tasks);
      setSchedule(merged.schedule);
      setSessions(merged.sessions);
      setNotes(merged.notes);
      setSettings(merged.settings);
      setLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, [userId]);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Persist changes locally (strictly scoped by userId)
  useEffect(() => {
    if (!loaded) return;
    void savePersistedData({ subjects, tasks, schedule, sessions, notes, settings }, userId);
  }, [loaded, userId, subjects, tasks, schedule, sessions, notes, settings]);

  // Debounced optional cloud sync for authenticated users (never sends webcam data)
  useEffect(() => {
    if (!loaded || !userId || !isSupabaseConfigured) return;
    const handle = window.setTimeout(() => {
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      void pushCloudState(userId, { subjects, tasks, schedule, sessions, notes, settings }).then(({ error }) => {
        if (error) {
          setSyncStatus('error');
        } else {
          setSyncStatus('synced');
          setLastSyncedAt(Date.now());
        }
      });
    }, 2200);
    return () => window.clearTimeout(handle);
  }, [loaded, userId, subjects, tasks, schedule, sessions, notes, settings]);

  const signInGoogle = useCallback(async () => signInWithGoogle(), []);
  const signOut = useCallback(async () => {
    await signOutUser();
    setUserId(null);
    setUserEmail(null);
    setSyncStatus('idle');
    setLastSyncedAt(null);
  }, []);
  const syncNow = useCallback(async () => {
    if (!userId || !isSupabaseConfigured) return;
    if (!navigator.onLine) {
      setSyncStatus('offline');
      return;
    }
    setSyncStatus('syncing');
    const { error } = await pushCloudState(userId, { subjects, tasks, schedule, sessions, notes, settings });
    if (error) setSyncStatus('error');
    else {
      setSyncStatus('synced');
      setLastSyncedAt(Date.now());
    }
  }, [userId, subjects, tasks, schedule, sessions, notes, settings]);

  // Sync ambient volume
  useEffect(() => {
    audioEngine.setVolume(settings.ambientVolume);
  }, [settings.ambientVolume]);

  const addSubject = useCallback(
    (name: string, color?: string, weeklyTargetMinutes = 300): Subject => {
      const sub: Subject = {
        id: uid('sub'),
        name: name.trim(),
        color: color ?? SUBJECT_PALETTE[subjects.length % SUBJECT_PALETTE.length],
        weeklyTargetMinutes,
        createdAt: Date.now(),
      };
      setSubjects((prev) => [...prev, sub]);
      return sub;
    },
    [subjects.length]
  );

  const updateSubject = useCallback((id: string, patch: Partial<Omit<Subject, 'id' | 'createdAt'>>) => {
    setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const deleteSubject = useCallback((id: string) => {
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    setTasks((prev) => prev.map((t) => (t.subjectId === id ? { ...t, subjectId: null } : t)));
    setSchedule((prev) => prev.map((b) => (b.subjectId === id ? { ...b, subjectId: null } : b)));
  }, []);

  const addTask = useCallback(
    (input: {
      title: string;
      subjectId: string | null;
      priority: Priority;
      deadline: string;
      estimatedMinutes: number;
    }): StudyTask => {
      const task: StudyTask = {
        id: uid('task'),
        title: input.title.trim(),
        subjectId: input.subjectId,
        priority: input.priority,
        deadline: input.deadline,
        estimatedMinutes: input.estimatedMinutes,
        completed: false,
        createdAt: Date.now(),
      };
      setTasks((prev) => [task, ...prev]);
      return task;
    },
    []
  );

  const toggleTask = useCallback((id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, completed: !t.completed, completedAt: !t.completed ? Date.now() : undefined }
          : t
      )
    );
  }, []);

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addScheduleBlock = useCallback((block: Omit<ScheduleBlock, 'id'>) => {
    setSchedule((prev) => [...prev, { ...block, id: uid('sch') }]);
  }, []);

  const deleteScheduleBlock = useCallback((id: string) => {
    setSchedule((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const saveSession = useCallback((session: StudySession) => {
    if (session.durationSec < 5) return;
    setSessions((prev) => {
      const existing = prev.findIndex((s) => s.id === session.id);
      if (existing >= 0) {
        const next = [...prev];
        next[existing] = session;
        return next;
      }
      return [session, ...prev];
    });
  }, []);

  const deleteSession = useCallback((id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const dismissDistractionEvent = useCallback((sessionId: string, eventId: string) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sessionId) return s;
        return {
          ...s,
          distractionEvents: s.distractionEvents.map((ev) =>
            ev.id === eventId ? { ...ev, dismissed: true } : ev
          ),
        };
      })
    );
  }, []);

  const addNote = useCallback(
    (content: string, subjectId: string | null, sessionId: string | null = null): StudyNote => {
      const now = Date.now();
      const note: StudyNote = {
        id: uid('note'),
        subjectId,
        sessionId,
        content: content.trim(),
        createdAt: now,
        updatedAt: now,
      };
      setNotes((prev) => [note, ...prev]);
      return note;
    },
    []
  );

  const updateNote = useCallback((id: string, content: string) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, content, updatedAt: Date.now() } : n))
    );
  }, []);

  const deleteNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const saveCalibration = useCallback((mode: StudyMode, profile: CalibrationProfile) => {
    setSettings((prev) => ({
      ...prev,
      calibrations: {
        ...prev.calibrations,
        [mode]: profile,
      },
    }));
  }, []);

  const clearCalibration = useCallback((mode: StudyMode) => {
    setSettings((prev) => ({
      ...prev,
      calibrations: {
        ...prev.calibrations,
        [mode]: null,
      },
    }));
  }, []);

  const resetAllData = useCallback(async () => {
    audioEngine.stopAmbient();
    await clearPersistedData(userId);
    setSubjects([]);
    setTasks([]);
    setSchedule([]);
    setSessions([]);
    setNotes([]);
    setSettings(DEFAULT_SETTINGS);
  }, [userId]);

  const todayStats = useMemo(() => getTodayStats(sessions), [sessions]);
  const { currentStreak, longestStreak } = useMemo(() => computeStreak(sessions, 1), [sessions]);
  const badges = useMemo(
    () => computeBadges(sessions, tasks, settings.dailyGoalMinutes),
    [sessions, tasks, settings.dailyGoalMinutes]
  );

  const value = useMemo<FocusRoomContextValue>(
    () => ({
      loaded,
      userId,
      userEmail,
      cloudConfigured: isSupabaseConfigured,
      syncStatus,
      lastSyncedAt,
      signInGoogle,
      signOut,
      syncNow,
      subjects,
      tasks,
      schedule,
      sessions,
      notes,
      settings,
      badges,
      currentStreak,
      longestStreak,
      todayStats,
      addSubject,
      updateSubject,
      deleteSubject,
      addTask,
      toggleTask,
      deleteTask,
      addScheduleBlock,
      deleteScheduleBlock,
      saveSession,
      deleteSession,
      dismissDistractionEvent,
      addNote,
      updateNote,
      deleteNote,
      updateSettings,
      saveCalibration,
      clearCalibration,
      resetAllData,
    }),
    [
      loaded,
      userId,
      userEmail,
      syncStatus,
      lastSyncedAt,
      signInGoogle,
      signOut,
      syncNow,
      subjects,
      tasks,
      schedule,
      sessions,
      notes,
      settings,
      badges,
      currentStreak,
      longestStreak,
      todayStats,
      addSubject,
      updateSubject,
      deleteSubject,
      addTask,
      toggleTask,
      deleteTask,
      addScheduleBlock,
      deleteScheduleBlock,
      saveSession,
      deleteSession,
      dismissDistractionEvent,
      addNote,
      updateNote,
      deleteNote,
      updateSettings,
      saveCalibration,
      clearCalibration,
      resetAllData,
    ]
  );

  return <FocusRoomContext.Provider value={value}>{children}</FocusRoomContext.Provider>;
};

export function useFocusRoom(): FocusRoomContextValue {
  const ctx = useContext(FocusRoomContext);
  if (!ctx) throw new Error('useFocusRoom must be used within FocusRoomProvider');
  return ctx;
}
