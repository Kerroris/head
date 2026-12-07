import { useMemo } from 'react';
import { cornerMarks, parseViewBox, spacePoint, trackMetrics } from './geometry';

const INK = '#20272d';
const PAPER = '#f7f0dc';

function previewShapes(track) {
  const { width } = trackMetrics(track);
  const start = spacePoint(track, -0.5);
  const reach = width * 0.75;
  return {
    start: {
      x1: start.x - start.nx * reach,
      y1: start.y - start.ny * reach,
      x2: start.x + start.nx * reach,
      y2: start.y + start.ny * reach,
    },
    corners: cornerMarks(track),
  };
}

/** Small static layout of a track (road, start line, corner dots) for pickers. No animation. */
export default function TrackPreview({ track }) {
  const { x, y, w, h } = parseViewBox(track);
  const { unit, width } = trackMetrics(track);
  const shapes = useMemo(() => previewShapes(track), [track]);
  const road = { d: track.path, fill: 'none', strokeLinejoin: 'round' };
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} role="img" className="block h-auto w-full">
      <title>{`Trazado de ${track.name}`}</title>
      <rect x={x} y={y} width={w} height={h} fill={track.land || '#b6c889'} />
      <path {...road} stroke={INK} strokeWidth={width * 1.5} opacity="0.3" />
      <path {...road} stroke={PAPER} strokeWidth={width * 1.25} />
      <path {...road} stroke={INK} strokeWidth={width * 0.85} />
      {shapes.corners.map((mark) => (
        <circle key={mark.at} cx={mark.point.x} cy={mark.point.y} r={15 * unit} fill="#df4537"
          stroke={PAPER} strokeWidth={4 * unit} />
      ))}
      <line {...shapes.start} stroke={PAPER} strokeWidth={9 * unit} />
      <line
        {...shapes.start}
        stroke={INK}
        strokeWidth={9 * unit}
        strokeDasharray={`${9 * unit} ${9 * unit}`}
      />
    </svg>
  );
}
