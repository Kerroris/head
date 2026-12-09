import { useLayoutEffect, useState } from 'react';
import { findVisibleAnchor } from './anchors.js';

const EMPTY_VIEWPORT = { width: 0, height: 0 };

function readViewport() {
  const { clientWidth, clientHeight } = document.documentElement;
  return { width: clientWidth, height: clientHeight };
}

function toBox(rect) {
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

function sameBox(a, b) {
  if (a === null || b === null) return a === b;
  return Object.keys(a).every((key) => a[key] === b[key]);
}

/**
 * Follows `[data-tutorial="<target>"]` while `isTracking`: `{ rect, viewport }`, with rect null when
 * the target is missing or hidden. With a target, a requestAnimationFrame loop catches resizes and the
 * board's pans and zooms (which move it without resizing it); with no target there is nothing to
 * follow: one measure, then window resizes only.
 */
export default function useTargetTracking(target, isTracking) {
  const [frame, setFrame] = useState({ rect: null, viewport: EMPTY_VIEWPORT });

  // Layout effect: the first measure lands before paint, so the bubble never flashes at 0,0.
  useLayoutEffect(() => {
    if (!isTracking) return undefined;
    const publish = (rect) => {
      const viewport = readViewport();
      setFrame((previous) => {
        const isSame = sameBox(previous.rect, rect) && sameBox(previous.viewport, viewport);
        return isSame ? previous : { rect, viewport };
      });
    };

    if (!target) {
      const measureViewport = () => publish(null);
      measureViewport();
      window.addEventListener('resize', measureViewport);
      return () => window.removeEventListener('resize', measureViewport);
    }

    let node = null;
    let handle = 0;
    const loop = () => {
      const isNodeGone = !node?.isConnected || node.getClientRects().length === 0;
      if (isNodeGone) node = findVisibleAnchor(target);
      publish(node ? toBox(node.getBoundingClientRect()) : null);
      handle = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(handle);
  }, [target, isTracking]);

  return frame;
}
