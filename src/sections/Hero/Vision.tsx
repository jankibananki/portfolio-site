import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../reducedMotion';
import { FILTER_EVENT, modes } from './filters';
import type { Mode } from './filters';
import { Renderer } from './renderer';
import { findBlobs, otsu, Tracker } from './tracker';

const UNFOLD_MS = 2600, SWEEP_MS = 800, TRACK_MS = 32;

/** The shader counts filters from -1. */
const number = (mode: Mode) => modes.indexOf(mode) - 1;

/** A butterfly in flight on an old screen, with a tracker marking the bright parts it finds. */
export default function Vision() {
  const screenRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const changeMode = useRef<(mode: Mode) => void>(() => {});
  const chosen = useRef<Mode>('signal');
  const [mode, setMode] = useState<Mode>('signal');
  const [works, setWorks] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const screen = screenRef.current, overlay = overlayRef.current, ctx = overlay?.getContext('2d');
    const gl = screen?.getContext('webgl2', { alpha: false, antialias: false }) ?? screen?.getContext('webgl', { alpha: false, antialias: false });
    if (!screen || !overlay || !ctx || !gl) { setWorks(false); return; }
    const renderer = new Renderer(gl);
    const tracker = new Tracker();
    const still = prefersReducedMotion();
    const started = performance.now();
    let width = 0, height = 0, scale = 1, cell = 7, narrow = false, frame = 0, visible = true, before = started, tracked = 0, cut = .3;
    let current = number(chosen.current), previous = current, sweep = -Infinity;
    const aim = { x: 0, y: 0 }, drift = { x: 0, y: 0 };
    // This phase holds the wings nicely spread for the still picture.
    let beat = 6, hurry = 0, roll = 0, pointer: { x: number; y: number } | null = null;

    function layout() {
      const box = screen!.getBoundingClientRect();
      if (!box.width || !box.height) return;
      width = box.width;
      height = box.height;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      for (const canvas of [screen!, overlay!]) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      narrow = width < 860;
      // Too big for the screen on purpose.
      scale = narrow ? width * .56 : Math.min(height * .56, width * .33);
      // The tracker sees the butterfly at the same size on every screen.
      cell = scale / 42;
      renderer.resize(width, height, ratio, cell);
      tracker.tracks = [];
      paint(performance.now());
    }

    function boxes(now: number) {
      const ctx2 = ctx!, tracks = tracker.tracks;
      ctx2.clearRect(0, 0, width, height);
      const shown = tracks.map(t => {
        // A new box closes in on its target.
        const wide = still ? 0 : Math.max(0, 1 - (now - t.born) / 260) * 14;
        return { id: t.id, x: t.left * cell - wide, y: t.top * cell - wide, w: (t.right - t.left) * cell + wide * 2, h: (t.bottom - t.top) * cell + wide * 2 };
      });
      ctx2.lineWidth = 1;
      ctx2.strokeStyle = 'rgba(232, 225, 237, .5)';
      ctx2.beginPath();
      // Join each blob to its nearest neighbour that is not on the path yet.
      const rest = shown.map(b => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 })).sort((a, b) => b.y - a.y);
      let from = rest.pop();
      while (from && rest.length) {
        const { x, y } = from;
        rest.sort((a, b) => Math.hypot(b.x - x, b.y - y) - Math.hypot(a.x - x, a.y - y));
        from = rest.pop()!;
        if (Math.hypot(from.x - x, from.y - y) > scale * .8) continue;
        ctx2.moveTo(x, y);
        ctx2.lineTo(from.x, from.y);
      }
      ctx2.stroke();
      ctx2.strokeStyle = ctx2.fillStyle = '#f3ecf8';
      for (const b of shown) {
        ctx2.strokeRect(Math.round(b.x) + .5, Math.round(b.y) + .5, Math.round(b.w), Math.round(b.h));
        ctx2.fillRect(b.x + b.w / 2 - 1.5, b.y + b.h / 2 - 1.5, 3, 3);
      }
      ctx2.font = '600 12px "JetBrains Mono Variable", monospace';
      const labels: { x: number; y: number }[] = [];
      for (const b of [...shown].sort((a, c) => c.w * c.h - a.w * a.h)) {
        const y = b.y - 5;
        if (y < 12 || labels.length > 5 || labels.some(l => Math.abs(l.x - b.x) < 90 && Math.abs(l.y - y) < 16)) continue;
        labels.push({ x: b.x, y });
        const text = `${String(b.id).padStart(2, '0')} ${Math.round(b.x + b.w / 2)},${Math.round(b.y + b.h / 2)}`;
        ctx2.fillStyle = 'rgba(8, 7, 12, .72)';
        ctx2.fillRect(b.x, y - 11, ctx2.measureText(text).width + 4, 15);
        ctx2.fillStyle = '#f3ecf8';
        ctx2.fillText(text, b.x + 2, y);
      }
    }

    function paint(now: number) {
      if (!width) return;
      const time = still ? 0 : (now - started) / 1000;
      const grow = still ? 1 : Math.min(1, (now - started) / UNFOLD_MS);
      const open = 1 - Math.pow(1 - grow * grow * (3 - 2 * grow), 1.6);
      const progress = (now - sweep) / SWEEP_MS;
      const elapsed = Math.min(100, now - before);
      before = now;
      renderer.draw(
        still ? { open, beat, x: 0, y: 0, roll: 0 } : {
          open, beat, roll: roll + Math.sin(time * .55) * .05,
          // It hovers, and each downstroke lifts it a little.
          x: drift.x + Math.sin(time * .43) * .07, y: drift.y + Math.sin(time * .71) * .06 - Math.sin(beat - .6) * .035,
        },
        { x: width * (narrow ? .455 : .62), y: height * (narrow ? .52 : .5), scale },
        { mode: current, last: previous, line: progress < 1 ? progress * height : height + 9, cut, time: still ? 1.3 : time },
        still ? 0 : Math.pow(.95, elapsed / 16),
      );
      const light = still ? renderer.read() : renderer.collect();
      if (!still && now - tracked > TRACK_MS) { tracked = now; renderer.request(); }
      if (light) {
        if (current === 3 || previous === 3) cut = otsu(light);
        tracker.update(findBlobs(light, renderer.cols, renderer.rows), now);
        if (countRef.current) countRef.current.textContent = String(tracker.tracks.length);
      }
      boxes(now);
    }

    function tick(now: number) {
      frame = 0;
      const step = Math.min(3, (now - before) / 16.7);
      const pull = (aim.x - drift.x) * .025 * step;
      drift.x += pull;
      drift.y += (aim.y - drift.y) * .025 * step;
      // It banks into the direction it flies.
      roll += (-pull * 14 - roll) * .08 * step;
      // A quick pointer startles it into beating faster.
      beat += (.042 + hurry * .13) * step;
      hurry *= Math.pow(.975, step);
      paint(now);
      request();
    }
    function request() { if (!frame && visible && !still) frame = requestAnimationFrame(tick); }

    const point = (event: PointerEvent) => {
      const box = screen.getBoundingClientRect();
      if (still || box.bottom < 0) return;
      aim.x = Math.max(-1, Math.min(1, (event.clientX - box.left) / width * 2 - 1.49)) * .16;
      aim.y = Math.max(-1, Math.min(1, 1 - (event.clientY - box.top) / height * 2)) * .12;
      if (pointer) hurry = Math.min(1, hurry + Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) * .0012);
      pointer = { x: event.clientX, y: event.clientY };
    };
    changeMode.current = next => {
      const index = number(next);
      chosen.current = next;
      if (index === current) return;
      previous = current;
      current = index;
      if (still) { paint(performance.now()); paint(performance.now()); } else sweep = performance.now();
    };
    const fromShell = (event: Event) => {
      const next = (event as CustomEvent<Mode>).detail;
      setMode(next);
      changeMode.current(next);
    };
    const lost = (event: Event) => { event.preventDefault(); visible = false; cancelAnimationFrame(frame); frame = 0; };
    const restored = () => setAttempt(value => value + 1);
    const resize = new ResizeObserver(layout);
    resize.observe(screen);
    const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; before = performance.now(); request(); });
    sight.observe(screen);
    window.addEventListener('pointermove', point);
    window.addEventListener(FILTER_EVENT, fromShell);
    screen.addEventListener('webglcontextlost', lost);
    screen.addEventListener('webglcontextrestored', restored);
    let mounted = true;
    void document.fonts.load('700 44px "JetBrains Mono Variable"').then(() => { if (mounted) { renderer.drawGlyphs(); if (still) paint(performance.now()); } }, () => {});
    return () => {
      mounted = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
      window.removeEventListener('pointermove', point);
      window.removeEventListener(FILTER_EVENT, fromShell);
      screen.removeEventListener('webglcontextlost', lost);
      screen.removeEventListener('webglcontextrestored', restored);
    };
  }, [attempt]);

  return <div className="vision" hidden={!works}>
    <div className="vision-screen" role="img" aria-label="A butterfly flying on an old screen, with boxes tracking its brightest parts">
      <canvas ref={screenRef} />
      <canvas ref={overlayRef} />
    </div>
    <div className="vision-bar">
      <p aria-hidden="true"><b>$</b> python track.py --filter={mode} <span className="vision-count">[<span ref={countRef}>0</span> blobs]</span></p>
      <div className="vision-modes" role="group" aria-label="Image filter">
        {modes.map(item => <button key={item} type="button" aria-pressed={mode === item}
          onClick={() => { setMode(item); changeMode.current(item); }}>{item}</button>)}
      </div>
    </div>
  </div>;
}
