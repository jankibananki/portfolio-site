import { useLayoutEffect, useRef } from 'react';
import type { RefObject } from 'react';
import './Reticle.css';

/** Corner brackets that slide onto `target`, like a tracker's bounding box. */
export default function Reticle({ target, container }: {
  target: HTMLElement | null;
  container: RefObject<HTMLElement | null>;
}) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = box.current;
    const parent = container.current;
    if (!element || !parent) return;
    if (!target) { element.style.opacity = '0'; return; }
    const place = () => {
      const from = parent.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      element.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px)`;
      element.style.width = `${to.width}px`;
      element.style.height = `${to.height}px`;
      element.style.opacity = '1';
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(parent);
    observer.observe(target);
    return () => observer.disconnect();
  }, [target, container]);
  return <span className="reticle" ref={box} aria-hidden="true" />;
}
