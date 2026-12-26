import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../reducedMotion';
import { fore, hind } from '../../sections/Hero/butterfly';
import './Companion.css';

const GRID = 48;
const VIEW = 190;

/** Draws the butterfly on a tiny canvas, so it comes out in big pixels. */
function drawSprite(ctx: CanvasRenderingContext2D, fold: number) {
  ctx.clearRect(0, 0, GRID, GRID);
  const unit = 18.5;
  const wing = (edge: number[][], side: number, scale: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(GRID / 2, GRID / 2);
    for (const [x, y] of edge) ctx.lineTo(GRID / 2 + side * (x * fold * scale * unit + .8), GRID / 2 - (y * scale + .06) * unit);
    ctx.fill();
  };
  for (const side of [-1, 1]) for (const edge of [hind, fore]) {
    wing(edge, side, 1, '#d4b0f5');
    wing(edge, side, .93, '#2a1a42');
    wing(edge, side, .74, edge === fore ? '#a77bd4' : '#8d5fc0');
    wing(edge, side, .46, '#f3ecf8');
    ctx.fillStyle = '#fff';
    for (const at of [12, 24, 36, 48]) {
      const [x, y] = edge[at];
      ctx.fillRect(Math.round(GRID / 2 + side * x * .84 * fold * unit - .5), Math.round(GRID / 2 - (y * .84 + .06) * unit - .5), fold > .4 ? 2 : 1, 2);
    }
  }
  ctx.fillStyle = '#e8e1ed';
  ctx.fillRect(GRID / 2 - 1, GRID / 2 - 6, 2, 14);
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(GRID / 2 - .5 + side * (1 + i * .7)), GRID / 2 - 7 - i, 1, 1);
}

/** A small butterfly that leaves the first screen and settles beside whichever section is being read. */
export default function Companion() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d');
    const sprite = document.createElement('canvas'), small = sprite.getContext('2d');
    if (!canvas || !ctx || !small || prefersReducedMotion()) return;
    sprite.width = sprite.height = GRID;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.height = VIEW * ratio;
    const hero = document.getElementById('home');
    const panels = [...document.querySelectorAll<HTMLElement>('.command')];
    const pointer = { x: -999, y: -999 };
    let x = window.innerWidth * .62, y = -120, vx = 0, vy = 0, beat = 0, boxX = x, boxY = y, frame = 0, before = performance.now(), scared = 0, away = 1;

    /** Where to sit: in the free margin beside the section, or on the command line when there is none. */
    function perch(size: number) {
      const middle = window.innerHeight * .45;
      const panel = panels.find(item => item.getBoundingClientRect().bottom > middle) ?? panels[panels.length - 1];
      const box = panel.getBoundingClientRect(), left = box.left, right = window.innerWidth - box.right;
      if (Math.max(left, right) < size * .8) return { x: window.innerWidth - 34, y: window.innerHeight - 24 };
      const free = Math.max(left, right), out = Math.min(free / 2, size * .75);
      return { x: right >= left ? box.right + out : box.left - out, y: Math.min(window.innerHeight - 48 - size * .7, Math.max(48 + size * .8, box.top + size * .5)) };
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const step = Math.min(3, (now - before) / 16.7);
      before = now;
      const home = !!hero && hero.getBoundingClientRect().bottom > window.innerHeight * .5;
      if (home && y < -90) { canvas!.style.visibility = 'hidden'; return; }
      canvas!.style.visibility = 'visible';
      const size = window.innerWidth < 860 ? 46 : 116;
      const goal = home ? { x: window.innerWidth * .62, y: -130 } : perch(size);
      if (Math.hypot(pointer.x - x, pointer.y - y) < size * .75 && now > scared) { scared = now + 1500; away = pointer.x > x ? -1 : 1; vy -= 7; }
      if (now < scared) { goal.x += away * size * 1.3; goal.y -= size * .9; }
      const far = Math.hypot(goal.x - x, goal.y - y), flying = Math.min(1, far / 90);
      // A spring with a wobble: butterflies never fly straight.
      vx += ((goal.x - x) * .0042 + Math.sin(now / 190) * .34 * flying) * step;
      vy += ((goal.y - y) * .0042 + Math.cos(now / 140) * .42 * flying) * step;
      const drag = Math.pow(.915, step);
      vx *= drag; vy *= drag;
      x += vx * step; y += vy * step;
      beat += (.045 + .3 * flying) * step;
      const fold = .2 + .8 * Math.abs(Math.cos(beat));
      boxX += (x - boxX) * .22 * step; boxY += (y - boxY) * .22 * step;

      canvas!.style.transform = `translate(${x - VIEW / 2}px, ${y - VIEW / 2}px)`;
      drawSprite(small!, fold);
      ctx!.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx!.clearRect(0, 0, VIEW, VIEW);
      ctx!.imageSmoothingEnabled = false;
      ctx!.save();
      ctx!.translate(VIEW / 2, VIEW / 2);
      ctx!.rotate(Math.max(-.6, Math.min(.6, vx * .07)) - .16);
      ctx!.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx!.restore();
      // The tracker follows a moment behind.
      const w = size * (.34 + .62 * fold), h = size * .92;
      const left = Math.round(VIEW / 2 + boxX - x - w / 2) + .5, top = Math.round(VIEW / 2 + boxY - y - h / 2) + .5;
      ctx!.lineWidth = 1;
      ctx!.strokeStyle = '#f3ecf8';
      ctx!.strokeRect(left, top, Math.round(w), Math.round(h));
      if (size < 60) return;
      ctx!.font = '600 11px "JetBrains Mono Variable", monospace';
      const label = `01 ${Math.round(x)},${Math.round(y + window.scrollY)}`;
      ctx!.fillStyle = '#08070c';
      ctx!.fillRect(left - .5, top - 16, ctx!.measureText(label).width + 6, 15);
      ctx!.fillStyle = '#f3ecf8';
      ctx!.fillText(label, left + 2.5, top - 4.5);
    }
    const move = (event: PointerEvent) => { if (event.pointerType === 'mouse') { pointer.x = event.clientX; pointer.y = event.clientY; } };
    window.addEventListener('pointermove', move);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('pointermove', move); };
  }, []);
  return <canvas className="companion" ref={ref} aria-hidden="true" />;
}
