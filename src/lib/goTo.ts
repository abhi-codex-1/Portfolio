import { settings } from './settings';

/** Scrolls to a section and moves the focus to its heading, so that keyboards and screen readers arrive there too. */
export function goTo(id: string) {
  const section = document.getElementById(id);
  if (!section) return;
  section.scrollIntoView({ behavior: settings.motion ? 'smooth' : 'auto' });
  section.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
}
