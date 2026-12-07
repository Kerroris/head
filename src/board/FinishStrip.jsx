import CarBody from './CarBody';
import { readableInk, teamColor } from './palette';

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
        border-[#20272d] bg-[#f7f0dc]/95 px-2 py-1.5 text-[#20272d] shadow-md"
    >
      <h3 className="font-serif text-[11px] font-extrabold tracking-[0.2em]">LLEGADA</h3>
      <ol aria-live="polite" className="mt-1 space-y-1">
        {finished.map((player) => {
          const color = teamColor(player.id, palette);
          return (
            <li key={player.id} className="flex items-center gap-2 text-sm">
              <span
                className="grid h-6 min-w-8 place-items-center rounded px-1 text-xs font-extrabold"
                style={{ backgroundColor: color, color: readableInk(color) }}
              >
                {player.finish}.º
              </span>
              <svg viewBox="-24 -13 48 26" className="h-4 w-8 shrink-0" aria-hidden="true">
                <CarBody color={color} number={player.id + 1} />
              </svg>
              <span className="truncate font-semibold">{player.name}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
