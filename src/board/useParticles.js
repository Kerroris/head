import { useLayoutEffect, useMemo, useRef } from 'react';
import { createParticles } from './particles';

const NAMES = ['puff', 'sparks', 'smoke', 'skid', 'wind', 'burst', 'clear', 'later'];

/**
 * Particle effects for the SVG <g> in `layerRef`. Returns a stable `fx` whose emitters do nothing
 * while the layer is not mounted or `enabled` is false (reduced motion). `unit` scales the sizes.
 */
export default function useParticles({ layerRef, unit, enabled }) {
  const system = useRef(null);

  useLayoutEffect(() => {
    if (!enabled || !layerRef.current) return undefined;
    system.current = createParticles(layerRef.current, { unit });
    return () => {
      system.current.destroy();
      system.current = null;
    };
  }, [layerRef, unit, enabled]);

  return useMemo(() => {
    const fx = {};
    NAMES.forEach((name) => {
      fx[name] = (...args) => system.current?.[name](...args);
    });
    return fx;
  }, []);
}
