// Measure the final typesetting once. The block cursor follows the actual
// glyph positions, including wrapped words, without reflowing the book.
function measureText(page) {
  const bounds = page.getBoundingClientRect();
  const range = document.createRange();
  const runs = [];
  for (const block of page.querySelectorAll('h2, h3, p, .memo span, .contents button')) {
    const box = block.getBoundingClientRect();
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    const letters = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const glyph = range.getBoundingClientRect();
        if (!glyph.width) continue;
        letters.push({
          x: glyph.right - box.left, top: glyph.top - box.top,
          bottom: glyph.bottom - box.top, height: glyph.height,
        });
      }
    }
    if (letters.length) runs.push({ block, letters, x: box.left - bounds.left, y: box.top - bounds.top });
  }
  return runs;
}

const pigment = ['#d65539', '#ec7653', '#dd8c24', '#fb9877', '#b44b39'];

// Schedule each fleck by where and when it lands on the advancing stroke.
function scatter(line, start, duration, origin, center, top, height) {
  const count = Math.ceil(18 + line.width / 4);
  return Array.from({ length: count }, (_, i) => {
    const fraction = i / (count - 1);
    const x = line.left + fraction * line.width;
    return {
      x, y: top + height * (.05 + Math.random() * .9),
      fromX: origin + Math.random() * 6 - 3,
      fromY: center + Math.random() * 8 - 4,
      arc: 8 + Math.random() * 26 + Math.abs(x - origin) * .06,
      land: start + fraction * duration,
      flight: 180 + Math.random() * 85,
      radius: .55 + Math.random() * .95,
      color: pigment[i % pigment.length],
      sparkle: i % 7 === 0,
    };
  });
}

function sprinkle(layer, rect, bursts, reading) {
  const canvas = document.createElement('canvas');
  const ratio = Math.min(2, window.devicePixelRatio);
  canvas.width = Math.ceil(rect.width * ratio);
  canvas.height = Math.ceil(rect.height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  layer.append(canvas);
  let frame;
  function draw() {
    const now = reading.currentTime;
    ctx.clearRect(0, 0, rect.width, rect.height);
    for (const burst of bursts) {
      if (now < burst.start - 265 || now > burst.end + 210) continue;
      for (const dot of burst.dots) {
        const age = now - dot.land;
        if (age < -dot.flight || age > 210) continue;
        const t = Math.min(1, 1 + age / dot.flight);
        const fade = Math.max(0, age / 210);
        const x = dot.fromX + (dot.x - dot.fromX) * t;
        const y = dot.fromY + (dot.y - dot.fromY) * t - 4 * dot.arc * t * (1 - t);
        const r = dot.radius * (1 + fade);
        ctx.fillStyle = dot.color;
        ctx.globalAlpha = .9 * Math.min(1, t * 5) * (1 - fade);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        if (dot.sparkle) {
          const ray = r * (1 + 2.5 * Math.sin(Math.PI * t));
          ctx.fillRect(x - ray, y - .4, ray * 2, .8);
          ctx.fillRect(x - .4, y - ray, .8, ray * 2);
        }
      }
    }
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}

function highlight(page) {
  const bot = page.querySelector('.reader');
  const layer = page.querySelector('.strokes');
  const rect = page.getBoundingClientRect();
  const size = bot.offsetHeight;
  // Follow the printed lines in reading order, even when a phrase wraps.
  const lines = [...page.querySelectorAll('mark')].flatMap(mark =>
    [...mark.getClientRects()].filter(box => box.width > 0));
  if (!lines.length) {
    page.classList.remove('annotating');
    return;
  }
  const bursts = [];
  const right = page.classList.contains('right');
  const origin = bot.offsetLeft + (right ? size * .12 : size * .88);
  const path = [{ transform: 'translate(0, 0)', opacity: 0, time: 0 }];
  let time = 0;
  let lastY = 0;
  for (const line of lines) {
    const y = line.top - rect.top + (line.height - size) / 2;
    const travel = Math.min(510, 175 + Math.abs(y - lastY) * 2);
    const duration = Math.min(720, 270 + line.width * 1.45);
    const x = right ? 1 : -1;
    time += travel;
    const start = time + 265;
    path.push(
      { transform: `translate(${x * 3}px, ${y - 2}px)`, opacity: 1, time },
      { transform: `translate(0, ${y + 2}px)`, opacity: 1, time: start + duration },
    );
    const left = line.left - rect.left;
    const top = line.top - rect.top + line.height * .13;
    const height = line.height * .79;
    const dots = scatter({ left, width: line.width }, start, duration, origin, y + size / 2, top, height);
    bursts.push({ start, end: start + duration, dots });
    const stroke = document.createElement('span');
    stroke.className = 'stroke';
    Object.assign(stroke.style, {
      left: left + 'px', top: top + 'px', width: line.width + 'px', height: height + 'px',
    });
    const pointer = document.createElement('i');
    stroke.append(pointer);
    layer.append(stroke);
    const timing = { delay: start, duration, easing: 'linear' };
    stroke.animate([{ backgroundSize: '0% 100%' }, { backgroundSize: '100% 100%' }],
      { ...timing, fill: 'backwards' });
    pointer.animate([
      { transform: 'translateX(0)', opacity: 0 },
      { opacity: 1, offset: .1 },
      { opacity: 1, offset: .88 },
      { transform: 'translateX(' + line.width + 'px)', opacity: 0 },
    ], timing);
    time = start + duration + 65;
    lastY = y;
  }
  time += 340;
  path.push({ transform: `translate(0,${lastY + 10}px)`, opacity: 0, time });
  const reading = bot.animate(path.map(({ transform, opacity, time: at }) => ({
    transform, opacity, offset: at / time, easing: 'ease-in-out',
  })), time);
  const stop = sprinkle(layer, rect, bursts, reading);
  reading.onfinish = () => {
    stop();
    page.classList.remove('annotating');
    layer.replaceChildren();
  };
  return stop;
}

// Each page has its own clock. Releasing a spread releases its animation too.
export function annotate(page, onTyped) {
  const runs = measureText(page);
  const count = runs.reduce((total, run) => total + run.letters.length, 0);
  const cursor = page.querySelector('.cursor');
  const duration = Math.min(3650, count * 32);
  const started = performance.now();
  let frame, stopGlitter, current = 0, completed = 0;
  for (const run of runs) run.block.style.clipPath = 'inset(100%)';
  page.classList.add('typing');
  function waitForSpread() {
    if (page.closest('.book')?.querySelector('.typing')) {
      frame = requestAnimationFrame(waitForSpread);
      return;
    }
    stopGlitter = highlight(page);
  }
  function draw(now) {
    const index = Math.floor(count * Math.min(1, (now - started) / duration));
    while (current < runs.length && index >= completed + runs[current].letters.length) {
      const run = runs[current++];
      run.block.style.clipPath = '';
      completed += run.letters.length;
    }
    if (current === runs.length) {
      cursor.hidden = true;
      page.classList.remove('typing');
      page.classList.add('annotating');
      onTyped();
      waitForSpread();
      return;
    }
    const run = runs[current];
    const glyph = run.letters[Math.max(0, index - completed)];
    const { x, top, bottom, height } = glyph;
    run.block.style.clipPath = `polygon(-8% -10%, 110% -10%, 110% ${top}px, ${x}px ${top}px, ${x}px ${bottom}px, -8% ${bottom}px)`;
    cursor.hidden = false;
    cursor.style.height = Math.min(30, height * .86) + 'px';
    cursor.style.transform = `translate(${run.x + x}px,${run.y + top + height * .1}px)`;
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    stopGlitter?.();
    page.classList.remove('typing', 'annotating');
    page.querySelector('.strokes').replaceChildren();
    for (const run of runs) run.block.style.clipPath = '';
    cursor.hidden = true;
    for (const el of page.querySelectorAll('mark, .reader')) {
      for (const effect of el.getAnimations()) effect.cancel();
    }
  };
}
