// Sample the lettering once in a fixed coordinate system, then scale to the viewport.
function lettering(word) {
  const mask = document.createElement('canvas');
  mask.width = 620;
  mask.height = 180;
  const ctx = mask.getContext('2d');
  ctx.font = 'bold 132px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(word, 310, 134);
  const pixels = ctx.getImageData(0, 0, 620, 180).data;
  const dots = [];
  for (let x = 0; x < 620; x += 3) {
    for (let y = 0; y < 180; y += 3) {
      if (pixels[(620 * y + x) * 4 + 3] > 110) {
        dots.push({ x: x - 310, y: y - 90 });
      }
    }
  }
  return dots;
}

const clamp = x => Math.max(0, Math.min(1, x));
const ease = t => t * t * (3 - 2 * t);

export function playIntro(canvas, finish) {
  const ctx = canvas.getContext('2d');
  const words = ['Getting', 'Chat', 'Interface', 'Ready.'].map(lettering);
  const count = Math.max(...words.map(word => word.length));

  // A Fibonacci sphere keeps neighbouring dots evenly spaced as it turns.
  const particles = Array.from({ length: count }, (_, i) => {
    const y = (2 * i + 1) / count - 1;
    const angle = i * 2.39996323;
    const radius = Math.sqrt(1 - y * y);
    return {
      y, angle, radius,
      dx: (Math.random() - .5) * 260,
      dy: (Math.random() - .68) * 280,
      delay: Math.random() * .24,
      brightness: .64 + Math.random() * .36
    };
  });
  // Distribute unused particles across the sphere instead of losing a whole cap.
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [particles[i], particles[j]] = [particles[j], particles[i]];
  }

  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    const scale = Math.min(innerWidth / 770, innerHeight / 700) * dpr;
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = getComputedStyle(canvas).color;
  }
  resize();
  window.addEventListener('resize', resize);
  const start = performance.now();
  let frame;
  function draw(now) {
    const t = (now - start) / 1000;
    const step = Math.max(0, t - .85) / .83;
    const index = Math.floor(step);
    if (index >= words.length) return finish();
    ctx.save();
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    const fade = Math.min(clamp(t * 5), clamp((words.length - step) * 5));
    particles.forEach((p, i) => {
      const angle = p.angle + t * .84;
      const depth = p.radius * Math.sin(angle);
      const r = 153 + 9 * Math.sin(3 * p.y + t * 3) + 6 * Math.sin(angle * 3 + t);
      const globe = { x: p.radius * Math.cos(angle) * r, y: (p.y * .92 + depth * .39) * r };
      const from = index === 0 ? globe : words[index - 1][i];
      const to = words[index][i];
      if (!from && !to) return;
      const delay = p.delay + ((to || from).x + 310) / 1800;
      const progress = ease(clamp(((step - index) * 1.85 - delay) / .71));
      const scatter = Math.sin(Math.PI * progress);
      const a = from || to, b = to || from;
      const x = a.x + (b.x - a.x) * progress + p.dx * scatter;
      const y = a.y + (b.y - a.y) * progress + p.dy * scatter;
      const alpha = index === 0 ? .46 + .39 * depth : from ? 1 : 0;
      ctx.globalAlpha = fade * p.brightness * (alpha + ((to ? 1 : 0) - alpha) * progress);
      const size = index === 0 ? 1.05 + .5 * progress + depth * .36 * (1 - progress) : 1.55;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    });
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', resize);
  };
}
