const CHIP = 'btn tabular min-w-11 cursor-pointer peer-checked:border-rosso-bright peer-checked:bg-rosso '
  + 'peer-checked:text-ivory peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 '
  + 'peer-focus-visible:outline-brass-light';

/**
 * Single-choice group built on native radio inputs (arrow keys work, screen readers announce the
 * legend). `options` is [{ value, label }]; `value` is compared as a string.
 */
export default function ChoiceGroup({ legend, name, options, value, onChange, hint }) {
  return (
    <fieldset>
      <legend className="eyebrow mb-1.5 text-steel">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="relative">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={String(option.value) === String(value)}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className={CHIP}>{option.label}</span>
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 text-xs text-steel">{hint}</p>}
    </fieldset>
  );
}
