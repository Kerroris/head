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

export default function BoardControls({ canLocate, tutorial, cameraLocked, locateLocked, onZoomIn, onZoomOut, onLocate, onReset }) {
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
      if (event.key !== 'Escape' || !group.current?.contains(document.activeElement)) return;
      event.preventDefault();
      close(true);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  // `restoreFocus` sends focus back to the camera button when the used control disappears with the stack.
  const afterUse = (action, restoreFocus = true) => () => {
    action();
    if (open) close(restoreFocus);
  };
  const locateLabel = canLocate ? 'Localizar mi coche' : 'Localizar mi coche: no tienes un coche en pista';

  return (
    <div ref={group} className="board-camera absolute right-1 top-1 z-10" data-open={open}>
      <ControlButton
        ref={trigger}
        icon={Camera}
        disabled={cameraLocked}
        label="Cámara"
        aria-controls={id}
        aria-expanded={open}
        className={BUTTON + ' board-camera-trigger'}
        onClick={() => { if (open) close(true); else setOpen(true); }}
      />
      {/* Always visible, also on phones: finding your own car is the control players reach for most. */}
      <ControlButton
        icon={LocateFixed}
        data-tutorial={tutorial ? 'locate' : undefined}
        disabled={locateLocked}
        label={locateLabel}
        // aria-disabled keeps the reason reachable by keyboard and screen readers, unlike `disabled`.
        aria-disabled={!canLocate}
        title={canLocate ? 'Localizar mi coche' : 'No tienes un coche en pista'}
        className={BUTTON + ' board-camera-locate'}
        onClick={canLocate ? afterUse(onLocate, false) : undefined}
      />
      <div ref={controls} id={id} role="group" aria-label="Controles del tablero" className="board-camera-stack">
        <ControlButton icon={ZoomOut} label="Alejar" disabled={cameraLocked} onClick={onZoomOut} />
        <ControlButton icon={ZoomIn} label="Acercar" disabled={cameraLocked} onClick={onZoomIn} />
        <ControlButton icon={Maximize2} label="Ver todo" disabled={cameraLocked} onClick={afterUse(onReset)} />
      </div>
    </div>
  );
}
