import { useSyncExternalStore } from 'react';

/** Upright, narrow or low windows: blocks stand below each other. The same condition is written in style.css. */
export const STACKED = '(max-aspect-ratio: 1/1), (max-width: 59.99rem), (max-height: 29.99rem)';
/** Narrow stacked windows, phones above all. The same as `phone:` in style.css. */
export const PHONE = '(max-width: 43.74rem)';

/** Follows a media query. */
export const useMedia = (query: string) => useSyncExternalStore((tell) => {
  const media = matchMedia(query);
  media.addEventListener('change', tell);
  return () => media.removeEventListener('change', tell);
}, () => matchMedia(query).matches, () => false);
