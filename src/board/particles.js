// Pooled particle effects drawn into one SVG <g> over the board. Every particle is a pre-created
// node that is shown, moved and hidden again, so nothing is allocated while playing and the total is
// capped. The loop only runs while something is alive and stops by itself (and clears everything) when
// the tab is hidden. Sizes are in board units, multiplied by the track's drawing `unit`.

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_FRAME_SECONDS = 0.05;
const DOTS = 48;
const CONFETTI = 48;
const STREAKS = 28;
const SKIDS = 36;
const SKID_SECONDS = 6;
const MAX_DEFERRED = 12;

const SPARK_COLORS = ['#ffb347', '#ff7a1a', '#ffd9a0'];
const EXHAUST_COLOR = '#ff7a1a';
const CHEQUER_COLORS = ['#0d0c0b', '#efe7d6'];

const random = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const toRadians = (degrees) => (degrees * Math.PI) / 180;

function makePool(layer, tag, size, attributes) {
  const items = Array.from({ length: size }, () => {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
    node.setAttribute('visibility', 'hidden');
    layer.appendChild(node);
    return { node, alive: false, age: 0, life: 1 };
  });
  let cursor = 0;
  // A free item, or the next one in turn when the pool is full (the oldest effect gives way).
  const take = () => {
    const free = items.find((item) => !item.alive);
    if (free) return free;
    cursor = (cursor + 1) % items.length;
    return items[cursor];
  };
  return { items, take };
}

function show(item, life) {
  item.alive = true;
  item.age = 0;
  item.life = life;
  item.node.setAttribute('visibility', 'visible');
}

function hide(item) {
  item.alive = false;
  item.node.setAttribute('visibility', 'hidden');
}

/** Creates the effects inside `layer`. Returns the emitters plus `clear`, `later` and `destroy`. */
export function createParticles(layer, { unit = 1 } = {}) {
  const dots = makePool(layer, 'circle', DOTS, {});
  const confetti = makePool(layer, 'rect', CONFETTI, {});
  const streaks = makePool(layer, 'line', STREAKS, { 'stroke-linecap': 'round' });
  const skids = makePool(layer, 'line', SKIDS, { 'stroke-linecap': 'round', stroke: '#000' });
  const pools = [dots, confetti, streaks, skids];
  const timers = new Set();
  const deferred = [];
  let frame = 0;
  let last = 0;
  let destroyed = false;
  // Nothing is emitted or scheduled while the tab is hidden or after destroy.
  const blocked = () => destroyed || document.hidden;

  const anyAlive = () => pools.some((pool) => pool.items.some((item) => item.alive));

  function stepDots(dt) {
    for (const p of dots.items) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) { hide(p); continue; }
      const t = p.age / p.life;
      const drag = Math.max(0, 1 - p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.node.setAttribute('cx', p.x.toFixed(1));
      p.node.setAttribute('cy', p.y.toFixed(1));
      p.node.setAttribute('r', (p.r0 + (p.r1 - p.r0) * t).toFixed(2));
      p.node.setAttribute('opacity', (p.o0 * (1 - t) * (1 - t)).toFixed(3));
    }
  }

  function stepConfetti(dt) {
    for (const p of confetti.items) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) { hide(p); continue; }
      const t = p.age / p.life;
      p.vx *= 1 - 1.6 * dt;
      p.vy = p.vy * (1 - 1.6 * dt) + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      p.node.setAttribute(
        'transform',
        'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ') rotate(' + p.rot.toFixed(0) + ')',
      );
      p.node.setAttribute('opacity', (t < 0.65 ? 1 : (1 - t) / 0.35).toFixed(2));
    }
  }

  function stepStreaks(dt) {
    for (const p of streaks.items) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) { hide(p); continue; }
      const t = p.age / p.life;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.node.setAttribute('x1', p.x.toFixed(1));
      p.node.setAttribute('y1', p.y.toFixed(1));
      p.node.setAttribute('x2', (p.x - p.dx).toFixed(1));
      p.node.setAttribute('y2', (p.y - p.dy).toFixed(1));
      p.node.setAttribute('opacity', (0.75 * (1 - t)).toFixed(3));
    }
  }

  function stepSkids(dt) {
    for (const p of skids.items) {
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) { hide(p); continue; }
      p.node.setAttribute('opacity', (0.75 * (1 - p.age / p.life)).toFixed(3));
    }
  }

  function tick(now) {
    const dt = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000 || 0);
    last = now;
    stepDots(dt);
    stepConfetti(dt);
    stepStreaks(dt);
    stepSkids(dt);
    frame = anyAlive() ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    if (frame || blocked()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function dot(x, y, spec) {
    if (blocked()) return;
    const p = dots.take();
    show(p, spec.life);
    Object.assign(p, {
      x, y, vx: spec.vx, vy: spec.vy, drag: spec.drag, r0: spec.r0 * unit, r1: spec.r1 * unit, o0: spec.o0,
    });
    p.node.setAttribute('fill', spec.color);
    stepDots(0);
    wake();
  }

  function puff(x, y, angle) {
    const back = toRadians(angle + 180 + random(-18, 18));
    const speed = random(14, 40) * unit;
    dot(x, y, {
      life: random(0.5, 0.8), vx: Math.cos(back) * speed, vy: Math.sin(back) * speed, drag: 1.2,
      r0: 1.8, r1: random(5.5, 8), o0: 0.5, color: EXHAUST_COLOR,
    });
  }

  function sparks(x, y, angle, count = 9) {
    for (let i = 0; i < count; i += 1) {
      const heading = toRadians(angle + random(-80, 80));
      const speed = random(90, 260) * unit;
      dot(x, y, {
        life: random(0.28, 0.55), vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed, drag: 3,
        r0: random(1.3, 2.4), r1: 0.4, o0: 1, color: pick(SPARK_COLORS),
      });
    }
  }

  function smoke(x, y, { count = 4, light = false } = {}) {
    for (let i = 0; i < count; i += 1) {
      const heading = random(0, Math.PI * 2);
      const speed = random(6, 30) * unit;
      dot(x + random(-4, 4) * unit, y + random(-4, 4) * unit, {
        life: random(0.6, 0.9), vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed, drag: 0.9,
        r0: random(3, 5), r1: random(9, 14), o0: light ? 0.6 : 0.5, color: light ? '#c4c1ba' : '#8f8b82',
      });
    }
  }

  function skid(x1, y1, x2, y2) {
    if (blocked()) return;
    const p = skids.take();
    show(p, SKID_SECONDS);
    ['x1', 'y1', 'x2', 'y2'].forEach((name, i) => p.node.setAttribute(name, [x1, y1, x2, y2][i].toFixed(1)));
    p.node.setAttribute('stroke-width', (3.2 * unit).toFixed(2));
    p.node.setAttribute('opacity', '0.75');
    wake();
  }

  function wind(x, y, angle, length = 34) {
    if (blocked()) return;
    const heading = toRadians(angle);
    const p = streaks.take();
    show(p, 0.42);
    const speed = -random(120, 200) * unit;
    Object.assign(p, {
      x, y, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed,
      dx: Math.cos(heading) * length * unit, dy: Math.sin(heading) * length * unit,
    });
    p.node.setAttribute('stroke', '#efe7d6');
    p.node.setAttribute('stroke-width', (1.8 * unit).toFixed(2));
    stepStreaks(0);
    wake();
  }

  function emitBurst(x, y, colors, count) {
    if (blocked()) return;
    const palette = [...CHEQUER_COLORS, ...colors];
    for (let i = 0; i < count; i += 1) {
      const p = confetti.take();
      const heading = random(0, Math.PI * 2);
      const speed = random(70, 240) * unit;
      const w = random(4, 7) * unit;
      const h = random(2.6, 4.2) * unit;
      show(p, random(1.3, 2));
      Object.assign(p, {
        x, y, vx: Math.cos(heading) * speed, vy: Math.sin(heading) * speed - 60 * unit,
        gravity: 220 * unit, rot: random(0, 360), spin: random(-420, 420),
      });
      const box = { x: -w / 2, y: -h / 2, width: w, height: h };
      Object.entries(box).forEach(([name, value]) => p.node.setAttribute(name, value.toFixed(2)));
      p.node.setAttribute('fill', pick(palette));
      p.node.setAttribute('stroke', '#0d0c0b');
      p.node.setAttribute('stroke-width', (0.5 * unit).toFixed(2));
    }
    stepConfetti(0);
    wake();
  }

  // Celebrations wait for the tab to be visible, so they are not lost when the race ends in the background.
  function burst(x, y, colors, count = 26, delay = 0) {
    if (destroyed) return;
    if (document.hidden) {
      if (deferred.length < MAX_DEFERRED) deferred.push([x, y, colors, count, delay]);
      return;
    }
    if (delay) later(delay, () => emitBurst(x, y, colors, count));
    else emitBurst(x, y, colors, count);
  }

  function clear() {
    pools.forEach((pool) => pool.items.forEach(hide));
    timers.forEach((id) => window.clearTimeout(id));
    timers.clear();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }

  // Runs `fn` after `ms` unless the effects are cleared or destroyed first.
  function later(ms, fn) {
    if (blocked()) return;
    const id = window.setTimeout(() => {
      timers.delete(id);
      if (!blocked()) fn();
    }, ms);
    timers.add(id);
  }

  const handleVisibility = () => {
    if (document.hidden) clear();
    else deferred.splice(0).forEach((args) => burst(...args));
  };
  document.addEventListener('visibilitychange', handleVisibility);

  return {
    puff, sparks, smoke, skid, wind, burst, clear, later,
    destroy() {
      destroyed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      clear();
      layer.replaceChildren();
    },
  };
}
