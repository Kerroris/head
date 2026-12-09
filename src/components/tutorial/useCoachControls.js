import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import useLatest from '../../hooks/useLatest.js';
import { COACH_ROOT_CLASS } from './anchors.js';
import useCoachBlocker from './useCoachBlocker.js';

export const BLOCKED_HINT = 'Por ahora solo puedes usar lo que está iluminado.';

// A dialog on top (rules, exit) owns Escape, as in RaceDetails.
const isDialogOpen = () => Boolean(document.querySelector('dialog[open]'));

function isGameElement(node) {
  return node instanceof HTMLElement && node !== document.body && !node.closest('.' + COACH_ROOT_CLASS);
}

// Only when focus was lost with the coach (it sits on <body>): never steal it from a new screen.
function restoreFocus(node) {
  const isFocusLost = !document.activeElement || document.activeElement === document.body;
  if (isFocusLost && node?.isConnected) node.focus({ preventScroll: true });
}

// A visit is one arrival at a step: A -> B -> A is three visits, each with fresh state. The previous
// visit's "Saltar paso" travels into the new one as `wasSkipped`. Updated during render (React's
// pattern for state derived from a changing prop), so no render ever shows the old visit's state.
function useVisit(stepKey, skippedVisitKey) {
  const [visit, setVisit] = useState({ stepKey: '', count: 0, wasSkipped: false });
  if (visit.stepKey === stepKey) return visit;
  const previousKey = `${visit.stepKey}@${visit.count}`;
  const next = { stepKey, count: visit.count + 1, wasSkipped: skippedVisitKey === previousKey };
  setVisit(next);
  return next;
}

/**
 * The coach's state for the current visit (`visitKey`, `wasSkipped`): blocked-input nudges, the
 * prediction answered (`chosen`, null until then), the compact bar expanded (`isExpanded`), the exit
 * confirmation and "Saltar paso" (`skipStep`); Escape from anywhere unless a dialog is open; focus for
 * the session (the last game element focused gets it back when the tutorial ends).
 * `onAnnounce({ id, text } | null)` gets a fresh id per notice, so a repeated text is announced
 * again, and null on every visit and at the end.
 */
export default function useCoachControls({ director, stepKey, coachNode, onAnnounce }) {
  const [skippedVisitKey, setSkippedVisitKey] = useState(null);
  const visit = useVisit(stepKey, skippedVisitKey);
  const visitKey = `${visit.stepKey}@${visit.count}`;
  const [nudge, setNudge] = useState({ visitKey: null, count: 0 });
  const [exitVisitKey, setExitVisitKey] = useState(null);
  const [answer, setAnswer] = useState({ visitKey: null, option: null });
  const [expandedVisitKey, setExpandedVisitKey] = useState(null);
  const lastGameFocus = useRef(null);
  const pendingRestore = useRef(0);
  const noticeCount = useRef(0);
  const onAnnounceRef = useLatest(onAnnounce);
  const isActive = director.active;
  const nudgeCount = nudge.visitKey === visitKey ? nudge.count : 0;
  const isConfirmingExit = isActive && exitVisitKey === visitKey;
  const chosen = answer.visitKey === visitKey ? answer.option : null;
  const isExpanded = expandedVisitKey === visitKey;

  useCoachBlocker({
    allow: isActive ? director.allow : null,
    coachNode,
    onBlocked: () => {
      noticeCount.current += 1;
      setNudge((previous) => ({
        visitKey,
        count: previous.visitKey === visitKey ? previous.count + 1 : 1,
      }));
      onAnnounceRef.current?.({ id: `${visitKey}#${noticeCount.current}`, text: BLOCKED_HINT });
    },
  });

  // Clears the live message on every visit; nothing is sent while the coach sits mounted but idle.
  useEffect(() => {
    if (!isActive) return;
    noticeCount.current = 0;
    onAnnounceRef.current?.(null);
  }, [isActive, visitKey, onAnnounceRef]);

  // Layout effect: it records the element that had focus before the bubble takes it (a passive
  // effect in CoachBubble), and gives focus back when the session ends or the coach unmounts.
  useLayoutEffect(() => {
    if (!isActive) return undefined;
    // A restore left by a cleanup that StrictMode (or a quick re-entry) immediately undid.
    window.cancelAnimationFrame(pendingRestore.current);
    if (isGameElement(document.activeElement)) lastGameFocus.current = document.activeElement;
    const handleFocusIn = (event) => {
      if (isGameElement(event.target)) lastGameFocus.current = event.target;
    };
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      onAnnounceRef.current?.(null);
      // One frame later the next screen has mounted: a removed element reads as disconnected, and
      // focus that screen took is left alone.
      const restore = () => restoreFocus(lastGameFocus.current);
      pendingRestore.current = window.requestAnimationFrame(restore);
    };
  }, [isActive, onAnnounceRef]);

  // On window, after every document listener: a popover that handles Escape prevents it first.
  useEffect(() => {
    if (!isActive) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || event.repeat || event.defaultPrevented || isDialogOpen()) return;
      event.preventDefault();
      setExitVisitKey((current) => (current === visitKey ? null : visitKey));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActive, visitKey]);

  return {
    visitKey,
    wasSkipped: visit.wasSkipped,
    nudgeCount,
    isConfirmingExit,
    chosen,
    choose: (option) => setAnswer({ visitKey, option }),
    isExpanded,
    setExpanded: (wanted) => setExpandedVisitKey(wanted ? visitKey : null),
    skipStep: () => {
      setSkippedVisitKey(visitKey);
      director.next();
    },
    askExit: () => setExitVisitKey(visitKey),
    cancelExit: () => setExitVisitKey(null),
    confirmExit: () => {
      setExitVisitKey(null);
      director.exit();
    },
  };
}
