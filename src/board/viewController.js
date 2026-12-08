// Zoom and pan of the board, written straight to the SVG `viewBox` so wheel, drag and pinch never
// re-render React. The visible window always has the aspect of the box, so nothing is letterboxed.
import { animate } from 'framer-motion';

const MAX_ZOOM = 6;
const GLIDE_SECONDS = 0.5;
const WHEEL_SENSITIVITY = 0.0015;
const LINE_HEIGHT_PX = 16;
const KEY_PAN_RATIO = 0.15;
const KEY_ZOOM_FACTOR = 1.4;
const TAP_RADIUS = 20;
const TAP_MOVE = 8;
const DOUBLE_TAP_MS = 300;
// Camera that follows a moving car: it only starts if the person has not touched the board for a few
// seconds, eases toward the car and goes back to where it was shortly after the last car stops.
const USER_IDLE_MS = 4000;
const FOLLOW_EASE_MS = 140;
const RETURN_DELAY_MS = 650;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, t) => from + (to - from) * t;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Controls the view of `svg` inside `box` for a board of `viewBox` ({ x, y, w, h }).
 * Call `destroy` to remove every
 * listener. `follow(point)` is called every frame while a car moves and `release()` when it stops.
 */
export function createViewController({ svg, box, viewBox, reducedMotion }) {
  const { x: originX, y: originY, w: boardW, h: boardH } = viewBox;
  const pointers = new Map();
  let boxSize = { w: box.clientWidth || 1, h: box.clientHeight || 1 };
  let glide = null;
  let glideGoal = null;
  let view = null;
  let lastZoom = null;
  let tap = null;
  let lastTap = null;
  let lastUserAt = -Infinity;
  let following = null;
  let followedAt = 0;
  let returnTimer = 0;
  let writeFrame = 0;

  const fitWidth = () => Math.max(boardW, (boardH * boxSize.w) / boxSize.h);
  const zoomOf = (target) => fitWidth() / target.w;
  const isZoomed = (target) => zoomOf(target) > 1.001;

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
    glideGoal = null;
  }

  function glideTo(target) {
    stopGlide();
    const goal = clampView(target);
    if (reducedMotion) {
      setView(goal);
      return;
    }
    const start = view;
    glideGoal = goal;
    glide = animate(0, 1, {
      duration: GLIDE_SECONDS,
      ease: 'easeInOut',
      onUpdate: (t) =>
        setView({
          cx: mix(start.cx, goal.cx, t),
          cy: mix(start.cy, goal.cy, t),
          w: mix(start.w, goal.w, t),
        }),
      onComplete: () => {
        glide = null;
        glideGoal = null;
      },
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
    if (reducedMotion || !lastZoom || !isZoomed(view) || pointers.size || now - lastUserAt < USER_IDLE_MS) return;
    window.clearTimeout(returnTimer);
    if (!following) {
      stopGlide();
      following = { start: view };
      followedAt = now;
    }
    const ease = 1 - Math.exp(-Math.min(now - followedAt, 100) / FOLLOW_EASE_MS);
    followedAt = now;
    setView({
      cx: mix(view.cx, point.x, ease),
      cy: mix(view.cy, point.y, ease),
      w: view.w,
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

  function rememberZoom(target) {
    if (isZoomed(target)) lastZoom = { cx: target.cx, cy: target.cy, zoom: zoomOf(target) };
  }

  function glideUserView(target) {
    rememberZoom(clampView(target));
    glideTo(target);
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
    rememberZoom(view);
  }

  function panByPixels(dx, dy) {
    const scale = (svg.getBoundingClientRect().width || 1) / view.w;
    setView({ cx: view.cx - dx / scale, cy: view.cy - dy / scale, w: view.w });
    rememberZoom(view);
  }

  function handleWheel(event) {
    event.preventDefault();
    noteUser();
    stopGlide();
    const pixels = event.deltaMode === 1 ? event.deltaY * LINE_HEIGHT_PX : event.deltaY;
    zoomAt(Math.exp(-pixels * WHEEL_SENSITIVITY), event.clientX, event.clientY);
  }

  function handlePointerDown(event) {
    if (event.button !== 0) return;
    noteUser();
    svg.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    tap = pointers.size ? null : { ...point, id: event.pointerId, at: performance.now() };
    if (pointers.size) {
      stopGlide();
      lastTap = null;
    }
    pointers.set(event.pointerId, point);
  }

  function handlePointerMove(event) {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    const current = { x: event.clientX, y: event.clientY };
    if (tap) {
      if (distance(tap, current) <= TAP_MOVE) return;
      stopGlide();
      tap = null;
      lastTap = null;
    }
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
    if (tap?.id !== event.pointerId) return;
    const point = { x: event.clientX, y: event.clientY, at: performance.now() };
    const isTap = event.type === 'pointerup' && point.at - tap.at < DOUBLE_TAP_MS
      && distance(point, tap) <= TAP_MOVE;
    tap = null;
    if (isTap && lastTap && point.at - lastTap.at < DOUBLE_TAP_MS && distance(point, lastTap) <= TAP_RADIUS) {
      lastTap = null;
      if (isZoomed(glideGoal ?? view)) reset();
      else if (lastZoom) glideUserView({ ...lastZoom, w: fitWidth() / lastZoom.zoom });
      else zoomBy(KEY_ZOOM_FACTOR);
      return;
    }
    lastTap = isTap ? point : null;
  }

  function zoomBy(factor) {
    noteUser();
    const target = glideGoal ?? view;
    glideUserView({ ...target, w: target.w / factor });
  }

  function reset() {
    noteUser();
    glideTo({ cx: originX + boardW / 2, cy: originY + boardH / 2, w: fitWidth() });
  }

  function focusOn(point) {
    noteUser();
    const target = glideGoal ?? view;
    const zoom = isZoomed(target) ? zoomOf(target) : 2.6;
    glideUserView({ cx: point.x, cy: point.y, w: fitWidth() / zoom });
  }

  function handleKeyDown(event) {
    if (event.target !== box) return;
    const step = view.w * KEY_PAN_RATIO;
    const actions = {
      ArrowLeft: () => glideUserView({ ...view, cx: view.cx - step }),
      ArrowRight: () => glideUserView({ ...view, cx: view.cx + step }),
      ArrowUp: () => glideUserView({ ...view, cy: view.cy - step }),
      ArrowDown: () => glideUserView({ ...view, cy: view.cy + step }),
      '+': () => zoomBy(KEY_ZOOM_FACTOR),
      '=': () => zoomBy(KEY_ZOOM_FACTOR),
      '-': () => zoomBy(1 / KEY_ZOOM_FACTOR),
      0: reset,
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    noteUser();
    action();
  }

  const observer = new ResizeObserver(([entry]) => {
    const size = { w: entry.contentRect.width || 1, h: entry.contentRect.height || 1 };
    if (size.w === boxSize.w && size.h === boxSize.h) return;
    const oldFitWidth = fitWidth();
    const target = glideGoal ?? view;
    stopGlide();
    boxSize = size;
    const ratio = fitWidth() / oldFitWidth;
    if (following) following.start = clampView({ ...following.start, w: following.start.w * ratio });
    setView({ ...target, w: target.w * ratio });
  });

  setView({ cx: originX + boardW / 2, cy: originY + boardH / 2, w: fitWidth() });
  write();
  observer.observe(box);
  svg.addEventListener('wheel', handleWheel, { passive: false });
  svg.addEventListener('pointerdown', handlePointerDown);
  svg.addEventListener('pointermove', handlePointerMove);
  svg.addEventListener('pointerup', handlePointerEnd);
  svg.addEventListener('pointercancel', handlePointerEnd);
  svg.addEventListener('lostpointercapture', handlePointerEnd);
  box.addEventListener('keydown', handleKeyDown);

  return {
    zoomBy,
    reset,
    focusOn,
    screenX: (point) => 0.5 + (point.x - view.cx) / view.w,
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
      svg.removeEventListener('lostpointercapture', handlePointerEnd);
      box.removeEventListener('keydown', handleKeyDown);
    },
  };
}
