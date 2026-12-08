import CarBody from './CarBody';
import { carShape, teamColor } from './palette';
import { teamOf } from '../lib/team.js';

// Position chip: ivory on gunmetal (12:1 whatever the team colour), with a bar of the team colour.
const PLACE = 'tabular grid h-6 min-w-9 place-items-center rounded bg-gunmetal pl-2 pr-1 text-xs font-extrabold '
  + 'text-ivory';
const CHEQUER_STYLE = {
  backgroundImage: 'repeating-conic-gradient(var(--color-ivory) 0 25%, var(--color-oil) 0 50%)',
  backgroundSize: '8px 8px',
};

/** "Llegada" strip: cars that crossed the finish, with their place. Renders nothing before that. */
export default function FinishStrip({ players, palette }) {
  const finished = players
    .filter((player) => player.finish !== null)
    .sort((a, b) => a.finish - b.finish);
  if (finished.length === 0) return null;
  return (
    <section
      aria-label="Llegada"
      className="absolute bottom-2 left-2 max-h-[45%] max-w-[55%] overflow-y-auto rounded-md border-2
        border-brass bg-oil/90 px-2 py-1.5 text-ivory shadow-md"
    >
      <div aria-hidden="true" className="mb-1 h-2 rounded-sm" style={CHEQUER_STYLE} />
      <h3 className="display text-[11px] tracking-[0.2em] text-brass-light">Llegada</h3>
      <ol aria-live="polite" className="mt-1 space-y-1">
        {finished.map((player) => {
          const team = teamOf(player);
          const color = teamColor(team, palette);
          return (
            <li key={player.id} className="flex items-center gap-2 text-sm">
              <span
                className={PLACE}
                style={{ boxShadow: 'inset 4px 0 0 ' + color }}
              >
                {player.finish}.º
              </span>
              <svg viewBox="-36 -14 64 28" className="h-4 w-9 shrink-0" aria-hidden="true">
                <CarBody color={color} number={player.id + 1} shape={carShape(team)} />
              </svg>
              <span className="truncate font-semibold">{player.name}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
