import { useEffect, useRef, useState } from 'react';
import { projects, ui } from '../data/profile';
import { STACKED } from '../lib/layout';
import { useSettings } from '../lib/settings';
import { isShortcut } from '../lib/shortcut';
import { useSectionScene } from '../lib/useSectionScene';
import { wait } from '../lib/wait';
import type { Projector } from '../three/projector';
import { Beam } from './Beam';
import { SectionTitle } from './SectionTitle';

/** Three finished projects, thrown onto the wall by a small projector, and the team work below them. */
export function Projects() {
  const picture = useRef<HTMLDivElement>(null);
  const behind = useRef<SVGSVGElement>(null);
  const front = useRef<SVGSVGElement>(null);
  const images = useRef<(HTMLImageElement | null)[]>([]);
  const now = useRef({ chosen: 0, lit: false }); // the same as the state below, for code that runs outside React
  const [chosen, setChosen] = useState(0);
  const [pictured, setPictured] = useState(0); // follows `chosen` as soon as that picture is ready
  const [lit, setLit] = useState(false);
  const [over, setOver] = useState<number | null>(null); // the number key under the pointer
  const [spoken, setSpoken] = useState('');
  const { shortcuts, motion } = useSettings();
  const { root, stage, scene, shown } = useSectionScene<Projector>(() => import('../three/projector').then((m) => (host) =>
    m.createProjector(host, { lights: [behind.current!, front.current!], now: () => now.current, onLight: light, onChoose: choose, onHover: setOver })));

  function light() {
    now.current.lit = true;
    setLit(true);
  }

  function choose(i: number) {
    if (i === now.current.chosen) return;
    now.current.chosen = i;
    setChosen(i);
    setSpoken(`${projects.list[i].name}. ${projects.list[i].summary}`);
    light();
    scene.current?.choose(i);
    const show = () => { if (now.current.chosen === i) setPictured(i); };
    images.current[i]?.decode().then(show, show); // a picture that failed shows its description
  }

  // The picture waits a moment for the projector, but never depends on it.
  useEffect(() => {
    let timer = 0;
    const stacked = matchMedia(STACKED).matches;
    const view = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      view.disconnect();
      timer = window.setTimeout(light, stacked ? 0 : 900);
    }, { threshold: stacked ? 0.3 : 0.5 });
    view.observe(picture.current!);
    return () => { view.disconnect(); clearTimeout(timer); };
  }, []);

  // All three pictures are made ready early, so that neither the arrival nor a switch has to wait for one.
  useEffect(() => { if (shown) images.current.forEach((image) => { image?.decode().catch(() => {}); }); }, [shown]);

  useEffect(() => {
    const away = new AbortController();
    addEventListener('keydown', (e) => {
      if (!isShortcut(e)) return;
      const i = ['1', '2', '3'].indexOf(e.key);
      const { top, bottom } = root.current!.getBoundingClientRect();
      if (i >= 0 && top < innerHeight / 2 && bottom > innerHeight / 2) choose(i);
    }, { signal: away.signal });
    return () => away.abort();
  }, []);

  const project = projects.list[chosen];
  const bright = lit || !motion;

  return (
    <section id="projects" ref={root} data-shown={shown} aria-labelledby="projects-title"
      className="relative isolate flex min-h-svh flex-col justify-center overflow-hidden tall:block tall:px-6 tall:pt-12 tall:pb-12">
      <div className="relative h-[50.625rem] tall:h-auto">
        <div className="pointer-events-none absolute top-9 left-14 w-[33rem] tall:static tall:w-auto">
          <SectionTitle id="projects-title" label={projects.label} title={projects.title} />
        </div>

        <div ref={picture} className="absolute top-[max(3.5rem,calc(1rem+35px))] right-14 aspect-video w-[46.5rem] tall:relative tall:inset-auto tall:mt-7 tall:w-full tall:max-w-[133svh]">
          <div className={`absolute -inset-x-10 -top-10 -bottom-9 bg-[radial-gradient(closest-side,#ffb98266,#ff8a4a2b_64%,transparent)] blur-[1.625rem] transition-opacity duration-350 ease-out still:transition-none ${bright ? '' : 'opacity-0'}`} />
          <div className={`absolute inset-0 overflow-hidden transition-opacity duration-300 ease-out still:transition-none ${bright ? '' : 'opacity-0'}`}>
            {projects.list.map((p, i) => (
              <img key={p.name} ref={(el) => { images.current[i] = el; }} src={import.meta.env.BASE_URL + p.picture} alt={p.alt} width={1600} height={900} loading="lazy" decoding="async"
                aria-hidden={i !== pictured} className={`absolute inset-0 size-full object-cover text-cream still:duration-120 still:delay-0 ${i === pictured ? 'transition-opacity delay-60 duration-240 ease-out' : 'opacity-0 transition-opacity duration-140 ease-in'}`} />
            ))}
            <div className={`absolute inset-0 bg-[#fff0dc] transition-opacity duration-400 ease-out tall:hidden still:hidden ${bright ? 'opacity-0' : 'opacity-45'}`} />
          </div>
        </div>
        <Beam light={behind} side="behind" stage={stage} picture={picture} />
        <div ref={stage} aria-hidden="true"
          className="absolute top-[21.25rem] left-0 aspect-624/390 w-[39rem] tall:relative tall:inset-auto tall:-mt-1 tall:-ml-6 tall:w-[calc(89%+1.5rem)] tall:max-w-[118svh] [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full [&>canvas]:touch-pan-y" />
        <Beam light={front} side="front" stage={stage} picture={picture} />

        <div className="absolute top-[30.6875rem] right-14 w-[46.5rem] tall:static tall:w-auto">
          <div role="group" aria-label={ui.choose} className="rise flex gap-[1.875rem] tall:grid tall:grid-cols-3 tall:gap-0" style={wait(0.15)}>
            {projects.list.map((p, i) => (
              <button key={p.name} type="button" aria-pressed={i === chosen} aria-keyshortcuts={shortcuts ? String(i + 1) : undefined} onClick={() => choose(i)}
                onPointerEnter={(e) => { if (e.pointerType !== 'touch') scene.current?.hover(i); }} onPointerLeave={() => scene.current?.hover(null)}
                onFocus={(e) => { if (e.target.matches(':focus-visible')) scene.current?.hover(i); }} onBlur={() => scene.current?.hover(null)}
                className={`group flex h-11 items-center gap-[.6875rem] p-0 text-[1.125rem] leading-none font-semibold whitespace-nowrap hover:text-cream tall:h-[max(4.5rem,72px)] tall:flex-col tall:items-start tall:justify-center tall:gap-3 tall:text-[1rem] ${i === chosen || i === over ? 'text-cream' : 'text-[#c9d3d6]'}`}>
                <span aria-hidden="true" className={`mt-1 block rounded-md tall:mt-0 ${i === chosen ? 'bg-[#8f2d05]' : 'bg-[#050e13]'}`}>
                  <span className={`grid h-[1.6875rem] w-7 place-items-center rounded-md text-[.9375rem] transition-[translate] duration-120 ease-[cubic-bezier(.16,1,.3,1)] group-active:-translate-y-px group-active:duration-60 tall:h-[1.875rem] tall:w-8 ${i === chosen ? '-translate-y-px bg-ember text-[#1a0800]' : `-translate-y-[.1875rem] text-[#e8eef0] group-hover:bg-[#33586a] ${i === over ? 'bg-[#33586a]' : 'bg-[#274552]'}`}`}>{i + 1}</span>
                </span>
                {p.name}
              </button>
            ))}
          </div>
          <p role="status" className="sr">{spoken}</p>

          <div className="rise mt-3 flex justify-between gap-9 tall:block" style={wait(0.2)}>
            <div className="grid flex-1">
              {projects.list.map((p, i) => (
                <div key={p.name} className={`col-start-1 row-start-1 still:translate-y-0 still:[transition:opacity_.12s,visibility_.12s] ${i === chosen
                  ? '[transition:opacity_.18s_ease-out_.06s,translate_.24s_cubic-bezier(.16,1,.3,1)_.06s]'
                  : 'invisible translate-y-1.5 opacity-0 [transition:opacity_.08s_linear,visibility_0s_.08s,translate_0s_.08s]'}`}>
                  <h3 className="text-[1.25rem] leading-[1.3] font-semibold text-cream"><span className="sr">{p.name}: </span>{p.summary}</h3>
                  <p className="mt-1.5 max-w-[31.25rem] leading-[1.45] text-[#e2dcd6] tall:max-w-[36rem] tall:text-[1.0625rem] tall:leading-normal">{p.detail}</p>
                  <p className="mt-1.5 font-semibold text-glow tall:mt-2.5">{p.tools}</p>
                </div>
              ))}
            </div>
            <div className="grid w-[12.5rem] flex-none content-start gap-1.5 text-center font-semibold tall:mt-6 tall:w-auto tall:max-w-[28rem] tall:text-[1.0625rem]">
              <a href={project.live} target="_blank" rel="noreferrer"
                className="grid h-12 place-items-center rounded-lg bg-ember text-[#1a0800] no-underline transition-[translate] duration-120 hover:bg-[#ff7438] active:translate-y-px active:bg-[#e64c0b] active:duration-60 tall:h-13">{ui.open} {project.name}</a>
              <a href={project.code} target="_blank" rel="noreferrer"
                className="grid h-12 place-items-center text-cream underline decoration-white/40 underline-offset-[.3125rem] hover:decoration-cream active:text-glow"><span>{ui.code}<span className="sr"> of {project.name}</span></span></a>
            </div>
          </div>
        </div>

        <div className="rise absolute inset-x-14 top-[43.6875rem] flex leading-[1.35] text-[#c9bfb9] tall:static tall:mt-8 tall:block" style={wait(0.35)}>
          <span className="absolute inset-x-0 top-0 h-px bg-white/20 tall:hidden" />
          <span className={`${dot} tall:hidden`} />
          <Group title={projects.team.title} list={projects.team.list} wide="w-[9.25rem]" className="flex-1" columns="grid-cols-[132fr_172fr_136fr_140fr_212fr] tall:grid-cols-1 tall:min-[600px]:grid-cols-2" />
          <Group title={projects.also.title} list={projects.also.list} wide="w-[7rem]" className="mt-4 w-[22.5rem] border-l border-white/20 pl-6 *:pt-0 tall:mt-7 tall:w-auto tall:border-l-0 tall:pl-0" columns="" />
        </div>
      </div>
    </section>
  );
}

const dot = 'absolute -top-1 -left-1 size-[.5625rem] rounded-xs bg-ember';

interface GroupProps { title: string; wide: string; list: readonly { name: string; text: string }[]; className: string; columns: string }

function Group({ title, wide, list, className, columns }: GroupProps) {
  return (
    <div className={`relative flex tall:block tall:border-t tall:border-white/20 tall:pt-4.5 ${className}`}>
      <span className={`${dot} hidden tall:block`} />
      <h3 className={`display flex-none pt-4 pr-12 text-[1.375rem] leading-[1.12]! text-glow! tall:w-auto tall:p-0 tall:text-[1.625rem] ${wide}`}>{title}</h3>
      <ul className={`grid flex-1 pt-4 tall:gap-y-4 tall:pt-3.5 ${columns}`}>
        {list.map((item) => (
          <li key={item.name} className="pr-5 text-balance">
            <strong className="block font-semibold text-cream tall:text-[1.0625rem]">{item.name}</strong>
            {item.text}
          </li>
        ))}
      </ul>
    </div>
  );
}
