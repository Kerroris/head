import { useId } from 'react';
import { EMBER, EMBER_GLOW, IVORY, OIL } from './palette';

// Mid-1960s endurance prototype seen from above, nose towards +x, about 46 x 24 units, centred on
// the origin: closed rounded bodywork, a small cockpit canopy, glowing headlights and exhausts.
// The body colour is shaded by a gradient overlay and a highlight; the tyres carry tread marks that
// scroll while the car moves (CSS class `mr-tread`, see index.css).
const LAMP = '#fff3c2';
const BODY_OUTLINE =
  'M21.5 0C21.5-3 17-5.4 10-6.3C4-7.1-4-7.6-12-7.2C-19-6.8-22.6-4.6-22.6 0' +
  'C-22.6 4.6-19 6.8-12 7.2C-4 7.6 4 7.1 10 6.3C17 5.4 21.5 3 21.5 0Z';
const CANOPY =
  'M-7-3.7C-4-4.7 2-4.5 4.6-2.8C5.6-1.2 5.6 1.2 4.6 2.8C2 4.5-4 4.7-7 3.7C-8.3 1.5-8.3-1.5-7-3.7Z';
const BEAM = 'M20.5-2.6L44-10V10L20.5 2.6Z';

const WHEELS = [
  { x: -18, y: -12.4, w: 11.5, h: 7 },
  { x: -18, y: 5.4, w: 11.5, h: 7 },
  { x: 9, y: -11, w: 7.5, h: 5.2 },
  { x: 9, y: 5.8, w: 7.5, h: 5.2 },
];
const LAMPS = [-3.3, 3.3];
const PIPES = [-2.7, 2.7];

function Wheel({ x, y, w, h }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="1.9" fill={OIL} />
      <path
        className="mr-tread"
        d={'M' + (x + 0.8) + ' ' + (y + h / 2) + 'H' + (x + w - 0.8)}
        stroke={IVORY}
        strokeWidth={h - 2.4}
        strokeDasharray="1.2 1.9"
        opacity="0.3"
        fill="none"
      />
      <rect x={x + 0.7} y={y + 0.5} width={w - 1.4} height="1.1" rx="0.5" fill={IVORY} opacity="0.18" />
    </g>
  );
}

function Gradients({ ids }) {
  return (
    <defs>
      <linearGradient id={ids.shade} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.48" />
      </linearGradient>
      <linearGradient id={ids.shine} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.35" stopColor="#fff" stopOpacity="0.6" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <radialGradient id={ids.lamp}>
        <stop offset="0" stopColor={LAMP} stopOpacity="0.85" />
        <stop offset="1" stopColor={LAMP} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={ids.heat}>
        <stop offset="0" stopColor={EMBER_GLOW} stopOpacity="0.9" />
        <stop offset="0.5" stopColor={EMBER} stopOpacity="0.45" />
        <stop offset="1" stopColor={EMBER} stopOpacity="0" />
      </radialGradient>
      <linearGradient id={ids.beam} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor={LAMP} stopOpacity="0.3" />
        <stop offset="1" stopColor={LAMP} stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

/**
 * Car drawing for an SVG parent. `beams` adds the headlight cone, which reaches past the 46 x 24
 * box, so leave it off in small icons that clip at the box.
 */
export default function CarBody({ color, number, beams = false }) {
  const base = useId();
  const ids = Object.fromEntries(
    ['shade', 'shine', 'lamp', 'heat', 'beam'].map((name) => [name, `${base}-${name}`]),
  );
  const paint = (name) => `url(#${ids[name]})`;
  return (
    <>
      <Gradients ids={ids} />
      {beams && <path d={BEAM} fill={paint('beam')} />}
      <path d="M-12-8.5V8.5M13-8V8" stroke={OIL} strokeWidth="1.6" />
      {WHEELS.map((wheel) => <Wheel key={wheel.x + ':' + wheel.y} {...wheel} />)}
      {PIPES.map((y) => (
        <g key={y}>
          <circle cx="-24.5" cy={y} r="4.6" fill={paint('heat')} />
          <rect x="-25" y={y - 0.9} width="4" height="1.8" rx="0.9" fill={OIL} />
          <circle cx="-25" cy={y} r="0.9" fill={EMBER_GLOW} />
        </g>
      ))}
      <path d={BODY_OUTLINE} fill={color} stroke={IVORY} strokeWidth="1.1" />
      <path d={BODY_OUTLINE} fill={paint('shade')} />
      <path d="M-17-5.2C-8-5.6 2-4.6 14-3.4" stroke={paint('shine')} strokeWidth="1.4" fill="none"
        strokeLinecap="round" />
      <path d="M-22 0H-9" stroke={OIL} strokeWidth="0.7" opacity="0.45" />
      <path d={CANOPY} fill={OIL} stroke={IVORY} strokeWidth="0.5" strokeOpacity="0.6" />
      <path d="M-5.8-2.6C-3-3.4 0-3.3 2.4-2.4" stroke={IVORY} strokeWidth="0.6" opacity="0.5"
        fill="none" strokeLinecap="round" />
      {LAMPS.map((y) => (
        <g key={y}>
          <circle cx="19.4" cy={y} r="4.2" fill={paint('lamp')} />
          <ellipse cx="19.6" cy={y} rx="1.5" ry="1.1" fill={LAMP} />
        </g>
      ))}
      <circle cx="-14.5" cy="0" r="3.4" fill={IVORY} stroke={OIL} strokeWidth="0.6" />
      <text x="-14.5" y="1.7" textAnchor="middle" fontSize="4.8" fontWeight="800" fill={OIL}>
        {number}
      </text>
    </>
  );
}
