import { memo, useMemo } from 'react';
import { cornerMarks, offsetPoint, trackMetrics } from './geometry';
import { gridSlots, spaceLabels, spaceTicks, startLine } from './trackShapes';
import { ASPHALT, ASPHALT_SHEEN, BRASS, IVORY, OIL, ROSSO } from './palette';

const DISPLAY_FONT = { fontFamily: 'var(--font-display)' };

function Road({ track, unit, width }) {
  const hasImage = Boolean(track.image);
  const road = { d: track.path, fill: 'none', strokeLinejoin: 'round' };
  return (
    <>
      <path {...road} stroke={OIL} strokeWidth={width * 1.5} opacity="0.4" />
      <path {...road} stroke={ROSSO} strokeWidth={width * 1.26} opacity={hasImage ? 0.8 : 1} />
      <path
        {...road}
        stroke={IVORY}
        strokeWidth={width * 1.26}
        strokeDasharray={`${12 * unit} ${12 * unit}`}
        opacity={hasImage ? 0.8 : 1}
      />
      <path {...road} stroke={ASPHALT} strokeWidth={width} opacity={hasImage ? 0.7 : 1} />
      <path {...road} stroke={ASPHALT_SHEEN} strokeWidth={width * 0.45} opacity="0.35" />
      <path
        {...road}
        stroke={IVORY}
        strokeWidth={1.6 * unit}
        strokeDasharray={`${6 * unit} ${9 * unit}`}
        opacity="0.4"
      />
    </>
  );
}

function CornerBadge({ mark, unit, width, light, 'data-tutorial': tutorialAnchor }) {
  // On community boards the map already prints road, kerbs and numbers: only a small limit badge is added.
  const badge = offsetPoint(mark.point, -width * (light ? 0.95 : 1.05));
  const near = offsetPoint(mark.point, -width * 0.5);
  const edge = offsetPoint(mark.point, width * 0.5);
  const radius = (light ? 14 : 21) * unit;
  return (
    <g data-tutorial={tutorialAnchor}>
      {!light && <line x1={near.x} y1={near.y} x2={edge.x} y2={edge.y} stroke={BRASS} strokeWidth={5 * unit} />}
      <circle cx={badge.x} cy={badge.y} r={radius} fill={ROSSO} stroke={BRASS} strokeWidth={4.5 * unit} />
      <text
        x={badge.x}
        y={badge.y + (light ? 5.2 : 7.5) * unit}
        textAnchor="middle"
        style={DISPLAY_FONT}
        fontSize={(light ? 15 : 22) * unit}
        fontWeight="800"
        fill={IVORY}
      >
        {mark.limit}
        <title>{`Curva en la casilla ${mark.at}: límite de velocidad ${mark.limit}`}</title>
      </text>
    </g>
  );
}

function StartLine({ line, unit }) {
  return (
    <g>
      {line.cells.map((cell) => (
        <rect
          key={cell.key}
          x={-line.cell / 2}
          y={-line.cell / 2}
          width={line.cell}
          height={line.cell}
          fill={cell.isDark ? OIL : IVORY}
          transform={`translate(${cell.x} ${cell.y}) rotate(${line.angle})`}
        />
      ))}
      <text
        x={line.label.x}
        y={line.label.y}
        textAnchor="middle"
        style={DISPLAY_FONT}
        fontSize={15 * unit}
        fontWeight="800"
        letterSpacing={2 * unit}
        fill={IVORY}
        stroke={OIL}
        strokeWidth={4 * unit}
        paintOrder="stroke"
      >
        SALIDA / META
      </text>
    </g>
  );
}

/**
 * Asphalt, kerbs, numbered spaces, grid, start line and corner speed badges of one track.
 * `cornerDelta` is the game mode's change to the corner limits.
 */
function TrackLayer({ track, cornerDelta = 0, tutorial }) {
  const { unit, width } = trackMetrics(track);
  const hasImage = Boolean(track.image);
  const shapes = useMemo(
    () => ({
      ticks: spaceTicks(track),
      labels: spaceLabels(track),
      slots: gridSlots(track),
      line: startLine(track),
      corners: cornerMarks(track, cornerDelta),
    }),
    [track, cornerDelta],
  );
  return (
    <g role="group" aria-label="Pista, curvas y línea de meta">
      {!hasImage && <Road track={track} unit={unit} width={width} />}
      {!hasImage && <path d={shapes.ticks} stroke={IVORY} strokeWidth={unit} opacity="0.3" fill="none" />}
      {!hasImage && shapes.slots.map((slot) => (
        <rect
          key={slot.key}
          x={-17 * unit}
          y={-9.5 * unit}
          width={34 * unit}
          height={19 * unit}
          rx={2 * unit}
          fill="none"
          stroke={IVORY}
          strokeWidth={1.8 * unit}
          opacity="0.75"
          transform={`translate(${slot.x} ${slot.y}) rotate(${slot.angle})`}
        />
      ))}
      {!hasImage && <StartLine line={shapes.line} unit={unit} />}
      {!hasImage && shapes.labels.map((label) => (
        <text
          key={label.index}
          x={label.x}
          y={label.y + 4.5 * unit}
          textAnchor="middle"
          fontSize={13 * unit}
          fontWeight="800"
          fill={IVORY}
          stroke={OIL}
          strokeWidth={4 * unit}
          paintOrder="stroke"
        >
          {label.index}
        </text>
      ))}
      {shapes.corners.map((mark) => (
        <CornerBadge key={mark.at} mark={mark} unit={unit} width={width} light={hasImage}
          data-tutorial={tutorial ? `corner-${mark.at}` : undefined} />
      ))}
    </g>
  );
}

export default memo(TrackLayer);
