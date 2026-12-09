import { useEffect } from 'react';
import useLatest from '../../hooks/useLatest.js';
import { anchorSelector } from './anchors.js';
import { isPassKey } from './coachLayout.js';

const PRESS_EVENTS = ['pointerdown', 'mousedown', 'click'];
// GearShifter listens on window for 1-6 wherever focus is, so those keys belong to the lever's
// anchor, not to the focused element. Mirrors GEARS in src/components/GearShifter.jsx.
const GEAR_SHORTCUT = /^[1-6]$/;
const GEAR_ANCHOR = 'gear';

const hasModifier = (event) => event.ctrlKey || event.metaKey || event.altKey;

function stop(event) {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * While `allow` lists anchor ids, every press, click, key and wheel turn is checked against the anchor
 * it acts on: inside an allowed anchor, the coach (`coachNode`) or an open <dialog> it passes; anything
 * else is stopped before the game sees it (capture on the document). `onBlocked` runs once per blocked
 * click or key, never for key repeats or the wheel. With no `allow` the game stays fully usable.
 */
export default function useCoachBlocker({ allow, coachNode, onBlocked }) {
  const onBlockedRef = useLatest(onBlocked);
  const allowKey = allow?.length ? allow.join('\n') : '';

  useEffect(() => {
    if (!allowKey) return undefined;
    const allowed = allowKey.split('\n');
    // [data-coach-pass]: the header's exit, always usable to leave the practice.
    const passSelector = [...allowed.map(anchorSelector), 'dialog[open]', '[data-coach-pass]'].join(', ');
    const isGearAllowed = allowed.includes(GEAR_ANCHOR);
    const isFree = (target) => {
      if (!(target instanceof Element)) return true;
      return Boolean(coachNode?.contains(target)) || target.closest(passSelector) !== null;
    };
    const block = (event, shouldNudge) => {
      stop(event);
      if (shouldNudge) onBlockedRef.current();
    };

    const handlePress = (event) => {
      if (!isFree(event.target)) block(event, event.type === 'click');
    };
    // No preventDefault: a blocked panel can still scroll and Ctrl+wheel still zooms the page, but the
    // board's own wheel zoom never runs.
    const handleWheel = (event) => {
      if (!isFree(event.target)) event.stopPropagation();
    };
    const handleKeyDown = (event) => {
      if (isPassKey(event.key) || event.target?.closest?.('dialog[open]')) return;
      if (GEAR_SHORTCUT.test(event.key) && !hasModifier(event)) {
        if (!isGearAllowed) block(event, !event.repeat);
        return;
      }
      const isOnPage = event.target === document.body || event.target === document.documentElement;
      if (isOnPage || isFree(event.target)) return;
      // Checked against the anchor before modifiers are exempted: the board also reacts to Ctrl+0 and
      // Ctrl+= (viewController.js). With a modifier only the game is stopped; the browser's own
      // shortcut (page zoom) keeps working.
      if (hasModifier(event)) {
        event.stopPropagation();
        return;
      }
      block(event, !event.repeat);
    };

    PRESS_EVENTS.forEach((type) => document.addEventListener(type, handlePress, true));
    document.addEventListener('wheel', handleWheel, { capture: true, passive: true });
    document.addEventListener('keydown', handleKeyDown, true);
    return () => {
      PRESS_EVENTS.forEach((type) => document.removeEventListener(type, handlePress, true));
      document.removeEventListener('wheel', handleWheel, { capture: true });
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [allowKey, coachNode, onBlockedRef]);
}
