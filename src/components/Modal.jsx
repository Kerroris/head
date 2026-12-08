import { useEffect, useId, useRef } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

const NARROW = 'w-[min(94vw,620px)] ';
const WIDE = 'w-[min(94vw,860px)] ';
const HEADER = 'flex items-center justify-between gap-3 border-b-2 border-rosso bg-gunmetal px-5 py-3 text-ivory';
const SURFACE = 'm-auto max-h-[90dvh] overflow-hidden rounded-xl border border-rivet bg-carbon p-0 text-ivory '
  + 'shadow-[0_24px_60px_rgb(0_0_0/0.7)] backdrop:bg-oil/80 backdrop:backdrop-blur-[2px]';

/**
 * Accessible dialog on the native <dialog>: showModal gives the focus trap, Esc and an inert
 * background. Mount it only while open; `onClose` runs on Esc, the X button and a backdrop click.
 * Focus returns to the element that opened it.
 */
export default function Modal({ title, onClose, wide = false, bottomOnMobile = false, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, []);

  const handleBackdropClick = (event) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={(event) => { if (!event.currentTarget.open) onClose(); }}
      onClick={handleBackdropClick}
      className={(wide ? WIDE : NARROW) + SURFACE
        + (bottomOnMobile ? ' max-lg:mb-0 max-lg:w-full max-lg:rounded-b-none' : '')}
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex max-h-[90dvh] flex-col"
      >
        <header className={HEADER}>
          <h2 id={titleId} className="display text-2xl">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid h-11 w-11 place-items-center rounded-md border border-rivet text-steel hover:border-brass hover:text-ivory"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </motion.div>
    </dialog>
  );
}
