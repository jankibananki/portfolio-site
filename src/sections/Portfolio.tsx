import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import Certifications from './Certifications';
import Command from '../components/Command/Command';
import Decrypt from '../components/Decrypt/Decrypt';
import GamePlayer from '../components/GamePlayer/GamePlayer';
import HexDump from '../components/HexDump/HexDump';
import Reticle from '../components/Reticle/Reticle';
import { contacts, email, projects, skillGroups } from '../data/portfolio';
import type { Project } from '../data/portfolio';

function Tags({ items }: { items: string[] }) {
  return <ul className="tags" aria-label="Technologies">{items.map(item => <li key={item}>{item}</li>)}</ul>;
}

function Screenshots({ project }: { project: Project }) {
  return project.screenshots.length ? <div className="screenshots">{project.screenshots.map(shot => <figure key={shot.src}><img src={shot.src} alt={shot.alt} loading="lazy" />{shot.caption && <figcaption>{shot.caption}</figcaption>}</figure>)}</div> :
    <p className="screenshot-placeholder">Screenshots coming soon.</p>;
}

function Projects() {
  return <Command id="projects" title="Projects" path="~/projects" command="ls projects/">
    {projects.map(project => <article className="feature" key={project.slug}>
      <div>
        <h3><a href={`#/projects/${project.slug}`}>{project.title}</a></h3>
        <p>{project.description}</p>
        <Tags items={project.technologies} />
        <a className="button button-primary" href={`#/projects/${project.slug}`}>{project.game ? 'play in browser' : 'open project'}</a>
      </div>
    </article>)}
    <p className="projects-notice">Other projects are currently available only on my <a href="https://github.com/jankibananki">GitHub profile</a>.</p>
  </Command>;
}

function About() {
  return <Command id="about" title="About" path="~/about" command="cat about.txt">
    <div className="about">
      <p className="about-lead">I'm Jana, a Computer Science student at the Faculty of Electronic Engineering, University of Niš, Serbia.</p>
      <div className="about-copy">
        <p>I'm curious about how things work, and what happens when you build something a little unusual. Cybersecurity and computer vision interest me the most. Around them I move between machine learning, software and game development, art, and creative coding.</p>
        <p>I'm ambitious, creative, and always excited to learn something new.</p>
      </div>
      <div className="about-hex"><HexDump text="Jana Marković, Computer Science, Elektronski fakultet, Univerzitet u Nišu, Srbija" /></div>
    </div>
  </Command>;
}

function Skills() {
  const list = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  return <Command id="skills" title="Skills" path="~/skills" command="tree skills/">
    <div className="skills" ref={list} onPointerLeave={() => setTarget(null)}
      onPointerOver={event => { const item = (event.target as HTMLElement).closest('li'); if (item) setTarget(item); }}>
      <p className="skills-root" aria-hidden="true">skills/</p>
      {skillGroups.map((group, index) => <div className="skill-group row" style={{ '--i': index } as CSSProperties} key={group.title}>
        <h3><span aria-hidden="true">{index === skillGroups.length - 1 ? '└── ' : '├── '}</span>{group.title}</h3>
        <ul>{group.items.map(item => <li key={item}>{item}</li>)}</ul>
      </div>)}
      <Reticle target={target} container={list} />
    </div>
  </Command>;
}

function Contact() {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* The address stays visible and selectable. */ }
  }
  return <Command id="contact" title="Contact" path="~/contact" command="cat contact.txt">
    <p>Have an interesting idea, a project, or something wonderfully unusual in mind?</p>
    <a className="contact-email" href={`mailto:${email}`}>{email}</a>
    <div className="hero-buttons">
      <button type="button" className="button button-primary contact-copy" onClick={copy}><span aria-live="polite">{copied ? 'copied' : 'copy email'}</span></button>
      {contacts.map(contact => <a key={contact.label} className="button" href={contact.href}>{contact.label}</a>)}
    </div>
  </Command>;
}

export function HomeSections() {
  return <><Projects /><About /><Skills /><Certifications /><Contact /></>;
}

export function ProjectDetail({ project }: { project: Project }) {
  return <article className="project-detail">
    <a className="back-link" href="#projects" aria-label="Back to projects">$ cd ../projects</a>
    <header className="detail-header">
      <h1 tabIndex={-1} id="project-title"><Decrypt text={project.title} /></h1>
      <div><p>{project.overview}</p><Tags items={project.technologies} /></div>
    </header>
    {project.game && <GamePlayer title={project.title} build={project.game} poster={project.cover?.src} />}
    <section className="detail-features" aria-labelledby="features-heading">
      <h2 id="features-heading">Features</h2>
      <ul>{project.features.map(feature => <li key={feature}>{feature}</li>)}</ul>
    </section>
    {!project.game && <section className="detail-screenshots" aria-labelledby="screenshots-heading"><h2 id="screenshots-heading">Screenshots</h2><Screenshots project={project} /></section>}
    {(project.github || project.demo) && <div className="hero-buttons">{project.github && <a className="button" href={project.github}>source on GitHub</a>}{project.demo && <a className="button" href={project.demo}>live demo</a>}</div>}
  </article>;
}
