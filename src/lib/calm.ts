// Decides when the sections below the first page load, so that neither the opening animation nor scrolling has to stop for them.
// Their graphics work is done in small steps, in page order. The big scenes near the top get their time while the key fills with
// light, where nobody scrolls yet. Everything else waits until the animation is over, and then for moments in which the page rests.

const FILL_LIMIT = 1200; // ms the filling key may wait for the sections: a slow connection must not hold it up
const REST = 200; // ms without scrolling after which the page counts as resting
const FIRST_LOOK = 600; // ms after the opening animation, for a visitor who scrolls at once

const pause = (ms: number) => new Promise((go) => setTimeout(go, ms));
function gate() {
  let open = () => {};
  const opened = new Promise<void>((go) => { open = go; });
  return { open, opened };
}
const files = gate(), after = gate();
let work = gate(), over = false;
const jobs: Promise<unknown>[] = [];

let busyUntil = 0;
const busy = (ms: number) => { busyUntil = Math.max(busyUntil, performance.now() + ms); };
if (typeof window !== 'undefined') for (const sign of ['scroll', 'wheel', 'touchmove']) addEventListener(sign, () => busy(REST), { passive: true });
async function rest() {
  for (let left; (left = busyUntil - performance.now()) > 0;) await pause(left);
}

/** Loads something once the first page has its own files. The filling key waits for it, within its limit. */
export function afterFirstPage(job: () => Promise<unknown>) { jobs.push(files.opened.then(job)); }
export const firstPageLoaded = files.open;

/** Loads something small from further down, once the opening animation is over and the page rests. */
export function afterIntro(job: () => Promise<unknown>) { void after.opened.then(rest).then(job); }

/** The keypad is ready: gives the sections their time. Resolves when the key may be pressed. */
export async function prepareSections() {
  if (over) return;
  files.open();
  work.open();
  await Promise.race([Promise.allSettled(jobs), pause(FILL_LIMIT)]);
  if (!over) work = gate();
}

/** The opening animation has ended, was skipped or could not load. */
export function introOver() {
  if (!over) busy(FIRST_LOOK);
  over = true;
  files.open();
  work.open();
  after.open();
}

const pieces: { order: number; run: () => Promise<void> }[] = [];
let running = false;
async function runPieces() {
  running = true;
  while (pieces.length) {
    await pause(20); // time for a frame between any two pieces
    await work.opened;
    if (over) await rest();
    await pieces.shift()!.run();
  }
  running = false;
}

/** Runs one piece of graphics work at a good moment. Sections higher on the page go first: `order` is the place of theirs. */
export function step<T>(order: number, piece: () => T | Promise<T>) {
  return new Promise<T>((done, fail) => {
    const next = pieces.findIndex((p) => p.order > order);
    pieces.splice(next < 0 ? pieces.length : next, 0, { order, run: async () => { try { done(await piece()); } catch (error) { fail(error); } } });
    if (!running) void runPieces();
  });
}

/** The place of an element's section on the page. */
export const orderOf = (el: Element) => [...document.querySelectorAll('main > section')].indexOf(el.closest('section')!);
