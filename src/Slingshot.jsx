import React, { useLayoutEffect, useRef } from 'react';
import { ArrowUp } from 'lucide-react';

/* ══ Slingshot ════════════════════════════════════════════
   Adapted from Bencho's Slingshot (MIT, https://bencho.dev/licence).
   The back arrow stays in the band. Instead of flying off the card,
   it takes us home at the first stretch on the other side.

   ── THE BAND IS THE SOCKET, STRETCHED ───────────────────
   The ball sits in a socket, and pulling it out does not draw a
   string: the socket itself stretches into a capsule that hugs both
   circles — the hull of the two, their outer tangents joined by the
   arcs. The arrow in the ball turns to point where it will go. Let
   go and the band snaps back on a spring, past its rest and home. */

// Keep Bencho's original units, scaling the whole drawing to the header.
const R = 29;
/* the socket the ball sits in */
const SOCKET = 38;
const PULL = 118;
/* the band gives freely up to this share of PULL, then stiffens */
const FREE = 0.6;
/* the most the ball trembles at full strain, px */
const SHAKE = 0.7;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* how far the ball goes for how far the hand goes, both over PULL:
   one for one at first, then a steep rubber curve that only creeps
   toward the end however far you drag */
const give = u => u <= FREE ? u : FREE + (1 - FREE) * Math.tanh(((u - FREE) / (1 - FREE)) * 0.7);
/* the strain at the end of the band, 0 until nearly taut, 1 at it */
const strainOf = m => clamp((m - 0.9) / 0.08, 0, 1);

/* two circles and the outer tangents between them: a capsule that
   hugs both, or the bigger circle alone when one holds the other */
function hull(ax, ay, ra, bx, by, rb) {
  const d = Math.hypot(bx - ax, by - ay);
  const circle = `M${ax - ra},${ay}a${ra},${ra} 0 1,0 ${ra * 2},0a${ra},${ra} 0 1,0 ${-ra * 2},0Z`;
  if (d <= Math.abs(ra - rb) + 0.5) return circle;
  const th = Math.atan2(by - ay, bx - ax);
  const ph = Math.acos(clamp((ra - rb) / d, -1, 1));
  const P = (cx, cy, r, t) => `${(cx + r * Math.cos(t)).toFixed(2)},${(cy + r * Math.sin(t)).toFixed(2)}`;
  return `M${P(ax, ay, ra, th + ph)}L${P(bx, by, rb, th + ph)}`
    + `A${rb},${rb} 0 0,0 ${P(bx, by, rb, th - ph)}`
    + `L${P(ax, ay, ra, th - ph)}`
    + `A${ra},${ra} 0 1,0 ${P(ax, ay, ra, th + ph)}Z`;
}

/* ── dust ──────────────────────────────────────────────────
   A burst of SPARKS off the sling as the ball leaves it, and only
   then — none on the bounces (taken off 2026-10-26). Each is a short
   streak along its own flight, longer the faster it goes, so the
   burst reads as thrown rather than dropped. They fan about 100
   degrees and stop short: the first try, 160 degrees and fast, flew
   too wide and too far. Each slows, sinks a little and fades in half a
   second. In the block's own ink, so it stays monochrome and
   inverts with the fill. A fixed pool of lines, drawn into from
   the same loop as the ball — no element is made or thrown away
   while it flies. Off under reduced motion. */
const POOL = 22;
const restingBand = hull(0, 0, SOCKET, 0, 0, R + 6);

export function Slingshot({ onSkip }) {
  const Control = onSkip ? 'button' : 'a';
  const restAngle = onSkip ? 0 : 180;
  const link = useRef(null);
  const band = useRef(null);
  const ball = useRef(null);
  const dust = useRef(null);

  useLayoutEffect(() => {
    const node = link.current;
    const activate = onSkip || (() => window.location.assign(node.href));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let grip, frame, leaving = false;
    let x = 0, y = 0, strain = 0;
    let left, top, right, bottom;

    // The socket is close to the phone's left edge. Measure once per gesture
    // so even the far side of the throw stays in view without layout reads
    // in the animation loop. SOCKET also allows room for the speed stretch.
    function measure() {
      const rect = node.getBoundingClientRect();
      const units = 2 * SOCKET / rect.width;
      left = rect.left * units;
      top = rect.top * units;
      right = (innerWidth - rect.right) * units;
      bottom = (innerHeight - rect.bottom) * units;
      return units;
    }

    function paint(dx, dy, angle, stretch = 0) {
      if (dx || dy) {
        const limit = Math.min(dx ? (dx < 0 ? left : right) / Math.abs(dx) : Infinity,
          dy ? (dy < 0 ? top : bottom) / Math.abs(dy) : Infinity);
        if (limit < 1 / FREE) {
          const scale = limit > 0 ? limit * give(1 / limit) : 0;
          dx *= scale;
          dy *= scale;
        }
      }
      band.current.setAttribute('d', hull(0, 0, SOCKET, dx, dy, R + 6));
      ball.current.setAttribute('transform',
        `translate(${dx} ${dy}) rotate(${angle}) scale(${1 + stretch} ${1 - stretch * .7})`);
    }

    function reset() {
      cancelAnimationFrame(frame);
      frame = grip = null;
      leaving = false;
      x = y = strain = 0;
      delete node.dataset.moving;
      paint(0, 0, restAngle);
      for (const line of dust.current.children) line.setAttribute('opacity', 0);
    }

    function held(now) {
      frame = null;
      /* held at the limit, the ball trembles in the hand: two sines
         that never line up, scaled by how hard the band is strained */
      const j = reduced.matches ? 0 : strain * SHAKE;
      const angle = Math.hypot(x, y) > 4 ? Math.atan2(-y, -x) * 180 / Math.PI : restAngle;
      paint(x + j * Math.sin(now * .06), y + j * Math.cos(now * .049), angle);
      if (j) frame = requestAnimationFrame(held);
    }

    function down(e) {
      if (grip || leaving || e.button !== 0 || !e.isPrimary || modified(e)) return;
      grip = { id: e.pointerId, x: e.clientX, y: e.clientY, scale: measure() };
      node.setPointerCapture(e.pointerId);
      node.dataset.moving = '';
    }

    function move(e) {
      if (grip?.id !== e.pointerId) return;
      const dx = (e.clientX - grip.x) * grip.scale;
      const dy = (e.clientY - grip.y) * grip.scale;
      const d = Math.hypot(dx, dy);
      /* the band gives freely, then stiffens hard near its end */
      const m = give(d / PULL);
      x = dx * m * PULL / (d || 1);
      y = dy * m * PULL / (d || 1);
      strain = strainOf(m);
      if (!frame) frame = requestAnimationFrame(held);
    }

    function launch() {
      if (leaving) return;
      leaving = true;
      node.dataset.moving = '';
      cancelAnimationFrame(frame);
      if (reduced.matches) return activate();

      // A tap or Enter key winds up opposite the direction of travel.
      const tap = Math.hypot(x, y) < 8;
      if (tap) measure();
      const windup = tap ? 85 : 0;
      const dx = tap ? (onSkip ? -60 : 60) : x, dy = tap ? 0 : y;
      const length = Math.hypot(dx, dy);
      const u = length / PULL;
      const aim = Math.atan2(-dy, -dx);
      /* the further the band is stretched, the more each pixel of it is
         worth: a short tug is a lob, a full stretch nearly twice the old
         top speed (0.7 + 1.1·u², so 0.8x at a third, 1.1x at 60%, 1.8x
         taut) */
      const speed = 13 * (.7 + 1.1 * u * u);
      // Solve the original 900 stiffness, 0.32 damping-ratio spring
      // directly in elapsed time. The band and ball share one endpoint.
      const decay = Math.sqrt(900) * .32;
      const omega = Math.sqrt(900 - decay * decay);
      const start = performance.now();
      const sparks = Array.from({ length: Math.round(12 + u * 10) }, (_, i) => {
        const a = aim + (Math.random() - .5) * 1.7;
        const v = (150 + u * 170) * (.45 + Math.random() * .9);
        return { line: dust.current.children[i], vx: Math.cos(a) * v, vy: Math.sin(a) * v };
      });
      let fired;
      function tick(now) {
        // Hold the first overshoot for the page transition's snapshot.
        const elapsed = (now - start - windup) / 1000;
        const t = Math.min(elapsed, .09);
        const envelope = Math.exp(-decay * t);
        const scale = t < 0 ? Math.sin((now - start) / windup * Math.PI / 2)
          : envelope * (Math.cos(omega * t) + (decay - speed) / omega * Math.sin(omega * t));
        const velocity = -envelope * (speed * Math.cos(omega * t)
          + (900 - decay * speed) / omega * Math.sin(omega * t));
        paint(dx * scale, dy * scale, aim * 180 / Math.PI,
          t < 0 ? 0 : clamp(Math.abs(velocity) * length / 2400, 0, .22));
        /* the moment the ball crosses the sling's middle on its way out:
           the burst comes off the SLING, at the rim the ball leaves
           through, fanned along the throw — not off the ball where it
           was held. More, and faster, for a harder pull */
        if (scale <= 0 && t >= 0) fired ??= t;
        if (fired !== undefined) {
          const age = t - fired;
          const distance = (1 - Math.exp(-4 * age)) / 4;
          for (const { line, vx, vy } of sparks) {
            const px = SOCKET * Math.cos(aim) + vx * distance;
            const py = SOCKET * Math.sin(aim) + vy * distance + 30 * age * age;
            /* the streak trails behind the spark, its length its speed */
            line.setAttribute('x1', px);
            line.setAttribute('y1', py);
            line.setAttribute('x2', px - vx * .028);
            line.setAttribute('y2', py - vy * .028);
            line.setAttribute('opacity', .6 * Math.max(0, 1 - age / .5) ** 1.4);
          }
        }
        if (elapsed >= .13) activate();
        else frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    }

    function modified(e) { return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey; }
    function up(e) {
      if (grip?.id !== e.pointerId) return;
      grip = null;
      launch();
    }
    function click(e) {
      if (modified(e)) return;
      e.preventDefault();
      launch();
    }
    function cancel() { if (grip) reset(); }
    const events = { pointerdown: down, pointermove: move, pointerup: up,
      pointercancel: cancel, lostpointercapture: cancel, click };
    for (const [name, fn] of Object.entries(events)) node.addEventListener(name, fn);
    window.addEventListener('blur', cancel);
    window.addEventListener('pageshow', reset);
    return () => {
      cancelAnimationFrame(frame);
      for (const [name, fn] of Object.entries(events)) node.removeEventListener(name, fn);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('pageshow', reset);
    };
  }, [onSkip, restAngle]);

  return (
    <Control ref={link} className="sls" draggable={false}
      {...(onSkip ? { id: 'skip', type: 'button' } : { href: 'landing.html', 'aria-label': 'Back to home' })}>
      {onSkip && <span>Skip intro</span>}
      <svg className="sls-svg" viewBox="-38 -38 76 76" aria-hidden="true">
        <path ref={band} className="sls-band" d={restingBand}/>
        <g ref={dust} className="sls-dust">
          {Array.from({ length: POOL }, (_, i) => <line key={i} opacity="0"/>)}
        </g>
        <g ref={ball} transform={`rotate(${restAngle})`}>
          <circle className="sls-ball" r={R}/>
          <g transform="rotate(90)">
            <ArrowUp className="sls-arrow" x="-16" y="-16" size={32} strokeWidth={2}/>
          </g>
        </g>
      </svg>
    </Control>
  );
}
