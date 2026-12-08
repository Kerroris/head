import { useState } from 'react';
import Modal from '../Modal.jsx';
import PilotStats from '../PilotStats.jsx';
import Standings from '../Standings.jsx';
import TurnFeed from '../TurnFeed.jsx';
import { heatInHand } from '../../lib/race.js';

const VIEWS = [
  ['standings', 'Clasificación'],
  ['log', 'Registro'],
  ['stats', 'Mi coche'],
];

export default function RaceDetails({ state, me, mode, raceId, isHotSeat }) {
  const [view, setView] = useState(null);
  return (
    <>
      <div className="grid grid-cols-3 gap-1 lg:grid-cols-2">
        {VIEWS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-haspopup="dialog"
            onClick={() => setView(id)}
            className={'btn btn-ghost px-1 text-xs tracking-normal ' + (id === 'standings' ? 'lg:hidden' : '')}
          >
            {label}
          </button>
        ))}
      </div>
      {view && (
        <Modal title={VIEWS.find(([id]) => id === view)[1]} onClose={() => setView(null)} bottomOnMobile>
          {view === 'standings' && <Standings state={state} meId={me.id} isHotSeat={isHotSeat} />}
          {view === 'log' && <TurnFeed state={state} me={me} mode={mode} raceId={raceId} />}
          {view === 'stats' && (
            <>
              <p className="mb-2 text-sm font-bold">
                Marcha {me.gear} · Calor {me.engine}/{me.heatTotal} · {heatInHand(me)} de calor en mano
              </p>
              <PilotStats state={state} me={me} />
            </>
          )}
        </Modal>
      )}
    </>
  );
}
