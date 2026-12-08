import { X } from 'lucide-react';

const BASE = 'flex items-start justify-between gap-3 rounded-md border border-l-4 px-3 py-2 text-sm font-medium ';
const ERROR_STYLE = 'border-rosso-bright bg-[#2a1214] text-ivory';
const INFO_STYLE = 'border-brass bg-gunmetal text-ivory';
const ROLES = { error: 'alert', info: 'status' };

/**
 * Inline message. Errors use role="alert" so a screen reader announces them at once; info uses
 * role="status". The static tone has no live role. Pass `onDismiss` to show a close button.
 */
export default function Notice({ tone = 'info', onDismiss, children }) {
  return (
    <div
      role={ROLES[tone]}
      className={BASE + (tone === 'error' ? ERROR_STYLE : INFO_STYLE)}
    >
      <p className="py-0.5">{children}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
          className="-my-1.5 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-md text-steel hover:text-ivory"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
