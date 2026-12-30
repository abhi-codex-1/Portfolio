import { useRef, type MouseEvent } from 'react';
import { resume, ui } from '../data/profile';
import { bigButton, quietLink, viewChip } from '../lib/styles';
import { useSectionScene } from '../lib/useSectionScene';
import { wait } from '../lib/wait';
import { KeyObject } from './KeyObject';
import { PictureDialog, type PictureDialogControls } from './PictureDialog';
import { SectionTitle } from './SectionTitle';

const loadSheet = () => import('../three/sheet').then((m) => m.createSheet);
const base = import.meta.env.BASE_URL;
const download = { href: base + resume.file, download: resume.file };

/** The real one-page resume: to download, or to read here in full. */
export function Resume() {
  const { root, stage, shown, failed } = useSectionScene(loadSheet, true);
  const dialog = useRef<PictureDialogControls>(null);
  const open = (e: MouseEvent<HTMLElement>) => dialog.current?.open(0, e.currentTarget);
  const { page } = resume;

  return (
    <section id="resume" ref={root} data-shown={shown} aria-labelledby="resume-title"
      className="page-text relative isolate flex min-h-svh flex-col justify-center overflow-hidden tall:block">
      <div className="relative flex min-h-[50.625rem] justify-between gap-8 px-14 pt-9 pb-12 tall:block tall:min-h-0 tall:px-6 tall:pt-16">
        <div className="w-[29rem] flex-none tall:w-auto">
          <div className="tall:[&_h2]:text-[min(5.25rem,108px)]!"><SectionTitle id="resume-title" label={resume.label} title={resume.title} /></div>
          <p className="rise mt-[1.375rem] w-[20em] max-w-full text-[max(1.25rem,16px)] leading-normal text-balance text-cream tall:mt-[1.125rem] tall:text-[1.125em] phone:w-auto phone:text-pretty" style={wait(0.15)}>{resume.lead}</p>
          <div className="rise mt-6 flex items-center gap-[1.625rem] phone:mt-[1.375rem] phone:block" style={wait(0.15)}>
            <a {...download} className={`${bigButton} w-[max(16rem,12em)] tall:w-[13em] phone:w-auto`}>{resume.download}</a>
            <div className="-mb-3 phone:mt-2.5 phone:mb-0 phone:flex phone:items-center phone:justify-between">
              <p className="text-[#d3cad2]">{resume.note}</p>
              <button type="button" aria-haspopup="dialog" onClick={open} className={`${quietLink} h-[2.75em] p-0 pb-2 font-medium phone:pb-0`}>{resume.open}</button>
            </div>
          </div>
          {/* Not in stacked windows: the resume itself is right there. */}
          <KeyObject ref={stage} failed={failed} still="resume-key" className="pointer-events-none absolute top-[28.875rem] left-3 -z-1 aspect-4/3 w-[30rem] tall:hidden" />
        </div>
        <div className="flex w-[45rem] justify-center pt-[.6875rem] tall:w-auto tall:pt-0">
          <button type="button" aria-haspopup="dialog" onClick={open} style={wait(0.15)}
            className="rise group h-fit w-[max(31.625rem,424px)] max-w-full flex-none p-0 tall:mt-[1.375rem] tall:w-[min(100%,560px)]">
            <span className="relative block transition-[translate] duration-200 ease-[cubic-bezier(.16,1,.3,1)] group-hover:-translate-y-1 group-hover:duration-150 group-active:translate-y-0 group-active:duration-60 still:translate-y-0! still:transition-none tall:translate-y-0!">
              <img src={`${base}${page.picture}-small.webp`} alt={resume.openLarge} width={page.size[0]} height={page.size[1]} loading="lazy" decoding="async"
                className="block h-auto w-full bg-white shadow-[0_2px_6px_#0005,0_26px_60px_-8px_#000b]" />
              <span aria-hidden="true" className={viewChip}>{ui.view}</span>
            </span>
          </button>
        </div>
      </div>
      <PictureDialog ref={dialog} list={[page]} page>
        <a {...download} className="grid h-[2.75em] place-items-center rounded-lg bg-ember px-[1.125em] font-semibold text-[#1a0800] no-underline hover:bg-[#ff7438] active:translate-y-px active:bg-[#e64c0b]">{resume.download}</a>
      </PictureDialog>
    </section>
  );
}
