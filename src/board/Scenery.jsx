import { memo, useId, useMemo } from 'react';
import { boardArtUrl, useArt } from '../lib/art';
import { parseViewBox } from './geometry';
import { BRASS, IVORY, OIL, nightLand } from './palette';

const ITEMS = 120;

// Small deterministic generator: the same track always gets the same scenery.
function seededRandom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function scatter(box, seed, count = ITEMS) {
  const random = seededRandom(seed);
  return Array.from({ length: count }, (_, i) => ({
    key: i,
    x: box.x + random() * box.w,
    y: box.y + random() * box.h,
    size: random(),
  }));
}

const Trees = ({ items, base = 10, fill, light }) =>
  items.map((t) => (
    <g key={t.key} opacity="0.9">
      <circle cx={t.x} cy={t.y} r={base + t.size * 9} fill={fill} />
      <circle cx={t.x - 3} cy={t.y - 3} r={(base + t.size * 9) * 0.6} fill={light} />
    </g>
  ));

function Street({ box, land }) {
  return scatter(box, 11, 70).map((t) => (
    <g key={t.key}>
      <rect x={t.x} y={t.y} width={34 + t.size * 40} height={24 + t.size * 30} fill="#3a3b42" />
      <rect x={t.x + 4} y={t.y + 4} width={26 + t.size * 40} height={16 + t.size * 30}
        fill={land} opacity="0.7" />
    </g>
  ));
}

function Desert({ box }) {
  return scatter(box, 23).map((t) => (
    <g key={t.key}>
      <ellipse cx={t.x} cy={t.y} rx={14 + t.size * 40} ry={5 + t.size * 10}
        fill="#5a4426" opacity="0.4" />
      {t.key % 8 === 0 && (
        <path d={`M${t.x} ${t.y}v-22m0 10h-8v-8m8 10h8v-9`}
          stroke="#31472b" strokeWidth="4" fill="none" />
      )}
    </g>
  ));
}

function Fields({ box }) {
  return scatter(box, 31, 40).map((t) => (
    <g key={t.key} transform={`rotate(${(t.key % 3) * 12 - 12} ${t.x} ${t.y})`}>
      <rect x={t.x} y={t.y} width={90 + t.size * 90} height={44 + t.size * 40}
        fill={t.key % 2 ? '#26331f' : '#2d3a24'} stroke="#3e5232" strokeWidth="2" opacity="0.8" />
      <path d={`M${t.x} ${t.y + 14}h140M${t.x} ${t.y + 28}h140`}
        stroke="#3e5232" strokeWidth="1.5" opacity="0.6" />
    </g>
  ));
}

function Airfield({ box }) {
  const { x, y, w, h } = box;
  return (
    <g>
      <path
        d={`M${x + w * 0.26} ${y + h * 0.5}H${x + w * 0.5}M${x + w * 0.37} ${y + h * 0.38}V${y + h * 0.68}`}
        stroke="#34383a" strokeWidth="30" opacity="0.7" />
      <path d={`M${x + w * 0.26} ${y + h * 0.5}H${x + w * 0.5}`} stroke={IVORY} strokeWidth="2"
        strokeDasharray="14 16" opacity="0.45" />
      {scatter(box, 41, 5).map((t) => (
        <g key={t.key} transform={`translate(${x + w * 0.62 + t.key * 60} ${y + h * 0.84})`}>
          <path d="M0 24V10Q24-14 48 10V24Z" fill="#2f3033" stroke="#4a4d57" strokeWidth="2" />
        </g>
      ))}
    </g>
  );
}

function Forest({ box }) {
  return <Trees items={scatter(box, 53, 140)} base={9} fill="#1d3a26" light="#27482f" />;
}

function Coast({ box }) {
  const { x, y, w, h } = box;
  const shore = `M${x} ${y + h * 0.82}Q${x + w * 0.25} ${y + h * 0.74} ${x + w * 0.5} ${y + h * 0.83}`
    + `T${x + w} ${y + h * 0.8}V${y + h}H${x}Z`;
  return (
    <g>
      <path d={shore} fill="#173646" />
      <path d={shore} fill="none" stroke={IVORY} strokeWidth="4" opacity="0.3" />
      {scatter(box, 61, 30).map((t) => (
        <path key={t.key} d={`M${t.x} ${y + h * 0.88 + t.size * 60}q12-8 24 0t24 0`}
          stroke={IVORY} strokeWidth="2.5" fill="none" opacity="0.22" />
      ))}
      <Trees items={scatter({ x, y, w, h: h * 0.7 }, 67, 40)} base={7} fill="#1f3d2a" light="#2a4d35" />
    </g>
  );
}

function Hills({ box }) {
  return scatter(box, 71, 14).map((t) => (
    <g key={t.key} fill="none" stroke="#3a4a30" strokeWidth="2" opacity="0.6">
      {[1, 0.72, 0.46, 0.22].map((k) => (
        <ellipse key={k} cx={t.x} cy={t.y} rx={(70 + t.size * 90) * k} ry={(40 + t.size * 50) * k} />
      ))}
    </g>
  ));
}

const THEMES = { street: Street, desert: Desert, fields: Fields, airfield: Airfield,
  forest: Forest, coast: Coast, hills: Hills };

function Frame({ box }) {
  const margin = 16;
  return (
    <rect x={box.x + margin} y={box.y + margin} width={box.w - margin * 2}
      height={box.h - margin * 2} fill="none" stroke={BRASS} strokeWidth="2" opacity="0.35"
      pointerEvents="none" />
  );
}

/**
 * Backdrop of the board: the community image under a light dusk vignette (at most 25% dark), or a
 * drawn night landscape in the style of the track's `theme`.
 */
function Scenery({ track }) {
  const shadeId = useId();
  const box = useMemo(() => parseViewBox(track), [track]);
  const Theme = THEMES[track.theme];
  const artUrl = track.image ? '' : boardArtUrl(track.theme);
  const hasArt = useArt(artUrl);
  return (
    <g aria-hidden="true">
      <defs>
        <radialGradient id={shadeId} cx="50%" cy="50%" r="75%">
          <stop offset="0%" stopColor={OIL} stopOpacity="0.06" />
          <stop offset="60%" stopColor={OIL} stopOpacity="0.1" />
          <stop offset="100%" stopColor={OIL} stopOpacity={hasArt || track.image ? 0.25 : 0.45} />
        </radialGradient>
      </defs>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={nightLand(track)} />
      {track.image ? (
        <image href={track.image} x={box.x} y={box.y} width={box.w} height={box.h}
          preserveAspectRatio="none" />
      ) : (
        <>
          {hasArt ? (
            <image href={artUrl} x={box.x} y={box.y} width={box.w} height={box.h}
              preserveAspectRatio="xMidYMid slice" />
          ) : (
            Theme && <Theme box={box} land={nightLand(track)} />
          )}
          <Frame box={box} />
        </>
      )}
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        fill={`url(#${shadeId})`}
        pointerEvents="none"
      />
    </g>
  );
}

export default memo(Scenery);
