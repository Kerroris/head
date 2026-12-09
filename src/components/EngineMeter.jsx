export default function EngineMeter({ engine, total, handHeat, handStress, 'data-tutorial': tutorialAnchor }) {
  const danger = engine <= 1;
  return (
    <div data-tutorial={tutorialAnchor}>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <p className={'flex items-baseline gap-1 text-sm font-bold ' + (danger ? 'text-ember-glow' : '')}>
          Calor <span className="display text-2xl leading-none">{engine}</span>/{total}
        </p>
        <ol aria-hidden="true" className="flex flex-wrap gap-1">
          {Array.from({ length: total }, (_, slot) => (
            <li
              key={slot}
              className={'h-2.5 w-2.5 rounded-full border '
                + (slot < engine ? 'border-brass-light bg-brass-light' : 'border-steel')}
            />
          ))}
        </ol>
      </div>
      <p className="mt-1 text-xs leading-4 text-steel">
        En mano: {handHeat} de calor · {handStress} de estrés
      </p>
    </div>
  );
}
