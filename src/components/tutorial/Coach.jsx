import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import CoachBubble from './CoachBubble.jsx';
import { COACH_ROOT_CLASS } from './anchors.js';
import { actionAnchors, placeBelow, spotlightRect, unionRect } from './coachLayout.js';
import useHeaderInset from './useHeaderInset.js';
import useCoachControls from './useCoachControls.js';
import useControlAvailability from './useControlAvailability.js';
import useNaturalHeight from './useNaturalHeight.js';
import usePreviewMask from './usePreviewMask.js';
import useTargetTracking from './useTargetTracking.js';
import './tutorial.css';

/**
 * The tutorial coach over the race: spotlight on `director.target`, blocking outside `director.allow`,
 * the preview mask of `step.hidePreview` and the step bubble. Renders only from the director
 * (useTutorial, docs/TUTORIAL.md); nothing when it is inactive. `onAnnounce({ id, text } | null)`
 * feeds the game's single aria-live region (see "Montaje").
 */
export default function Coach({ director, onAnnounce }) {
  const [bubbleNode, setBubbleNode] = useState(null);
  const { active: isActive, target } = director;
  const isDoing = isActive && director.kind === 'do';
  const stepKey = isActive ? `${director.lesson.id}:${director.step?.id ?? director.stepIndex}` : '';
  const anchors = isDoing ? actionAnchors(director) : [];
  // On a `do` step the bubble is placed from the control to use, which may not be the lit target.
  const actionId = anchors[0] ?? null;
  const tracksAction = actionId !== null && actionId !== target;
  const { rect, viewport } = useTargetTracking(target, isActive);
  const action = useTargetTracking(tracksAction ? actionId : null, isActive && tracksAction);
  // The control that closes the move (confirm, discard) must stay in view too, e.g. below the hand.
  const finishId = anchors.length > 1 ? anchors[anchors.length - 1] : null;
  const tracksFinish = finishId !== null && finishId !== actionId && finishId !== target;
  const finish = useTargetTracking(tracksFinish ? finishId : null, isActive && tracksFinish);
  const canReach = useControlAvailability(anchors, isDoing);
  const bubbleHeight = useNaturalHeight(bubbleNode);
  const controls = useCoachControls({ director, stepKey, coachNode: bubbleNode, onAnnounce });
  // The answer is out once the player predicts, even if the director stays on the step to explain it.
  const isPreviewHidden = isActive && Boolean(director.step?.hidePreview) && controls.chosen === null;
  const mask = usePreviewMask(isPreviewHidden);
  // The bar is shorter than the full bubble: deciding from its height would expand it again, and the
  // full bubble would collapse back. While compact, the last full height of this step decides.
  const fullHeight = useRef({ key: '', height: 0 });
  const headerInset = useHeaderInset(isActive);
  const wasCompact = useRef(false);

  const spot = isActive ? spotlightRect(rect, viewport) : null;
  const actionSpot = tracksAction ? spotlightRect(action.rect, viewport) : null;
  const finishSpot = tracksFinish ? spotlightRect(finish.rect, viewport) : null;
  // Render only reads the refs; the effect below records what was committed.
  const isStillCompact = wasCompact.current && fullHeight.current.key === stepKey;
  const place = isActive ? placeBelow(headerInset, {
    spot: unionRect(actionSpot ?? spot, finishSpot),
    viewport,
    bubbleHeight: isStillCompact ? Math.max(fullHeight.current.height, bubbleHeight) : bubbleHeight,
    // Only a control the player can reach must stay clear; otherwise the bubble offers a skip.
    keepClear: isDoing && canReach,
    // The exit confirmation lives in the full bubble, so asking to leave expands a compact bar.
    isExpanded: controls.isExpanded || controls.isConfirmingExit,
  }) : null;
  const isCompact = place?.isCompact ?? false;
  useLayoutEffect(() => {
    if (fullHeight.current.key !== stepKey) fullHeight.current = { key: stepKey, height: 0 };
    if (!isCompact) fullHeight.current.height = bubbleHeight;
    wasCompact.current = isCompact;
  }, [stepKey, isCompact, bubbleHeight]);

  if (!isActive) return null;
  const isBlocking = Boolean(director.allow?.length);

  // A portal: the race screen sits inside a transformed <main>, which would trap position: fixed.
  return createPortal(
    <div className={COACH_ROOT_CLASS} data-blocking={isBlocking}>
      {spot && <div className="coach-spotlight" style={spot} aria-hidden="true" />}
      {!spot && isBlocking && <div className="coach-scrim" aria-hidden="true" />}
      {mask && <div className="coach-mask" style={mask} aria-hidden="true">Se revela al contestar</div>}
      <CoachBubble
        key={controls.visitKey}
        ref={setBubbleNode}
        director={director}
        place={place}
        controls={controls}
        anchors={anchors}
        canReach={canReach}
      />
    </div>,
    document.body,
  );
}
