import { X } from 'lucide-react';

const BASE = 'flex items-start justify-between gap-3 border-2 px-3 py-2 text-sm font-semibold ';
const TONES = {
  error: 'border-racing bg-[#fbe3de] text-racing-deep',
  info: 'border-forest bg-[#dfe9dd] text-forest-deep',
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
      <p>{children}</p>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
          className="-my-1 -mr-2 grid h-11 w-11 shrink-0 place-items-center"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
