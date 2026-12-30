import { useRef } from 'react';
import { ui } from '../data/profile';
import { viewChip } from '../lib/styles';
import { wait } from '../lib/wait';
import { PictureDialog, type Picture, type PictureDialogControls } from './PictureDialog';

/** Certificates in small frames. Each one opens in full. */
export function Certificates({ list }: { list: readonly Picture[] }) {
  const dialog = useRef<PictureDialogControls>(null);

  return (
    <div className="border-t border-cream/18 pt-[1.25em]">
      <h3 className="rise text-[1em] font-semibold text-[#d3cad2]" style={wait(0.3)}>{ui.certificates}</h3>
      <ul className="rise mt-[.75em] grid grid-cols-3 gap-[1.125em] phone:mt-[1.125em] phone:grid-cols-1" style={wait(0.35)}>
        {list.map((item, i) => (
          <li key={item.title}>
            <button type="button" aria-haspopup="dialog" onClick={(e) => dialog.current?.open(i, e.currentTarget)}
              className="group block w-full p-0 text-left leading-[inherit] transition-[translate] duration-120 ease-[cubic-bezier(.16,1,.3,1)] active:translate-y-px active:duration-60 active:ease-out still:transition-none still:active:translate-y-0 phone:grid phone:grid-cols-[min(9.375em,45%)_1fr] phone:content-center phone:gap-x-[1.125em] phone:leading-[1.375em]">
              <span className="relative mb-[.75em] grid h-[9.375em] place-items-center rounded-lg border border-cream/20 bg-[#0d0813b3] group-hover:border-cream/60 group-focus-visible:border-cream/60 phone:row-span-2 phone:mb-0 phone:h-[7em]">
                <img src={`${import.meta.env.BASE_URL}${item.picture}-small.webp`} alt="" width={item.size[0]} height={item.size[1]} loading="lazy" decoding="async"
                  className="block h-auto max-h-[8.125em] w-auto max-w-[88%] phone:max-h-[6.125em]" />
                <span aria-hidden="true" className={viewChip}>{ui.view}</span>
              </span>
              <span className="block font-semibold text-cream phone:self-end phone:text-balance"><span className="sr">{ui.viewCertificate}: </span>{item.title}</span>
              <span className="block text-balance text-[#d3cad2] phone:mt-1">{item.line}</span>
            </button>
          </li>
        ))}
      </ul>
      <PictureDialog ref={dialog} list={list} />
    </div>
  );
}
