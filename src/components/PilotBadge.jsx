import { teamColor } from '../board/palette.js';

/**
 * Round badge (roundel) with the car number (id + 1). The number is always ivory on gunmetal, so it
 * reads at 4.5:1 whatever the team colour; the colour shows as a thick ring and an inner band.
 */
export default function PilotBadge({ id, team = id, size = 28 }) {
  const color = teamColor(team);
  return (
    <span
      aria-hidden="true"
      style={{
        borderColor: color,
        width: size,
        height: size,
        fontSize: size * 0.46,
        boxShadow: 'inset 0 0 0 2px var(--color-gunmetal), inset 0 -' + Math.max(3, size * 0.12) + 'px 0 0 ' + color,
      }}
      className="display inline-grid shrink-0 place-items-center rounded-full border-[3px] bg-gunmetal leading-none text-ivory"
    >
      {id + 1}
    </span>
  );
}
