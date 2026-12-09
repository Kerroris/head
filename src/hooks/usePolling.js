import { useEffect } from 'react';
import useLatest from './useLatest.js';

// Calls `callback` once when enabled and then every `intervalMs`. It pauses while the tab is hidden
// and runs again as soon as the tab is visible (once).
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
    // Only visibilitychange: coming back to a tab fires it together with `focus`, which doubled the GET.
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [enabled, intervalMs, latest]);
}
