import { Volume2, VolumeX } from 'lucide-react';

export default function SoundButton({ sound, className, labelClassName }) {
  const Icon = sound.enabled ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      aria-label="Sonido"
      aria-pressed={sound.enabled}
      title={sound.enabled ? 'Silenciar sonido' : 'Activar sonido'}
      className={className}
      onClick={sound.toggle}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      <span className={labelClassName}>Sonido</span>
    </button>
  );
}
