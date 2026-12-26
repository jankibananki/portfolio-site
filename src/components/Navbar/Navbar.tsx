import './Navbar.css';

const links = [['projects', 'projects'], ['about', 'about'], ['skills', 'skills'], ['certifications', 'certs'], ['contact', 'contact']];

export default function Navbar({ active }: { active: string }) {
  return <header className="site-navbar">
    <a href="#home" className="site-logo" aria-label="jana.exe, home">jana.exe</a>
    <nav aria-label="Main navigation" className="site-nav-links">
      {links.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'true' : undefined}>{label}</a>)}
    </nav>
  </header>;
}
