import { memo } from 'react';
import CarBody from './CarBody';

const INK = '#171d20';
const PAPER = '#f7f0dc';

/**
 * One car on the board. `binding` is `bind(id)` from useCarMotion: it moves the outer group and
 * rotates the body, so the viewer ring and the gear badge always stay upright.
 */
function Car({ id, name, gear, color, scale, isMe, spaceLabel, binding }) {
  return (
    <g ref={binding.groupRef} role="img" aria-label={`${name}, marcha ${gear}, ${spaceLabel}`}>
      <g transform={`scale(${scale})`}>
        {isMe && (
          <>
            <circle r="28" fill="none" stroke={INK} strokeWidth="5" opacity="0.55" />
            <circle r="28" fill="none" stroke={PAPER} strokeWidth="2.6" strokeDasharray="6 4" />
          </>
        )}
        <g ref={binding.bodyRef}>
          <CarBody color={color} number={id + 1} />
        </g>
        <circle cx="0" cy="-21" r="6.6" fill={INK} stroke={PAPER} strokeWidth="1.4" />
        <text x="0" y="-18.4" textAnchor="middle" fontSize="8" fontWeight="800" fill={PAPER}>
          {gear}
        </text>
      </g>
    </g>
  );
}

export default memo(Car);
