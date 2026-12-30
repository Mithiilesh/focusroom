export type ThemeMode = 'dark' | 'light';

export type NavTab = 'dashboard' | 'planner' | 'analytics' | 'achievements' | 'settings';

export type StudyMode = 'digital' | 'book';

export type PerformanceMode = 'low' | 'balanced' | 'high';

export type TimerMode = 'pomodoro' | 'deep_focus' | 'custom' | 'stopwatch';

export type TimerPhase = 'study' | 'break';

export type FocusStatus =
  | 'focused'
  | 'possible_distraction'
  | 'eyes_closed'
  | 'away'
  | 'looking_away'
  | 'tab_away'
  | 'poor_lighting'
  | 'no_camera'
  | 'paused'
  | 'break'
  | 'loading'
  | 'calibrating'
  | 'idle';

export type DistractionReason =
  | 'looking_away'
  | 'eyes_closed'
  | 'away_from_desk'
  | 'head_pose'
  | 'tab_switch';

export type Priority = 'low' | 'medium' | 'high';

export type AmbientTrack = 'rain' | 'white_noise' | 'library' | 'off';

export interface Subject {
  id: string;
  name: string;
  color: string;
  weeklyTargetMinutes: number;
  createdAt: number;
}

export interface StudyTask {
  id: string;
  subjectId: string | null;
  title: string;
  priority: Priority;
  deadline: string; // YYYY-MM-DD or ''
  completed: boolean;
  estimatedMinutes: number;
  createdAt: number;
  completedAt?: number;
}

export interface ScheduleBlock {
  id: string;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  subjectId: string | null;
  label: string;
}

export interface DistractionEvent {
  id: string;
  sessionId: string;
  timestamp: number; // epoch ms
  offsetSec: number; // seconds since session start
  durationSec: number;
  reason: DistractionReason;
  dismissed: boolean;
  studyMode: StudyMode;
}

export interface StudySession {
  id: string;
  subjectId: string | null;
  taskId: string | null;
  studyMode: StudyMode;
  timerMode: TimerMode;
  startedAt: number;
  endedAt: number;
  durationSec: number; // total active study seconds
  trackedSec: number; // seconds with usable camera tracking
  focusedSec: number; // seconds estimated focused while tracked
  distractedSec: number; // seconds estimated distracted
  reminderCount: number;
  tabSwitchCount: number;
  focusScore: number | null; // null => "Insufficient data"
  completed: boolean;
  distractionEvents: DistractionEvent[];
}

export interface StudyNote {
  id: string;
  subjectId: string | null;
  sessionId: string | null;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface CalibrationProfile {
  studyMode: StudyMode;
  baselinePitch: number;
  baselineYaw: number;
  baselineRoll: number;
  baselineGazeX: number;
  baselineGazeY: number;
  baselineEAR: number;
  calibratedAt: number;
}

export interface VisionMetrics {
  faceDetected: boolean;
  poseDetected: boolean;
  headPitch: number; // degrees-like normalized pitch (positive = down)
  headYaw: number; // degrees-like normalized yaw (positive = right)
  headRoll: number;
  gazeX: number; // -1 left .. +1 right
  gazeY: number; // -1 up .. +1 down
  ear: number; // eye aspect ratio
  postureScore: number | null; // 0..100 or null
  lightingQuality: number; // 0..100
  fps: number;
}

export interface ReminderItem {
  id: string;
  message: string;
  reason: DistractionReason | 'break_suggestion' | 'session_complete';
  timestamp: number;
  distractionEventId?: string;
  dismissible: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  studyMode: StudyMode;
  performanceMode: PerformanceMode;
  dailyGoalMinutes: number;
  customStudyMinutes: number;
  customBreakMinutes: number;
  autoStartBreak: boolean;
  autoStartNextStudy: boolean;
  sensitivity: number; // 1 (relaxed) .. 5 (strict)
  reminderDelaySec: number; // seconds of continuous distraction before alert
  reminderCooldownSec: number; // seconds between alerts
  visualAlerts: boolean;
  soundAlerts: boolean;
  voiceAlerts: boolean;
  browserNotifications: boolean;
  tabSwitchDetection: boolean;
  breakReminderIntervalMin: number; // 0 = off
  showLandmarksOverlay: boolean;
  mirrorCamera: boolean;
  ambientTrack: AmbientTrack;
  ambientVolume: number; // 0..1
  calibrations: {
    digital: CalibrationProfile | null;
    book: CalibrationProfile | null;
  };
}

export interface BadgeDefinition {
  id: string;
  title: string;
  description: string;
  icon: string;
  accent: string;
  unlocked: boolean;
  unlockedReason?: string;
  progress: number; // 0..100
  progressLabel: string;
}

export interface ActiveSessionSnapshot {
  sessionId: string;
  startedAt: number;
  subjectId: string | null;
  taskId: string | null;
  elapsedStudySec: number;
  trackedSec: number;
  focusedSec: number;
  distractedSec: number;
  reminderCount: number;
  tabSwitchCount: number;
  distractionEvents: DistractionEvent[];
}
