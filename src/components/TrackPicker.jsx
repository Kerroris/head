import TrackPreview from '../board/TrackPreview.jsx';

const CARD = 'block h-full cursor-pointer border-2 border-ink bg-paper p-2 '
  + 'peer-checked:bg-brass-light peer-checked:shadow-[4px_4px_0_var(--color-ink)] '
  + 'peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink';
const PREVIEW = 'block aspect-[16/9] overflow-hidden border border-ink/40 bg-paper-deep '
  + '[&>svg]:h-full [&>svg]:w-full';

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
            <span className={CARD}>
              <span aria-hidden="true" className={PREVIEW}>
                <TrackPreview track={track} />
              </span>
              <span className="display mt-1 block text-lg leading-tight">{track.name}</span>
              <span className="block text-xs font-semibold text-ink-soft">{track.subtitle}</span>
              <span className="block text-xs font-bold">
                {track.length} casillas · {track.laps} vueltas
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
