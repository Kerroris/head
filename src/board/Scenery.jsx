import { memo, useId, useMemo } from 'react';
import { parseViewBox } from './geometry';

const INK = '#20272d';
const PAPER = '#f7f0dc';
const SERIF = "Georgia, 'Times New Roman', serif";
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
    <g key={t.key} opacity="0.85">
      <circle cx={t.x} cy={t.y} r={base + t.size * 9} fill={fill} />
      <circle cx={t.x - 3} cy={t.y - 3} r={(base + t.size * 9) * 0.6} fill={light} />
    </g>
  ));

function Street({ box, land }) {
  return scatter(box, 11, 70).map((t) => (
    <g key={t.key}>
      <rect x={t.x} y={t.y} width={34 + t.size * 40} height={24 + t.size * 30} fill="#c9bfa5" />
      <rect x={t.x + 4} y={t.y + 4} width={26 + t.size * 40} height={16 + t.size * 30}
        fill={land} opacity="0.6" />
    </g>
  ));
}

function Desert({ box }) {
  return scatter(box, 23).map((t) => (
    <g key={t.key}>
      <ellipse cx={t.x} cy={t.y} rx={14 + t.size * 40} ry={5 + t.size * 10}
        fill="#b98b4a" opacity="0.28" />
      {t.key % 8 === 0 && (
        <path d={`M${t.x} ${t.y}v-22m0 10h-8v-8m8 10h8v-9`}
          stroke="#5f7a45" strokeWidth="4" fill="none" />
      )}
    </g>
  ));
}

function Fields({ box }) {
  return scatter(box, 31, 40).map((t) => (
    <g key={t.key} transform={`rotate(${(t.key % 3) * 12 - 12} ${t.x} ${t.y})`}>
      <rect x={t.x} y={t.y} width={90 + t.size * 90} height={44 + t.size * 40}
        fill={t.key % 2 ? '#a9bb6b' : '#c7cf86'} stroke="#7f9556" strokeWidth="2" opacity="0.7" />
      <path d={`M${t.x} ${t.y + 14}h140M${t.x} ${t.y + 28}h140`}
        stroke="#7f9556" strokeWidth="1.5" opacity="0.5" />
    </g>
  ));
}

function Airfield({ box }) {
  const { x, y, w, h } = box;
  return (
    <g>
      <path
        d={`M${x + w * 0.26} ${y + h * 0.5}H${x + w * 0.5}M${x + w * 0.37} ${y + h * 0.38}V${y + h * 0.68}`}
        stroke="#8a907a" strokeWidth="30" opacity="0.5" />
      <path d={`M${x + w * 0.26} ${y + h * 0.5}H${x + w * 0.5}`} stroke={PAPER} strokeWidth="2"
        strokeDasharray="14 16" opacity="0.7" />
      {scatter(box, 41, 5).map((t) => (
        <g key={t.key} transform={`translate(${x + w * 0.62 + t.key * 60} ${y + h * 0.84})`}>
          <path d="M0 24V10Q24-14 48 10V24Z" fill="#cfc3a0" stroke="#8f7f5c" strokeWidth="2" />
        </g>
      ))}
    </g>
  );
}

function Forest({ box }) {
  return <Trees items={scatter(box, 53, 140)} base={9} fill="#4d7a47" light="#8aa863" />;
}

function Coast({ box }) {
  const { x, y, w, h } = box;
  const shore = `M${x} ${y + h * 0.82}Q${x + w * 0.25} ${y + h * 0.74} ${x + w * 0.5} ${y + h * 0.83}`
    + `T${x + w} ${y + h * 0.8}V${y + h}H${x}Z`;
  return (
    <g>
      <path d={shore} fill="#6fa6b8" />
      <path d={shore} fill="none" stroke={PAPER} strokeWidth="5" opacity="0.7" />
      {scatter(box, 61, 30).map((t) => (
        <path key={t.key} d={`M${t.x} ${y + h * 0.88 + t.size * 60}q12-8 24 0t24 0`}
          stroke={PAPER} strokeWidth="2.5" fill="none" opacity="0.55" />
      ))}
      <Trees items={scatter({ x, y, w, h: h * 0.7 }, 67, 40)} base={7} fill="#5b8f55" light="#97b36a" />
    </g>
  );
}

function Hills({ box }) {
  return scatter(box, 71, 14).map((t) => (
    <g key={t.key} fill="none" stroke="#7f8f52" strokeWidth="2" opacity="0.5">
      {[1, 0.72, 0.46, 0.22].map((k) => (
        <ellipse key={k} cx={t.x} cy={t.y} rx={(70 + t.size * 90) * k} ry={(40 + t.size * 50) * k} />
      ))}
    </g>
  ));
}

const THEMES = { street: Street, desert: Desert, fields: Fields, airfield: Airfield,
  forest: Forest, coast: Coast, hills: Hills };

function PosterFrame({ track, box }) {
  const [labelX, labelY] = track.label || [box.x + box.w / 2, box.y + box.h / 2];
  const margin = 16;
  return (
    <g pointerEvents="none">
      <text x={labelX} y={labelY} textAnchor="middle" fontFamily={SERIF} fontWeight="800"
        fontSize={track.name.length > 10 ? 40 : 52} fill={INK} opacity="0.3">
        {track.name.toUpperCase()}
      </text>
      <text x={labelX} y={labelY + 30} textAnchor="middle" fontFamily={SERIF} fontSize="14"
        letterSpacing="5" fill={INK} opacity="0.55">
        {track.subtitle ? track.subtitle.toUpperCase() : 'GRAND PRIX'}
      </text>
      <rect x={box.x + margin} y={box.y + margin} width={box.w - margin * 2} height={box.h - margin * 2}
        fill="none" stroke={INK} strokeWidth="3" opacity="0.7" />
      <rect x={box.x + margin + 7} y={box.y + margin + 7} width={box.w - margin * 2 - 14}
        height={box.h - margin * 2 - 14} fill="none" stroke={INK} strokeWidth="1" opacity="0.5" />
    </g>
  );
}

/**
 * Backdrop of the board: the community image under a paper vignette, or a drawn landscape in the
 * poster style of the track's `theme` and `land` colour.
 */
function Scenery({ track }) {
  const shadeId = useId();
  const box = useMemo(() => parseViewBox(track), [track]);
  const Theme = THEMES[track.theme];
  return (
    <g>
      <defs>
        <radialGradient id={shadeId} cx="50%" cy="50%" r="75%">
          <stop offset="60%" stopColor={INK} stopOpacity="0" />
          <stop offset="100%" stopColor={INK} stopOpacity="0.38" />
        </radialGradient>
      </defs>
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={track.land || '#b6c889'} />
      {track.image ? (
        <image href={track.image} x={box.x} y={box.y} width={box.w} height={box.h}
          preserveAspectRatio="none" />
      ) : (
        <>
          {Theme && <Theme box={box} land={track.land} />}
          <PosterFrame track={track} box={box} />
        </>
      )}
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill={`url(#${shadeId})`} pointerEvents="none" />
    </g>
  );
}

export default memo(Scenery);
