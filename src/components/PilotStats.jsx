import { cardLabel } from '../lib/cards.js';
import { lapOf, nextCurve, rankPlayers, spaceOf, spacesToFinish, trackOf } from '../lib/race.js';
import MiniCard from './MiniCard.jsx';
import StatTile from './StatTile.jsx';

function describeCurve(curve, player) {
  return curve ? 'en ' + (curve.pos - player.pos) + ' · límite ' + curve.limit : 'meta';
}

function describeAdrenaline(state, me) {
  // The list is frozen when the round starts moving; while planning it still holds the last round's.
  if (!state.adrenaline || state.phase === 'planning') return '—';
  return state.adrenaline.includes(me.id) ? 'Sí' : 'No';
}

/** Gauges for the viewer's own car: round, lap, rank, position, piles and shared reserves. */
export default function PilotStats({ state, me }) {
  const track = trackOf(state);
  const rank = rankPlayers(state).findIndex((player) => player.id === me.id) + 1;
  const finished = me.finish !== null;
  return (
    <dl className="grid grid-cols-3 gap-2">
      <StatTile label="Ronda">{state.round}</StatTile>
      <StatTile label="Vuelta">{lapOf(state, me)} de {state.laps}</StatTile>
      <StatTile label="Lugar">{finished ? me.finish : rank}º de {state.count}</StatTile>
      <StatTile label="Casilla">{spaceOf(me.pos, track.length)}</StatTile>
      <StatTile label="Próx. curva">{finished ? '—' : describeCurve(nextCurve(state, me), me)}</StatTile>
      <StatTile label="A la meta">{finished ? 'listo' : spacesToFinish(state, me) + ' casillas'}</StatTile>
      <StatTile label="Mazo">{me.deckCount}</StatTile>
      <StatTile label="Descarte">
        {me.discardCount}
        {me.topDiscard && <span className="ml-2 align-middle"><MiniCard card={me.topDiscard} /></span>}
        {me.topDiscard && <span className="sr-only">Carta superior: {cardLabel(me.topDiscard)}</span>}
      </StatTile>
      <StatTile label="Estrés global" tone="stress">{state.stressPool === undefined ? '—' : state.stressPool}</StatTile>
      <StatTile label="Adrenalina">{describeAdrenaline(state, me)}</StatTile>
    </dl>
  );
}
