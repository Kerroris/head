import { saveTutorialProgress } from '../lib/storage.js';
import LESSONS from './lessons.js';
import { DRIVER } from './scenarios.js';
import { lessonOf, openSession } from './session.js';

const VERSION = 3;
const LEGACY_LESSONS = new Set(['marcha-y-cartas', 'adrenalina']);
const RETARGETED_LESSONS = new Set(['curvas', 'rebufo', 'trompo', 'saltos']);

function snapshot(session) {
  const games = new Map();
  const frames = new Map();
  const encodeFrame = (frame) => {
    if (!games.has(frame.game)) games.set(frame.game, games.size);
    return { game: games.get(frame.game), draft: frame.draft, ctx: frame.ctx };
  };
  const indexFrame = (frame) => {
    if (!frames.has(frame)) frames.set(frame, frames.size);
    return frames.get(frame);
  };
  const frame = indexFrame(session.frame);
  const entries = session.entries.map((entry) => entry && { ...entry, frame: indexFrame(entry.frame) });
  const encodedFrames = [...frames.keys()].map(encodeFrame);
  return {
    version: VERSION, lesson: lessonOf(session).id, stepIndex: session.stepIndex,
    frame, entries, frames: encodedFrames, games: [...games.keys()],
    progress: session.progress, runId: session.runId, prediction: session.prediction,
    recovery: session.recovery, completed: session.completed,
  };
}

function validFrame(frame) {
  return frame?.game?.players?.[DRIVER]?.human && Array.isArray(frame.draft?.cards) && frame.ctx?.summary;
}

export function restoreSession(saved) {
  if (![1, 2, VERSION].includes(saved?.version) || !Number.isInteger(saved.runId) || !saved.progress) return openSession();
  const legacy = saved.version === 1;
  const id = legacy ? (saved.lessonIndex === 11 ? 'carrera' : LESSONS[saved.lessonIndex]?.id) : saved.lesson;
  const lesson = LESSONS.find((item) => item.id === id);
  const fallback = openSession(lesson?.id, { progress: saved.progress, runId: saved.runId });
  if (!lesson?.steps[saved.stepIndex] || !Array.isArray(saved.entries)
    || (saved.version < VERSION && RETARGETED_LESSONS.has(id))
    || (legacy && (LEGACY_LESSONS.has(id) || (lesson.practice && saved.stepIndex < 3)))) return fallback;

  const decodeFrame = (frame) => frame && { ...frame, game: saved.games[frame.game] };
  if (!legacy && (!Array.isArray(saved.games) || !Array.isArray(saved.frames))) return fallback;
  const frames = legacy ? null : saved.frames.map(decodeFrame);
  const frame = legacy ? saved.frame : frames[saved.frame];
  const entries = legacy ? saved.entries : saved.entries.map((entry) => entry && { ...entry, frame: frames[entry.frame] });
  if (!validFrame(frame) || !entries[saved.stepIndex] || entries.some((entry) => entry && !validFrame(entry.frame))) return fallback;

  if (legacy && frame.game.phase === 'discard') frame.draft = { gear: frame.game.players[DRIVER].gear, cards: [] };
  const progress = lesson.practice && frame.game.phase === 'finished' && lesson.steps[saved.stepIndex].id === 'resumen'
    ? { ...saved.progress, [id]: 'done' } : saved.progress;
  return {
    lessonIndex: lesson.number, stepIndex: saved.stepIndex, frame, entries,
    progress, runId: saved.runId, prediction: saved.prediction,
    recovery: saved.recovery, completed: saved.completed,
  };
}

export function createTutorialPersistence() {
  let lastSaved;
  return (next, previous) => {
    if (next === lastSaved || next === previous) return;
    if (previous && next.runId === previous.runId && next.stepIndex === previous.stepIndex
      && next.completed === previous.completed && next.recovery === previous.recovery
      && next.frame.game.round === previous.frame.game.round
      && (next.frame.game.phase !== 'finished' || previous.frame.game.phase === 'finished')) return;
    saveTutorialProgress(snapshot(next));
    lastSaved = next;
  };
}
