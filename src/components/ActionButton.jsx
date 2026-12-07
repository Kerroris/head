/** Phase action button; when disabled it shows the reason underneath instead of just greying out. */
export default function ActionButton({ label, hint, disabledReason = '', primary = false, onClick }) {
  const isDisabled = Boolean(disabledReason);
  return (
    <div>
      <button
        type="button"
        disabled={isDisabled}
        onClick={onClick}
        className={'btn w-full ' + (primary ? 'btn-primary' : '')}
      >
        {label}
      </button>
      <p className="mt-0.5 text-xs font-semibold text-ink-soft">{isDisabled ? disabledReason : hint}</p>
    </div>
  );
}
