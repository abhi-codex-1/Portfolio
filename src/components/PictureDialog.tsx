import { useId, useImperativeHandle, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react';
import { ui } from '../data/profile';

/** `picture` is the path without its ending: `.webp` is the large copy and `-small.webp` the one the page already shows. */
export interface Picture { title: string; line: string; picture: string; size: readonly [width: number, height: number]; alt: string }

export interface PictureDialogControls {
  /** `from` is the button that was used: the focus returns to it. */
  open: (at: number, from: HTMLElement) => void;
}

interface Props {
  ref: Ref<PictureDialogControls>;
  list: readonly Picture[];
  /** For a tall page with small print: shown wide enough to read, and scrolled. */
  page?: boolean;
  /** Buttons beside the title when there is only one picture. */
  children?: ReactNode;
}

const button = 'h-[2.75em] rounded-lg border px-[1.125em] font-semibold transition-[translate] duration-120 active:translate-y-px active:duration-60 still:transition-none';

/** Pictures in full, over the dimmed page. Escape, Close and a click beside the picture close it; the arrow keys turn to the next one. */
export function PictureDialog({ ref, list, page = false, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement>(null);
  const [at, setAt] = useState(0);
  const [used, setUsed] = useState(false); // nothing large loads before the first opening
  const [others, setOthers] = useState(false); // the chosen picture is there, so the rest may load
  const title = useId();
  const many = list.length > 1;

  useImperativeHandle(ref, () => ({
    open(i, from) {
      opener.current = from;
      setAt(i);
      setUsed(true);
      if (dialog.current!.open) return;
      const page = document.documentElement;
      page.style.setProperty('--bar', `${innerWidth - page.clientWidth}px`);
      dialog.current!.showModal();
      dialog.current!.scrollTop = 0;
    },
  }), []);

  const turn = (by: number) => setAt((i) => (i + by + list.length) % list.length);

  function onKeyDown(e: KeyboardEvent) {
    if (!many || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') turn(-1);
    if (e.key === 'ArrowRight') turn(1);
  }

  function onClick(e: MouseEvent) {
    if (!(e.target as Element).closest('button, a, [data-keep]')) dialog.current!.close();
  }

  return (
    <dialog ref={dialog} aria-labelledby={title} onKeyDown={onKeyDown} onClick={onClick} onClose={() => opener.current?.focus({ preventScroll: true })}
      className={`m-0 size-full max-h-none max-w-none flex-col items-center overflow-y-auto overscroll-contain border-0 bg-[#08050cf0] p-0 pt-14 pb-4 page-text text-cream opacity-0 transition-[opacity,display,overlay] transition-discrete duration-120 ease-in backdrop:bg-transparent open:flex open:opacity-100 open:duration-150 open:ease-out starting:open:opacity-0 still:transition-none portrait:pt-[calc(2rem+2.75em)]! ${page ? 'tall:pt-[calc(2rem+2.75em)]' : 'tall:pt-4'}`}>
      {/* Sticky, not fixed: the keyboard scrolls the dialog only from something that scrolls with it. */}
      <div className="sticky top-0 z-1 mr-14 h-0 self-end tall:mr-4">
        <button type="button" onClick={() => dialog.current!.close()}
          className={`${button} relative border-cream bg-cream text-[#150d1c] hover:bg-white portrait:-top-[calc(1rem+2.75em)] ${page ? 'tall:-top-[calc(1rem+2.75em)]' : ''}`}>{ui.close}</button>
      </div>

      <div className={`grid flex-none transition-[opacity,scale] duration-[.2s,.25s] ease-[ease-out,cubic-bezier(.16,1,.3,1)] starting:scale-97 starting:opacity-0 still:transition-none ${page
        ? 'w-[min(800px,100%-2rem)]'
        : '@container-size h-[37.5rem] w-[min(62.5rem,100%-14rem)] shrink! grow-0 portrait:h-auto portrait:w-[calc(100%-2rem)] portrait:grow'}`}>
        {list.map((item, i) => (
          <Layer key={item.picture} item={item} page={page} current={i === at} load={used && (i === at || others)} onReady={() => setOthers(true)} />
        ))}
      </div>

      <div data-keep="" className={`flex flex-none items-start justify-between gap-4 portrait:flex-col portrait:gap-3 ${page
        ? 'sticky -bottom-4 w-[min(800px,100%-2rem)] bg-[#08050c] pt-3 pb-4'
        : 'mt-5 w-[48.375rem] max-w-[calc(100%-2rem)]'}`}>
        <div aria-live="polite">
          <h4 id={title} className="m-0 text-[1.125em] leading-[1.45] font-semibold">{list[at].title}</h4>
          <p className="text-[#d3cad2]">{list[at].line}</p>
        </div>
        <div className="mt-1 flex flex-none gap-3.5 portrait:w-full portrait:*:flex-1">
          {children}
          {many && <button type="button" className={`${button} border-cream/30 bg-[#150d1c] hover:border-cream/60`} onClick={() => turn(-1)}>{ui.previous}</button>}
          {many && <button type="button" className={`${button} border-cream/30 bg-[#150d1c] hover:border-cream/60`} onClick={() => turn(1)}>{ui.next}</button>}
        </div>
      </div>
    </dialog>
  );
}

interface LayerProps { item: Picture; page: boolean; current: boolean; load: boolean; onReady: () => void }

/** One picture. All of them share one place and only the chosen one is seen. The small copy is there until the large one is ready. */
function Layer({ item, page, current, load, onReady }: LayerProps) {
  const [sharp, setSharp] = useState(false);
  const [width, height] = item.size;
  const file = import.meta.env.BASE_URL + item.picture;
  const show = (image: HTMLImageElement) => image.decode().then(() => setSharp(true)).catch(() => {}).finally(onReady);

  return (
    <div role="img" aria-label={item.alt} aria-hidden={!current} data-keep=""
      style={{ aspectRatio: `${width} / ${height}`, width: page ? '100%' : `min(100cqw, 100cqh * ${width / height})` }}
      className={`relative col-start-1 row-start-1 place-self-center overflow-hidden rounded-sm still:transition-none ${current
        ? 'transition-opacity delay-40 duration-180 ease-out'
        : 'pointer-events-none opacity-0 transition-opacity duration-100 ease-in'}`}>
      <img src={`${file}-small.webp`} alt="" loading="lazy" className="absolute inset-0 size-full" />
      {load && <img src={`${file}.webp`} alt="" decoding="async" onLoad={(e) => show(e.currentTarget)} onError={onReady}
        className={`absolute inset-0 size-full transition-opacity duration-150 still:transition-none ${sharp ? '' : 'opacity-0'}`} />}
    </div>
  );
}
