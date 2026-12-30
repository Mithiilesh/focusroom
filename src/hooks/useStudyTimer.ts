import { useCallback, useEffect, useRef, useState } from 'react';
import type { TimerMode, TimerPhase } from '../types';

interface UseStudyTimerOptions {
  customStudyMinutes: number;
  customBreakMinutes: number;
  autoStartBreak: boolean;
  autoStartNextStudy: boolean;
  onStudyComplete: (elapsedSec: number, mode: TimerMode) => void;
  onBreakComplete: () => void;
  onPhaseChange?: (phase: TimerPhase) => void;
}

export function getPhaseDurationSec(
  mode: TimerMode,
  phase: TimerPhase,
  customStudyMin: number,
  customBreakMin: number
): number {
  if (mode === 'stopwatch') return 0;
  if (mode === 'pomodoro') return phase === 'study' ? 25 * 60 : 5 * 60;
  if (mode === 'deep_focus') return phase === 'study' ? 50 * 60 : 10 * 60;
  return phase === 'study'
    ? Math.max(1, customStudyMin) * 60
    : Math.max(1, customBreakMin) * 60;
}

/**
 * Drift-free study timer anchored to Date.now() so it stays exact even when switching browser tabs.
 */
export function useStudyTimer(options: UseStudyTimerOptions) {
  const {
    customStudyMinutes,
    customBreakMinutes,
    autoStartBreak,
    autoStartNextStudy,
    onStudyComplete,
    onBreakComplete,
    onPhaseChange,
  } = options;

  const [mode, setModeState] = useState<TimerMode>('pomodoro');
  const [phase, setPhase] = useState<TimerPhase>('study');
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const startedAtMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const completedRef = useRef(false);

  const onStudyCompleteRef = useRef(onStudyComplete);
  const onBreakCompleteRef = useRef(onBreakComplete);
  const onPhaseChangeRef = useRef(onPhaseChange);
  useEffect(() => {
    onStudyCompleteRef.current = onStudyComplete;
    onBreakCompleteRef.current = onBreakComplete;
    onPhaseChangeRef.current = onPhaseChange;
  }, [onStudyComplete, onBreakComplete, onPhaseChange]);

  const totalPhaseSec = getPhaseDurationSec(mode, phase, customStudyMinutes, customBreakMinutes);

  const syncClock = useCallback(() => {
    const now = Date.now();
    const totalMs =
      accumulatedMsRef.current + (startedAtMsRef.current !== null ? now - startedAtMsRef.current : 0);
    const secs = Math.floor(totalMs / 1000);
    setElapsedSec(secs);

    if (mode !== 'stopwatch' && totalPhaseSec > 0 && secs >= totalPhaseSec && !completedRef.current) {
      completedRef.current = true;
      startedAtMsRef.current = null;
      accumulatedMsRef.current = 0;

      if (phase === 'study') {
        onStudyCompleteRef.current(totalPhaseSec, mode);
        setPhase('break');
        onPhaseChangeRef.current?.('break');
        setElapsedSec(0);
        if (autoStartBreak) {
          completedRef.current = false;
          startedAtMsRef.current = Date.now();
          setIsRunning(true);
        } else {
          setIsRunning(false);
        }
      } else {
        onBreakCompleteRef.current();
        setPhase('study');
        onPhaseChangeRef.current?.('study');
        setElapsedSec(0);
        if (autoStartNextStudy) {
          completedRef.current = false;
          startedAtMsRef.current = Date.now();
          setIsRunning(true);
        } else {
          setIsRunning(false);
        }
      }
    }
  }, [mode, phase, totalPhaseSec, autoStartBreak, autoStartNextStudy]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(syncClock, 250);
    const onVis = () => {
      if (!document.hidden) syncClock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [isRunning, syncClock]);

  const start = useCallback(() => {
    if (isRunning) return;
    completedRef.current = false;
    startedAtMsRef.current = Date.now();
    setIsRunning(true);
  }, [isRunning]);

  const pause = useCallback(() => {
    if (!isRunning) return;
    if (startedAtMsRef.current !== null) {
      accumulatedMsRef.current += Date.now() - startedAtMsRef.current;
      startedAtMsRef.current = null;
    }
    setIsRunning(false);
  }, [isRunning]);

  const reset = useCallback((nextPhase?: TimerPhase) => {
    startedAtMsRef.current = null;
    accumulatedMsRef.current = 0;
    completedRef.current = false;
    setIsRunning(false);
    setElapsedSec(0);
    if (nextPhase) {
      setPhase(nextPhase);
      onPhaseChangeRef.current?.(nextPhase);
    }
  }, []);

  const setMode = useCallback((nextMode: TimerMode) => {
    setModeState(nextMode);
    setPhase('study');
    startedAtMsRef.current = null;
    accumulatedMsRef.current = 0;
    completedRef.current = false;
    setIsRunning(false);
    setElapsedSec(0);
    onPhaseChangeRef.current?.('study');
  }, []);

  const switchPhase = useCallback((nextPhase: TimerPhase) => {
    startedAtMsRef.current = null;
    accumulatedMsRef.current = 0;
    completedRef.current = false;
    setIsRunning(false);
    setElapsedSec(0);
    setPhase(nextPhase);
    onPhaseChangeRef.current?.(nextPhase);
  }, []);

  const remainingSec = mode === 'stopwatch' ? elapsedSec : Math.max(0, totalPhaseSec - elapsedSec);
  const progress =
    mode === 'stopwatch'
      ? (elapsedSec % 60) / 60
      : totalPhaseSec > 0
      ? Math.min(1, elapsedSec / totalPhaseSec)
      : 0;

  return {
    mode,
    phase,
    isRunning,
    elapsedSec,
    remainingSec,
    totalPhaseSec,
    progress,
    hasStarted: isRunning || elapsedSec > 0,
    start,
    pause,
    reset,
    setMode,
    switchPhase,
  };
}
