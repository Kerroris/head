import { memo } from 'react';
import CarBody from './CarBody';
import { BRASS, IVORY, OIL, carShape } from './palette';

/**
 * One car on the board. `binding` is `bind(id)` from useCarMotion: it moves the outer group, rotates
 * the body and its shadow, so the viewer ring and the gear badge always stay upright. The shadow is
 * a separate node because it keeps a fixed offset (light from the top left) while the car turns.
 */
function Car({ id, name, gear, color, shape = carShape(id), scale, isMe, spaceLabel, binding, 'data-tutorial': tutorialAnchor }) {
  return (
    <g ref={binding.groupRef} data-tutorial={tutorialAnchor} role="img" aria-label={`${name}, marcha ${gear}, ${spaceLabel}`}>
      <g transform={`scale(${scale})`}>
        <g ref={binding.shadowRef} opacity="0.4">
          <rect x="-24" y="-12" width="48" height="24" rx="9" fill={OIL} />
        </g>
        {isMe && (
          <>
            <circle r="28" fill="none" stroke={OIL} strokeWidth="5" opacity="0.6" />
            <circle r="28" fill="none" stroke={BRASS} strokeWidth="2.6" strokeDasharray="6 4" />
          </>
        )}
        <g ref={binding.bodyRef}>
          <CarBody color={color} number={id + 1} shape={shape} beams />
        </g>
        <circle cx="0" cy="-21" r="6.6" fill={OIL} stroke={IVORY} strokeWidth="1.4" />
        <text x="0" y="-18.4" textAnchor="middle" fontSize="8" fontWeight="800" fill={IVORY}>
          {gear}
        </text>
      </g>
    </g>
  );
}

export default memo(Car);
