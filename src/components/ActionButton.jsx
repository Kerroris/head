const hintTone = (isDisabled, isReady) => {
  if (isDisabled) return 'font-bold text-ivory';
  return isReady ? 'font-bold text-signal' : 'font-medium text-steel';
};

/**
 * Phase action button; when disabled it shows the reason underneath instead of just greying out.
 * The line underneath is a polite live region only on the main button (a busy state is read once);
 * `isReady` paints the hint green.
 */
export default function ActionButton({
  label, hint, disabledReason = '', primary = false, isReady = false, onClick,
}) {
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
      <p aria-live={primary ? 'polite' : undefined} className={'mt-1 text-xs ' + hintTone(isDisabled, isReady)}>
        {isDisabled ? disabledReason : hint}
      </p>
    </div>
  );
}
