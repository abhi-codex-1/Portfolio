import type { CSSProperties } from 'react';

/** Delays the arrival of a `rise` element, in seconds. */
export const wait = (seconds: number) => ({ '--wait': `${seconds}s` }) as CSSProperties;
