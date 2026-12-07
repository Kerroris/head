// Zoom and pan of the board, written straight to the SVG `viewBox` so wheel, drag and pinch never
// re-render React. The visible window always has the aspect of the box, so nothing is letterboxed.
import { animate } from 'framer-motion';

const MAX_ZOOM = 6;
const GLIDE_SECONDS = 0.5;
const WHEEL_SENSITIVITY = 0.0015;
const LINE_HEIGHT_PX = 16;
const KEY_PAN_RATIO = 0.15;
const KEY_ZOOM_FACTOR = 1.4;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, t) => from + (to - from) * t;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Controls the view of `svg` inside `box` for a board of `viewBox` ({ x, y, w, h }).
 * Returns `{ zoomBy, reset, focusOn, destroy }`; call `destroy` to remove every listener.
 */
export function createViewController({ svg, box, viewBox, reducedMotion }) {
  const { x: originX, y: originY, w: boardW, h: boardH } = viewBox;
  const pointers = new Map();
  let boxSize = { w: box.clientWidth || 1, h: box.clientHeight || 1 };
  let glide = null;
  let view = null;

  const fitWidth = () => Math.max(boardW, (boardH * boxSize.w) / boxSize.h);

  function clampView({ cx, cy, w }) {
    const width = clamp(w, fitWidth() / MAX_ZOOM, fitWidth());
    const height = (width * boxSize.h) / boxSize.w;
    const fitsX = width >= boardW;
    const fitsY = height >= boardH;
    return {
      w: width,
      h: height,
      cx: fitsX ? originX + boardW / 2 : clamp(cx, originX + width / 2, originX + boardW - width / 2),
      cy: fitsY ? originY + boardH / 2 : clamp(cy, originY + height / 2, originY + boardH - height / 2),
    };
  }

  function apply() {
    svg.setAttribute('viewBox', `${view.cx - view.w / 2} ${view.cy - view.h / 2} ${view.w} ${view.h}`);
  }

  function setView(target) {
    view = clampView(target);
    apply();
  }

  function stopGlide() {
    if (glide) glide.stop();
    glide = null;
  }

  function glideTo(target) {
    stopGlide();
    const goal = clampView(target);
    if (reducedMotion) {
      setView(goal);
      return;
    }
    const start = view;
    glide = animate(0, 1, {
      duration: GLIDE_SECONDS,
      ease: 'easeInOut',
      onUpdate: (t) =>
        setView({
          cx: mix(start.cx, goal.cx, t),
          cy: mix(start.cy, goal.cy, t),
          w: mix(start.w, goal.w, t),
        }),
    });
  }

  function toBoardPoint(clientX, clientY) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return { x: view.cx, y: view.cy };
    return new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  }

  function zoomAt(factor, clientX, clientY) {
    const anchor = toBoardPoint(clientX, clientY);
    const width = clamp(view.w / factor, fitWidth() / MAX_ZOOM, fitWidth());
    const ratio = width / view.w;
    setView({
      cx: anchor.x - (anchor.x - view.cx) * ratio,
      cy: anchor.y - (anchor.y - view.cy) * ratio,
      w: width,
    });
  }

  function panByPixels(dx, dy) {
    const scale = svg.getScreenCTM()?.a || 1;
    setView({ cx: view.cx - dx / scale, cy: view.cy - dy / scale, w: view.w });
  }

  function handleWheel(event) {
    event.preventDefault();
    stopGlide();
    const pixels = event.deltaMode === 1 ? event.deltaY * LINE_HEIGHT_PX : event.deltaY;
    zoomAt(Math.exp(-pixels * WHEEL_SENSITIVITY), event.clientX, event.clientY);
  }

  function handlePointerDown(event) {
    stopGlide();
    svg.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  function handlePointerMove(event) {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const current = { x: event.clientX, y: event.clientY };
    if (pointers.size === 1) {
      panByPixels(current.x - last.x, current.y - last.y);
    } else if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)[1];
      const before = distance(last, other);
      const after = distance(current, other);
      if (before > 0) zoomAt(after / before, (current.x + other.x) / 2, (current.y + other.y) / 2);
    }
    pointers.set(event.pointerId, current);
  }

  function handlePointerEnd(event) {
    pointers.delete(event.pointerId);
  }

  function zoomBy(factor) {
    glideTo({ cx: view.cx, cy: view.cy, w: view.w / factor });
  }

  function reset() {
    glideTo({ cx: originX + boardW / 2, cy: originY + boardH / 2, w: fitWidth() });
  }

  function focusOn(point, zoom = 2.6) {
    glideTo({ cx: point.x, cy: point.y, w: fitWidth() / zoom });
  }

  function handleKeyDown(event) {
    if (event.target !== box) return;
    const step = view.w * KEY_PAN_RATIO;
    const actions = {
      ArrowLeft: () => glideTo({ ...view, cx: view.cx - step }),
      ArrowRight: () => glideTo({ ...view, cx: view.cx + step }),
      ArrowUp: () => glideTo({ ...view, cy: view.cy - step }),
      ArrowDown: () => glideTo({ ...view, cy: view.cy + step }),
      '+': () => zoomBy(KEY_ZOOM_FACTOR),
      '=': () => zoomBy(KEY_ZOOM_FACTOR),
      '-': () => zoomBy(1 / KEY_ZOOM_FACTOR),
      0: reset,
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  const observer = new ResizeObserver(([entry]) => {
    const wasFitting = view.w >= fitWidth() - 0.5;
    boxSize = { w: entry.contentRect.width || 1, h: entry.contentRect.height || 1 };
    setView(wasFitting ? { cx: view.cx, cy: view.cy, w: fitWidth() } : view);
  });

  setView({ cx: originX + boardW / 2, cy: originY + boardH / 2, w: fitWidth() });
  observer.observe(box);
  svg.addEventListener('wheel', handleWheel, { passive: false });
  svg.addEventListener('pointerdown', handlePointerDown);
  svg.addEventListener('pointermove', handlePointerMove);
  svg.addEventListener('pointerup', handlePointerEnd);
  svg.addEventListener('pointercancel', handlePointerEnd);
  box.addEventListener('keydown', handleKeyDown);

  return {
    zoomBy,
    reset,
    focusOn,
    destroy() {
      stopGlide();
      observer.disconnect();
      svg.removeEventListener('wheel', handleWheel);
      svg.removeEventListener('pointerdown', handlePointerDown);
      svg.removeEventListener('pointermove', handlePointerMove);
      svg.removeEventListener('pointerup', handlePointerEnd);
      svg.removeEventListener('pointercancel', handlePointerEnd);
      box.removeEventListener('keydown', handleKeyDown);
    },
  };
}
