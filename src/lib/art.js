// Original artwork in /assets/art (cards, boards, hero, emblem) with a graceful fallback: every
// piece is probed once and the UI keeps its drawn version until the file is known to exist.
import { useEffect, useState } from 'react';

const ART_ROOT = '/assets/art';
const BOARD_FILES = {
  desert: 'desert',
  fields: 'fields',
  forest: 'forest',
  coast: 'coast-harbour',
  hills: 'hills-vineyards',
  airfield: 'airfield',
  street: 'city-street',
};

export const HERO_URL = ART_ROOT + '/hero.webp';
export const EMBLEM_URL = ART_ROOT + '/emblem.webp';
export const CARD_BACK_URL = ART_ROOT + '/cards/back.webp';

export const cardArtUrl = (key) => ART_ROOT + '/cards/' + key + '.webp';

// Team car portraits (640x400, transparent), in the order of TEAM_COLORS in board/palette.js.
const TEAM_CARS = [
  { file: 'red', name: 'rojo' },
  { file: 'blue', name: 'azul' },
  { file: 'yellow', name: 'amarillo' },
  { file: 'green', name: 'verde' },
  { file: 'purple', name: 'morado' },
  { file: 'orange', name: 'naranja' },
  { file: 'silver', name: 'plateado' },
  { file: 'black', name: 'negro' },
  { file: 'teal', name: 'turquesa' },
  { file: 'pink', name: 'rosa' },
];
export const TEAM_CAR_COUNT = TEAM_CARS.length;

/** Image path of the car of team `id`, or null for teams without a portrait. */
export const teamCarArt = (id) => (TEAM_CARS[id] ? ART_ROOT + '/cars/' + TEAM_CARS[id].file + '.webp' : null);

/** Spanish name of the colour of team `id`, for alt texts; empty for teams without a portrait. */
export const teamCarName = (id) => (TEAM_CARS[id] ? TEAM_CARS[id].name : '');

/** Board texture of a track theme, or '' when the theme has none. */
export const boardArtUrl = (theme) => (
  BOARD_FILES[theme] ? ART_ROOT + '/boards/' + BOARD_FILES[theme] + '.webp' : ''
);

/** Art file name of a card: speed-1..4, upgrade-0, upgrade-5, stress or heat. */
export function cardArtKey(card) {
  if (card.type === 'stress') return 'stress';
  if (card.type === 'heat') return 'heat';
  if (card.upgrade) return card.value >= 5 ? 'upgrade-5' : 'upgrade-0';
  return 'speed-' + Math.max(1, Math.min(4, card.value || 1));
}

const known = new Map();
const pending = new Map();

function probe(url) {
  if (known.has(url)) return Promise.resolve(known.get(url));
  if (!pending.has(url)) {
    pending.set(url, new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      image.src = url;
    }).then((exists) => {
      known.set(url, exists);
      pending.delete(url);
      return exists;
    }));
  }
  return pending.get(url);
}

/** True once `url` loaded as an image; false while loading, for an empty url or when it is missing. */
export function useArt(url) {
  const [found, setFound] = useState(() => (known.get(url) === true ? url : ''));
  useEffect(() => {
    if (!url) return undefined;
    let alive = true;
    probe(url).then((ok) => {
      if (alive && ok) setFound(url);
    });
    return () => {
      alive = false;
    };
  }, [url]);
  return Boolean(url) && found === url;
}
