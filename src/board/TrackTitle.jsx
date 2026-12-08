/**
 * Name plate of a drawn circuit, in the top left corner of the board frame (outside the SVG, so the
 * road never covers it). Community boards print their own title, so they get none.
 */
export default function TrackTitle({ track }) {
  if (track.image) return null;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-2 top-2 max-w-[42%] border-2 border-[#20272d] bg-[#f7f0dc]/90
        px-2 py-1 text-[#20272d] shadow-sm"
    >
      <p className="truncate font-serif text-[11px] font-extrabold uppercase tracking-[0.06em] sm:text-sm sm:tracking-[0.18em]">
        {track.name}
      </p>
      {track.subtitle && (
        <p className="hidden truncate text-[10px] font-semibold uppercase tracking-[0.14em] sm:block">
          {track.subtitle}
        </p>
      )}
    </div>
  );
}
