import { useId } from 'react';

const hintTone = (isDisabled, isReady) => {
  if (isDisabled) return 'font-bold text-ivory';
  return isReady ? 'font-bold text-signal' : 'font-medium text-steel';
};

/**
 * Phase action button; when disabled it shows the reason underneath instead of just greying out.
 * The hint is associated with the button for assistive technology.
 */
export default function ActionButton({
  label, hint, disabled = false, disabledReason = '', primary = false, isReady = false, compact = false, onClick,
  'data-tutorial': tutorialAnchor,
}) {
  const hintId = useId();
  const description = disabledReason || hint;
  const isDisabled = disabled || Boolean(disabledReason);
  if (compact) {
    return (
      <button
        type="button"
        data-tutorial={tutorialAnchor}
        disabled={isDisabled}
        aria-label={label}
        aria-describedby={description ? hintId : undefined}
        onClick={onClick}
        className="btn h-full w-full flex-col gap-0 px-1 py-1 text-sm leading-4 tracking-normal"
      >
        <span>{label}</span>
        {description && <span id={hintId} className="text-xs font-medium normal-case">{description}</span>}
      </button>
    );
  }
  return (
    <div>
      <button
        type="button"
        data-tutorial={tutorialAnchor}
        disabled={isDisabled}
        aria-describedby={description ? hintId : undefined}
        onClick={onClick}
        className={'btn w-full px-2 text-sm leading-4 tracking-normal ' + (primary ? 'btn-primary' : '')}
      >
        {label}
      </button>
      {description && (
        <p id={hintId} className={'mt-0.5 text-xs leading-4 ' + hintTone(isDisabled, isReady)}>
          {description}
        </p>
      )}
    </div>
  );
}
