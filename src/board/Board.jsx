import { useId, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import BoardControls from './BoardControls';
import Car from './Car';
import FinishStrip from './FinishStrip';
import Scenery from './Scenery';
import TrackLayer from './TrackLayer';
import { lanePoint, parseViewBox, trackMetrics, wrapSpace } from './geometry';
import { teamColor } from './palette';
import useBoardView from './useBoardView';
import useCarMotion from './useCarMotion';

function BoardStage({ state, track, meId, palette }) {
  const titleId = useId();
  const svgRef = useRef(null);
  const boxRef = useRef(null);
  const reducedMotion = Boolean(useReducedMotion());
  const view = useBoardView({ svgRef, boxRef, track, reducedMotion });
  const bind = useCarMotion({ state, track, reducedMotion });

  const { w, h } = parseViewBox(track);
  const { unit } = trackMetrics(track);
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
      className="relative w-full overflow-hidden rounded-lg border-[3px] border-[#20272d] bg-[#f7f0dc]
        shadow-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#df4537]"
      style={{ aspectRatio: `${w} / ${h}`, minHeight: 320, maxHeight: '78vh', backgroundColor: track.land }}
    >
      <svg
        ref={svgRef}
        role="img"
        aria-labelledby={titleId}
        className="block h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
      >
        <title id={titleId}>{`Circuito ${track.name}, ${track.length} espacios por vuelta`}</title>
        <Scenery track={track} />
        <TrackLayer track={track} />
        {racing.map((player) => (
          <Car
            key={player.id}
            id={player.id}
            name={player.name}
            gear={player.gear}
            color={teamColor(player.id, palette)}
            scale={unit}
            isMe={player.id === meId}
            spaceLabel={`espacio ${wrapSpace(player.pos, track.length)}`}
            binding={bind(player.id)}
          />
        ))}
      </svg>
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
    return <p role="alert" className="rounded-md border-2 border-[#20272d] p-4">Circuito no disponible.</p>;
  }
  return <BoardStage state={state} track={track} meId={meId} palette={palette} />;
}
