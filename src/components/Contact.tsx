import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { contact, keyActions } from '../data/profile';
import { goTo } from '../lib/goTo';
import { PHONE, useMedia } from '../lib/layout';
import { bigButton, quietLink } from '../lib/styles';
import { useSectionScene } from '../lib/useSectionScene';
import { wait } from '../lib/wait';
import { SectionTitle } from './SectionTitle';

/** How to reach Abhijeet, above a cable that waits just short of "Your team". */
export function Contact() {
  const button = useRef<HTMLAnchorElement>(null);
  const arrived = useRef(false);
  const phone = useMedia(PHONE);
  const { root, stage, shown, failed } = useSectionScene(() => import('../three/plug').then((m) => (host: HTMLElement) =>
    m.createPlug(host, { button: button.current!, phone, arrived })), true, phone);

  function home(e: MouseEvent) {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // a new tab or window
    e.preventDefault();
    goTo('home');
  }

  return (
    <section id="contact" ref={root} data-shown={shown} aria-labelledby="contact-title"
      className="page-text relative isolate flex min-h-svh flex-col justify-center overflow-hidden text-cream tall:block">
      <div className="relative flex min-h-[50.625rem] flex-col px-14 pt-9 pb-[2.625rem] tall:block tall:min-h-0 tall:px-6 tall:pt-16 tall:pb-9">
        {/* Both lines are cream: the button, the key and the gap keep the orange to themselves. */}
        <div className="relative z-1 [&_.mask]:text-cream! tall:[&_h2]:text-[min(5.25rem,108px)]! phone:[&_h2]:text-[min(4.1875rem,17.1vw)]!">
          <SectionTitle id="contact-title" label={contact.label} title={contact.title} />
        </div>

        <div className="absolute z-1 top-[5.75rem] right-14 left-[53.75rem] tall:static">
          <p className="rise max-w-[26.2em] text-[max(1.25rem,16px)] leading-normal text-balance tall:mt-[1.125rem] tall:text-[1.125em] phone:text-pretty" style={wait(0.15)}>{contact.lead}</p>
          <div className="mt-6 flex items-center gap-[1.625rem] phone:mt-[1.375rem] phone:block">
            <div className="rise flex-none" style={wait(0.2)}>
              <a ref={button} href={`mailto:${contact.email}`} className={`${bigButton} w-[max(14.75rem,11em)] tall:w-[15em] phone:w-auto`}>{contact.write}</a>
            </div>
            <div className="rise relative min-w-0 phone:mt-[1.125rem]" style={wait(0.25)}>
              <p className="text-[1.125em] leading-[1.35] font-semibold whitespace-nowrap phone:text-[1.25em]">{contact.email}</p>
              <CopyAddress />
            </div>
          </div>
        </div>

        {/* As wide as the window, so that the key can come in from its edge. It takes the mouse, so the words lie above it. */}
        <div ref={stage} aria-hidden="true" className="absolute top-0 right-0 h-[50.625rem] w-full tall:relative tall:-mx-6 tall:mt-4 tall:mb-2 tall:aspect-[1440/400] tall:h-auto tall:w-auto phone:-mt-1.5 phone:mb-0 phone:aspect-[390/620] [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full">
          {failed && <Still />}
        </div>

        <div className="rise relative z-1 mt-auto flex flex-wrap items-center gap-x-[2.125rem] phone:block" style={wait(0.35)}>
          <a href={keyActions.L.href} target="_blank" rel="noreferrer" className={link}>{contact.linkedin}</a>
          <a href={keyActions.G.href} target="_blank" rel="noreferrer" className={link}>{contact.github}</a>
          <a href="#home" onClick={home} className="group flex h-[2.75em] w-fit items-center gap-1.5 font-semibold text-cream no-underline phone:h-[3em]">
            <kbd aria-hidden="true" className="ml-0! transition-[translate,box-shadow] duration-120 group-active:translate-y-0.5 group-active:shadow-[0_1px_0_#8f2d05]! still:transition-none">H</kbd>
            <span className="underline decoration-1 underline-offset-[5px] group-hover:decoration-2">{contact.home}</span>
          </a>
          <p className="ml-auto text-balance tall:ml-0 phone:mt-3.5">{contact.end}</p>
        </div>
      </div>
    </section>
  );
}

const link = `${quietLink} flex h-[2.75em] w-fit items-center font-semibold active:translate-y-0 active:decoration-2 phone:h-[3em]`;

/** Copies the address and says for a moment whether that worked. */
function CopyAddress() {
  const [message, setMessage] = useState<'copied' | 'failed' | null>(null);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), message === 'copied' ? 3000 : 6000);
    return () => clearTimeout(timer);
  }, [message]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(contact.email);
      setMessage('copied');
    } catch { // not allowed, or an old browser
      setMessage('failed');
    }
  }

  return (
    <>
      {/* A fixed height: the longer message runs on below, and nothing moves. */}
      <div className="-mb-3.5 h-[2.75em] phone:mb-0">
        <button type="button" onClick={copy} className={`${quietLink} min-h-[2.75em] p-0 pb-2 text-left leading-[1.4] font-medium phone:pb-0`}>{message ? contact[message] : contact.copy}</button>
      </div>
      <span role="status" className="sr">{message && contact[message]}</span>
    </>
  );
}

const images = `${import.meta.env.BASE_URL}images/`;

/** The finished picture of the cable, where the 3D scene fails: the shadow on the floor, and the key with its cable, plug and socket.
 *  It ends at the right edge of the window. */
function Still() {
  const fill = 'absolute inset-0 size-full';
  return (
    // On tablets only the lower part is used: the upper one is empty, where the words stand on a wide screen.
    <div className="pointer-events-none absolute top-0 right-0 aspect-video w-[90rem] transition-opacity duration-300 ease-out starting:opacity-0 still:transition-none tall:-top-[80%] tall:w-full phone:top-0 phone:aspect-[390/620]">
      <picture>
        <source media={PHONE} srcSet={`${images}contact-cable-phone-shadow.webp`} />
        <img src={`${images}contact-cable-shadow.webp`} alt="" loading="lazy" decoding="async" className={`${fill} mask-b-from-74% mask-b-to-88% opacity-85 phone:mask-b-from-94% phone:mask-b-to-99.7%`} />
      </picture>
      <picture>
        <source media={PHONE} srcSet={`${images}contact-cable-phone.webp`} />
        <img src={`${images}contact-cable.webp`} alt="" loading="lazy" decoding="async" className={fill} />
      </picture>
    </div>
  );
}
