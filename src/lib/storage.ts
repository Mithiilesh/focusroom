import type {
  AppSettings,
  ScheduleBlock,
  StudyNote,
  StudySession,
  StudyTask,
  Subject,
} from '../types';

export interface PersistedData {
  subjects: Subject[];
  tasks: StudyTask[];
  schedule: ScheduleBlock[];
  sessions: StudySession[];
  notes: StudyNote[];
  settings: AppSettings;
}

const DB_NAME = 'focusroom_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

function getScopedKey(userId?: string | null): string {
  return userId ? `app_state_${userId}` : 'app_state_guest';
}

function getScopedLSKey(userId?: string | null): string {
  return userId ? `focusroom_state_v1_${userId}` : 'focusroom_state_v1_guest';
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  studyMode: 'digital',
  performanceMode: 'balanced',
  dailyGoalMinutes: 180,
  customStudyMinutes: 35,
  customBreakMinutes: 7,
  autoStartBreak: true,
  autoStartNextStudy: false,
  sensitivity: 3,
  reminderDelaySec: 10,
  reminderCooldownSec: 45,
  visualAlerts: true,
  soundAlerts: true,
  voiceAlerts: false,
  browserNotifications: false,
  tabSwitchDetection: true,
  breakReminderIntervalMin: 50,
  showLandmarksOverlay: true,
  mirrorCamera: true,
  ambientTrack: 'off',
  ambientVolume: 0.35,
  calibrations: {
    digital: null,
    book: null,
  },
};

export const EMPTY_DATA: PersistedData = {
  subjects: [],
  tasks: [],
  schedule: [],
  sessions: [],
  notes: [],
  settings: DEFAULT_SETTINGS,
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open error'));
  });
}

function mergeSettings(raw?: Partial<AppSettings>): AppSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...(raw ?? {}),
    calibrations: {
      digital: raw?.calibrations?.digital ?? null,
      book: raw?.calibrations?.book ?? null,
    },
  };
}

function normalizeData(raw: Partial<PersistedData> | null | undefined): PersistedData {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_DATA, settings: DEFAULT_SETTINGS };
  return {
    subjects: Array.isArray(raw.subjects) ? raw.subjects : [],
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    schedule: Array.isArray(raw.schedule) ? raw.schedule : [],
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    settings: mergeSettings(raw.settings),
  };
}

export async function loadPersistedData(userId?: string | null): Promise<PersistedData> {
  const dbKey = getScopedKey(userId);
  const lsKey = getScopedLSKey(userId);
  try {
    const db = await openDB();
    const result = await new Promise<PersistedData | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(dbKey);
      req.onsuccess = () => resolve(req.result as PersistedData | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (result) return normalizeData(result);
  } catch {
    // Fall back to localStorage below
  }

  try {
    const raw = localStorage.getItem(lsKey);
    if (raw) {
      return normalizeData(JSON.parse(raw) as Partial<PersistedData>);
    }
  } catch {
    // ignore corrupted storage
  }
  return { ...EMPTY_DATA, settings: DEFAULT_SETTINGS };
}

export async function savePersistedData(data: PersistedData, userId?: string | null): Promise<void> {
  const dbKey = getScopedKey(userId);
  const lsKey = getScopedLSKey(userId);
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data, dbKey);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return;
  } catch {
    // Fall back to localStorage
  }

  try {
    localStorage.setItem(lsKey, JSON.stringify(data));
  } catch {
    // ignore quota error gracefully
  }
}

export async function clearPersistedData(userId?: string | null): Promise<void> {
  const dbKey = getScopedKey(userId);
  const lsKey = getScopedLSKey(userId);
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(dbKey);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(lsKey);
  } catch {
    // ignore
  }
}
