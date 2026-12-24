import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowLeft, ArrowRight, ArrowUpRight, X, BookOpen, Type, FolderClosed } from 'lucide-react';
import { Slingshot } from './Slingshot';
import { WakeSlider } from './WakeSlider';
import { PageContent, photos, contents } from './resumePages';
import { annotate } from './annotate';
import { Corners } from './Corners';

const compact = matchMedia('(max-width: 800px)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const lastPage = contents.at(-1)[1];

function Folder({ open, opening }) {
  return (
    <button className={'folder' + (opening ? ' opening' : '')} onClick={open} aria-label="Open résumé">
      <span className="folder-back"/>
      <span className="insert notes" aria-hidden="true">
        <em>Profile</em>
        Rudrashis<br/>Mukherjee
        <small>Data Science &amp; AI<br/>IIIT Naya Raipur<br/>CGPA 9.38 / 10</small>
      </span>
      <span className="insert print" aria-hidden="true">
        <em>Résumé</em>
        Contents
        {contents.map(([title, index]) => <small key={index}>{title}<i/>{String(index + 1).padStart(2, '0')}</small>)}
      </span>
      <span className="folder-face">
        <span className="flap">
          <span className="edition"><span>( Portfolio )</span><span>( 2026 )</span><span>( Résumé )</span></span>
          <span className="name">Rudrashis<br/><em>Mukherjee</em></span>
          <span className="cutout">Data Science &amp; AI</span>
          <span className="cutout college">IIIT Naya Raipur</span>
        </span>
        <span className="fastener"><i/><i/><i/><i/></span>
        <span className="open-label">Open résumé <ArrowUpRight size={17}/></span>
        <span className="monogram">RM</span>
      </span>
    </button>
  );
}

function Leaf({ index, go, zoom, active, typing, pending, read }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!active || read.has(index)) return;
    if (!typing) {
      read.add(index);
      return;
    }
    const page = ref.current;
    const finish = () => read.add(index);
    const stop = annotate(page, finish);
    function reveal() {
      finish();
      stop();
    }
    window.addEventListener('resize', reveal, { once: true });
    document.fonts.addEventListener('loadingdone', reveal, { once: true });
    return () => {
      stop();
      window.removeEventListener('resize', reveal);
      document.fonts.removeEventListener('loadingdone', reveal);
    };
  }, [active, typing, index, read]);
  const right = index % 2 === 1;
  return (
    <article ref={ref} aria-label={'Page ' + (index + 1)} data-pending={pending && typing && !read.has(index) || undefined}
      className={'leaf ' + (right ? 'right' : 'left') + ' page-' + index}>
      <PageContent index={index} go={go} zoom={zoom}/>
      <span className="number">{String(index+1).padStart(2, '0')}</span>
      <span className="cursor" hidden aria-hidden="true"/>
      <span className="reader" aria-hidden="true"><i/></span>
      <span className="strokes" aria-hidden="true"/>
    </article>
  );
}

function Lightbox({ selection, close }) {
  const ref = useRef(null);
  const { images, index } = selection;
  const [current, setCurrent] = useState(images.indexOf(index));
  const photo = photos[images[current]];
  const step = direction => setCurrent(i => (i + direction + images.length) % images.length);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} onClick={e => { if (e.target === ref.current) close(); }}
      onKeyDown={e => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
      }} aria-label={photo.caption}>
      <figure>
        <img key={photo.src} src={photo.src} alt={photo.caption}/>
        <figcaption>
          <span aria-live="polite">{photo.caption}</span>
          {images.length > 1 && <>
            <button aria-label="Previous image" onClick={()=>step(-1)}><ArrowLeft size={18}/></button>
            <button aria-label="Next image" onClick={()=>step(1)}><ArrowRight size={18}/></button>
          </>}
          <button aria-label="Close image" onClick={close}><X size={19}/></button>
        </figcaption>
      </figure>
    </dialog>
  );
}

function Visualizer() {
  const [single, setSingle] = useState(compact.matches);
  const [motion, setMotion] = useState(!reduced.matches);
  const [typing, setTyping] = useState(true);
  const [page, setPage] = useState(null);
  const [transition, setTransition] = useState(null);
  const [photo, setPhoto] = useState(null);
  const swipe = useRef(null);
  const read = useRef(new Set());
  const spread = page === null ? null : page - page % 2;
  const start = single ? page : spread;
  const step = single ? 1 : 2;
  const opening = transition?.from === null;
  const turning = transition && !opening;
  const forward = turning && start > transition.from;

  function go(target) {
    if (transition || target < 0 || target > lastPage) return;
    const destination = single ? target : target - target % 2;
    if (destination === start) {
      const title = document.querySelector('.page-' + target + ' h2');
      if (title && motion) title.animate([{ color: 'var(--rust)' }, { color: 'var(--ink)' }], 850);
      return;
    }
    if (motion) setTransition({ from: start });
    setPage(target);
  }
  function close() {
    setTransition(null);
    setPage(null);
  }
  useEffect(() => {
    // The browser can restore the whole book from its back/forward cache.
    function restore(event) {
      if (!event.persisted) return;
      read.current.clear();
      setPhoto(null);
      close();
    }
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);
  useEffect(() => {
    const resize = () => {
      setTransition(null);
      setSingle(compact.matches);
      setMotion(!reduced.matches);
    };
    compact.addEventListener('change', resize);
    reduced.addEventListener('change', resize);
    return () => {
      compact.removeEventListener('change', resize);
      reduced.removeEventListener('change', resize);
    };
  }, []);

  useEffect(() => {
    if (!transition) return;
    const timeout = setTimeout(() => setTransition(null), opening ? 1560 : 640);
    return () => clearTimeout(timeout);
  }, [transition, opening]);

  useEffect(() => {
    function key(e) {
      if (photo !== null || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('[role="slider"]')) return;
      switch (e.key) {
        case 'ArrowRight': go(page === null ? 0 : start + step); break;
        case 'ArrowLeft': if (page !== null) go(start - step); break;
        case 'Home': go(0); break;
        case 'End': go(lastPage); break;
        case 'Escape': close(); break;
        default: return;
      }
      e.preventDefault();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  function leaf(index, preview = false) {
    const pending = preview || (!!transition && index >= start && index < start + step);
    return <Leaf key={index} index={index} go={go} zoom={setPhoto} read={read.current} active={!transition && !preview}
      pending={pending} typing={motion && typing}/>;
  }
  function sheets() {
    if (!turning) return single ? leaf(start) : [leaf(start), leaf(start + 1)];
    const previous = transition.from;
    if (single) return <>{leaf(start)}<div className="turn">{leaf(previous)}</div></>;
    return <>
      {leaf(forward ? previous : start)}
      {leaf(forward ? start + 1 : previous + 1)}
      <div className="turn">
        {leaf(forward ? previous + 1 : previous)}
        <div className="reverse">{leaf(forward ? start : start + 1)}</div>
      </div>
    </>;
  }
  function swipeEnd(e) {
    if (!swipe.current) return;
    const dx = e.changedTouches[0].clientX - swipe.current.clientX;
    const dy = e.changedTouches[0].clientY - swipe.current.clientY;
    swipe.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.4 * Math.abs(dy)) go(start + (dx < 0 ? step : -step));
  }

  return <>
    <header>
      <Slingshot/>
      <h1>Résumé <em>book</em></h1>
      {page !== null && <button className="close" onClick={close} aria-label="Close book"><FolderClosed size={18}/><span>Close book</span></button>}
    </header>
    <main>
      {(page === null || opening) && <Folder open={() => go(0)} opening={opening}/>}
      {page !== null && <>
        <div className={'book' + (opening ? ' arriving' : '') + (turning ? forward ? ' forward' : ' backward' : '')}
          inert={!!transition} onTouchStart={e=>{swipe.current=e.touches.length===1 && !e.target.closest('.corner') ? e.touches[0] : null;}}
          onTouchEnd={swipeEnd} onTouchCancel={()=>{swipe.current=null;}}>
          {sheets()}
          {!transition && <Corners key={start + '-' + step} start={start} step={step} last={lastPage}
            leaf={leaf} commit={setPage} motion={motion}/>}
        </div>
        <nav aria-label="Book navigation">
          <button title="Contents" aria-label="Contents" onClick={()=>go(0)}><BookOpen size={18}/></button>
          <button aria-label="Previous page" disabled={start===0} onClick={()=>go(start-step)}><ArrowLeft size={18}/></button>
          <span aria-live="polite">{single ? start+1 : (start+1)+' – '+(start+2)} / {lastPage+1}</span>
          <button aria-label="Next page" disabled={start+step>lastPage} onClick={()=>go(start+step)}><ArrowRight size={18}/></button>
          <button title={typing ? 'Show text instantly' : 'Animate text'} aria-label="Animate text" aria-pressed={typing}
            disabled={!motion} onClick={()=>setTyping(!typing)}><Type size={18}/></button>
        </nav>
      </>}
    </main>
    {photo!==null && <Lightbox selection={photo} close={()=>setPhoto(null)}/>}
    <WakeSlider/>
  </>;
}

createRoot(document.getElementById('root')).render(<Visualizer/>);
