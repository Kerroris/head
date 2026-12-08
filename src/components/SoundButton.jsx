import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

export default function SoundButton({ sound, className, labelClassName }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState();
  const panelId = useId();
  const trigger = useRef(null);
  const panel = useRef(null);
  const wasOpen = useRef(false);
  const Icon = sound.enabled ? Volume2 : VolumeX;
  const muteLabel = sound.enabled ? 'Silenciar sonido' : 'Activar sonido';

  useLayoutEffect(() => {
    if (!open) {
      if (wasOpen.current) trigger.current?.focus({ preventScroll: true });
      wasOpen.current = false;
      return undefined;
    }
    wasOpen.current = true;
    const place = () => {
      const edge = 8;
      const anchor = trigger.current.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const width = panel.current.offsetWidth;
      const below = clientHeight - anchor.bottom - edge * 2;
      const above = anchor.top - edge * 2;
      const putAbove = below < panel.current.scrollHeight + 2 && above > below;
      setPosition({
        left: Math.max(edge, Math.min(anchor.right - width, clientWidth - width - edge)),
        top: putAbove ? undefined : anchor.bottom + edge,
        bottom: putAbove ? clientHeight - anchor.top + edge : undefined,
        maxHeight: Math.max(0, putAbove ? above : below),
      });
    };
    place();
    panel.current.querySelector('input')?.focus({ preventScroll: true });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!trigger.current?.contains(event.target) && !panel.current?.contains(event.target)) {
        // Leave focus on whatever was tapped; only Escape and the button return it.
        wasOpen.current = false;
        setOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      setOpen(false);
    };
    document.addEventListener('click', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="Sonido"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title="Ajustes de sonido"
        className={className}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <Icon aria-hidden="true" className="h-4 w-4" />
        <span className={labelClassName}>Sonido</span>
      </button>
      {open && (
        <div ref={panel} id={panelId} role="group" aria-label="Ajustes de sonido"
          className="sound-popover panel grid gap-2 p-3 text-left text-sm" style={position}>
          {[['effects', 'Efectos'], ['motor', 'Motor y ambiente']].map(([name, label]) => (
            <label key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-2">
              <span>{label}</span>
              <span className="tabular text-steel" aria-hidden="true">{sound.levels[name]}%</span>
              <input type="range" min="0" max="100"
                className="col-span-2 h-7 w-full accent-brass-light"
                value={sound.levels[name]}
                onChange={(event) => sound.changeLevel(name, event.target.valueAsNumber)} />
            </label>
          ))}
          <button type="button" className="btn btn-ghost px-2 text-sm" onClick={sound.toggle}>
            {muteLabel}
          </button>
        </div>
      )}
    </>
  );
}
