const TONES = { stress: 'text-stress' };

/** Label and value pair used by the cockpit gauges. `tone` 'stress' colours the value violet. */
export default function StatTile({ label, tone, children }) {
  return (
    <div className="min-w-0 border border-rivet bg-gunmetal px-2 py-1.5">
      <dt className="eyebrow text-xs leading-tight tracking-normal text-steel">{label}</dt>
      <dd className={'display text-lg leading-tight ' + (TONES[tone] || 'text-ivory')}>{children}</dd>
    </div>
  );
}
