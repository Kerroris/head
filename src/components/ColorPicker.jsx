import { useId } from 'react';
import { TEAM_COLORS } from '../board/palette.js';
import { teamCarName } from '../lib/art.js';
import TeamCar from './TeamCar.jsx';

const OPTION_CLASS = 'flex min-h-[44px] min-w-[44px] flex-col items-center justify-center gap-1 rounded-md border '
  + 'border-rivet bg-gunmetal p-2 text-center text-sm text-ivory peer-checked:border-brass-light '
  + 'peer-checked:ring-2 peer-checked:ring-brass-light peer-focus-visible:outline-2 '
  + 'peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brass-light peer-disabled:border-dashed peer-disabled:opacity-60';

export default function ColorPicker({ legend, id, value, onChange, taken = [], disabled = false, automatic = false }) {
  const name = useId();
  const options = TEAM_COLORS.map((_, team) => team);
  if (automatic) options.unshift(undefined);

  return (
    <fieldset disabled={disabled}>
      <legend className="eyebrow mb-2 text-steel">{legend}</legend>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {options.map((team) => {
          const occupied = taken.includes(team);
          const reasonId = name + '-' + team + '-reason';
          const labelId = name + '-' + team + '-label';
          return (
            <label key={team ?? 'auto'} className={occupied || disabled ? 'cursor-default' : 'cursor-pointer'}>
              <input
                type="radio"
                name={name}
                value={team ?? 'auto'}
                checked={value === team}
                disabled={occupied}
                aria-labelledby={labelId}
                aria-describedby={occupied ? reasonId : undefined}
                onChange={() => onChange(team)}
                className="peer sr-only"
              />
              <span className={OPTION_CLASS}>
                {team !== undefined && (
                  <>
                    <TeamCar id={id} team={team} width={72} decorative className="max-w-full object-contain" />
                    <span aria-hidden="true" className="h-1 w-8 rounded-full border border-ivory/50" style={{ backgroundColor: TEAM_COLORS[team] }} />
                  </>
                )}
                <span id={labelId} className="font-bold capitalize">{team === undefined ? 'Primer color libre' : teamCarName(team)}</span>
                {occupied && <span id={reasonId} className="text-xs text-steel">Ya lo eligió otro piloto.</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
