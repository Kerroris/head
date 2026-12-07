/** Label and value pair used by the cockpit gauges. */
export default function StatTile({ label, children }) {
  return (
    <div className="border-2 border-ink bg-paper-deep px-2 py-1.5">
      <dt className="eyebrow text-[11px] text-ink-soft">{label}</dt>
      <dd className="display text-lg leading-tight">{children}</dd>
    </div>
  );
}
