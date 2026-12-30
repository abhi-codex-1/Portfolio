import { useEffect, useRef, useState } from 'react';
import { afterFirstPage, afterIntro } from './calm';

export interface SectionScene {
  /** The section is in view. `waited` is how long its words have been there without the scene, in seconds. */
  start: (waited?: number) => void;
  stop: () => void;
}

/**
 * Loads a section's 3D scene after the first page, or as soon as the visitor gets near it, and starts it (and the words) once it is in view.
 * `small` scenes from further down wait until the opening animation is over. If a scene cannot load, the words still appear.
 * When `variant` changes, the scene is stopped and loaded again.
 */
export function useSectionScene<S extends SectionScene>(load: () => Promise<(stage: HTMLElement) => Promise<S>>, small = false, variant?: unknown) {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<S>(null);
  const loader = useRef(load);
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => { loader.current = load; });
  useEffect(() => {
    setFailed(false);
    let left = false;
    let seen = 0; // when the section came into view
    let wanted = false;
    let loading: Promise<void> | null = null;
    const begin = () => {
      wanted = true;
      if (!stage.current?.clientWidth) return; // the object is not shown in this window: nothing loads
      return loading ??= loader.current().then(async (create) => {
        if (left || !stage.current) return;
        const made = await create(stage.current);
        if (left) return made.stop();
        scene.current = made;
        if (seen) made.start((performance.now() - seen) / 1000);
      }).catch((error) => {
        console.error('A 3D scene could not load', error);
        if (!left) setFailed(true);
      });
    };
    const room = new ResizeObserver(() => { if (wanted) begin(); }); // the window was turned or widened
    room.observe(stage.current!);
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      begin();
    }, { rootMargin: '20% 0px' });
    (small ? afterIntro : afterFirstPage)(async () => { if (!left) await begin(); });
    const view = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      view.disconnect();
      seen = performance.now();
      setShown(true);
      scene.current?.start();
    }, { rootMargin: '0px 0px -25% 0px' });
    near.observe(root.current!);
    view.observe(root.current!);
    return () => {
      left = true;
      near.disconnect();
      view.disconnect();
      room.disconnect();
      scene.current?.stop();
      scene.current = null;
    };
  }, [variant]);

  return { root, stage, scene, shown, failed };
}
