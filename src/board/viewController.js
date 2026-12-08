// Zoom and pan of the board, written straight to the SVG `viewBox` so wheel, drag and pinch never
// re-render React. The visible window always has the aspect of the box, so nothing is letterboxed.
import { animate } from 'framer-motion';

const MAX_ZOOM = 6;
const GLIDE_SECONDS = 0.5;
const WHEEL_SENSITIVITY = 0.0015;
const LINE_HEIGHT_PX = 16;
const KEY_PAN_RATIO = 0.15;
const KEY_ZOOM_FACTOR = 1.4;
// Camera that follows a moving car: it only starts if the person has not touched the board for a few
// seconds, eases toward the car and goes back to where it was shortly after the last car stops.
const USER_IDLE_MS = 4000;
const FOLLOW_ZOOM = 2.2;
const FOLLOW_EASE_MS = 140;
const RETURN_DELAY_MS = 650;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, t) => from + (to - from) * t;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Controls the view of `svg` inside `box` for a board of `viewBox` ({ x, y, w, h }).
 * Returns `{ zoomBy, reset, focusOn, follow, release, destroy }`; call `destroy` to remove every
 * listener. `follow(point)` is called every frame while a car moves and `release()` when it stops.
 */
export function createViewController({ svg, box, viewBox, reducedMotion }) {
  const { x: originX, y: originY, w: boardW, h: boardH } = viewBox;
  const pointers = new Map();
  let boxSize = { w: box.clientWidth || 1, h: box.clientHeight || 1 };
  let glide = null;
  let view = null;
  let lastUserAt = -Infinity;
  let following = null;
  let followedAt = 0;
  let returnTimer = 0;
  let writeFrame = 0;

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

  function write() {
    svg.setAttribute('viewBox', `${view.cx - view.w / 2} ${view.cy - view.h / 2} ${view.w} ${view.h}`);
  }

  // Several callers can move the camera in one frame (every moving car follows it): the viewBox is
  // written once per animation frame, the numbers in `view` are always current.
  function apply() {
    if (writeFrame) return;
    writeFrame = requestAnimationFrame(() => {
      writeFrame = 0;
      write();
    });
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

  // Any touch of the board by the person (drag, wheel, keys, buttons) takes the camera back from the car.
  function noteUser() {
    lastUserAt = performance.now();
    window.clearTimeout(returnTimer);
    following = null;
  }

  function follow(point) {
    const now = performance.now();
    if (reducedMotion || now - lastUserAt < USER_IDLE_MS) return;
    window.clearTimeout(returnTimer);
    if (!following) {
      stopGlide();
      following = { start: view, wasFitting: view.w >= fitWidth() - 0.5 };
      followedAt = now;
    }
    const ease = 1 - Math.exp(-Math.min(now - followedAt, 100) / FOLLOW_EASE_MS);
    followedAt = now;
    const width = following.wasFitting ? fitWidth() / FOLLOW_ZOOM : view.w;
    setView({
      cx: mix(view.cx, point.x, ease),
      cy: mix(view.cy, point.y, ease),
      w: mix(view.w, width, ease),
    });
  }

  function release() {
    if (!following) return;
    window.clearTimeout(returnTimer);
    returnTimer = window.setTimeout(() => {
      if (!following) return;
      const back = following.start;
      following = null;
      glideTo({ cx: back.cx, cy: back.cy, w: back.w });
    }, RETURN_DELAY_MS);
  }

  // Board point under a screen point, from the numbers in `view` (the DOM may lag one frame behind).
  function toBoardPoint(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: view.cx, y: view.cy };
    return {
      x: view.cx - view.w / 2 + ((clientX - rect.left) / rect.width) * view.w,
      y: view.cy - view.h / 2 + ((clientY - rect.top) / rect.height) * view.h,
    };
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
    const scale = (svg.getBoundingClientRect().width || 1) / view.w;
    setView({ cx: view.cx - dx / scale, cy: view.cy - dy / scale, w: view.w });
  }

  function handleWheel(event) {
    event.preventDefault();
    noteUser();
    stopGlide();
    const pixels = event.deltaMode === 1 ? event.deltaY * LINE_HEIGHT_PX : event.deltaY;
    zoomAt(Math.exp(-pixels * WHEEL_SENSITIVITY), event.clientX, event.clientY);
  }

  function handlePointerDown(event) {
    noteUser();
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
    noteUser();
    glideTo({ cx: view.cx, cy: view.cy, w: view.w / factor });
  }

  function reset() {
    noteUser();
    glideTo({ cx: originX + boardW / 2, cy: originY + boardH / 2, w: fitWidth() });
  }

  function focusOn(point, zoom = 2.6) {
    noteUser();
    glideTo({ cx: point.x, cy: point.y, w: fitWidth() / zoom });
  }

  function handleKeyDown(event) {
    if (event.target !== box) return;
    noteUser();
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
  write();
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
    follow,
    release,
    destroy() {
      window.clearTimeout(returnTimer);
      cancelAnimationFrame(writeFrame);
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
