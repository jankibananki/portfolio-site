import type { CSSProperties } from 'react';
import Command from '../components/Command/Command';
import { certifications, completionLabels } from '../data/certifications';
import './Certifications.css';

export default function Certifications() {
  return <Command id="certifications" title="Certifications" path="~/certifications" command="cat certifications.log">
    <ul className="certification-list">
      {certifications.map((record, index) => <li key={record.id} className="row" style={{ '--i': index } as CSSProperties}>
        <span className="certification-year">{record.completionYear ?? '----'}</span>
        <div className="certification-main">
          <h3>{record.title}</h3>
          <p>{record.issuer ?? 'Issuer not confirmed'}{record.details && `. ${record.details}`}</p>
          {record.credentialUrl && <a href={record.credentialUrl}>View credential<span className="sr-only">: {record.title}</span></a>}
        </div>
        <span className="certification-status">{record.category}, {completionLabels[record.completionStatus].toLowerCase()}</span>
      </li>)}
    </ul>
  </Command>;
}
