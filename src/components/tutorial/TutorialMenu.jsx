import { useId } from 'react';
import { Check } from 'lucide-react';
import BoldText from './BoldText.jsx';
import { countDone, isLessonDone, resumeLessonId } from './coachLayout.js';

const ROW = 'grid min-h-11 w-full grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-3 rounded-md border '
  + 'border-rivet bg-gunmetal px-3 py-2 text-left hover:border-brass';

function LessonMark({ isDone, isNext }) {
  if (isDone) {
    return (
      <span className="flex items-center gap-1 text-sm font-bold text-signal">
        <Check aria-hidden="true" className="h-4 w-4" />Hecha
      </span>
    );
  }
  return isNext ? <span className="eyebrow text-brass-light">Sigue</span> : <span />;
}

function summaryOf({ lessonCount, doneCount, isComplete }) {
  if (isComplete) return 'Completaste todas las lecciones. Repite la que quieras.';
  if (doneCount > 0) return `Llevas ${doneCount} de ${lessonCount} lecciones.`;
  return `${lessonCount} lecciones cortas: cada una te pide una jugada y te explica qué pasó.`;
}

/**
 * The tutorial's lesson list with done marks, "Continuar donde me quedé" and "Empezar desde el
 * principio". `lessons` is [{ id, title, recap }] in order (src/tutorial/lessons.js), `progress` the
 * director's `{ [lessonId]: 'done' }`, and `onOpenLesson(id)` starts a lesson.
 */
export default function TutorialMenu({ lessons, progress = {}, onOpenLesson }) {
  const headingId = useId();
  const doneCount = countDone(lessons, progress);
  const resumeId = resumeLessonId(lessons, progress);
  const isStarted = doneCount > 0;
  const isComplete = lessons.length > 0 && resumeId === null;
  const canResume = isStarted && !isComplete;

  return (
    <section aria-labelledby={headingId} className="panel rivets p-5 sm:p-6">
      <p className="eyebrow text-brass-light">Tutorial</p>
      <h2 id={headingId} className="display text-3xl text-ivory">Lecciones</h2>
      {lessons.length === 0 ? (
        <p className="mt-2 text-sm text-steel">No hay lecciones disponibles por ahora.</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-steel">
            {summaryOf({ lessonCount: lessons.length, doneCount, isComplete })}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {canResume && (
              <button type="button" onClick={() => onOpenLesson()} className="btn btn-primary">
                Continuar donde me quedé
              </button>
            )}
            <button type="button" onClick={() => onOpenLesson(lessons[0].id)}
              className={canResume ? 'btn btn-ghost' : 'btn btn-primary'}>
              {isStarted ? 'Empezar desde el principio' : 'Empezar el tutorial'}
            </button>
          </div>
          <ol className="mt-5 grid gap-2">
            {lessons.map((lesson, index) => {
              const isDone = isLessonDone(progress, lesson.id);
              return (
                <li key={lesson.id}>
                  <button type="button" onClick={() => onOpenLesson(lesson.id)} className={ROW}>
                    <span className="display text-lg text-steel" aria-hidden="true">{index + 1}</span>
                    <span className="min-w-0">
                      <span className="block font-bold text-ivory">{lesson.title}</span>
                      {isDone && lesson.recap && (
                        <span className="block text-xs text-steel"><BoldText text={lesson.recap} /></span>
                      )}
                    </span>
                    <LessonMark isDone={isDone} isNext={canResume && lesson.id === resumeId} />
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
