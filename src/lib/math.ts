export const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** How far time t is through a step that starts at `a` and lasts `d` seconds, 0 to 1. */
export const seg = (t: number, a: number, d: number) => clamp((t - a) / d);
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
export const out3 = (x: number) => 1 - (1 - x) ** 3;
export const out5 = (x: number) => 1 - (1 - x) ** 5;
export const back = (x: number, k = 1.4) => 1 + (k + 1) * (x - 1) ** 3 + k * (x - 1) ** 2;
export function bounce(x: number) {
  if (x < 1 / 2.75) return 7.5625 * x * x;
  if (x < 2 / 2.75) return 7.5625 * (x - 1.5 / 2.75) ** 2 + 0.75;
  if (x < 2.5 / 2.75) return 7.5625 * (x - 2.25 / 2.75) ** 2 + 0.9375;
  return 7.5625 * (x - 2.625 / 2.75) ** 2 + 0.984375;
}
/** A small swing that dies away, `t` seconds after something hit: starts at 0, `size` sets its strength, and after a second it is over. */
export const ring = (t: number, size: number, fade: number, pace: number) => (t > 0 && t < 1 ? size * Math.exp(-fade * t) * Math.sin(pace * t) : 0);
