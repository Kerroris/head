// Own heat and stress icons, drawn as SVG paths in a 24x24 box. Decorative: the card carries the label.
const INK = '#19150f';

/** Paths only, to nest inside any <svg viewBox="0 0 24 24">. */
export function HeatGlyph() {
  return (
    <>
      <path
        d="M12 2C13 6 18 8 18 14.2A6 6 0 0 1 6 14.2C6 11.4 7.6 10 8.6 8.2C9.2 10 10.2 10.6 10.8 10.4C10 7.4 10.6 4.4 12 2Z"
        fill="#e6bd5c"
        stroke={INK}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path
        d="M12 11.6C13 13 14.4 13.8 14.4 15.8A2.4 2.4 0 0 1 9.6 15.8C9.6 14.4 11 13.8 12 11.6Z"
        fill="#c4271d"
      />
    </>
  );
}

export function StressGlyph() {
  return (
    <>
      <path
        d="M8.2 2H15.8L22 8.2V15.8L15.8 22H8.2L2 15.8V8.2Z"
        fill="#c4271d"
        stroke={INK}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="M12 6.2V13.4" stroke="#f4ecd6" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="12" cy="17" r="1.7" fill="#f4ecd6" />
    </>
  );
}
