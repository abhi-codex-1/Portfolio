import { education } from '../data/profile';
import { useSectionScene } from '../lib/useSectionScene';
import { ListSection, objectPlace } from './ListSection';

const loadStairs = () => import('../three/stairs').then((m) => m.createStairs);

/** What Abhijeet studied, as in a resume, with three certificates. Its small staircase has one step per year. */
export function Education() {
  const { root, stage, shown, failed } = useSectionScene(loadStairs, true);

  return (
    <ListSection id="education" ref={root} shown={shown} text={education}>
      <div ref={stage} aria-hidden="true"
        className={`${objectPlace} top-[27.5rem] [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full ${failed ? 'hidden' : ''}`} />
    </ListSection>
  );
}
