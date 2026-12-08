import { createContext, useContext, useId } from 'react';
import { EMBER, EMBER_GLOW, IVORY, OIL } from './palette';

export const CarShapeContext = createContext(null);

// Mid-1960s endurance car seen from above, nose towards +x, about 46 x 24 units, centred on the
// origin, with glowing headlights and exhausts. Five silhouettes echo the team portraits: a closed
// prototype, a long-nose coupé, an open barchetta, a long-tail coupé and a short rear-engine coupé.
// The body colour is shaded by a gradient overlay and a highlight; the tyres carry tread marks that
// scroll while the car moves (CSS class `mr-tread`, see index.css).
const LAMP = '#fff3c2';
const CANOPY =
  'M-7-3.7C-4-4.7 2-4.5 4.6-2.8C5.6-1.2 5.6 1.2 4.6 2.8C2 4.5-4 4.7-7 3.7C-8.3 1.5-8.3-1.5-7-3.7Z';
// `outline` is the body; `canopy` shifts the cabin along x (null = open car); `lamp` and `pipe` are
// the x of the headlights and exhausts.
const SHAPES = {
  prototype: {
    outline: 'M21.5 0C21.5-3 17-5.4 10-6.3C4-7.1-4-7.6-12-7.2C-19-6.8-22.6-4.6-22.6 0'
      + 'C-22.6 4.6-19 6.8-12 7.2C-4 7.6 4 7.1 10 6.3C17 5.4 21.5 3 21.5 0Z',
    canopy: 0, lamp: 19.4, pipe: -24.5,
  },
  longnose: {
    outline: 'M23.5 0C23.5-2.4 20-4.4 13-5.4C6-6.3-4-7.4-12-7.2C-19-6.9-22-4.6-22 0'
      + 'C-22 4.6-19 6.9-12 7.2C-4 7.4 6 6.3 13 5.4C20 4.4 23.5 2.4 23.5 0Z',
    canopy: -4.5, lamp: 21, pipe: -24,
  },
  barchetta: {
    outline: 'M21.5 0C21.5-3 17-5.2 10-6C4-6.7-4-7.2-12-6.9C-19-6.6-22.6-4.4-22.6 0'
      + 'C-22.6 4.4-19 6.6-12 6.9C-4 7.2 4 6.7 10 6C17 5.2 21.5 3 21.5 0Z',
    canopy: null, lamp: 19.4, pipe: -24.5,
  },
  longtail: {
    outline: 'M21.5 0C21.5-3 17-5.4 10-6.3C4-7.1-4-7.6-12-7.2C-20-6.8-24.5-5-27.5-2L-27.5 2'
      + 'C-24.5 5-20 6.8-12 7.2C-4 7.6 4 7.1 10 6.3C17 5.4 21.5 3 21.5 0Z',
    canopy: 0, lamp: 19.4, pipe: -29,
  },
  short: {
    outline: 'M18.5 0C18.5-4.2 15.5-6.6 8-7.1C2-7.5-6-7.5-12-7.1C-17-6.7-19.8-4.2-19.8 0'
      + 'C-19.8 4.2-17 6.7-12 7.1C-6 7.5 2 7.5 8 7.1C15.5 6.6 18.5 4.2 18.5 0Z',
    canopy: 2, lamp: 16.4, pipe: -21.8,
  },
};

/** Open cockpit of a barchetta: driver's helmet, wrap-around screen and headrest fairing. */
function OpenCockpit({ color, shade }) {
  return (
    <g>
      <path d="M-6-1.8H-17.5C-18.5-1.8-18.5 1.8-17.5 1.8H-6Z" fill={color} />
      <path d="M-6-1.8H-17.5C-18.5-1.8-18.5 1.8-17.5 1.8H-6Z" fill={shade} />
      <ellipse cx="-2.5" cy="0" rx="5" ry="3.9" fill={OIL} stroke={IVORY} strokeWidth="0.5"
        strokeOpacity="0.6" />
      <circle cx="-3.4" cy="0" r="2.3" fill={IVORY} />
      <path d="M-2.2-1.5A2.3 2.3 0 0 1-2.2 1.5" stroke={OIL} strokeWidth="1" fill="none" />
      <path d="M3.8-4.4Q6.4 0 3.8 4.4" stroke={IVORY} strokeWidth="0.8" opacity="0.8" fill="none" />
    </g>
  );
}

function ClosedCabin({ shift }) {
  return (
    <g transform={shift ? 'translate(' + shift + ' 0)' : undefined}>
      <path d={CANOPY} fill={OIL} stroke={IVORY} strokeWidth="0.5" strokeOpacity="0.6" />
      <path d="M-5.8-2.6C-3-3.4 0-3.3 2.4-2.4" stroke={IVORY} strokeWidth="0.6" opacity="0.5"
        fill="none" strokeLinecap="round" />
    </g>
  );
}

const BEAM = 'M0-2.6L23.5-10V10L0 2.6Z';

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
 * Car drawing for an SVG parent. `shape` is a key of SHAPES (see carShape in palette.js). `beams` adds
 * the headlight cone, which reaches past the 46 x 24 box, so leave it off in small icons that clip.
 */
export default function CarBody({ color, number, shape = 'prototype', beams = false }) {
  const teamShape = useContext(CarShapeContext);
  const body = SHAPES[teamShape ?? shape] || SHAPES.prototype;
  const base = useId();
  const ids = Object.fromEntries(
    ['shade', 'shine', 'lamp', 'heat', 'beam'].map((name) => [name, `${base}-${name}`]),
  );
  const paint = (name) => `url(#${ids[name]})`;
  return (
    <>
      <Gradients ids={ids} />
      {beams && <path d={BEAM} transform={'translate(' + (body.lamp + 1.1) + ' 0)'} fill={paint('beam')} />}
      <path d="M-12-8.5V8.5M13-8V8" stroke={OIL} strokeWidth="1.6" />
      {WHEELS.map((wheel) => <Wheel key={wheel.x + ':' + wheel.y} {...wheel} />)}
      {PIPES.map((y) => (
        <g key={y}>
          <circle cx={body.pipe} cy={y} r="4.6" fill={paint('heat')} />
          <rect x={body.pipe - 0.5} y={y - 0.9} width="4" height="1.8" rx="0.9" fill={OIL} />
          <circle cx={body.pipe - 0.5} cy={y} r="0.9" fill={EMBER_GLOW} />
        </g>
      ))}
      <path d={body.outline} fill={color} stroke={IVORY} strokeWidth="1.1" />
      <path d={body.outline} fill={paint('shade')} />
      <path d="M-17-5.2C-8-5.6 2-4.6 14-3.4" stroke={paint('shine')} strokeWidth="1.4" fill="none"
        strokeLinecap="round" />
      <path d="M-19.5 0H-9" stroke={OIL} strokeWidth="0.7" opacity="0.45" />
      {body.canopy === null
        ? <OpenCockpit color={color} shade={paint('shade')} />
        : <ClosedCabin shift={body.canopy} />}
      {LAMPS.map((y) => (
        <g key={y}>
          <circle cx={body.lamp} cy={y} r="4.2" fill={paint('lamp')} />
          <ellipse cx={body.lamp + 0.2} cy={y} rx="1.5" ry="1.1" fill={LAMP} />
        </g>
      ))}
      <circle cx="-14.5" cy="0" r="3.4" fill={IVORY} stroke={OIL} strokeWidth="0.6" />
      <text x="-14.5" y="1.7" textAnchor="middle" fontSize="4.8" fontWeight="800" fill={OIL}>
        {number}
      </text>
    </>
  );
}
