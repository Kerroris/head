import { useEffect } from 'react';
import { anchorSelector } from './anchors.js';
import { spotlightRect } from './coachLayout.js';
import useTargetTracking from './useTargetTracking.js';

// The speed and heat preview next to "Confirmar" (anchor ids in docs/TUTORIAL.md).
const PREVIEW_ANCHOR = 'preview';
const MASK_PADDING = 2;

/**
 * While `isHidden` (a predict step with `hidePreview`), the box to cover the preview with and
 * aria-hidden on it, so neither eyes nor screen readers get the answer before the prediction.
 * Null when there is nothing to cover.
 */
export default function usePreviewMask(isHidden) {
  const { rect, viewport } = useTargetTracking(PREVIEW_ANCHOR, isHidden);

  useEffect(() => {
    if (!isHidden) return undefined;
    // Each node hidden so far, with its own aria-hidden value to put back.
    const hidden = new Map();
    const hideAll = () => {
      document.querySelectorAll(anchorSelector(PREVIEW_ANCHOR)).forEach((node) => {
        if (hidden.has(node)) return;
        hidden.set(node, node.getAttribute('aria-hidden'));
        node.setAttribute('aria-hidden', 'true');
      });
    };
    hideAll();
    // The preview re-renders as cards are picked: a node mounted later is hidden too.
    const observer = new MutationObserver(hideAll);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      hidden.forEach((previous, node) => {
        if (previous === null) node.removeAttribute('aria-hidden');
        else node.setAttribute('aria-hidden', previous);
      });
    };
  }, [isHidden]);

  return isHidden ? spotlightRect(rect, viewport, MASK_PADDING) : null;
}
