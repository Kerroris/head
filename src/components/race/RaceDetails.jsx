import { useEffect, useId, useRef, useState } from 'react';
import Modal from '../Modal.jsx';
import PilotStats from '../PilotStats.jsx';
import Standings from '../Standings.jsx';
import TurnFeed from '../TurnFeed.jsx';
import { nextCurve, spaceOf, spacesToFinish, trackOf } from '../../lib/race.js';
import { loadCarDetails, saveCarDetails } from '../../lib/storage.js';
import { permits } from '../../tutorial/controls.js';

const VIEWS = [
  ['standings', 'Clasificación'],
  ['log', 'Registro'],
];

export default function RaceDetails({ state, me, mode, raceId, isHotSeat, allowed, tutorial }) {
  const [view, setView] = useState(null);
  const [open, setOpen] = useState(loadCarDetails);
  const desktopId = useId();
  const phoneId = useId();
  const phoneButton = useRef(null);
  const phonePanel = useRef(null);
  const curve = me.finish === null ? nextCurve(state, me) : null;
  const curveSummary = curve ? (curve.pos - me.pos) + ' (límite ' + curve.limit + ')' : '—';
  const summary = 'Casilla ' + spaceOf(me.pos, trackOf(state).length)
    + ' · Próx. curva ' + curveSummary
    + (me.finish === null ? ' · Meta en ' + spacesToFinish(state, me) : ' · En meta');

  useEffect(() => {
    if (!open.phone || view) return undefined;
    const closePhone = () => {
      const next = { ...open, phone: false };
      setOpen(next);
      saveCarDetails(next);
    };
    // A dialog on top (rules, exit) owns Escape and taps; the panel stays as it is.
    const isDialogOpen = () => Boolean(document.querySelector('dialog[open]'));
    const onPointerDown = (event) => {
      if (isDialogOpen() || !phoneButton.current?.getClientRects().length) return;
      if (!phoneButton.current.contains(event.target) && !phonePanel.current?.contains(event.target)) {
        closePhone();
      }
    };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || isDialogOpen() || !phoneButton.current?.getClientRects().length) return;
      event.preventDefault();
      closePhone();
      if (phonePanel.current?.contains(document.activeElement)) phoneButton.current.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, view]);

  const toggle = (layout) => {
    const next = { ...open, [layout]: !open[layout] };
    setOpen(next);
    saveCarDetails(next);
  };

  return (
    <>
      <section className="race-car-details hidden shrink-0 rounded-md border border-rivet bg-carbon lg:block">
        <button
          type="button"
          disabled={Boolean(allowed)}
          aria-expanded={Boolean(open.desktop)}
          aria-controls={desktopId}
          onClick={() => toggle('desktop')}
          className="w-full px-2 py-1 text-left"
        >
          <span className="flex items-center justify-between text-sm font-bold">
            Mi coche <span aria-hidden="true">{open.desktop ? '▴' : '▾'}</span>
          </span>
          <span className="block whitespace-nowrap text-xs text-brass-light">{summary}</span>
        </button>
        <div id={desktopId} hidden={!open.desktop} className="p-2 pt-0">
          {open.desktop && <PilotStats state={state} me={me} />}
        </div>
      </section>
      <div className="race-details-tabs relative grid shrink-0 grid-cols-3 gap-1 lg:grid-cols-1">
        {VIEWS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-tutorial={tutorial && id === 'standings' ? id : undefined}
            disabled={!permits(allowed, id)}
            aria-haspopup="dialog"
            onClick={() => setView(id)}
            className={'race-tab btn btn-ghost px-1 text-xs tracking-normal ' + (id === 'standings' ? 'lg:hidden' : '')}
          >
            {label}
          </button>
        ))}
        <button
          ref={phoneButton}
          type="button"
          disabled={Boolean(allowed)}
          aria-expanded={Boolean(open.phone && !view)}
          aria-controls={phoneId}
          onClick={() => toggle('phone')}
          className="race-tab btn btn-ghost px-1 text-xs tracking-normal lg:hidden"
        >
          Mi coche
        </button>
        <div
          ref={phonePanel}
          id={phoneId}
          hidden={!open.phone || Boolean(view)}
          className="race-car-dropdown rounded-md border border-rivet bg-carbon p-2 shadow-lg lg:hidden"
          tabIndex={0}
          role="region"
          aria-label="Mi coche"
        >
          {open.phone && !view && <PilotStats state={state} me={me} />}
        </div>
      </div>
      {view && (
        <Modal title={VIEWS.find(([id]) => id === view)[1]} onClose={() => setView(null)} bottomOnMobile>
          {view === 'standings' && <Standings state={state} meId={me.id} isHotSeat={isHotSeat} />}
          {view === 'log' && <TurnFeed state={state} me={me} mode={mode} raceId={raceId} />}
        </Modal>
      )}
    </>
  );
}
