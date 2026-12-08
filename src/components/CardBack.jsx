import { CARD_BACK_URL, useArt } from '../lib/art.js';

const INK = '#19150f';
const PAPER = '#f4ecd6';
const BRASS = '#e6bd5c';

/** Back of a card: original art when present, otherwise a drawn poster back. Decorative. */
export default function CardBack() {
  const hasArt = useArt(CARD_BACK_URL);
  if (hasArt) {
    return (
      <img
        src={CARD_BACK_URL}
        alt=""
        aria-hidden="true"
        decoding="async"
        draggable="false"
        className="block aspect-[5/7] w-full border-2 border-ink object-cover"
      />
    );
  }
  return (
    <svg viewBox="0 0 100 140" aria-hidden="true" className="block aspect-[5/7] w-full border-2 border-ink">
      <rect width="100" height="140" fill="#c4271d" />
      <rect x="6" y="6" width="88" height="128" fill="none" stroke={BRASS} strokeWidth="2.4" />
      <rect x="10" y="10" width="80" height="120" fill="none" stroke={PAPER} strokeWidth="0.8" opacity="0.7" />
      <path d="M10 70H90" stroke={PAPER} strokeWidth="14" opacity="0.14" />
      <circle cx="50" cy="70" r="22" fill={PAPER} stroke={INK} strokeWidth="2.4" />
      <text
        x="50"
        y="77"
        fontSize="22"
        fontWeight="900"
        textAnchor="middle"
        fill="#c4271d"
        fontFamily="'Arial Narrow', Impact, sans-serif"
      >
        MR
      </text>
    </svg>
  );
}
