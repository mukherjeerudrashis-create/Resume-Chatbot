import React, { useLayoutEffect, useRef, useState } from 'react';

const clamp = (x, max) => Math.max(0, Math.min(max, x));

// The crease bisects the line between the resting corner and the hand.
// Intersect it with the four edges so a triangular curl can grow into a sheet.
function drawFold(layer, grip, dx, dy) {
  layer.hidden = dx < .1;
  if (layer.hidden) return;
  const { width, height, right, bottom } = grip;
  const distance = Math.max(.01, Math.hypot(dx, dy));
  const nx = (right ? -dx : dx) / distance;
  const ny = (bottom ? -dy : dy) / distance;
  const offset = (right ? nx * width : 0) + (bottom ? ny * height : 0) + distance / 2;
  const edges = [[0,0], [width,0], [width,height], [0,height]];
  const points = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = edges[i];
    const [u, v] = edges[(i + 1) % 4];
    const a = nx * x + ny * y - offset;
    const b = nx * u + ny * v - offset;
    if (a <= 0) points.push([x, y]);
    if ((a <= 0) !== (b <= 0)) {
      const t = a / (a - b);
      points.push([x + (u - x) * t, y + (v - y) * t]);
    }
  }
  const [under, back] = layer.children;
  const polygon = flip => 'polygon(' + points.map(([x,y]) =>
    (flip ? width - x : x) + 'px ' + y + 'px').join(',') + ')';
  under.style.clipPath = polygon(false);
  back.style.clipPath = polygon(true);

  // Reflect the paper across the crease. Mirror the reverse face first
  // so its contents are readable as the sheet lands.
  const a = 1 - 2 * nx * nx;
  const b = -2 * nx * ny;
  const tx = a * width + 2 * nx * offset;
  const ty = b * width + 2 * ny * offset;
  back.style.transform = 'matrix(' + [-a, -b, b, -a, tx, ty].join(',') + ')';
  const angle = Math.atan2(-nx, -ny) + 'rad';
  const end = distance / 2;
  back.style.setProperty('--curl', 'linear-gradient(' + angle + ',transparent ' +
    (end - 90) + 'px,#937b5a40 ' + (end - 36) + 'px,#fff9 ' + (end - 8) + 'px,#91795555 ' + end + 'px)');
}

export function Corners({ start, step, last, leaf, commit, motion }) {
  const [side, setSide] = useState(null);
  const layer = useRef(null);
  const grip = useRef(null);
  const frame = useRef(0);
  const destination = start + step * (side === 'right' ? 1 : -1);
  const available = destination >= 0 && destination <= last;

  useLayoutEffect(() => {
    function reset() {
      cancelAnimationFrame(frame.current);
      grip.current = null;
      setSide(null);
    }
    window.addEventListener('blur', reset);
    window.addEventListener('resize', reset);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener('blur', reset);
      window.removeEventListener('resize', reset);
    };
  }, []);

  function down(e, right, bottom) {
    if (grip.current || !e.isPrimary || e.button !== 0) return;
    const target = start + (right ? step : -step);
    if (target < 0 || target > last) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const book = e.currentTarget.parentElement.getBoundingClientRect();
    const peek = e.pointerType === 'mouse' ? e.currentTarget.offsetWidth * .83 : 0;
    grip.current = {
      right, bottom, id: e.pointerId, width: book.width / step, height: book.height,
      x: e.clientX, y: e.clientY, peek, pull: 0, dx: 0, dy: 0, settling: false,
    };
  }
  function move(e) {
    const drag = grip.current;
    if (!drag || drag.id !== e.pointerId || drag.settling) return;
    const dx = (e.clientX - drag.x) * (drag.right ? -1 : 1);
    if (!drag.dx && dx < 4) return;
    drag.pull = clamp(dx, drag.width * 2);
    // Start at the lifted tip, blending into the pointer as the paper opens.
    const lift = drag.peek * Math.max(0, 1 - drag.pull / (drag.width * .6));
    drag.dx = drag.pull + lift;
    const dy = (e.clientY - drag.y) * (drag.bottom ? -1 : 1);
    const arc = Math.min(drag.dx, 2 * drag.width - drag.dx);
    drag.dy = clamp(dy + Math.max(14, lift), Math.min(arc, drag.height * .55));
    if (!motion) return;
    if (!side) setSide(drag.right ? 'right' : 'left');
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (layer.current) drawFold(layer.current, drag, drag.dx, drag.dy);
    });
  }
  function release(e) {
    const drag = grip.current;
    if (!drag || drag.id !== e.pointerId || drag.settling) return;
    drag.settling = true;
    cancelAnimationFrame(frame.current);
    const complete = e.type === 'pointerup' && drag.pull >= drag.width * .26;
    const goal = complete ? drag.width * 2 : 0;
    const duration = 150 + 240 * Math.abs(goal - drag.dx) / (2 * drag.width);
    const time = performance.now();
    function settle(now) {
      const t = clamp((now - time) / duration, 1);
      if (!layer.current || t === 1) {
        grip.current = null;
        setSide(null);
        if (complete) commit(start + (drag.right ? step : -step));
        return;
      }
      const remaining = (1 - t) ** 3;
      drawFold(layer.current, drag, goal + (drag.dx - goal) * remaining, drag.dy * remaining);
      frame.current = requestAnimationFrame(settle);
    }
    settle(time);
  }

  return <>
    {side && available && <div ref={layer} className={'fold ' + side} inert aria-hidden="true">
      <div className="beneath">{leaf(destination + (side === 'right' ? step-1 : 0), true)}</div>
      <div className="backside">{step === 2 && leaf(destination + (side === 'right' ? 0 : 1), true)}</div>
    </div>}
    {['top left','top right','bottom left','bottom right'].map(position =>
      <span key={position} className={'corner ' + position} aria-hidden="true"
        onPointerDown={e => down(e, position.includes('right'), position.includes('bottom'))}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release}
        onLostPointerCapture={release}/>
    )}
  </>;
}
