import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { loadTutorialProgress } from '../lib/storage.js';
import LESSONS from './lessons.js';
import { createTutorialPersistence, restoreSession } from './persistence.js';
import {
  answerSession, backSession, finishPracticeSession, GuideError, lessonOf, nextSession, openSession,
  playSession, practiceHint, restartSession, skipSession, stepOf,
} from './session.js';

const TutorialContext = createContext(null);

export function TutorialProvider({ director, children }) {
  return createElement(TutorialContext.Provider, { value: director }, children);
}

export function useTutorialDirector() {
  return useContext(TutorialContext);
}

const RETRY = {
  id: 'recupera-ejercicio', kind: 'watch', next: 'button', nextLabel: 'Reintentar', allow: [],
  say: 'Este turno ya pasó el punto del ejercicio. Pulsa «Reintentar» para volver a ese momento.',
};

function stepText(step, session) {
  if (session.prediction && session.prediction.option !== session.prediction.answer) {
    const { answer, explain } = session.prediction;
    const correction = `La respuesta es **${answer}** porque ${explain}.`;
    return step.kind === 'do' && step.say ? `${correction} ${step.say}` : correction;
  }
  if (step.await?.type === 'finish') return practiceHint(session.frame);
  return typeof step.say === 'function' ? step.say(session.frame.ctx) : step.say ?? '';
}

/** A step's allowed anchors: [] keeps the coach overlay open but the race disables every control. */
export const allowOf = (step) => step.allow ?? null;

export function useTutorialController() {
  const [session, setSession] = useState(() => restoreSession(loadTutorialProgress()));
  const current = useRef(session);
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const [persist] = useState(createTutorialPersistence);

  const change = useCallback((transition) => {
    try {
      const previous = current.current;
      const next = transition(previous);
      setError('');
      if (next === previous) return false;
      current.current = next;
      persist(next, previous);
      setSession(next);
      if (next.completed) setActive(false);
      return true;
    } catch (failure) {
      if (failure instanceof GuideError) setError(failure.message);
      else console.error(failure);
      return false;
    }
  }, [persist]);

  useEffect(() => {
    if (!active) return undefined;
    const save = () => persist(current.current);
    const onVisibilityChange = () => { if (document.hidden) save(); };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', save);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', save);
    };
  }, [active, persist]);

  const start = useCallback((id) => {
    if (id !== undefined) {
      if (!LESSONS.some((lesson) => lesson.id === id || lesson.number === id)) return false;
      change((previous) => openSession(id, previous));
    } else if (current.current.completed) {
      change((previous) => openSession('carrera', previous));
    }
    setError('');
    setActive(true);
    return true;
  }, [change]);
  const next = useCallback(() => change(nextSession), [change]);
  const back = useCallback(() => change(backSession), [change]);
  const skipLesson = useCallback(() => change(skipSession), [change]);
  const restartLesson = useCallback(() => change(restartSession), [change]);
  const finishPractice = useCallback(() => change(finishPracticeSession), [change]);
  const answer = useCallback((option) => change((previous) => answerSession(previous, option)), [change]);
  const dispatch = useCallback((event) => change((previous) => playSession(previous, event)), [change]);
  const dismissError = useCallback(() => setError(''), []);
  const exit = useCallback(() => {
    persist(current.current);
    setError('');
    setActive(false);
  }, [persist]);

  const lesson = lessonOf(session);
  const sourceStep = session.recovery ? RETRY : stepOf(session);
  const step = useMemo(() => {
    if (sourceStep.id !== 'resumen') return sourceStep;
    return { ...sourceStep, summary: session.frame.ctx.summary };
  }, [sourceStep, session.frame.ctx.summary]);
  const allow = allowOf(step);
  const tutorial = {
    active, lesson, step, stepIndex: session.stepIndex, stepCount: lesson.steps.length,
    lessonIndex: lesson.number, lessonCount: LESSONS.length,
    text: stepText(step, session), target: step.target, kind: step.kind, allow,
    question: step.question, options: step.options, hidePreview: step.hidePreview,
    next, back, skipLesson, restartLesson, finishPractice, exit, answer, openLesson: start, progress: session.progress,
  };
  return { tutorial, session, start, dispatch, error, dismissError };
}
