import React, { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BorderBeam } from 'border-beam';
import { MetalFx, useMetalBend } from 'metal-fx';
import { ThinkingOrb } from 'thinking-orbs';
import { Moon, Sun } from 'lucide-react';
import { generate } from './vendor/transitions/ui-generation';
import './vendor/transitions/ui-generation.css';
import './vendor/transitions/text-image-generation.css';
import { playIntro } from './intro';
import { Slingshot } from './Slingshot';
import { WakeSlider } from './WakeSlider';
import { spring } from '../frontend/spring';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const bubbles = Array.from({ length: 38 }, (_, i) => (
  <span key={i} style={{
    left: Math.random() * 100 + '%',
    width: 4 + Math.random() * 18,
    animationDuration: (1 / (.008 + Math.random() * .02)) + 's, 9s',
    animationDelay: -Math.random() * 125 + 's'
  }} />
));

async function* streamAnswer(question) {
  const response = await fetch('/chat/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }),
    signal: AbortSignal.timeout(90000)
  });
  if (!response.ok) throw new Error('Chat request failed');

  // Network chunks may split either a UTF-8 character or a JSON record.
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  let complete = false;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        if (complete) return;
        throw new Error('Incomplete answer');
      }
      const lines = (buffer + value).split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.done) {
          complete = true;
          continue;
        }
        if (event.error) throw new Error('Chat stream failed');
        yield event.text;
      }
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

// Keep network reads independent of the 70 ms word clock. A token can end
// halfway through a word, so hold the last fragment until a space or EOF.
async function showAnswer(question, render) {
  let received = '';
  let shown = 0;
  let timer;
  let onDrained;
  let complete = false;
  function advance() {
    timer = undefined;
    if (shown === received.length) {
      onDrained?.();
      return;
    }
    const rest = received.slice(shown);
    const instant = reduced.matches || document.hidden;
    const next = rest.match(/^\s*\S+\s+/)?.[0];
    if (!complete && !next && !instant) return;
    shown += instant || !next ? rest.length : next.length;
    render(received.slice(0, shown));
    timer = setTimeout(advance, 70);
  }
  try {
    for await (const delta of streamAnswer(question)) {
      received += delta;
      if (!timer) advance();
    }
    if (!received.trim()) throw new Error('Empty answer');
    complete = true;
    if (!timer) advance();
    if (shown < received.length) await new Promise(resolve => { onDrained = resolve; });
  } finally {
    clearTimeout(timer);
    if (shown < received.length) render(received);
  }
}

function Welcome({ ask }) {
  return (
    <div id="welcome">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13 5H6a3 3 0 0 0-3 3v7a3 3 0 0 0 3 3h2v3l4-3h5a3 3 0 0 0 3-3v-4M7 10l2 2-2 2m5 0h3M19 2l1.2 2.8L23 6l-2.8 1.2L19 10l-1.2-2.8L15 6l2.8-1.2Z"/>
      </svg>
      <h2>What would you like to know?</h2>
      <p>Ask about my experience, skills or projects.</p>
      <div id="suggestions">
        {['What have you built?', 'What are your top skills?'].map(question =>
          <button key={question} onClick={() => ask(question)}>{question}</button>
        )}
      </div>
    </div>
  );
}

// Sample the reference springs once so the browser can animate each new word
// without re-rendering React components on every frame.
function springCurve(stiffness, damping, frames) {
  const driver = spring(0, stiffness, damping);
  driver.target = 1;
  const samples = [0];
  for (let i = 1; i < frames; i++) {
    driver.advance(1 / 60);
    samples.push(driver.value.toFixed(4));
  }
  return 'linear(' + samples.join(',') + ',1)';
}
const replyMotion = {
  '--word-ease': springCurve(340, 26, 25),
  '--bubble-ease': springCurve(260, 26, 30),
  '--enter-ease': springCurve(300, 22, 30),
  '--status-ease': springCurve(300, 30, 24)
};

function Reply({ answer, error, onGrow }) {
  const bubble = useRef(null);
  const copy = useRef(null);
  useLayoutEffect(() => {
    const el = bubble.current;
    const height = spring(40, 260, 26);
    let frame, last;
    function resize(now) {
      const active = height.advance(Math.max(0, now - last) / 1000);
      last = now;
      // Keep the measured height between lines so automatic layout never
      // jumps the scroll position ahead of the next spring.
      el.style.height = height.value + 'px';
      onGrow();
      frame = active ? requestAnimationFrame(resize) : null;
    }
    const observer = new ResizeObserver(([entry]) => {
      height.target = entry.borderBoxSize[0].blockSize;
      if (reduced.matches) {
        el.style.height = 'auto';
        height.value = height.target;
        onGrow();
      } else if (!frame) {
        el.style.height = height.value + 'px';
        last = performance.now();
        frame = requestAnimationFrame(resize);
      }
    });
    observer.observe(copy.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [onGrow]);

  let bold = false;
  return (
    <div className="message assistant" ref={bubble}>
      <div className="reply-text" ref={copy}>
        {answer.split(/(\s+)/).map((token, i) => {
          if (!token || i % 2) return token;
          return <span className="word" key={i}>{token.split('**').map((part, j) => {
            if (j) bold = !bold;
            return bold ? <strong key={j}>{part}</strong> : part;
          })}</span>;
        })}
        {error && <div role="alert">{error}</div>}
      </div>
    </div>
  );
}

function SendButton({ disabled, paused, theme }) {
  const ring = useRef(null);
  useMetalBend(ring);
  return (
    <MetalFx ref={ring} className="send-ring" preset="chromatic" variant="circle"
      theme={theme} innerShadow strength={1} paused={paused} normalizeHostStyles={false}>
      <button aria-label="Send question" disabled={disabled}>
        <svg viewBox="0 0 24 24"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>
      </button>
    </MetalFx>
  );
}

function Chat({ paused, theme, toggleTheme }) {
  const dark = theme === 'dark';
  const themeLabel = dark ? 'Switch to light mode' : 'Switch to dark mode';
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState([]);
  const [pending, setPending] = useState(false);
  const input = useRef(null);
  const messages = useRef(null);
  const crafting = useRef(null);
  const follow = useRef(true);

  const followReply = useCallback(() => {
    if (follow.current) messages.current.scrollTop = messages.current.scrollHeight;
  }, []);
  useLayoutEffect(followReply, [turns, followReply]);

  async function ask(text) {
    const question = text.trim();
    if (!question || pending) return;
    setPending(true);
    setDraft('');
    input.current.focus();
    follow.current = true;
    let answer = '';
    const update = error => setTurns([...turns, { question, answer, error }]);
    update();
    try {
      await showAnswer(question, text => {
        answer = text;
        update();
      });
      if (crafting.current && !reduced.matches && !document.hidden) {
        // Fade only after the last word has reached its resting position.
        await crafting.current.animate(
          [{ opacity: 1, height: '42px', marginTop: '0px' },
           { opacity: 0, height: '0px', marginTop: '-16px' }],
          { delay: 417, duration: 400, easing: replyMotion['--status-ease'], fill: 'forwards' }
        ).finished;
      }
    } catch {
      update(answer ? 'Reply interrupted. Please try again.' : 'I couldn’t get an answer. Please try again.');
      setDraft(value => value || question);
    } finally {
      setPending(false);
    }
  }

  return (
    <main>
      <header>
        <Slingshot/>
        <h1>Chat with <em>my CV</em></h1>
        <button type="button" className="theme-toggle" aria-label={themeLabel}
          title={themeLabel} onClick={toggleTheme}>
          <Moon aria-hidden="true"/>
          <Sun aria-hidden="true"/>
        </button>
      </header>
      <div id="messages" role="log" aria-label="Conversation" aria-busy={pending} ref={messages} style={replyMotion}
        onScroll={({ currentTarget: el }) => {
          follow.current = el.scrollHeight - el.clientHeight - el.scrollTop < 40;
        }}>
        {!turns.length && <Welcome ask={ask}/>}
        {turns.map((turn, i) => (
          <React.Fragment key={i}>
            <div className="message user">{turn.question}</div>
            {(turn.answer || turn.error) && <Reply {...turn} onGrow={followReply}/>}
          </React.Fragment>
        ))}
        {pending && (
          <div className="crafting" role="status" ref={crafting}>
            <ThinkingOrb state="composing" size={64} theme={theme} color={dark ? '#faf6ee' : '#1b1814'}
              dotSize={1.22} paused={paused} aria-hidden="true"/>
            <span>Crafting…</span>
          </div>
        )}
      </div>
      <MetalFx className="composer" theme={theme} preset="silver" variant="circle"
        innerShadow strength={1} paused disableGlow normalizeHostStyles={false}>
        <form onSubmit={event => { event.preventDefault(); ask(draft); }}>
          <input ref={input} aria-label="Your question" placeholder="Ask about my CV…" required
            autoComplete="off" value={draft} onChange={event => setDraft(event.target.value)}/>
          <SendButton disabled={pending || !draft.trim()} paused={paused} theme={theme}/>
        </form>
      </MetalFx>
    </main>
  );
}

// BorderBeam's brightest point is 66% around its conic mask. Map its angle
// to distance along the card so a tall viewport doesn't rush the side edges.
function beamTiming(width, height) {
  const perimeter = 2 * (width + height);
  function distance(turn) {
    const angle = (turn + .66) * 2 * Math.PI;
    const x = Math.sin(angle);
    const y = -Math.cos(angle);
    const tx = width / 2 / Math.abs(x);
    const ty = height / 2 / Math.abs(y);
    if (tx < ty) {
      return x > 0 ? height / 2 + y * tx : width + 1.5 * height - y * tx;
    }
    return y > 0 ? height + width / 2 - x * ty : perimeter - width / 2 + x * ty;
  }
  const start = distance(0);
  const stops = ['0'];
  for (let i = 1; i < 48; i++) {
    const progress = i / 48;
    const traveled = (distance(progress) - start + perimeter) % perimeter;
    stops.push(progress.toFixed(4) + ' ' + (100 * traveled / perimeter).toFixed(2) + '%');
  }
  return 'linear(' + stops.join(',') + ',1)';
}

function App() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const [phase, setPhase] = useState(reduced.matches ? 'ready' : 'intro');
  const skip = useCallback(() => setPhase('ready'), []);
  const [reduceMotion, setReduceMotion] = useState(reduced.matches);
  const paused = phase !== 'ready' || reduceMotion;
  const canvas = useRef(null);
  const card = useRef(null);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    delete document.documentElement.dataset.followSystem;
    setTheme(next);
    try { localStorage.setItem('hiremeai.chatTheme', next); } catch {}
  }

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    // Recolor a running intro without restarting its particle timeline.
    if (canvas.current) canvas.current.getContext('2d').fillStyle = getComputedStyle(canvas.current).color;
  }, [theme]);

  useLayoutEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    function sync() {
      if (document.documentElement.hasAttribute('data-follow-system')) {
        setTheme(system.matches ? 'dark' : 'light');
      }
    }
    sync();
    system.addEventListener('change', sync);
    return () => system.removeEventListener('change', sync);
  }, []);

  useLayoutEffect(() => {
    const node = card.current;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) node.style.setProperty('--beam-timing', beamTiming(width, height));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    function onMotionChange() {
      setReduceMotion(reduced.matches);
      if (reduced.matches) setPhase('ready');
    }
    reduced.addEventListener('change', onMotionChange);
    return () => reduced.removeEventListener('change', onMotionChange);
  }, []);

  useLayoutEffect(() => {
    if (phase === 'ready') return;
    function key(event) { if (event.key === 'Escape') skip(); }
    window.addEventListener('keydown', key);
    let cancel;
    if (phase === 'intro') {
      cancel = playIntro(canvas.current, () => setPhase('drawing'));
    } else {
      const run = generate(card.current, { mode: 'skeleton', duration: 1650, onDone: skip });
      cancel = run.cancel;
    }
    return () => {
      window.removeEventListener('keydown', key);
      cancel();
    };
  }, [phase, skip]);

  return (
    <>
      <div id="background" aria-hidden="true">{bubbles}</div>
      {phase === 'intro' && <canvas ref={canvas} id="intro" role="img" aria-label="Getting chat interface ready"/>}
      {phase !== 'ready' && <Slingshot onSkip={skip}/>}
      {phase === 'ready' && theme === 'light' && <WakeSlider/>}
      <div ref={card} id="card" inert={phase !== 'ready'} hidden={phase === 'intro'}>
        <BorderBeam size="md" colorVariant="colorful"
          strength={theme === 'dark' ? 0.56 : 0.7} theme={theme}
          active={!paused} borderRadius={30} duration={1.96} brightness={1} saturation={1.15}>
          <Chat paused={paused} theme={theme} toggleTheme={toggleTheme}/>
        </BorderBeam>
      </div>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App/>);
