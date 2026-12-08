import { useEffect, useRef, useState } from 'react';
import { PHASE_NAMES, resolutionLabel } from '../../lib/race.js';

export const RECONNECTING = 'Conexión interrumpida. Reintentando…';

export default function RaceAnnouncer({ race, curtain = false }) {
  const { state, meId } = race;
  const announced = useRef(state.results.length);
  const [arrivals, setArrivals] = useState([]);

  useEffect(() => {
    const start = announced.current;
    announced.current = state.results.length;
    if (state.results.length > start) setArrivals(state.results.slice(start));
  }, [state.results]);

  const me = state.players[meId];
  const resolution = resolutionLabel(state, meId);
  const turn = resolution ? '. ' + resolution : '';
  const danger = me.engine <= 1 && state.phase !== 'finished' ? '. Motor con ' + me.engine + ' de calor' : '';

  return (
    <div aria-live="polite" className="sr-only">
      {!curtain && <p>{PHASE_NAMES[state.phase]}, ronda {state.round}{turn}{danger}</p>}
      {!curtain && race.tutorialAnnouncement && <p>{race.tutorialAnnouncement.replaceAll('**', '')}</p>}
      {arrivals.map((id) => <p key={id}>{state.players[id].name} cruzó la meta.</p>)}
      {race.isReconnecting && <p>{RECONNECTING}</p>}
      {race.error && <p>{race.error}</p>}
      {race.exitNotice && <p>{race.exitNotice}</p>}
      {race.expiryNotice && <p key={race.expiryKey}>{race.expiryNotice}</p>}
    </div>
  );
}
