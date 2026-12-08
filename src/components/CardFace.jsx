import { cardArtKey, cardArtUrl, useArt } from '../lib/art.js';
import { cardArtPosition, cardKind } from '../lib/cards.js';
import { HeatGlyph, StressGlyph } from './CardIcons.jsx';

const INK = '#19150f';
const PAPER = '#f4ecd6';
const DISPLAY = "'Arial Narrow', 'Franklin Gothic Medium', 'Helvetica Neue', Impact, sans-serif";
const TONES = { speed: '#12301f', stress: '#c4271d', heat: INK, upgrade: '#8d6420' };

const NUMERAL = {
  fontFamily: DISPLAY,
  fontWeight: 900,
  textAnchor: 'middle',
  fill: PAPER,
  stroke: INK,
  strokeLinejoin: 'round',
  paintOrder: 'stroke',
};

function Roundel({ card }) {
  const isSpeed = card.type === 'speed';
  return (
    <g>
      <circle cx="17" cy="17" r="11.5" fill={PAPER} stroke={INK} strokeWidth="2" />
      {isSpeed && (
        <text x="17" y="23" fontSize="17" {...NUMERAL} fill={INK} stroke="none">{card.value}</text>
      )}
      {card.type === 'heat' && <svg x="8.5" y="8.5" width="17" height="17" viewBox="0 0 24 24"><HeatGlyph /></svg>}
      {card.type === 'stress' && <svg x="8.5" y="8.5" width="17" height="17" viewBox="0 0 24 24"><StressGlyph /></svg>}
    </g>
  );
}

function Centre({ card }) {
  if (card.type === 'heat') return <svg x="20" y="42" width="60" height="60" viewBox="0 0 24 24"><HeatGlyph /></svg>;
  if (card.type === 'stress') return <svg x="20" y="42" width="60" height="60" viewBox="0 0 24 24"><StressGlyph /></svg>;
  return (
    <text x="50" y="92" fontSize="58" strokeWidth="5" {...NUMERAL}>{card.value}</text>
  );
}

/**
 * Face of a card: original art (or the atlas while the art is missing) under our own frame, corner
 * roundels, a big numeral or icon and a ribbon. Decorative; the parent names the card. Scales with its width.
 */
export default function CardFace({ card, showRibbon = true }) {
  const key = cardArtKey(card);
  const url = cardArtUrl(key);
  const hasArt = useArt(url);
  const tone = TONES[card.upgrade && card.type === 'speed' ? 'upgrade' : card.type];
  return (
    <span aria-hidden="true" className="relative block aspect-[5/7] w-full overflow-hidden bg-paper-deep">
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
      <span className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/45 to-transparent" />
      <svg viewBox="0 0 100 140" className="absolute inset-0 h-full w-full">
        <rect x="2.5" y="2.5" width="95" height="135" rx="5" fill="none" stroke={PAPER} strokeWidth="2.4" />
        <rect x="6" y="6" width="88" height="128" rx="3" fill="none" stroke={INK} strokeWidth="0.9" opacity="0.55" />
        <Roundel card={card} />
        <g transform="rotate(180 50 70)"><Roundel card={card} /></g>
        <Centre card={card} />
        {showRibbon && (
          <g>
            <rect x="14" y="117" width="72" height="14" fill={tone} stroke={INK} strokeWidth="1.2" />
            <text
              x="50"
              y="127.4"
              fontSize="8.2"
              letterSpacing="1.6"
              fontFamily={DISPLAY}
              fontWeight="800"
              textAnchor="middle"
              fill={PAPER}
            >
              {cardKind(card).toUpperCase()}
            </text>
          </g>
        )}
      </svg>
    </span>
  );
}
