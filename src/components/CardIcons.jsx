// Own card glyphs, drawn as single-colour SVG paths in a 24x24 box. Decorative: the card carries the label.

/** Flame of a heat card. Paths only, to nest inside any <svg viewBox="0 0 24 24">. */
export function HeatGlyph({ color = 'currentColor' }) {
  return (
    <path
      d="M12 2C13 6 18 8 18 14.2A6 6 0 0 1 6 14.2C6 11.4 7.6 10 8.6 8.2C9.2 10 10.2 10.6 10.8 10.4C10 7.4 10.6 4.4 12 2ZM12 12.4C11.2 14 10 14.6 10 16.2A2 2 0 0 0 14 16.2C14 14.6 12.8 14 12 12.4Z"
      fill={color}
      fillRule="evenodd"
    />
  );
}

/** Pressure gauge with its needle in the red, for a stress card. */
export function StressGlyph({ color = 'currentColor' }) {
  return (
    <g fill="none" stroke={color} strokeLinecap="round">
      <path d="M4.2 17.4A9 9 0 1 1 19.8 17.4" strokeWidth="2.6" />
      <path d="M12 14.6L17.2 8.4" strokeWidth="2.6" />
      <circle cx="12" cy="14.6" r="1.9" fill={color} stroke="none" />
      <path d="M7 20.6H17" strokeWidth="2.2" />
    </g>
  );
}

/** Small padlock for a card that cannot be played now. */
export function LockGlyph({ color = 'currentColor' }) {
  return (
    <g fill={color}>
      <path d="M8 10V7.5A4 4 0 0 1 16 7.5V10H14V7.5A2 2 0 0 0 10 7.5V10Z" />
      <rect x="5.5" y="10" width="13" height="10.5" rx="2" />
    </g>
  );
}
