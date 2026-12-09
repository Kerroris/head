import { useCallback, useEffect, useMemo } from 'react';
import Motor from '../lib/motor.js';
import { useTutorialController } from '../tutorial/useTutorial.js';
import { allowedSet } from '../tutorial/controls.js';
import { canAdvanceAI } from '../tutorial/session.js';
import { DRIVER } from '../tutorial/scenarios.js';

const AI_PAUSE_MS = 420;

/** Tutorial entry point. Mount its race with the same RaceScreen used by local play. */
export default function useTutorialGame() {
  const { tutorial, session, start, dispatch, error, dismissError } = useTutorialController();
  const { active, allow, exit } = tutorial;
  const { game, draft } = session.frame;
  const submitPlan = useCallback((value) => dispatch({ type: 'confirm', value }), [dispatch]);
  const submitAction = useCallback((value) => dispatch({ type: 'action', value }), [dispatch]);
  const onGear = useCallback((value) => dispatch({ type: 'gear', value }), [dispatch]);
  const onCard = useCallback((value) => dispatch({ type: 'card', value }), [dispatch]);
  const onLocate = useCallback(() => dispatch({ type: 'locate' }), [dispatch]);
  const allowed = useMemo(() => allowedSet(allow), [allow]);
  const state = useMemo(() => active ? Motor.publicState(game, DRIVER) : null, [active, game]);

  useEffect(() => {
    if (!active || !canAdvanceAI(session)) return undefined;
    const timer = window.setTimeout(() => dispatch({ type: 'ai' }), AI_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [active, session, dispatch]);

  const race = state && {
    state, meId: DRIVER, raceId: 'tutorial-' + session.runId,
    busy: false, deadline: null, isHotSeat: false, isReconnecting: false, roomCode: '',
    error, dismissError, submitPlan, submitAction, exit,
    allowed, tutorialInput: { draft, onGear, onCard }, hidePreview: tutorial.hidePreview,
    onTutorialLocate: tutorial.step.await?.type === 'locate' ? onLocate : undefined,
  };
  return { tutorial, race, start };
}
