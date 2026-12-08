import TrackPreview from '../board/TrackPreview.jsx';

const CARD = 'block h-full cursor-pointer rounded-lg border border-rivet bg-gunmetal p-2 transition-colors '
  + 'hover:border-brass peer-checked:border-rosso-bright peer-checked:bg-[#2e1a1c] '
  + 'peer-checked:shadow-[0_0_0_2px_var(--color-rosso-bright)] '
  + 'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brass-light';
const PREVIEW = 'block aspect-[16/9] overflow-hidden rounded-md border-2 border-oil bg-oil '
  + 'shadow-[inset_0_0_0_1px_var(--color-rivet)] [&>svg]:h-full [&>svg]:w-full';
const CHOSEN = 'eyebrow absolute right-3 top-3 hidden rounded-sm bg-rosso px-1.5 py-0.5 text-[11px] text-ivory '
  + 'peer-checked:block';

/**
 * Circuit chooser: one radio card per track with its layout preview. `tracks` is Motor.tracks and
 * `value` the selected index.
 */
export default function TrackPicker({ tracks, value, onChange }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-1">Circuito</legend>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {tracks.map((track, index) => (
          <label key={track.id} className="relative block">
            <input
              type="radio"
              name="track"
              value={index}
              checked={index === value}
              onChange={() => onChange(index)}
              className="peer sr-only"
            />
            <span aria-hidden="true" className={CHOSEN}>Elegido</span>
            <span className={CARD}>
              <span aria-hidden="true" className={PREVIEW}>
                <TrackPreview track={track} />
              </span>
              <span className="display mt-2 block text-lg leading-tight text-ivory">{track.name}</span>
              <span className="block text-xs text-steel">{track.subtitle}</span>
              <span className="tabular mt-0.5 block text-xs font-semibold text-brass-light">
                {track.length} casillas · {track.laps} vueltas
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
