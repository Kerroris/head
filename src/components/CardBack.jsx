import { CARD_BACK_URL, useArt } from '../lib/art.js';

const OIL = 'var(--color-oil)';
const IVORY = 'var(--color-ivory)';
const ROSSO = 'var(--color-rosso)';
const BRASS = 'var(--color-brass)';
const BRASS_LIGHT = 'var(--color-brass-light)';

/** Our emblem: a brass-rimmed red roundel with the initials, centred on the back. */
function Emblem() {
  return (
    <g>
      <circle cx="50" cy="75" r="25" fill={OIL} opacity="0.6" />
      <circle cx="50" cy="75" r="22" fill={ROSSO} stroke={BRASS_LIGHT} strokeWidth="2.2" />
      <circle cx="50" cy="75" r="17.5" fill="none" stroke={BRASS} strokeWidth="0.8" strokeDasharray="1.2 2.2" />
      <text
        x="50"
        y="82.5"
        fontSize="21"
        textAnchor="middle"
        fill={IVORY}
        style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontStretch: '75%' }}
      >
        KE
      </text>
    </g>
  );
}

// Diagonal grain lines, drawn once as a single path (no <pattern>, so no ids repeat between cards).
const GRAIN = Array.from({ length: 42 }, (_, index) => 'M' + (index * 6 - 150) + ' 150L' + (index * 6) + ' 0').join('');

/** Drawn back used while the art file is missing: carbon plate with brass diagonal grain. */
function PlainBack() {
  return (
    <>
      <rect width="100" height="150" fill="var(--color-carbon)" />
      <path d={GRAIN} stroke={BRASS} strokeWidth="0.6" opacity="0.18" />
    </>
  );
}

/** Back of a card (2:3): original art when present, otherwise a drawn back; the emblem sits on top. Decorative. */
export default function CardBack() {
  const hasArt = useArt(CARD_BACK_URL);
  return (
    <span aria-hidden="true" className="relative block aspect-[2/3] w-full overflow-hidden rounded-[6px] border border-rivet bg-carbon">
      {hasArt && (
        <img src={CARD_BACK_URL} alt="" decoding="async" draggable="false" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <svg viewBox="0 0 100 150" className="absolute inset-0 h-full w-full">
        {!hasArt && <PlainBack />}
        <rect x="5" y="5" width="90" height="140" rx="3" fill="none" stroke={BRASS} strokeWidth="1.4" opacity="0.85" />
        <Emblem />
      </svg>
    </span>
  );
}
