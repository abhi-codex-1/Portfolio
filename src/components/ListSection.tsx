import type { ReactNode, Ref } from 'react';
import { wait } from '../lib/wait';
import { Certificates } from './Certificates';
import type { Picture } from './PictureDialog';
import { Rows, type Row } from './Rows';
import { SectionTitle } from './SectionTitle';

interface Props {
  id: string;
  ref: Ref<HTMLElement>;
  shown: boolean;
  text: { label: string; title: readonly [string, string]; lead: string; rows: readonly Row[]; certificates: readonly Picture[] };
  className?: string;
  /** The small object at the lower left; on phones it stands between the words and the list. */
  children: ReactNode;
}

/** The calm, resume-like page of Education and Wins: words and a small object at the left, a list with certificates at the right. */
export function ListSection({ id, ref, shown, text, className = '', children }: Props) {
  // Text is never smaller than 16px here, so its sizes are in em. The section grows when a low window cannot hold it.
  return (
    <section id={id} ref={ref} data-shown={shown} aria-labelledby={`${id}-title`}
      className={`page-text relative isolate flex min-h-svh flex-col justify-center overflow-hidden tall:block ${className}`}>
      <div className="relative flex min-h-[50.625rem] justify-between gap-8 px-14 pt-9 pb-12 tall:block tall:min-h-0 tall:px-6 tall:pt-16">
        <div className="w-[27rem] flex-none tall:grid tall:w-auto tall:grid-cols-[minmax(0,1fr)_auto] phone:block">
          <div className="tall:col-span-2 tall:[&_h2]:text-[min(5.25rem,108px)]!"><SectionTitle id={`${id}-title`} label={text.label} title={text.title} /></div>
          <p className="rise mt-[1.375rem] w-[20em] max-w-full text-[max(1.25rem,16px)] leading-normal text-balance text-cream tall:mt-[1.125rem] tall:text-[1.125em] phone:w-auto phone:text-pretty" style={wait(0.15)}>{text.lead}</p>
          {children}
        </div>
        <div className="mt-[3.75rem] max-w-[45em] min-w-0 flex-1 tall:mt-6 tall:max-w-none">
          <Rows rows={text.rows} />
          <Certificates list={text.certificates} />
        </div>
      </div>
    </section>
  );
}

/** Where the object stands. */
export const objectPlace = 'pointer-events-none absolute left-3 aspect-4/3 w-[30rem] tall:relative tall:inset-auto tall:w-[25em] phone:-mx-6 phone:mt-3 phone:-mb-3 phone:w-auto';
