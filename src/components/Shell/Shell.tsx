import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { certifications } from '../../data/certifications';
import { contacts, email, projects, skillGroups } from '../../data/portfolio';
import { FILTER_EVENT, modes } from '../../sections/Hero/filters';
import './Shell.css';

const sections = ['projects', 'about', 'skills', 'certifications', 'contact'];
const files: Record<string, () => string> = {
  'about.txt': () => 'Jana Marković. Computer Science student, Faculty of Electronic Engineering, University of Niš.\nInto cybersecurity and computer vision.',
  'contact.txt': () => [`email: ${email}`, ...contacts.map(item => `${item.label.toLowerCase()}: ${item.href}`)].join('\n'),
  'skills.txt': () => skillGroups.map(group => `${group.title}: ${group.items.join(', ')}`).join('\n'),
  'certifications.log': () => certifications.map(item => `${item.completionYear ?? '----'}  ${item.title}`).join('\n'),
};
const help = `ls                 list what is here
cd <section>       go to ${sections.join(', ')}
cat <file>         read a file
play <game>        open ${projects.filter(item => item.game).map(item => item.slug).join(', ')}
filter <name>      image filter: ${modes.join(', ')}
reboot             watch the boot again
clear              close this output`;
const completions = ['help', 'ls', 'clear', 'whoami', 'reboot', ...sections.map(item => `cd ${item}`), 'cd ~',
  ...Object.keys(files).map(item => `cat ${item}`), ...projects.filter(item => item.game).map(item => `play ${item.slug}`), ...modes.map(item => `filter ${item}`)];

/** A working command line, always at the bottom of the page. */
export default function Shell({ path, onReboot }: { path: string; onReboot: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState('');
  const [entries, setEntries] = useState<{ path: string; command: string; output: string }[]>([]);
  const [open, setOpen] = useState(false);
  const past = useRef<string[]>([]);
  const position = useRef(0);

  useEffect(() => {
    const focus = (event: globalThis.KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || (event.target as HTMLElement).closest?.('input, textarea')) return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener('keydown', focus);
    return () => window.removeEventListener('keydown', focus);
  }, []);
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [entries, open]);

  function go(hash: string) {
    if (window.location.hash === hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.location.hash = hash;
  }
  /** Runs a command. Returns what to print, or null when the page itself is the answer. */
  function run(line: string): string | null {
    const [name, ...rest] = line.split(/\s+/);
    const argument = rest.join(' ').toLowerCase().replace(/^(\.\/|~\/)/, '').replace(/\/$/, '');
    switch (name.toLowerCase()) {
      case 'help': return help;
      case 'ls': return `${sections.map(item => `${item}/`).join('  ')}\n${Object.keys(files).join('  ')}`;
      case 'whoami': return 'visitor';
      case 'pwd': return path.replace('~', '/home/jana');
      case 'cd':
        if (['', '~', '..', 'home'].includes(argument)) { go('#home'); return null; }
        if (sections.includes(argument)) { go(`#${argument}`); return null; }
        return `cd: no such file or directory: ${argument}`;
      case 'cat':
        if (!argument) return 'cat: which file? Try ls';
        return Object.hasOwn(files, argument) ? files[argument]() : `cat: ${argument}: No such file or directory`;
      case 'play': {
        const game = projects.find(item => item.game && (item.slug === argument || !argument));
        if (!game) return `play: ${argument}: not found`;
        go(`#/projects/${game.slug}`);
        return null;
      }
      case 'filter': {
        const mode = modes.find(item => item === argument);
        if (!mode) return `filter: choose ${modes.join(', ')}`;
        const send = () => window.dispatchEvent(new CustomEvent(FILTER_EVENT, { detail: mode }));
        const onProject = window.location.hash.startsWith('#/');
        go('#home');
        // From a project page the hero has to come back first.
        window.setTimeout(send, onProject ? 700 : 0);
        return null;
      }
      case 'sudo': return 'visitor is not in the sudoers file. This incident will be reported.';
      default: return `${name}: command not found. Try help`;
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const line = value.trim();
    setValue('');
    if (!line) return;
    past.current.push(line);
    position.current = past.current.length;
    if (line === 'clear') { setEntries([]); setOpen(false); return; }
    if (line === 'reboot') { onReboot(); return; }
    const output = run(line);
    if (output === null) { setOpen(false); return; }
    setEntries(current => [...current.slice(-30), { path, command: line, output }]);
    setOpen(true);
  }
  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape') { setOpen(false); input.current?.blur(); }
    else if (event.key === 'Tab' && value && !event.shiftKey) {
      const match = completions.find(item => item.startsWith(value) && item !== value);
      if (match) { event.preventDefault(); setValue(match); }
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      position.current = Math.min(past.current.length, Math.max(0, position.current + (event.key === 'ArrowUp' ? -1 : 1)));
      setValue(past.current[position.current] ?? '');
    }
  }

  return <div className="shell">
    <div className="shell-log" ref={log} role="log" hidden={!open} tabIndex={0} aria-label="Command output">
      {entries.map((entry, index) => <div key={index}>
        <p><b>visitor@kali</b>:{entry.path}$ {entry.command}</p>
        <pre>{entry.output}</pre>
      </div>)}
    </div>
    <form onSubmit={submit}>
      <label htmlFor="shell-input"><b>visitor@kali:</b><span>{path}</span>$<span className="sr-only"> Command line</span></label>
      <input id="shell-input" ref={input} value={value} onChange={event => setValue(event.target.value)} onKeyDown={keys}
        placeholder="type help" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" />
      {open && <button type="button" onClick={() => setOpen(false)}>close</button>}
    </form>
  </div>;
}
