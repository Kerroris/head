import { useLayoutEffect, useState } from 'react';
import { hasReachableControl } from './anchors.js';

// Controls appear, hide and disable as the round moves; twice a second is enough for a button.
const POLL_MS = 500;

/**
 * Whether one of the anchors `ids` holds a reachable control (see hasReachableControl), rechecked
 * while `isWatching`. A locked `do` step with none would leave the player stuck, so the bubble
 * offers "Saltar paso". Always true when not watching.
 */
export default function useControlAvailability(ids, isWatching) {
  const idsKey = ids.join('\n');
  const [isAvailable, setAvailable] = useState(true);

  // Layout effect: the first answer lands before paint, so the bubble's buttons never swap visibly.
  useLayoutEffect(() => {
    if (!isWatching) return undefined;
    const anchors = idsKey ? idsKey.split('\n') : [];
    const check = () => setAvailable(hasReachableControl(anchors));
    check();
    const timer = window.setInterval(check, POLL_MS);
    return () => window.clearInterval(timer);
  }, [idsKey, isWatching]);

  return !isWatching || isAvailable;
}
