/** Phase action button; when disabled it shows the reason underneath instead of just greying out. */
export default function ActionButton({ label, hint, disabledReason = '', primary = false, onClick }) {
  const isDisabled = Boolean(disabledReason);
  return (
    <div>
      <button
        type="button"
        disabled={isDisabled}
        onClick={onClick}
        className={'btn min-h-12 w-full ' + (primary ? 'btn-primary' : '')}
      >
        {label}
      </button>
      <p className="mt-1 text-xs font-medium text-steel">{isDisabled ? disabledReason : hint}</p>
    </div>
  );
}
