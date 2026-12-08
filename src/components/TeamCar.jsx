import { useState } from 'react';
import CarBody from '../board/CarBody.jsx';
import { carShape, teamColor } from '../board/palette.js';
import { teamCarArt, teamCarName } from '../lib/art.js';

const RATIO = 400 / 640;

/**
 * Portrait of a team's car (three-quarter view), `width` px wide with its height reserved so nothing
 * shifts while it loads. Teams without a portrait, or whose file fails to load, get the drawn board
 * car in their colour, which is always decorative. `decorative` hides a portrait from screen readers;
 * otherwise it is named "Auto del equipo <color>".
 */
export default function TeamCar({ id, width = 96, decorative = false, className = '' }) {
  const [failed, setFailed] = useState(false);
  const url = teamCarArt(id);
  const height = Math.round(width * RATIO);
  if (!url || failed) {
    return (
      <svg
        viewBox="-36 -20 66 40"
        width={width}
        height={height}
        aria-hidden="true"
        className={'shrink-0 ' + className}
      >
        <CarBody color={teamColor(id)} number={id + 1} shape={carShape(id)} />
      </svg>
    );
  }
  return (
    <img
      src={url}
      alt={decorative ? '' : 'Auto del equipo ' + teamCarName(id)}
      aria-hidden={decorative || undefined}
      width={width}
      height={height}
      loading="lazy"
      onError={() => setFailed(true)}
      decoding="async"
      draggable="false"
      className={'shrink-0 object-contain drop-shadow-[0_6px_6px_rgb(0_0_0/0.55)] ' + className}
    />
  );
}
