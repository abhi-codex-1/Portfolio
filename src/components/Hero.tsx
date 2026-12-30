import { useEffect, useRef, useState } from 'react';
import type { HeroControls } from '../three/runHero';
import { setSound } from '../lib/sound';
import { goTo } from '../lib/goTo';
import { settings, useSettings } from '../lib/settings';
import { keyActions, menu, profile, ui, type KeyAction, type KeyName } from '../data/profile';

/** The first screen: Abhijeet's introduction and the 3D keypad. `data-in` is the second at which each part appears. */
export function Hero({ playing, onIntro }: { playing: boolean; onIntro: (playing: boolean) => void }) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLDivElement>(null);
  const skipButton = useRef<HTMLButtonElement>(null);
  const controls = useRef<HeroControls>(null);
  const skipped = useRef(false);
  const { shortcuts, motion } = useSettings();
  const [sound, setSoundOn] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [far, setFar] = useState(false); // the hint was out of sight when a key was pressed
  const [broken, setBroken] = useState(false); // without the keypad's code no key can be pressed
  const hint = useRef<HTMLParagraphElement>(null);

  function setPlaying(value: boolean) {
    // The Skip button is about to leave the page, so its focus moves on to the name.
    if (!value && skipButton.current && document.activeElement === skipButton.current) root.current?.querySelector('h1')?.focus({ preventScroll: true });
    onIntro(value);
  }

  /** Shows all the words now. The keypad follows when it has loaded. */
  function skip() {
    skipped.current = true;
    if (controls.current) return controls.current.skip();
    root.current?.querySelectorAll<HTMLElement>('[data-in]').forEach((el) => { el.style.visibility = 'visible'; });
    setPlaying(false);
  }

  function follow(id: KeyName) {
    const action: KeyAction = keyActions[id];
    if (action.kind === 'link') window.open(action.href, '_blank', 'noopener');
    else if (action.kind === 'replay') goTo('home');
    else if (action.to) goTo(action.to);
    else {
      const { top, bottom } = hint.current!.getBoundingClientRect();
      setFar(bottom < 0 || top > innerHeight);
      setChosen(action.name);
    }
  }
  const press = (id: KeyName) => (controls.current ? controls.current.press(id) : follow(id));

  useEffect(() => {
    let left = false;
    if (!settings.motion) skip();
    // Three.js is large, so it loads on its own after the page itself.
    import('../three/runHero').then(({ runHero }) => {
      if (left || !root.current || !stage.current || !count.current) return;
      controls.current = runHero({
        root: root.current, stage: stage.current, count: count.current, skipped: skipped.current,
        onIntro: setPlaying, onKey: follow, onFail: () => setBroken(true),
      });
    }).catch((error) => {
      console.error('The 3D keypad could not load', error);
      if (left) return;
      setBroken(true);
      skip();
      import('../three/background').then(({ lightWall }) => lightWall(1, 0)).catch(() => {}); // it reports its own failure
    });
    return () => {
      left = true;
      controls.current?.stop();
      controls.current = null;
    };
  }, []);

  useEffect(() => {
    if (!chosen) return;
    const timer = setTimeout(() => setChosen(null), 2600);
    return () => clearTimeout(timer);
  }, [chosen]);

  function toggleSound() {
    setSound(!sound);
    setSoundOn(!sound);
  }

  return (
    <section id="home" className="hero" ref={root} aria-label="Introduction">
      {/* The first name fills the dark screen until the burst, where the 3D letters take its place. */}
      {playing && motion && (
        <div className="first" aria-hidden="true">
          <div>{[...profile.firstName].map((letter, i) => <span key={i} className="first-letter">{letter}</span>)}</div>
        </div>
      )}
      <div className="stage" ref={stage} aria-hidden="true" />
      <div className="display count" ref={count} aria-hidden="true">0</div>

      <div className="who">
        <p className="hi" data-in="4.3">{profile.greeting}</p>
        <h1 className="display name" tabIndex={-1}>
          <span className="mask"><span data-in="4.5" data-rise="">{profile.firstName}</span></span>{' '}
          <span className="mask"><span data-in="4.62" data-rise="">{profile.lastName}<i>.</i></span></span>
        </h1>
        <p className="display role" data-in="4.85">{profile.role[0]} <br />{profile.role[1]}</p>
        <p className="about" data-in="5">{profile.about}</p>
      </div>

      <dl className="facts">
        {profile.facts.map((fact, i) => (
          <div key={fact.label} data-in={5.05 + i * 0.14}>
            <dt className="display">{fact.value}</dt>
            <dd>{fact.label}</dd>
          </div>
        ))}
      </dl>

      <div className="bar">
        <div className="left">
          <button className="go" type="button" data-in="5.2" onClick={() => press('A')}>Get to know me</button>
          <button className="sound" type="button" data-in="5.7" aria-pressed={sound} onClick={toggleSound}>{sound ? 'Sound on' : 'Sound off'}</button>
        </div>
        <p className="hint" ref={hint} data-in="5.7">
          <span role="status" className={chosen && far ? 'far-note' : undefined}>{chosen && `${chosen} is ${ui.soon}`}</span>
          {!chosen && !broken && (
            <>
              <span className="mouse" hidden={!shortcuts}>Press <kbd>A</kbd> on your keyboard, or scroll</span>
              <span className="touch">Tap any key</span>
            </>
          )}
        </p>
        <nav aria-label="Sections" data-in="5.3">
          {menu.map((id) => (
            <button key={id} type="button" onClick={() => press(id)}>{keyActions[id].name}</button>
          ))}
        </nav>
      </div>

      {playing && (
        <div className="corner">
          <button ref={skipButton} type="button" onClick={skip}>{ui.skip}</button>
        </div>
      )}
    </section>
  );
}
