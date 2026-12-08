import { LocateFixed, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';

const BUTTON =
  'inline-flex h-9 min-w-9 items-center justify-center sm:h-11 sm:min-w-11 gap-2 rounded-md border-2 border-[#20272d] ' +
  'bg-[#f7f0dc] px-2.5 text-sm font-bold text-[#20272d] shadow-sm hover:bg-white ' +
  'focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#df4537] ' +
  'disabled:cursor-not-allowed disabled:opacity-50';

function ControlButton({ icon: Icon, label, showLabel = false, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={BUTTON} {...props}>
      <Icon size={20} aria-hidden="true" />
      {showLabel && <span className="hidden sm:inline">{label}</span>}
    </button>
  );
}

/** Zoom, locate and reset buttons. `canLocate` false disables "Localizar" and says why. */
export default function BoardControls({ canLocate, onZoomIn, onZoomOut, onLocate, onReset }) {
  return (
    <div role="group" aria-label="Controles del tablero" className="absolute right-2 top-2 flex gap-1.5">
      <ControlButton icon={ZoomOut} label="Alejar" onClick={onZoomOut} />
      <ControlButton icon={ZoomIn} label="Acercar" onClick={onZoomIn} />
      <ControlButton
        icon={LocateFixed}
        label="Localizar mi coche"
        showLabel
        disabled={!canLocate}
        title={canLocate ? 'Localizar mi coche' : 'No tienes un coche en pista'}
        onClick={onLocate}
      />
      <ControlButton icon={Maximize2} label="Ver todo" showLabel onClick={onReset} />
    </div>
  );
}
