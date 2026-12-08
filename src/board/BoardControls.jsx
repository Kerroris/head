import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Camera, LocateFixed, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';

const BUTTON =
  'grid size-10 shrink-0 place-items-center rounded-md border border-rivet bg-carbon/65 ' +
  'text-ivory hover:bg-gunmetal focus-visible:z-10 focus-visible:outline-2 ' +
  'focus-visible:outline-offset-[-2px] focus-visible:outline-brass-light ' +
  'disabled:cursor-not-allowed disabled:text-steel disabled:opacity-60';

function ControlButton({ icon: Icon, label, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={BUTTON} {...props}>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

export default function BoardControls({ canLocate, onZoomIn, onZoomOut, onLocate, onReset }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const group = useRef(null);
  const trigger = useRef(null);
  const controls = useRef(null);
  const returnFocus = useRef(false);

  const close = (restoreFocus) => {
    returnFocus.current = restoreFocus;
    setOpen(false);
  };

  useLayoutEffect(() => {
    if (open) controls.current.querySelector('button')?.focus({ preventScroll: true });
    else if (returnFocus.current) {
      trigger.current.focus({ preventScroll: true });
      returnFocus.current = false;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => {
      if (!group.current?.contains(event.target)) close(false);
    };
    const escape = (event) => {
      if (event.key === 'Escape' && group.current?.contains(document.activeElement)) close(true);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const afterUse = (action) => () => {
    action();
    if (open) close(true);
  };

  return (
    <div ref={group} className="board-camera absolute right-1 top-1 z-10" data-open={open}>
      <ControlButton
        ref={trigger}
        icon={Camera}
        label="Cámara"
        aria-controls={id}
        aria-expanded={open}
        className={BUTTON + ' board-camera-trigger'}
        onClick={() => { if (open) close(true); else setOpen(true); }}
      />
      <div ref={controls} id={id} role="group" aria-label="Controles del tablero" className="board-camera-stack">
        <ControlButton icon={ZoomOut} label="Alejar" onClick={onZoomOut} />
        <ControlButton icon={ZoomIn} label="Acercar" onClick={onZoomIn} />
        <ControlButton
          icon={LocateFixed}
          label="Localizar mi coche"
          disabled={!canLocate}
          title={canLocate ? 'Localizar mi coche' : 'No tienes un coche en pista'}
          onClick={afterUse(onLocate)}
        />
        <ControlButton icon={Maximize2} label="Ver todo" onClick={afterUse(onReset)} />
      </div>
    </div>
  );
}
