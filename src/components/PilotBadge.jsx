import { readableInk, teamColor } from '../board/palette.js';

/** Round badge with the pilot's team colour and car number (id + 1). */
export default function PilotBadge({ id, size = 28 }) {
  const color = teamColor(id);
  return (
    <span
      aria-hidden="true"
      style={{ background: color, color: readableInk(color), width: size, height: size }}
      className="inline-grid shrink-0 place-items-center rounded-full border-2 border-ink text-xs font-black"
    >
      {id + 1}
    </span>
  );
}
