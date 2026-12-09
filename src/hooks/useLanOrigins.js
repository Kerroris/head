import { useEffect, useState } from 'react';
import { getLanOrigins } from '../lib/api.js';

// Null while checking, false if unavailable, or the addresses advertised by the LAN server.
export default function useLanOrigins(enabled) {
  const [origins, setOrigins] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    getLanOrigins().catch(() => false).then((next) => {
      if (active) setOrigins(next);
    });
    return () => { active = false; };
  }, [enabled]);

  return origins;
}
