import { useLayoutEffect, useMemo, useRef } from 'react';
import { parseViewBox } from './geometry';
import { createViewController } from './viewController';

const BUTTON_ZOOM_FACTOR = 1.5;

/**
 * Zoom and pan for a board SVG (`svgRef`) inside its frame (`boxRef`, focusable, fixed size).
 * Returns stable camera controls and `screenX(point)`, normalized to the board frame. A new track or a change of
 * `reducedMotion` rebuilds the controller and shows the whole track again.
 */
export default function useBoardView({ svgRef, boxRef, track, reducedMotion }) {
  const controller = useRef(null);

  useLayoutEffect(() => {
    controller.current = createViewController({
      svg: svgRef.current,
      box: boxRef.current,
      viewBox: parseViewBox(track),
      reducedMotion,
    });
    return () => {
      controller.current.destroy();
      controller.current = null;
    };
  }, [svgRef, boxRef, track, reducedMotion]);

  return useMemo(
    () => ({
      zoomIn: () => controller.current?.zoomBy(BUTTON_ZOOM_FACTOR),
      zoomOut: () => controller.current?.zoomBy(1 / BUTTON_ZOOM_FACTOR),
      reset: () => controller.current?.reset(),
      focusOn: (point) => controller.current?.focusOn(point),
      screenX: (point) => controller.current?.screenX(point) ?? 0.5,
      follow: (point) => controller.current?.follow(point),
      release: () => controller.current?.release(),
    }),
    [],
  );
}
