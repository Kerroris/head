import { useEffect, useRef } from 'react';

// Keeps a ref pointing at the latest value so long-lived timers and listeners never call a stale
// callback. The ref is written in an effect, never during render.
export default function useLatest(value) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);
  return ref;
}
