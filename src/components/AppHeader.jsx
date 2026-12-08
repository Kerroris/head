import { BookOpen, History, LogOut, ScrollText } from 'lucide-react';
import { EMBLEM_URL, useArt } from '../lib/art.js';

const BUTTON = 'btn text-sm';

/**
 * Poster-style top bar. `onOpen` receives 'rules' | 'history' | 'credits'; the history and exit
 * buttons only appear while a race is open.
 */
export default function AppHeader({ roomCode, canShowHistory, exitLabel, onOpen, onExit }) {
  const hasEmblem = useArt(EMBLEM_URL);
  return (
    <header className="border-b-4 border-ink bg-paper">
      <div className="h-2 bg-racing" />
      <div
        className={
          'mx-auto flex max-w-[1600px] flex-wrap items-center justify-between '
          + 'gap-x-4 gap-y-2 px-4 py-2'
        }
      >
        <div className="flex items-center gap-3">
          {hasEmblem ? (
            <img src={EMBLEM_URL} alt="" aria-hidden="true" className="h-12 w-12 object-contain" />
          ) : (
            <span
              aria-hidden="true"
              className={
                'display grid h-11 w-11 place-items-center rounded-full border-2 border-ink '
                + 'bg-racing text-lg text-white'
              }
            >
              MR
            </span>
          )}
          <div className="leading-none">
            <p className="display text-2xl">Motor Rojo</p>
            <p className="eyebrow mt-1 text-ink-soft">
              {roomCode ? 'Sala ' + roomCode : 'Grand Prix de cartas'}
            </p>
          </div>
        </div>
        <nav aria-label="Ayuda y opciones" className="flex flex-wrap gap-2">
          <button type="button" className={BUTTON} onClick={() => onOpen('rules')}>
            <BookOpen aria-hidden="true" className="h-4 w-4" />Reglas
          </button>
          {canShowHistory && (
            <button type="button" className={BUTTON} onClick={() => onOpen('history')}>
              <History aria-hidden="true" className="h-4 w-4" />Historial
            </button>
          )}
          <button type="button" className={BUTTON} onClick={() => onOpen('credits')}>
            <ScrollText aria-hidden="true" className="h-4 w-4" />Créditos
          </button>
          {exitLabel && (
            <button type="button" className={BUTTON} onClick={onExit}>
              <LogOut aria-hidden="true" className="h-4 w-4" />{exitLabel}
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
