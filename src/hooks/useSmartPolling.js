import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Smart Polling hook (replaces Socket.IO / WebSockets):
 * - Runs immediately when enabled, then every `intervalMs` (default 5000ms).
 * - Pauses automatically when browser tab is hidden (`document.visibilityState === 'hidden'`).
 * - Immediately fetches fresh state when tab becomes visible again.
 * - Cancels in-flight requests via AbortController on unmount/disable to prevent duplicates.
 */
export function useSmartPolling({ enabled, intervalMs = 5000, pollFn }) {
  const [isTabActive, setIsTabActive] = useState(
    typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
  );
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isPolling, setIsPolling] = useState(false);

  const pollFnRef = useRef(pollFn);
  pollFnRef.current = pollFn;

  const inFlightRef = useRef(false);
  const abortRef = useRef(null);

  const executePoll = useCallback(async () => {
    if (!enabled || inFlightRef.current) return;

    inFlightRef.current = true;
    setIsPolling(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await pollFnRef.current(controller.signal);
      if (!controller.signal.aborted) {
        setLastSyncedAt(new Date().toISOString());
      }
    } catch {
      // Errors handled inside pollFn or ignored on abort
    } finally {
      inFlightRef.current = false;
      setIsPolling(false);
    }
  }, [enabled]);

  useEffect(() => {
    const handleVisibility = () => {
      const visible = document.visibilityState === 'visible';
      setIsTabActive(visible);
      if (visible && enabled) {
        void executePoll();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, executePoll]);

  useEffect(() => {
    if (!enabled) {
      abortRef.current?.abort();
      inFlightRef.current = false;
      return;
    }

    // Immediate initial sync
    void executePoll();

    if (!isTabActive) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void executePoll();
      }
    }, intervalMs);

    return () => {
      window.clearInterval(timer);
      abortRef.current?.abort();
    };
  }, [enabled, isTabActive, intervalMs, executePoll]);

  return {
    isTabActive,
    isPolling,
    lastSyncedAt,
    triggerRefresh: executePoll,
  };
}
