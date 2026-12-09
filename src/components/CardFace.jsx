import { cardArtKey, cardArtUrl, useArt } from '../lib/art.js';
import { cardArtPosition, cardKind } from '../lib/cards.js';
import { HeatGlyph, StressGlyph } from './CardIcons.jsx';

const OIL = 'var(--color-oil)';
const IVORY = 'var(--color-ivory)';
const BRASS = 'var(--color-brass)';
const BRASS_LIGHT = 'var(--color-brass-light)';
const DISPLAY = { fontFamily: 'var(--font-display)', fontWeight: 800, fontStretch: '75%' };

// Fill of the roundel and the band, and the ink drawn on it (contrast >= 4.5:1 for every pair).
const TYPES = {
  speed: { fill: 'var(--color-rosso)', ink: IVORY, ring: BRASS },
  upgrade: { fill: BRASS, ink: OIL, ring: BRASS_LIGHT },
  heat: { fill: 'var(--color-ember)', ink: OIL, ring: BRASS },
  stress: { fill: 'var(--color-stress)', ink: OIL, ring: BRASS },
};
const GLYPHS = { heat: HeatGlyph, stress: StressGlyph };
// Band geometry in the 100x150 box. Compact cards (about 64 px wide) get a taller band and bigger
// type with no glyph (the roundel shows it), so every label stays readable at that size.
const BANDS = {
  full: { y: 126, size: 14, spacing: 0.6, baseline: 142.6 },
  compact: { y: 118, size: 20, spacing: 0, baseline: 141 },
};
const COMPACT_MAX_TEXT = 90;

/** Colour family of a card: speed, upgrade, heat or stress. */
export const cardTone = (card) => (card.type === 'speed' && card.upgrade ? 'upgrade' : card.type);

function Roundel({ card, tone }) {
  const Glyph = GLYPHS[card.type];
  return (
    <g>
      <circle cx="25" cy="25" r="23.5" fill={OIL} opacity="0.55" />
      <circle cx="25" cy="25" r="21" fill={tone.fill} stroke={tone.ring} strokeWidth="1.6" />
      <circle cx="25" cy="25" r="18.4" fill="none" stroke={OIL} strokeWidth="0.6" opacity="0.35" />
      {Glyph ? (
        <svg x="11" y="11" width="28" height="28" viewBox="0 0 24 24"><Glyph color={tone.ink} /></svg>
      ) : (
        <text x="25" y="42.5" fontSize="50" textAnchor="middle" fill={tone.ink} style={DISPLAY}>
          {card.value}
        </text>
      )}
    </g>
  );
}

function Band({ card, tone, compact }) {
  const band = compact ? BANDS.compact : BANDS.full;
  const Glyph = compact ? null : GLYPHS[card.type];
  const label = cardKind(card).toUpperCase();
  // Only VELOCIDAD can outgrow a compact band; squeeze it to fit instead of clipping it.
  const squeeze = compact && label.length > 6
    ? { textLength: COMPACT_MAX_TEXT, lengthAdjust: 'spacingAndGlyphs' }
    : {};
  return (
    <g>
      <rect x="0" y={band.y} width="100" height={150 - band.y} fill={tone.fill} />
      <rect x="0" y={band.y} width="100" height="1" fill={BRASS_LIGHT} opacity="0.7" />
      {Glyph && (
        <svg x="16" y="131" width="14" height="14" viewBox="0 0 24 24"><Glyph color={tone.ink} /></svg>
      )}
      <text
        x={Glyph ? 57 : 50}
        y={band.baseline}
        fontSize={band.size}
        letterSpacing={band.spacing}
        textAnchor="middle"
        fill={tone.ink}
        style={DISPLAY}
        {...squeeze}
      >
        {label}
      </text>
    </g>
  );
}

/**
 * Face of a card (2:3): full-bleed art (or the atlas while the art is missing), a value roundel in the
 * top-left corner and a type band at the bottom. Decorative; the parent names the card. Scales with its
 * width. `compact` draws a bigger band for small cards (revealed cards).
 */
export default function CardFace({ card, compact = false }) {
  const url = cardArtUrl(cardArtKey(card));
  const hasArt = useArt(url);
  const tone = TYPES[cardTone(card)];
  return (
    <span aria-hidden="true" className="relative block aspect-[2/3] w-full overflow-hidden bg-carbon">
      {hasArt ? (
        <img src={url} alt="" decoding="async" draggable="false" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span
          className="absolute inset-0"
          style={{
            backgroundImage: 'url(/assets/card-art.webp)',
            backgroundSize: '300% 200%',
            backgroundPosition: cardArtPosition(card),
          }}
        />
      )}
      <span className="absolute inset-0 bg-[radial-gradient(circle_at_0_0,rgb(0_0_0/0.55),transparent_45%)]" />
      <span className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
      <svg viewBox="0 0 100 150" className="absolute inset-0 h-full w-full">
        <Roundel card={card} tone={tone} />
        <Band card={card} tone={tone} compact={compact} />
        <rect x="0.75" y="0.75" width="98.5" height="148.5" rx="4" fill="none" stroke={IVORY} strokeWidth="0.8" opacity="0.14" />
      </svg>
    </span>
  );
}
