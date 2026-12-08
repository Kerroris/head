import { useId, useRef } from 'react';
import BoardControls from './BoardControls';
import Car from './Car';
import { CarShapeContext } from './CarBody';
import FinishStrip from './FinishStrip';
import Scenery from './Scenery';
import TrackLayer from './TrackLayer';
import TrackTitle from './TrackTitle';
import { lanePoint, parseViewBox, trackMetrics, wrapSpace } from './geometry';
import usePrefersReducedMotion from '../hooks/usePrefersReducedMotion';
import { carShape, nightLand, teamColor } from './palette';
import useBoardView from './useBoardView';
import useCarMotion from './useCarMotion';
import useParticles from './useParticles';
import { cornerDelta } from '../lib/gameModes.js';
import { teamOf } from '../lib/team.js';

function BoardStage({ state, track, meId, palette }) {
  const titleId = useId();
  const svgRef = useRef(null);
  const boxRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const view = useBoardView({ svgRef, boxRef, track, reducedMotion });
  const fxRef = useRef(null);
  const { w, h } = parseViewBox(track);
  const { unit, carScale } = trackMetrics(track);
  const fx = useParticles({ layerRef: fxRef, unit, enabled: !reducedMotion });
  const bind = useCarMotion({ state, track, reducedMotion, fx, camera: view, palette });

  const racing = state.players.filter((player) => player.finish === null);
  const mine = racing.find((player) => player.id === meId);

  const handleLocate = () => {
    if (mine) view.focusOn(lanePoint(track, mine.pos, mine.lane));
  };

  return (
    <div
      ref={boxRef}
      tabIndex={0}
      role="group"
      aria-label={`Tablero de ${track.name}. Flechas para mover, más y menos para acercar, 0 para ver todo.`}
      className="relative min-h-[240px] w-full min-w-0 max-w-full overflow-hidden rounded-lg border-[3px]
        border-rivet bg-oil shadow-lg sm:min-h-[320px] focus-visible:outline-3
        focus-visible:outline-offset-2 focus-visible:outline-brass-light"
      style={{ aspectRatio: `${w} / ${h}`, maxHeight: '78vh', backgroundColor: nightLand(track) }}
    >
      <svg
        ref={svgRef}
        role="group"
        aria-labelledby={titleId}
        className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
      >
        <title id={titleId}>{`Circuito ${track.name}, ${track.length} casillas por vuelta`}</title>
        <Scenery track={track} />
        <TrackLayer track={track} cornerDelta={cornerDelta(state.mode)} />
        {racing.map((player) => {
          const team = teamOf(player);
          return (
            <CarShapeContext.Provider key={player.id} value={carShape(team)}>
              <Car
                id={player.id}
                name={player.name}
                gear={player.gear}
                color={teamColor(team, palette)}
                scale={carScale}
                isMe={player.id === meId}
                spaceLabel={`casilla ${wrapSpace(player.pos, track.length)}`}
                binding={bind(player.id)}
              />
            </CarShapeContext.Provider>
          );
        })}
        <g ref={fxRef} pointerEvents="none" aria-hidden="true" />
      </svg>
      <TrackTitle track={track} />
      <BoardControls
        canLocate={Boolean(mine)}
        onZoomIn={view.zoomIn}
        onZoomOut={view.zoomOut}
        onLocate={handleLocate}
        onReset={view.reset}
      />
      <FinishStrip players={state.players} palette={palette} />
    </div>
  );
}

/**
 * Race board with zoom, pan, "Localizar mi coche" and step-by-step car animation.
 * `state` is a publicState, `tracks` is Motor.tracks, `meId` the viewer's seat (or null) and
 * `palette` the team colours (TEAM_COLORS).
 */
export default function Board({ state, tracks, meId, palette }) {
  const track = tracks[state.track];
  if (!track) {
    return (
      <p role="alert" className="rounded-md border-2 border-rivet bg-carbon p-4 text-ivory">
        Circuito no disponible.
      </p>
    );
  }
  return <BoardStage state={state} track={track} meId={meId} palette={palette} />;
}
