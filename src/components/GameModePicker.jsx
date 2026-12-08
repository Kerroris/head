import { GAME_MODES } from '../lib/gameModes.js';

const CARD = 'block h-full min-h-11 cursor-pointer rounded-lg border border-rivet bg-gunmetal px-3 py-2 '
  + 'transition-colors hover:border-brass peer-checked:border-rosso-bright peer-checked:bg-[#2e1a1c] '
  + 'peer-checked:shadow-[0_0_0_2px_var(--color-rosso-bright)] '
  + 'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brass-light';

const CHOSEN = 'eyebrow absolute right-3 top-3 hidden rounded-sm bg-rosso px-1.5 py-0.5 text-[11px] text-ivory '
  + 'peer-checked:block';

/** Game mode chooser: one radio card per mode of Motor.modes, with its one-line description. */
export default function GameModePicker({ value, onChange }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-1.5 text-steel">Modo de juego</legend>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {GAME_MODES.map((mode) => (
          <label key={mode.id} className="relative block">
            <input
              type="radio"
              name="game-mode"
              value={mode.id}
              checked={mode.id === value}
              onChange={() => onChange(mode.id)}
              aria-labelledby={'mode-' + mode.id + '-name'}
              aria-describedby={'mode-' + mode.id}
              className="peer sr-only"
            />
            <span aria-hidden="true" className={CHOSEN}>Elegido</span>
            <span className={CARD}>
              <span id={'mode-' + mode.id + '-name'} className="display block text-lg leading-tight text-ivory">
                {mode.name}
              </span>
              <span id={'mode-' + mode.id} className="mt-0.5 block text-xs text-steel">{mode.description}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
