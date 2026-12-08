import { useId } from 'react';

// Vintage 1960s single-seater seen from above, nose towards +x, about 46 x 24 units, centred on the
// origin. The body colour is shaded by a gradient overlay and a highlight; the tyres carry tread
// marks that scroll while the car moves (CSS class `mr-tread`, see index.css).
const INK = '#171d20';
const PAPER = '#f7f0dc';
const BODY_OUTLINE =
  'M-21-3.2C-21-5.4-15-6.2-8-5.8C-2-5.4 6-3 20-1.4C22.6-1 22.6 1 20 1.4' +
  'C6 3-2 5.4-8 5.8C-15 6.2-21 5.4-21 3.2Z';

const WHEELS = [
  { x: -18, y: -12.4, w: 11.5, h: 7 },
  { x: -18, y: 5.4, w: 11.5, h: 7 },
  { x: 9, y: -11, w: 7.5, h: 5.2 },
  { x: 9, y: 5.8, w: 7.5, h: 5.2 },
];

function Wheel({ x, y, w, h }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="1.9" fill={INK} />
      <path
        className="mr-tread"
        d={'M' + (x + 0.8) + ' ' + (y + h / 2) + 'H' + (x + w - 0.8)}
        stroke={PAPER}
        strokeWidth={h - 2.4}
        strokeDasharray="1.2 1.9"
        opacity="0.38"
        fill="none"
      />
      <rect x={x + 0.7} y={y + 0.5} width={w - 1.4} height="1.1" rx="0.5" fill={PAPER} opacity="0.22" />
    </g>
  );
}

export default function CarBody({ color, number }) {
  const shadeId = useId();
  const shineId = useId();
  return (
    <>
      <defs>
        <linearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.42" />
        </linearGradient>
        <linearGradient id={shineId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M-12-8.5V8.5M13-8V8" stroke={INK} strokeWidth="1.6" />
      {WHEELS.map((wheel) => <Wheel key={wheel.x + ':' + wheel.y} {...wheel} />)}
      <rect x="-25" y="-3.6" width="5" height="1.9" rx="0.9" fill="#3a4144" stroke={INK} strokeWidth="0.5" />
      <rect x="-25" y="1.7" width="5" height="1.9" rx="0.9" fill="#3a4144" stroke={INK} strokeWidth="0.5" />
      <rect x="-25.6" y="-3.1" width="1.4" height="0.9" fill="#cfc8b4" />
      <rect x="-25.6" y="2.2" width="1.4" height="0.9" fill="#cfc8b4" />
      <path d={BODY_OUTLINE} fill={color} stroke={PAPER} strokeWidth="1.2" />
      <path d={BODY_OUTLINE} fill={'url(#' + shadeId + ')'} />
      <path d="M-20-0.8H19V0.8H-20Z" fill={PAPER} opacity="0.8" />
      <path d="M-17-4.6C-8-5.1 2-3.6 15-1.9" stroke={'url(#' + shineId + ')'} strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <rect x="19.6" y="-6.2" width="2.6" height="12.4" rx="0.8" fill={INK} />
      <rect x="19.9" y="-5.8" width="0.9" height="11.6" fill={PAPER} opacity="0.3" />
      <ellipse cx="-3" cy="0" rx="4.4" ry="3.1" fill={INK} />
      <circle cx="-3" cy="0" r="2.5" fill={PAPER} />
      <path d="M-2.2-1.7A2.5 2.5 0 0 1-2.2 1.7Z" fill={INK} />
      <circle cx="-3.8" cy="-0.9" r="0.8" fill="#fff" opacity="0.7" />
      <circle cx="10.5" cy="0" r="3.7" fill={PAPER} stroke={INK} strokeWidth="0.6" />
      <text x="10.5" y="1.7" textAnchor="middle" fontSize="4.8" fontWeight="800" fill={INK}>
        {number}
      </text>
    </>
  );
}
