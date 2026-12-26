import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import BootSequence from './components/BootSequence/BootSequence';
import Navbar from './components/Navbar/Navbar';
import Companion from './components/Companion/Companion';
import Static from './components/Static/Static';
import Shell from './components/Shell/Shell';
import useCurrentSection from './hooks/useCurrentSection';
import Hero from './sections/Hero/Hero';
import { HomeSections, ProjectDetail } from './sections/Portfolio';
import { projects } from './data/portfolio';
import { prefersReducedMotion } from './reducedMotion';
import './App.css';

const isProjectPath = (hash: string) => hash.startsWith('#/');

const BOOTED_KEY = 'jana-booted';
/** The boot plays once per visit, and never for people who asked for less motion. */
function shouldBoot() {
 if (prefersReducedMotion()) return false;
 try { return sessionStorage.getItem(BOOTED_KEY) !== 'true'; } catch { return true; }
}

export default function App() {
 const [route, setRoute] = useState(() => window.location.hash);
 const lastPageWasProject = useRef<boolean | null>(null);
 const [booting, setBooting] = useState(shouldBoot);
 const finishBoot = useCallback(() => {
  try { sessionStorage.setItem(BOOTED_KEY, 'true'); } catch { /* Storage can be blocked. */ }
  setBooting(false);
 }, []);
 const reboot = useCallback(() => {
  window.history.replaceState(null, '', window.location.pathname);
  setRoute('');
  lastPageWasProject.current = null;
  setBooting(true);
 }, []);
 const [year] = useState(() => new Date().getFullYear());
 useEffect(() => {
  let current = window.location.hash;
  const changeRoute = () => {
   const next = window.location.hash;
   const changesPage = isProjectPath(current) || isProjectPath(next);
   current = next;
   if (changesPage && document.startViewTransition && !prefersReducedMotion()) {
    document.startViewTransition(() => flushSync(() => setRoute(next)));
   } else setRoute(next);
  };
  window.addEventListener('hashchange', changeRoute);
  return () => window.removeEventListener('hashchange', changeRoute);
 }, []);
 const isProjectRoute = isProjectPath(route);
 const section = useCurrentSection(!booting && !isProjectRoute);
 const project = projects.find(item => route === `#/projects/${item.slug}`);
 useEffect(() => {
  if (booting) return;
  const changedPage = lastPageWasProject.current !== isProjectRoute;
  lastPageWasProject.current = isProjectRoute;
  document.title = project ? `${project.title} — JANA.EXE` : 'JANA.EXE — Jana Marković';
  if (isProjectRoute) {
   window.scrollTo({ top:0, behavior:'instant' });
   document.getElementById('project-title')?.focus({ preventScroll:true });
  } else if (!route) {
   window.scrollTo({ top:0, behavior:'instant' });
  } else {
   document.getElementById(route.slice(1))?.scrollIntoView({ behavior: changedPage ? 'instant' : 'auto' });
  }
 }, [booting, route, project, isProjectRoute]);
 if (booting) return <BootSequence onComplete={finishBoot} />;
 const path = project ? `~/projects/${project.slug}` : isProjectRoute ? '~/projects' : section === 'home' ? '~' : `~/${section}`;
 return <>
  <Static />
  <a className="skip-content" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>Skip to content</a>
  <Navbar active={isProjectRoute ? 'projects' : section} />
  <main id="main-content" tabIndex={-1}>
   {project ? <ProjectDetail key={project.slug} project={project} /> : isProjectRoute ? <div className="not-found"><h1 id="project-title" tabIndex={-1}>No such file or directory</h1><p>This project path does not exist.</p><a href="#projects">$ cd ~/projects</a></div> : <><Hero /><HomeSections /><Companion /></>}
  </main>
  <footer className="site-footer"><span>© {year} Jana Marković</span><a href="#home">back to top</a></footer>
  <Shell path={path} onReboot={reboot} />
 </>;
}