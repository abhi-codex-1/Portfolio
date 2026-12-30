import { useEffect, useRef } from 'react';

/** The wall behind every section. If it cannot load, the page's own dark colour stays. */
export function Background() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let left = false;
    let wall: { stop: () => void } | null = null;
    import('../three/background').then(({ createBackground }) => {
      if (!left && host.current) wall = createBackground(host.current);
    }).catch((error) => console.error('The background could not load', error));
    return () => {
      left = true;
      wall?.stop();
    };
  }, []);

  return <div ref={host} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 h-lvh [&>canvas]:block [&>canvas]:size-full" />;
}
