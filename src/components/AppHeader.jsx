import { BookOpen, History, LogOut, ScrollText } from 'lucide-react';
import { EMBLEM_URL, useArt } from '../lib/art.js';
import SoundButton from './SoundButton.jsx';

const BUTTON = 'btn btn-ghost px-2.5 text-sm sm:px-3';
// Phones show the icons only; the name stays for screen readers.
const LABEL = 'sr-only sm:not-sr-only';

/**
 * Dark top bar with a racing-red pinstripe. `onOpen` receives 'rules' | 'history' | 'credits'; the
 * history and exit buttons only appear while a race is open.
 */
export default function AppHeader({ compact, raceStatusRef, roomCode, canShowHistory, sound, exitLabel, onOpen, onExit }) {
  const hasEmblem = useArt(EMBLEM_URL);
  const button = BUTTON + (compact ? ' max-[380px]:min-w-9 max-[380px]:px-2' : '');
  return (
    <header data-app-header className={(compact ? 'race-app-header ' : '') + 'border-b border-rivet bg-carbon/95 shadow-[0_6px_18px_rgb(0_0_0/0.4)]'}>
      <div aria-hidden="true" className="app-header-pinstripe h-1 bg-gradient-to-r from-rosso-deep via-rosso-bright to-rosso-deep" />
      <div
        className={
          'app-header-row mx-auto flex max-w-[1600px] items-center justify-between '
          + (compact ? ' flex-nowrap gap-1 px-2 py-0.5 lg:px-4 lg:py-2' : ' flex-wrap gap-x-4 gap-y-2 px-4 py-2')
        }
      >
        <div className={'app-header-brand ' + (compact ? 'flex items-center gap-1.5 lg:gap-3' : 'flex items-center gap-3')}>
          {hasEmblem ? (
            <img src={EMBLEM_URL} alt="" aria-hidden="true" className={compact ? 'h-8 w-8 object-contain max-[360px]:hidden lg:h-12 lg:w-12' : 'h-12 w-12 object-contain'} />
          ) : (
            <span
              aria-hidden="true"
              className={
                'display grid h-11 w-11 place-items-center rounded-full border-2 border-brass-light '
                + 'bg-rosso text-lg text-ivory ' + (compact ? 'max-lg:h-8 max-lg:w-8 max-[360px]:hidden' : '')
              }
            >
              KE
            </span>
          )}
          <div className="leading-none">
            <p className={compact ? 'display text-sm text-ivory lg:text-2xl' : 'display text-2xl text-ivory'}>Kill Engine</p>
            <p className={'eyebrow mt-1 text-brass-light ' + (compact && !roomCode ? 'hidden lg:block' : '')}>
              {roomCode ? 'Sala ' + roomCode : 'Resistencia 1966'}
            </p>
          </div>
        </div>
        {compact && <div ref={raceStatusRef} className="app-header-race-status" />}
        <nav aria-label="Ayuda y opciones" className={compact ? 'flex shrink-0 gap-1 lg:gap-2' : 'flex flex-wrap gap-1.5 sm:gap-2'}>
          <SoundButton sound={sound} className={button} labelClassName={compact ? 'sr-only lg:not-sr-only' : LABEL} />
          <button type="button" className={button} aria-label="Reglas" onClick={() => onOpen('rules')}>
            <BookOpen aria-hidden="true" className="h-4 w-4" /><span className={compact ? 'sr-only lg:not-sr-only' : LABEL}>Reglas</span>
          </button>
          {canShowHistory && (
            <button type="button" className={button} aria-label="Historial" onClick={() => onOpen('history')}>
              <History aria-hidden="true" className="h-4 w-4" /><span className={compact ? 'sr-only lg:not-sr-only' : LABEL}>Historial</span>
            </button>
          )}
          <button type="button" className={button} aria-label="Créditos" onClick={() => onOpen('credits')}>
            <ScrollText aria-hidden="true" className="h-4 w-4" /><span className={compact ? 'sr-only lg:not-sr-only' : LABEL}>Créditos</span>
          </button>
          {exitLabel && (
            <button type="button" className={button} aria-label={exitLabel} onClick={onExit} data-coach-pass>
              <LogOut aria-hidden="true" className="h-4 w-4" /><span className={compact ? 'sr-only lg:not-sr-only' : LABEL}>{exitLabel}</span>
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
