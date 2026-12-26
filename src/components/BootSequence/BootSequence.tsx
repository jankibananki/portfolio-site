import { useEffect, useState } from 'react';
import Decrypt from '../Decrypt/Decrypt';
import './BootSequence.css';

const packages = ['caffeine', 'computer-vision', 'creativity', 'curiosity', 'cybersecurity'];
const command = 'sudo apt install jana.exe';
const lines = [
  'Reading package lists... Done',
  'Building dependency tree... Done',
  'The following NEW packages will be installed:',
  `  ${packages.join(' ')} jana.exe`,
  '0 upgraded, 6 newly installed, 0 to remove.',
  ...packages.map(name => `Unpacking ${name} ...`),
  ...packages.map(name => `Setting up ${name} ...`),
  'Setting up jana.exe ...',
];
const TYPE_MS = 32;
const LINE_MS = 95;
const TITLE_MS = 1500;
const BAR = window.innerWidth < 600 ? 8 : 32;

export default function BootSequence({ onComplete }: { onComplete: () => void }) {
  // One counter drives it all: typed characters first, then printed lines, then the title.
  const [step, setStep] = useState(0);
  const typed = Math.min(step, command.length);
  const printed = Math.max(0, step - command.length);
  const finished = printed > lines.length;

  useEffect(() => {
    const delay = finished ? TITLE_MS : typed < command.length ? TYPE_MS : printed === 0 ? 260 : printed === lines.length ? 350 : LINE_MS;
    const timer = window.setTimeout(() => finished ? onComplete() : setStep(step + 1), delay);
    return () => window.clearTimeout(timer);
  }, [step, typed, printed, finished, onComplete]);

  useEffect(() => {
    const skip = (event: KeyboardEvent) => { if (event.key === 'Escape') onComplete(); };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [onComplete]);

  const progress = Math.min(1, printed / lines.length);
  const filled = Math.round(progress * BAR);

  return <div className="boot">
    <p className="sr-only" role="status">Loading portfolio</p>
    {finished ? <p className="boot-title" aria-hidden="true"><Decrypt text="JANA.EXE" /><span className="cursor" /></p> :
      <div className="boot-log" aria-hidden="true">
        <p className="boot-prompt">┌──(<b>visitor@kali</b>)-[<i>~</i>]</p>
        <p className="boot-prompt">└─<b>$</b> <span>{command.slice(0, typed)}</span>{printed === 0 && <span className="cursor" />}</p>
        {lines.slice(0, printed).map(line => <p key={line} className={line.startsWith('  ') ? 'boot-packages' : undefined}>{line}</p>)}
      </div>}
    <div className="boot-bar">
      {!finished && printed > 0 && <span aria-hidden="true"><mark>Progress: [{String(Math.round(progress * 100)).padStart(3)}%]</mark> [{'#'.repeat(filled)}{'.'.repeat(BAR - filled)}]</span>}
      <button type="button" onClick={onComplete}>skip [esc]</button>
    </div>
  </div>;
}
