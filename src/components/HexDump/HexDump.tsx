import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import './HexDump.css';

const COLUMNS = 8;
const hex = (value: number, width: number) => value.toString(16).padStart(width, '0');

type Byte = { value: number; char: number; first: boolean };

/** The UTF-8 bytes of `text`. Pointing at a byte lights up its character, and the other way round. */
export default function HexDump({ text }: { text: string }) {
  const [active, setActive] = useState<number | null>(null);
  const chars = useMemo(() => [...text], [text]);
  const rows = useMemo(() => {
    const encoder = new TextEncoder();
    const bytes: Byte[] = chars.flatMap((letter, char) =>
      [...encoder.encode(letter)].map((value, index) => ({ value, char, first: index === 0 })));
    return Array.from({ length: Math.ceil(bytes.length / COLUMNS) }, (_, row) =>
      bytes.slice(row * COLUMNS, (row + 1) * COLUMNS));
  }, [chars]);

  return <div className="hexdump" aria-hidden="true" onPointerLeave={() => setActive(null)}
    onPointerOver={event => {
      const char = (event.target as HTMLElement).dataset.char;
      setActive(char === undefined ? null : Number(char));
    }}>
    {rows.map((row, index) => <div className="hexdump-row row" style={{ '--i': index } as CSSProperties} key={index}>
      <span className="hexdump-offset">{hex(index * COLUMNS, 4)}</span>
      <span className="hexdump-bytes">{row.map((byte, column) =>
        <span key={column} data-char={byte.char} className={byte.char === active ? 'is-active' : undefined}>{hex(byte.value, 2)}</span>)}</span>
      <span className="hexdump-text">{row.map((byte, column) =>
        <span key={column} data-char={byte.char} className={byte.char === active ? 'is-active' : undefined}>
          {byte.first ? chars[byte.char] : '·'}</span>)}</span>
    </div>)}
  </div>;
}
