// The visitor's own choices, remembered between visits.
import { useSyncExternalStore } from 'react';

type Name = 'shortcuts' | 'motion';

const browser = typeof window !== 'undefined'; // the build renders the page without one
function saved(name: Name) {
  try { return localStorage.getItem(name); } catch { return null; } // storage can be blocked
}
const calm = browser ? matchMedia('(prefers-reduced-motion: reduce)') : null;
let ownMotion = saved('motion') !== null; // the visitor has chosen, so the system no longer decides

/** `motion` follows the system's reduced-motion setting until the visitor chooses. Read it live: it can change at any time. */
export let settings: Readonly<Record<Name, boolean>> = {
  shortcuts: saved('shortcuts') !== 'off',
  motion: ownMotion ? saved('motion') === 'on' : !calm?.matches,
};
const atBuild = { shortcuts: true, motion: true }; // what the HTML was made with: React compares against it first
const markPage = () => { document.documentElement.dataset.motion = settings.motion ? 'on' : 'off'; }; // for style.css
if (browser) markPage();

const listeners = new Set<() => void>();
function apply(name: Name, value: boolean) {
  settings = { ...settings, [name]: value };
  markPage();
  listeners.forEach((tell) => tell());
}
/** The visitor's choice. */
export function change(name: Name, value: boolean) {
  if (name === 'motion') ownMotion = true;
  try { localStorage.setItem(name, value ? 'on' : 'off'); } catch { /* it still holds for this visit */ }
  apply(name, value);
}
calm?.addEventListener('change', () => { if (!ownMotion) apply('motion', !calm.matches); });

export const useSettings = () => useSyncExternalStore((tell) => { listeners.add(tell); return () => listeners.delete(tell); }, () => settings, () => atBuild);
