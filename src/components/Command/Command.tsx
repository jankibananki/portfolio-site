import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { prefersReducedMotion } from '../../reducedMotion';
import './Command.css';

type CommandProps = { id: string; title: string; path: string; command: string; className?: string; children: ReactNode };

/** A page section as one shell command: it types itself when reached, then prints its output. */
export default function Command({ id, title, path, command, className = '', children }: CommandProps) {
  const root = useRef<HTMLElement>(null);
  const [typed, setTyped] = useState(() => prefersReducedMotion() ? command.length : 0);
  const done = typed >= command.length;

  useEffect(() => {
    const element = root.current;
    if (!element || prefersReducedMotion()) return;
    let timer = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      let count = 0;
      timer = window.setInterval(() => {
        count += 1;
        setTyped(count);
        if (count >= command.length) window.clearInterval(timer);
      }, 28);
    }, { rootMargin: '0px 0px -18% 0px' });
    observer.observe(element);
    return () => { observer.disconnect(); window.clearInterval(timer); };
  }, [command]);

  return <section id={id} ref={root} className={`command ${className}`} aria-labelledby={`${id}-heading`}>
    <h2 id={`${id}-heading`}>
      <span className="sr-only">{title}</span>
      <span aria-hidden="true">
        <span className="command-path">┌──(<b>jana@kali</b>)-[<i>{path}</i>]</span>
        <span className="command-line">└─<b>$</b> <span>{command.slice(0, typed)}</span>{!done && <span className="cursor" />}</span>
      </span>
    </h2>
    <div className="command-output" data-done={done || undefined}>{children}</div>
  </section>;
}
