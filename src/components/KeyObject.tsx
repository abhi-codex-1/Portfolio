import type { Ref } from 'react';

interface Props {
  ref: Ref<HTMLDivElement>;
  /** Its place, set by the section. */
  className: string;
  failed: boolean;
  /** A finished picture of the object, loaded only if the 3D scene fails. */
  still: string;
}

/** Holds the canvas of a section's small object, or its picture where 3D does not work. */
export function KeyObject({ ref, className, failed, still }: Props) {
  return (
    <div ref={ref} aria-hidden="true" className={`${className} [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full`}>
      {failed && <img src={`${import.meta.env.BASE_URL}images/${still}.webp`} alt="" loading="lazy" decoding="async"
        className="size-full mask-b-from-82% mask-b-to-99% transition-opacity duration-300 ease-out starting:opacity-0 still:transition-none" />}
    </div>
  );
}
