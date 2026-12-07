import { useEffect } from 'react';
import useLatest from './useLatest.js';

// Calls `callback` once when enabled and then every `intervalMs`. It pauses while the tab is hidden
// and runs again as soon as the tab is visible.
export default function usePolling(callback, { enabled, intervalMs }) {
  const latest = useLatest(callback);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer = null;

    const stop = () => {
      window.clearInterval(timer);
      timer = null;
    };
    const run = () => latest.current();
    const start = () => {
      stop();
      timer = window.setInterval(run, intervalMs);
    };
    const handleVisibility = () => {
      if (document.hidden) {
        stop();
        return;
      }
      run();
      start();
    };

    run();
    start();
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [enabled, intervalMs, latest]);
}
