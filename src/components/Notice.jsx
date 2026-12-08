import { X } from 'lucide-react';

const BASE = 'flex items-start justify-between gap-3 rounded-md border border-l-4 px-3 py-2 text-sm font-medium ';
const TONES = {
  error: 'border-rosso-bright bg-[#2a1214] text-ivory',
  info: 'border-brass bg-gunmetal text-ivory',
};

/**
 * Inline message. Errors use role="alert" so a screen reader announces them at once; info uses
 * role="status". Pass `onDismiss` to show a close button.
 */
export default function Notice({ tone = 'info', onDismiss, children }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={BASE + TONES[tone]}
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
