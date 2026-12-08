/**
 * Name plate of a drawn circuit, in the top left corner of the board frame (outside the SVG, so the
 * road never covers it). Community boards print their own title, so they get none.
 */
export default function TrackTitle({ track }) {
  if (track.image) return null;
  return (
    <div
      aria-hidden="true"
      className="board-track-title pointer-events-none absolute left-1 top-1 max-w-[42%] rounded-sm border-2 border-brass bg-carbon/75
        px-2 py-1 text-ivory shadow-sm"
    >
      <p className="display truncate text-xs tracking-[0.06em] sm:text-sm sm:tracking-[0.18em]">
        {track.name}
      </p>
      {track.subtitle && (
        <p className="hidden truncate text-xs font-semibold uppercase tracking-[0.14em] text-steel
          sm:block">
          {track.subtitle}
        </p>
      )}
    </div>
  );
}
