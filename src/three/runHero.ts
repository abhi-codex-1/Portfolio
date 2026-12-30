import { createScene, type KeyId } from './keypadScene';
import { lightWall } from './background';
import { BOOM, REST, FILL_FROM, FILL_LEN } from './timing';
import { clamp, seg, smooth } from '../lib/math';
import { play, type SoundName } from '../lib/sound';
import { settings } from '../lib/settings';
import { isShortcut } from '../lib/shortcut';
import { keyActions } from '../data/profile';

interface Options {
  root: HTMLElement;
  stage: HTMLElement;
  count: HTMLElement;
  onIntro: (playing: boolean) => void;
  /** Follows a key once it has landed. */
  onKey: (id: KeyId) => void;
  /** The keypad could not load. */
  onFail: () => void;
  /** The intro was skipped before this code had loaded. */
  skipped: boolean;
}

export interface HeroControls {
  press: (id: KeyId) => void;
  skip: () => void;
  stop: () => void;
}

const CUES: [at: number, kind: SoundName, level: number][] = [
  [0.316, 'key', 1], [0.753, 'key', 0.5], [2.55, 'key', 0.9], [BOOM, 'boom', 1],
  ...Array.from({ length: 9 }, (_, i): [number, SoundName, number] => [3.54 + i * 0.075, 'key', 0.35]),
];

/**
 * Runs the opening animation and the live keypad.
 * It works outside React on purpose: it draws every frame, and React should only hear about real changes.
 */
export function runHero({ root, stage, count, onIntro, onKey, onFail, skipped }: Options): HeroControls {
  const parts = [...root.querySelectorAll<HTMLElement>('[data-in]')];
  const cleanup = new AbortController();
  const { signal } = cleanup;
  const canvas = document.createElement('canvas');
  stage.append(canvas);

  let scene: Awaited<ReturnType<typeof createScene>> | null = null;
  let progress = 0, shown = 0, time = 0, last = 0, frame = 0, visible = true;
  let skipping = skipped || !settings.motion; // the words are all there; the keypad follows when it has loaded
  let playing: boolean | null = null;
  let over: KeyId | null = null;
  const aim = { x: 0, y: 0 }, pointer = { x: 0, y: 0 };
  // In development, ?t=6.5 freezes the page at that second.
  const frozen = import.meta.env.DEV ? new URLSearchParams(location.search).get('t') : null;

  function skip() {
    skipping = true;
    drawText();
  }

  createScene(canvas, (p) => { progress = Math.max(progress, p); }).then((made) => {
    if (signal.aborted) return made.dispose();
    scene = made;
    made.rest.catch(failed);
    frame = requestAnimationFrame(tick);
  }).catch(failed);

  function failed(error: unknown) {
    if (signal.aborted) return;
    console.error('The 3D keypad could not load', error);
    cancelAnimationFrame(frame);
    canvas.remove();
    scene?.dispose();
    scene = null;
    lightWall(1, 0);
    onFail();
    skip(); // without 3D the words still have to be there
  }

  // They leave the page after the intro and come back with a replay, so this list is a live one.
  const letters = root.getElementsByClassName('first-letter') as HTMLCollectionOf<HTMLElement>;
  /** The burst blows the first name apart, from the middle outwards, just before the 3D letters drop in. */
  function drawFirstName(t: number) {
    for (let i = 0; i < letters.length; i++) {
      const side = i - (letters.length - 1) / 2;
      const p = seg(t, BOOM + Math.abs(side) * 0.03, 0.42), out = 1 - (1 - p) ** 3;
      letters[i].style.transform = p ? `translate(${side * 34 * out}%, ${(side % 2 ? -46 : -30) * out}%) rotate(${side * 9 * out}deg) scale(${1 + 0.35 * out})` : '';
      letters[i].style.opacity = String(1 - p);
    }
  }

  function drawText() {
    const t = skipping ? Infinity : time;
    drawFirstName(t);
    for (const el of parts) {
      const p = 1 - (1 - clamp((t - Number(el.dataset.in)) / 0.75)) ** 4;
      if ('rise' in el.dataset) el.style.transform = p < 1 ? `translateY(${(1 - p) * 105}%)` : '';
      else {
        el.style.opacity = String(p);
        el.style.transform = p < 1 ? `translateY(${(1 - p) * 26}px)` : '';
      }
      el.style.visibility = p > 0 ? 'visible' : 'hidden';
    }
    count.textContent = String(Math.round(smooth(seg(t, FILL_FROM, FILL_LEN)) * 100));
    count.style.opacity = String(seg(t, 0.95, 0.2) * (1 - seg(t, 2.6, 0.16)));
    if (playing !== t < REST) {
      playing = t < REST;
      onIntro(playing);
    }
  }

  let slow = 0, frames = 0, quality = 1;
  function watchSpeed(ms: number) {
    if (ms > 250 || time < REST) return;
    frames++;
    if (ms > 24) slow++;
    if (frames < 60) return;
    if (slow > 30 && quality > 0.75) scene?.setQuality(quality -= 0.125);
    slow = frames = 0;
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const ms = last ? now - last : 0;
    last = now;
    if (!visible || !scene) return;
    watchSpeed(ms);
    const dt = Math.min(0.05, ms / 1000);
    const before = time;
    if (frozen !== null) { if (scene.ready) time = Number(frozen); }
    else if (skipping && scene.ready && time < REST) time = REST;
    else if (settings.motion) {
      // The key fills only as far as the page has really loaded.
      shown += Math.max(0, progress - shown) * (1 - Math.exp(-dt * 9));
      if (progress >= 1 && shown > 0.985) shown = 1;
      const limit = shown >= 1 ? Infinity : FILL_FROM + FILL_LEN * shown;
      time = Math.max(time, Math.min(time + dt, limit));
    }
    if (time - before < 0.2) for (const [at, kind, level] of CUES) if (before < at && at <= time) play(kind, level);
    const ease = 1 - Math.exp(-dt * 5);
    pointer.x += (aim.x - pointer.x) * ease;
    pointer.y += (aim.y - pointer.y) * ease;
    scene.draw(time, dt, pointer);
    drawText();
  }

  function press(id: KeyId) {
    const key = scene?.keys[id];
    const { kind } = keyActions[id];
    if (key && time >= 4.2) {
      key.wanted = 1;
      setTimeout(() => play('key'), 70);
      setTimeout(() => { key.wanted = 0; }, 900);
    } else if (scene && visible && !skipping) return;
    if (kind === 'link') onKey(id); // at once, or the browser blocks the new tab
    else setTimeout(() => onKey(id), settings.motion ? 260 : 0); // let the key land first
    if (kind === 'replay' && settings.motion && scene?.ready) setTimeout(() => { time = shown = 0; skipping = false; }, 760);
  }

  function hover(id: KeyId | null) {
    if (id === over || !scene) return;
    if (over) scene.keys[over]!.over = false;
    if (id) scene.keys[id]!.over = true;
    over = id;
    canvas.style.cursor = id ? 'pointer' : '';
  }

  addEventListener('keydown', (e) => {
    if (!isShortcut(e)) return;
    const id = e.key.toUpperCase();
    if (id.length === 1 && id in keyActions) press(id as KeyId);
  }, { signal });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') hover(time > 4.2 && scene ? scene.keyAt(e.clientX, e.clientY) : null);
  }, { signal });
  canvas.addEventListener('pointerleave', () => hover(null), { signal });
  canvas.addEventListener('click', (e) => {
    const id = scene?.keyAt(e.clientX, e.clientY);
    if (id) press(id);
  }, { signal });
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !settings.motion) return;
    aim.x = (e.clientX / innerWidth) * 2 - 1;
    aim.y = (e.clientY / innerHeight) * 2 - 1;
  }, { signal });
  const size = new ResizeObserver(() => {
    if (!scene) return;
    scene.resize();
    if (visible && last) scene.draw(time, 0, pointer); // at once: a resized canvas is empty
  });
  const sight = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!visible) skip(); // nobody waits for an intro they scrolled past
  }, { rootMargin: '-2px' }); // touching the edge is not enough
  size.observe(canvas);
  sight.observe(canvas);

  return {
    press,
    skip,
    stop: () => {
      cleanup.abort();
      cancelAnimationFrame(frame);
      size.disconnect();
      sight.disconnect();
      scene?.dispose();
      canvas.remove();
    },
  };
}
