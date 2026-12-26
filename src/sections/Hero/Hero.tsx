import Decrypt from '../../components/Decrypt/Decrypt';
import Vision from './Vision';
import './Hero.css';

export default function Hero() {
  return <section className="hero-section" id="home" aria-labelledby="intro-title">
    <Vision />
    <div className="hero-information">
      <h1 id="intro-title">Hi, I'm <span className="hero-name"><Decrypt text="Jana." /><span className="cursor" aria-hidden="true" /></span></h1>
      <div>
        <p className="hero-description">Computer Science student from Niš, into cybersecurity and computer vision. I also build software and make games.</p>
        <div className="hero-buttons">
          <a href="#projects" className="button button-primary">view projects</a>
          <a href="#about" className="button">about me</a>
        </div>
      </div>
    </div>
  </section>;
}
