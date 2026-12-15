import { useCallback, useEffect, useRef, useState } from 'react';

export function useWakeLock() {
  const isSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  const [isEnabled, setIsEnabled] = useState(false);
  const [isActive, setIsActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<WakeLockSentinel | null>(null);

  const acquire = useCallback(async () => {
    if (!isSupported) return;
    try {
      if (sentinelRef.current && !sentinelRef.current.released) {
        setIsActive(true);
        return;
      }
      const sentinel = await navigator.wakeLock.request('screen');
      sentinelRef.current = sentinel;
      setIsActive(true);
      setError(null);
      sentinel.addEventListener('release', () => {
        setIsActive(false);
      });
    } catch (err) {
      setIsActive(false);
      setError(
        err instanceof Error ? err.message : 'Gagal mengaktifkan layar tetap menyala.',
      );
    }
  }, [isSupported]);

  const release = useCallback(async () => {
    setIsEnabled(false);
    setError(null);
    if (sentinelRef.current) {
      try {
        await sentinelRef.current.release();
      } catch {
        // Ignore release errors
      }
      sentinelRef.current = null;
    }
    setIsActive(false);
  }, []);

  const toggle = useCallback(async () => {
    if (!isSupported) return;
    if (isEnabled) {
      await release();
    } else {
      setIsEnabled(true);
      await acquire();
    }
  }, [acquire, isEnabled, isSupported, release]);

  useEffect(() => {
    if (!isEnabled || !isSupported) return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [acquire, isEnabled, isSupported]);

  useEffect(() => {
    return () => {
      if (sentinelRef.current) {
        void sentinelRef.current.release().catch(() => {});
      }
    };
  }, []);

  return {
    isSupported,
    isEnabled,
    isActive,
    error,
    toggle,
    release,
  };
}
