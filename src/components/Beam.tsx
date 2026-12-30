import { useEffect, type RefObject } from 'react';
import { STACKED } from '../lib/layout';
import { FRAME, GLASS, MOUTH, TILT } from '../lib/projectorFrame';

interface Props {
  /** The scene sets the opacity of both sides, so that the beam and the lens always share one light. */
  light: RefObject<SVGSVGElement | null>;
  /** The same light is drawn under and over the projector. Each side shows only the part that belongs there. */
  side: 'behind' | 'front';
  stage: RefObject<HTMLElement | null>;
  picture: RefObject<HTMLElement | null>;
}
type Point = [x: number, y: number];

// Faint streaks inside the cone: where each one lands along the picture (0 to 1), how wide it is, how bright.
const RAYS = [[0.12, 0.05, 0.08], [0.24, 0.09, 0.07], [0.36, 0.04, 0.12], [0.5, 0.12, 0.06], [0.68, 0.05, 0.11], [0.83, 0.08, 0.07], [0.95, 0.03, 0.1]];
const FAINT = '0.002';
const ALONG: Point = [Math.cos((TILT * Math.PI) / 180), Math.sin((TILT * Math.PI) / 180)];

/** The shape of a rubber band around the points. */
function around(points: Point[]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const line: Point[] = [];
    for (const p of list) {
      for (let a, b; ([a, b] = line.slice(-2)), b && (b[0] - a[0]) * (p[1] - a[1]) <= (b[1] - a[1]) * (p[0] - a[0]);) line.pop();
      line.push(p);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/**
 * The light of the projector. A cone as wide as the glass leaves it, passes through the mouth of the hood, widens to all
 * four corners of the picture and fades on the way, so it has no hard end. It is measured again only when the layout changes.
 */
export function Beam({ light, side, stage, picture }: Props) {
  useEffect(() => {
    const svg = light.current!, parts = [svg, stage.current!, picture.current!] as const;
    let rehearsal = 0;
    const fit = new ResizeObserver(measure);
    function measure() {
      if (svg.style.translate) return; // the rehearsal below has moved it
      const [own, from, to] = parts.map((el) => el.getBoundingClientRect());
      const stacked = matchMedia(STACKED).matches;
      const scale = from.width / FRAME.width;
      const [l, t, r, b] = [to.left - own.left, to.top - own.top, to.right - own.left, to.bottom - own.top];
      const [gx, gy] = [from.left - own.left + (GLASS.x - FRAME.x) * scale, from.top - own.top + (GLASS.y - FRAME.y) * scale];
      const set = (name: string, values: Record<string, unknown>) => svg.querySelectorAll(name).forEach((el) => Object.entries(values).forEach(([k, v]) => el.setAttribute(k, String(v))));
      /** A point of the glass: `u` across it and `v` along its long side, both -1 to 1. */
      const onGlass = (u: number, v: number): Point => [
        gx + (u * GLASS.short * ALONG[1] + v * GLASS.long * ALONG[0]) * scale,
        gy + (-u * GLASS.short * ALONG[0] + v * GLASS.long * ALONG[1]) * scale,
      ];

      const edge = Array.from({ length: 32 }, (_, i) => onGlass(Math.cos((i * Math.PI) / 16), Math.sin((i * Math.PI) / 16)));
      const corners: Point[] = [[l, t], [r, t], [r, b], [l, b]];
      set('.cone', { points: around([...edge, ...corners]).join(' ') });
      // Rays start spread over the glass and run on past the near edge of the picture, where the fading light swallows them.
      const near = stacked ? [[l, b], [r, b]] : [[l, t], [l, b]];
      svg.querySelectorAll('.ray').forEach((el, i) => {
        const [at, wide] = RAYS[i];
        const ray = [at - wide / 2, at + wide / 2].map((k) => {
          const start = onGlass(0, (2 * k - 1) * 0.9);
          return [start, start.map((s, n) => s + (near[0][n] + (near[1][n] - near[0][n]) * k - s) * 1.12)];
        });
        el.setAttribute('points', [ray[0][0], ray[0][1], ray[1][1], ray[1][0]].join(' '));
      });
      const reach = Math.max(...corners.map(([x, y]) => Math.hypot(x - gx, y - gy)));
      set('.fade', { cx: gx, cy: gy, r: reach * (stacked ? 0.95 : 0.64) });
      // The mask is drawn in the units of the approved picture, around the middle of the mouth.
      set('.mouth', { transform: `translate(${gx + (MOUTH.x - GLASS.x) * scale} ${gy + (MOUTH.y - GLASS.y) * scale}) scale(${scale}) rotate(${TILT - 90})` });
      set('.glow', { cx: gx + 6 * scale, cy: gy, rx: 34 * scale, ry: 74 * scale, transform: `rotate(${TILT - 90} ${gx} ${gy})` });
      rehearsal ||= rehearse(gx, gy);
    }
    /** The first blurred, masked light stops the page while the graphics card prepares for it. So a corner of it is drawn
     *  once in the window, far too faint to see, before the opening animation starts to move. */
    function rehearse(x: number, y: number) {
      Object.assign(svg.style, { position: 'fixed', translate: `${innerWidth - 160 - x}px ${innerHeight - 160 - y}px`, opacity: FAINT });
      return window.setTimeout(rest, 400);
    }
    function rest() {
      if (svg.style.opacity === FAINT) svg.style.opacity = '0';
      svg.style.position = svg.style.translate = '';
      measure();
    }
    parts.forEach((el) => fit.observe(el));
    return () => {
      clearTimeout(rehearsal);
      fit.disconnect();
      rest();
    };
  }, [light, stage, picture]);

  const id = (name: string) => `beam-${side}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;
  const front = side === 'front';

  return (
    <svg ref={light} aria-hidden="true" style={{ opacity: 0 }} className="pointer-events-none absolute inset-0 size-full overflow-visible mix-blend-screen will-change-[opacity]">
      <defs>
        <radialGradient id={id('light')} className="fade" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffe3bd" stopOpacity=".95" />
          <stop offset=".1" stopColor="#ffd9ab" stopOpacity=".6" />
          <stop offset=".24" stopColor="#ffcf9c" stopOpacity=".32" />
          <stop offset=".45" stopColor="#ffc48c" stopOpacity=".15" />
          <stop offset=".7" stopColor="#ffbc80" stopOpacity=".05" />
          <stop offset="1" stopColor="#ffbc80" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('glow')}>
          <stop stopColor="#ffd7a6" stopOpacity=".6" />
          <stop offset=".45" stopColor="#ffa765" stopOpacity=".24" />
          <stop offset="1" stopColor="#ff7a35" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('side')} gradientUnits="userSpaceOnUse" x1="-6" x2="10">
          {(front ? [0, 0.25, 0.5, 0.75, 1] : [1, 0.86, 0.66, 0.4, 0]).map((opacity, i) => <stop key={i} offset={i / 4} stopOpacity={opacity} />)}
        </linearGradient>
        <filter id={id('wide')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16" /></filter>
        <filter id={id('core')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={id('edge')} x="-50%" width="200%"><feGaussianBlur stdDeviation="1.2" /></filter>
        {/* In front of the projector: all that lies within the mouth of the hood or beyond it. Behind it: the rest,
            a little stronger where the two overlap, because two half lights on a screen blend give less than one whole. */}
        <mask id={id('mask')} maskUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%" style={{ maskType: 'alpha' }}>
          <g className="mouth">
            <rect x="-4000" y="-4000" width="8000" height="8000" fill={url('side')} />
            {front && <ellipse rx={MOUTH.short - 1} ry={MOUTH.long - 1} filter={url('edge')} />}
          </g>
        </mask>
      </defs>
      <g mask={url('mask')}>
        <polygon className="cone" fill={url('light')} filter={url('wide')} opacity=".75" />
        <polygon className="cone" fill={url('light')} filter={url('core')} opacity=".6" />
        <g filter={url('core')}>
          {RAYS.map(([at, , bright]) => <polygon key={at} className="ray" fill={url('light')} opacity={bright * 4} />)}
        </g>
        <ellipse className="glow" fill={url('glow')} />
      </g>
    </svg>
  );
}
