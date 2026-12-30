import { useEffect, useState } from 'react';
import { introOver } from './lib/calm';
import { Background } from './components/Background';
import { Menu } from './components/Menu';
import { Hero } from './components/Hero';
import { About } from './components/About';
import { Skills } from './components/Skills';
import { Projects } from './components/Projects';
import { Education } from './components/Education';
import { Wins } from './components/Wins';
import { Resume } from './components/Resume';
import { Contact } from './components/Contact';

export function App() {
  const [playing, setPlaying] = useState(true);

  useEffect(() => { if (!playing) introOver(); }, [playing]);

  // The sections do not exist yet when the browser looks for the #anchor of a shared link.
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, []);

  return (
    <>
      <Background />
      {!playing && <Menu />}
      <main>
        <Hero playing={playing} onIntro={setPlaying} />
        <About />
        <Skills />
        <Projects />
        <Education />
        <Wins />
        <Resume />
        <Contact />
      </main>
    </>
  );
}
