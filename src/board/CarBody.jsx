// Vintage 1960s single-seater, nose towards +x, about 46 x 24 units, centred on the origin.
const INK = '#171d20';
const PAPER = '#f7f0dc';
const BODY_OUTLINE =
  'M-21-3.2C-21-5.4-15-6.2-8-5.8C-2-5.4 6-3 20-1.4C22.6-1 22.6 1 20 1.4' +
  'C6 3-2 5.4-8 5.8C-15 6.2-21 5.4-21 3.2Z';

export default function CarBody({ color, number }) {
  return (
    <>
      <path d="M-12-8.5V8.5M13-8V8" stroke={INK} strokeWidth="1.6" />
      <rect x="-17.5" y="-12" width="10.5" height="6.6" rx="1.8" fill={INK} />
      <rect x="-17.5" y="5.4" width="10.5" height="6.6" rx="1.8" fill={INK} />
      <rect x="9.5" y="-10.6" width="7" height="5" rx="1.5" fill={INK} />
      <rect x="9.5" y="5.6" width="7" height="5" rx="1.5" fill={INK} />
      <path
        d={BODY_OUTLINE}
        fill={color}
        stroke={PAPER}
        strokeWidth="1.2"
      />
      <path d="M-20-0.8H19V0.8H-20Z" fill={PAPER} opacity="0.8" />
      <rect x="19.6" y="-6.2" width="2.6" height="12.4" rx="0.8" fill={INK} />
      <ellipse cx="-3" cy="0" rx="4.4" ry="3.1" fill={INK} />
      <circle cx="-3" cy="0" r="2.5" fill={PAPER} />
      <path d="M-2.2-1.7A2.5 2.5 0 0 1-2.2 1.7Z" fill={INK} />
      <circle cx="10.5" cy="0" r="3.7" fill={PAPER} stroke={INK} strokeWidth="0.6" />
      <text x="10.5" y="1.7" textAnchor="middle" fontSize="4.8" fontWeight="800" fill={INK}>
        {number}
      </text>
    </>
  );
}
