import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../reducedMotion';
import './Decrypt.css';

// Serbian Latin alphabet, plus the four letters it leaves out.
const ALPHABET = [...'abcčćdđefghijklmnoprsštuvzžqwxy'];
const START_SHIFT = 11;
const STEP_MS = 42;
const STAGGER = 1.1;

function shiftLetter(letter: string, shift: number) {
  const lower = letter.toLowerCase();
  const index = ALPHABET.indexOf(lower);
  if (index < 0) return letter;
  const next = ALPHABET[(index + shift) % ALPHABET.length];
  return letter === lower ? next : next.toUpperCase();
}

/** Text that undoes a Caesar shift, letter by letter, the first time it is seen. */
export default function Decrypt({ text }: { text: string }) {
  const root = useRef<HTMLSpanElement>(null);
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    const element = root.current;
    if (!element || prefersReducedMotion()) return;
    let timer = 0;
    const lastStep = START_SHIFT + Math.ceil(text.length * STAGGER);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      let current = 0;
      setStep(0);
      timer = window.setInterval(() => {
        current += 1;
        if (current >= lastStep) {
          window.clearInterval(timer);
          setStep(null);
        } else setStep(current);
      }, STEP_MS);
    });
    observer.observe(element);
    return () => { observer.disconnect(); window.clearInterval(timer); };
  }, [text]);

  const shown = step === null ? null : [...text].map((letter, index) =>
    shiftLetter(letter, Math.min(START_SHIFT, Math.max(0, Math.ceil(START_SHIFT + index * STAGGER - step))))).join('');

  return <span className="decrypt" ref={root}>
    <span className={shown === null ? undefined : 'decrypt-hidden'}>{text}</span>
    {shown !== null && <span className="decrypt-cipher" aria-hidden="true">{shown}</span>}
  </span>;
}
