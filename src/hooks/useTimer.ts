import { useCallback, useEffect, useState } from 'react';

export interface ActiveTimerState {
  bookId: number;
  isRunning: boolean;
  startedAt: number | null;
  sessionStartedAt: number;
  accumulatedSeconds: number;
  targetSeconds?: number;
}

const TIMER_STORAGE_KEY = 'catatan-buku:active-timer';

function loadTimerState(): ActiveTimerState | null {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveTimerState>;
    if (
      typeof parsed.bookId === 'number' &&
      typeof parsed.isRunning === 'boolean' &&
      typeof parsed.accumulatedSeconds === 'number' &&
      typeof parsed.sessionStartedAt === 'number'
    ) {
      return {
        bookId: parsed.bookId,
        isRunning: parsed.isRunning,
        startedAt: typeof parsed.startedAt === 'number' ? parsed.startedAt : null,
        sessionStartedAt: parsed.sessionStartedAt,
        accumulatedSeconds: Math.max(0, parsed.accumulatedSeconds),
        targetSeconds:
          typeof parsed.targetSeconds === 'number' && parsed.targetSeconds > 0
            ? Math.floor(parsed.targetSeconds)
            : undefined,
      };
    }
  } catch {
    // Ignore malformed storage
  }
  return null;
}

function saveTimerState(state: ActiveTimerState | null): void {
  try {
    if (state === null) {
      localStorage.removeItem(TIMER_STORAGE_KEY);
    } else {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage access errors
  }
}

export function computeElapsedSeconds(
  state: ActiveTimerState | null,
  nowMs: number,
): number {
  if (!state) return 0;
  if (!state.isRunning || state.startedAt === null) {
    return state.accumulatedSeconds;
  }
  const delta = Math.max(0, Math.floor((nowMs - state.startedAt) / 1000));
  return state.accumulatedSeconds + delta;
}

export function useTimer() {
  const [timerState, setTimerState] = useState<ActiveTimerState | null>(loadTimerState);
  const [now, setNow] = useState<number>(() => Date.now());

  const syncNow = useCallback(() => {
    setNow(Date.now());
  }, []);

  useEffect(() => {
    if (!timerState?.isRunning) return;
    syncNow();
    const id = window.setInterval(syncNow, 1000);
    return () => window.clearInterval(id);
  }, [timerState?.isRunning, syncNow]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };
    window.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncNow);
    return () => {
      window.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncNow);
    };
  }, [syncNow]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === TIMER_STORAGE_KEY) {
        setTimerState(loadTimerState());
        syncNow();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [syncNow]);

  const start = useCallback((bookId: number, targetSeconds?: number) => {
    const currentNow = Date.now();
    const validTarget =
      typeof targetSeconds === 'number' && targetSeconds > 0
        ? Math.floor(targetSeconds)
        : undefined;
    const next: ActiveTimerState = {
      bookId,
      isRunning: true,
      startedAt: currentNow,
      sessionStartedAt: currentNow,
      accumulatedSeconds: 0,
      ...(validTarget ? { targetSeconds: validTarget } : {}),
    };
    saveTimerState(next);
    setTimerState(next);
    setNow(currentNow);
  }, []);

  const pause = useCallback(() => {
    const currentNow = Date.now();
    setTimerState((prev) => {
      if (!prev || !prev.isRunning) return prev;
      const next: ActiveTimerState = {
        ...prev,
        isRunning: false,
        startedAt: null,
        accumulatedSeconds: computeElapsedSeconds(prev, currentNow),
      };
      saveTimerState(next);
      return next;
    });
    setNow(currentNow);
  }, []);

  const resume = useCallback(() => {
    const currentNow = Date.now();
    setTimerState((prev) => {
      if (!prev || prev.isRunning) return prev;
      const next: ActiveTimerState = {
        ...prev,
        isRunning: true,
        startedAt: currentNow,
      };
      saveTimerState(next);
      return next;
    });
    setNow(currentNow);
  }, []);

  const clear = useCallback(() => {
    saveTimerState(null);
    setTimerState(null);
  }, []);

  const setBookId = useCallback((bookId: number) => {
    setTimerState((prev) => {
      if (!prev) return prev;
      const next: ActiveTimerState = { ...prev, bookId };
      saveTimerState(next);
      return next;
    });
  }, []);

  const elapsedSeconds = computeElapsedSeconds(timerState, now);

  return {
    timerState,
    elapsedSeconds,
    start,
    pause,
    resume,
    clear,
    setBookId,
  };
}
