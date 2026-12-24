import { spring } from './spring.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const buttons = [...document.querySelectorAll('.btns button')].map(button => {
  const label = document.createElement('span');
  label.className = 'magnetic-label';
  label.append(...button.childNodes);
  button.append(label);
  return {
    button, label, pressed: false,
    x: spring(0, 170, 13), y: spring(0, 170, 13),
    labelX: spring(0, 220, 15), labelY: spring(0, 220, 15),
    scale: spring(1, 400, 18)
  };
});

let frame, last;
function render(now) {
  const dt = Math.max(0, now - last) / 1000;
  last = now;
  let moving = false;
  for (const { button, label, x, y, labelX, labelY, scale } of buttons) {
    for (const driver of [x, y, labelX, labelY, scale]) {
      if (driver.advance(dt)) moving = true;
    }
    button.style.transform = `translate(${x.value}px,${y.value}px) scale(${scale.value})`;
    label.style.transform = `translate(${labelX.value}px,${labelY.value}px)`;
  }
  frame = moving ? requestAnimationFrame(render) : null;
}

function wake() {
  if (frame || reduced.matches) return;
  last = performance.now();
  frame = requestAnimationFrame(render);
}

function aim(event) {
  if (reduced.matches) return;
  // Measure from the resting centres, even while the pills are moving.
  let nearest;
  let distance = 130;
  if (event?.pointerType === 'mouse' || event?.pointerType === 'pen') {
    for (const item of buttons) {
      const rect = item.button.getBoundingClientRect();
      item.dx = event.clientX - (rect.left + rect.width / 2 - item.x.value);
      item.dy = event.clientY - (rect.top + rect.height / 2 - item.y.value);
      const d = Math.hypot(item.dx, item.dy);
      if (d < distance) {
        nearest = item;
        distance = d;
      }
    }
  }
  // Only pull the nearest button so the two don't collide in the gap.
  for (const item of buttons) {
    const pull = nearest === item ? 1 - .35 * distance / 130 : 0;
    const dx = pull ? item.dx * pull : 0;
    const dy = pull ? item.dy * pull : 0;
    item.x.target = dx * .32;
    item.y.target = dy * .38;
    item.labelX.target = dx * .14;
    item.labelY.target = dy * .18;
    if (!item.pressed) item.scale.target = 1 + .06 * pull;
  }
  wake();
}

for (const item of buttons) {
  item.button.addEventListener('pointerdown', event => {
    if (reduced.matches || event.button !== 0) return;
    item.pressed = true;
    item.scale.target = .94;
    wake();
  });
}
function release(event) {
  for (const item of buttons) {
    if (!item.pressed) continue;
    item.pressed = false;
    item.scale.velocity = 3;
  }
  aim(event);
}
window.addEventListener('pointermove', aim);
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', () => release());
window.addEventListener('blur', () => release());
document.documentElement.addEventListener('pointerleave', () => release());
reduced.addEventListener('change', () => {
  if (!reduced.matches) return;
  cancelAnimationFrame(frame);
  frame = null;
  for (const item of buttons) {
    item.pressed = false;
    item.button.style.transform = item.label.style.transform = '';
    for (const s of [item.x, item.y, item.labelX, item.labelY, item.scale]) {
      s.value = s.target = s === item.scale ? 1 : 0;
      s.velocity = 0;
    }
  }
});
