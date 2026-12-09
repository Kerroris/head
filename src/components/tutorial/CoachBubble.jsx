import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import BoldText from './BoldText.jsx';
import { focusInView, focusReachableControl } from './anchors.js';
import {
  doPromptMode, isLastStep, needsSkipFallback, nextLabel, progressText, stepCopy,
} from './coachLayout.js';
import { BLOCKED_HINT } from './useCoachControls.js';

// Taps that land within this time of a new step belong to the previous one (a double tap on
// Siguiente must not skip the explanation that just appeared).
const CLICK_THROUGH_MS = 300;
const KINDS_WITH_NEXT = new Set(['watch', 'feedback']);
const SMALL_BUTTON = 'btn btn-ghost px-3 text-sm tracking-normal';
const CLOSE_BUTTON = '-mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-md text-steel '
  + 'hover:text-ivory';

function CloseButton({ onClick }) {
  return (
    <button type="button" aria-label="Salir del tutorial" className={CLOSE_BUTTON} onClick={onClick}>
      <X aria-hidden="true" className="h-5 w-5" />
    </button>
  );
}

function PredictOptions({ director, questionId, chosen, onAnswer }) {
  return (
    <div className="mt-3">
      <p id={questionId} className="font-bold text-ivory"><BoldText text={director.question} /></p>
      <div role="group" aria-labelledby={questionId} className="coach-options mt-2">
        {director.options.map((option) => (
          <button
            key={String(option)}
            type="button"
            disabled={chosen !== null}
            aria-pressed={chosen === option}
            className="btn display text-xl"
            onClick={() => onAnswer(option)}
          >
            {String(option)}
          </button>
        ))}
      </div>
    </div>
  );
}

// A `do` step must never strand the player (see doPromptMode). A reveal that ends with the control
// still covered or off screen counts as unreachable for the rest of the visit.
function DoPrompt({ anchors, canReach, isLocked, onSkip }) {
  const [hasFailedReveal, setFailedReveal] = useState(false);
  const mode = doPromptMode({ canReach: canReach && !hasFailedReveal, isLocked });
  if (mode === 'skip') {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-steel">
        <p>El control de este paso no está disponible ahora.</p>
        <button type="button" onClick={onSkip} className={SMALL_BUTTON}>Saltar paso</button>
      </div>
    );
  }
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-steel">
      <p>Te toca: hazlo en el juego.</p>
      {mode === 'reach' && (
        <button type="button" className={SMALL_BUTTON}
          onClick={() => setFailedReveal(focusReachableControl(anchors) === null)}>
          Ir al control
        </button>
      )}
    </div>
  );
}

function ExitConfirm({ textId, cancelRef, onCancel, onConfirm }) {
  return (
    <div className="mt-3">
      <p id={textId} className="text-ivory">
        <strong className="font-bold">¿Salir del tutorial?</strong> Tu avance queda guardado; puedes seguir
        después desde «Aprende a jugar».
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={onConfirm} className="btn btn-primary">Salir</button>
        <button ref={cancelRef} type="button" onClick={onCancel} className="btn btn-ghost">
          Seguir aprendiendo
        </button>
      </div>
    </div>
  );
}

// "Repetir lección" on the last step calls restartLesson(). A retry step (step.retry, after a spin)
// retries through next(), whose label the step sets, so it gets no second button.
function restartButton(director, isLast) {
  return isLast && !director.step?.retry ? { label: 'Repetir lección', className: SMALL_BUTTON } : null;
}

function StepFooter({ director, run, nextRef, isLast, canGoBack, hasNext, label }) {
  const restart = restartButton(director, isLast);
  return (
    <footer className="mt-4 flex flex-wrap items-center gap-2">
      {canGoBack && (
        <button type="button" onClick={() => run(director.back)} className={SMALL_BUTTON}>Atrás</button>
      )}
      {restart ? (
        <button type="button" onClick={() => run(director.restartLesson)} className={restart.className}>
          {restart.label}
        </button>
      ) : (
        <button type="button" onClick={() => run(director.skipLesson)} className={SMALL_BUTTON}>
          Saltar lección
        </button>
      )}
      {hasNext && (
        <button ref={nextRef} type="button" onClick={() => run(director.next)}
          className="btn btn-primary ml-auto">
          {label}
        </button>
      )}
    </footer>
  );
}

// The collapsed bar when there is no room beside the control: one line of copy (the whole text stays
// in the DOM for screen readers) and a button to read the step in full.
function CompactBar({ director, titleId, textId, copy, onExpand, onExit }) {
  return (
    <>
      <h2 id={titleId} className="sr-only">{director.lesson.title}</h2>
      <div className="min-w-0 flex-1">
        <p className="eyebrow truncate text-brass-light">{progressText(director)}</p>
        <p id={textId} className="truncate text-sm text-ivory"><BoldText text={copy} /></p>
      </div>
      <button type="button" aria-expanded="false" onClick={onExpand} className={SMALL_BUTTON}>
        Ver paso
      </button>
      <CloseButton onClick={onExit} />
    </>
  );
}

/**
 * The coach's speech bubble for one visit to a step: progress, copy, prediction options, the `do`
 * prompt, the "Recuerda" card and the step buttons, or the compact bar when `place.isCompact`. Mount
 * it with `key` = the visit, so it takes focus and resets on every visit. `place` comes from
 * placeBubble, `controls` from useCoachControls, `anchors`/`canReach` from the coach.
 */
export default function CoachBubble({ ref, director, place, controls, anchors, canReach }) {
  const titleId = useId();
  const textId = useId();
  const questionId = useId();
  const rootRef = useRef(null);
  const cancelRef = useRef(null);
  const nextRef = useRef(null);
  const readyAt = useRef(Infinity);
  const { chosen, wasSkipped, isConfirmingExit, isExpanded } = controls;
  const { lesson, kind } = director;
  const copy = stepCopy(director, wasSkipped);
  const isLast = isLastStep(director);
  // Back stays inside the lesson: at its first step the director has nowhere to return.
  const canGoBack = director.stepIndex > 0;
  // After a prediction the director may stay on the step to explain the answer: Siguiente moves on.
  // An optional review question can be passed over unanswered ("Omitir repaso").
  const canSkipReview = kind === 'predict' && chosen === null && Boolean(director.step?.optional);
  const hasNext = KINDS_WITH_NEXT.has(kind) || chosen !== null || canSkipReview;
  const isPredicting = kind === 'predict' && director.options?.length > 0;
  const showsRecap = isLast && Boolean(lesson.recap) && !needsSkipFallback(director, wasSkipped);
  const stepShare = director.stepCount > 0 ? (director.stepIndex + 1) / director.stepCount : 0;
  const describedBy = isPredicting && !isConfirmingExit ? `${textId} ${questionId}` : textId;

  useEffect(() => {
    readyAt.current = performance.now() + CLICK_THROUGH_MS;
  }, []);

  // Passive on purpose: useCoachControls records the previous focus in a layout effect first.
  useEffect(() => {
    if (isConfirmingExit && cancelRef.current) focusInView(cancelRef.current);
    else rootRef.current?.focus({ preventScroll: true });
  }, [isConfirmingExit, isExpanded]);

  // The answered options are disabled, so focus moves on to Siguiente, scrolled into the bubble.
  useEffect(() => {
    if (chosen !== null && nextRef.current) focusInView(nextRef.current);
  }, [chosen]);

  // Calls a director action with exactly `args` (never the click event), unless the step has just
  // appeared; returns whether it ran.
  const run = (action, ...args) => {
    if (performance.now() < readyAt.current) return false;
    action(...args);
    return true;
  };
  const handleAnswer = (option) => {
    if (run(director.answer, option)) controls.choose(option);
  };
  // Stable, so React does not detach and re-attach the node (and the coach's observers) every render.
  const setNodes = useCallback((node) => {
    rootRef.current = node;
    ref?.(node);
  }, [ref]);
  const handleKeyDown = (event) => {
    const isOnBubble = event.target === event.currentTarget;
    const canGoNext = hasNext && !isConfirmingExit && !place.isCompact && !event.repeat;
    if (event.key !== 'Enter' || !isOnBubble || !canGoNext) return;
    event.preventDefault();
    run(director.next);
  };

  return (
    <section
      ref={setNodes}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      data-placement={place.placement}
      data-compact={place.isCompact}
      data-nudge={controls.nudgeCount > 0 ? controls.nudgeCount % 2 : undefined}
      className="coach-bubble panel rivets"
      style={{ top: place.top, left: place.left, width: place.width, maxHeight: place.maxHeight }}
    >
      {/* One stable child: useNaturalHeight observes it in both layouts. */}
      <div className={place.isCompact ? 'coach-content coach-compact' : 'coach-content'}>
        {place.isCompact ? (
          <CompactBar director={director} titleId={titleId} textId={textId} copy={copy}
            onExpand={() => controls.setExpanded(true)} onExit={controls.askExit} />
        ) : (
          <>
            <header className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="eyebrow text-brass-light">{progressText(director)}</p>
                <h2 id={titleId} className="display text-xl leading-tight text-ivory">{lesson.title}</h2>
              </div>
              {place.isCramped && (
                <button type="button" aria-expanded="true" onClick={() => controls.setExpanded(false)}
                  className={SMALL_BUTTON}>
                  Reducir
                </button>
              )}
              <CloseButton onClick={controls.askExit} />
            </header>
            <div className="coach-progress" aria-hidden="true">
              <span style={{ width: `${stepShare * 100}%` }} />
            </div>
            {isConfirmingExit ? (
              <ExitConfirm
                textId={textId}
                cancelRef={cancelRef}
                onCancel={controls.cancelExit}
                onConfirm={controls.confirmExit}
              />
            ) : (
              <>
                <p id={textId} className="mt-3 text-base leading-snug text-ivory"><BoldText text={copy} /></p>
                {isPredicting && (
                  <PredictOptions director={director} questionId={questionId} chosen={chosen}
                    onAnswer={handleAnswer} />
                )}
                {kind === 'do' && (
                  <DoPrompt anchors={anchors} canReach={canReach} isLocked={Boolean(director.allow?.length)}
                    onSkip={() => run(controls.skipStep)} />
                )}
                {controls.nudgeCount > 0 && <p className="coach-hint mt-3 text-sm">{BLOCKED_HINT}</p>}
                {showsRecap && (
                  <aside aria-label="Recuerda" className="coach-recap mt-3">
                    <p className="eyebrow text-brass">Recuerda</p>
                    <p className="mt-0.5 text-sm text-ivory"><BoldText text={lesson.recap} /></p>
                  </aside>
                )}
                <StepFooter director={director} run={run} nextRef={nextRef} isLast={isLast}
                  canGoBack={canGoBack} hasNext={hasNext}
                  label={canSkipReview ? director.step.skipLabel ?? 'Omitir' : nextLabel(director)} />
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
