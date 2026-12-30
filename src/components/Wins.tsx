import { wins } from '../data/profile';
import { useSectionScene } from '../lib/useSectionScene';
import { KeyObject } from './KeyObject';
import { ListSection, objectPlace } from './ListSection';

const loadRibbon = () => import('../three/ribbon').then((m) => m.createRibbon);

/** One first place and three hackathons, laid out like Education, beside the W key with its ribbon. */
export function Wins() {
  const { root, stage, shown, failed } = useSectionScene(loadRibbon, true);

  return (
    <ListSection id="wins" ref={root} shown={shown} text={wins} className="phone:[&_h2]:text-[4rem]! phone:[&_h2]:leading-[1.06]!">
      <KeyObject ref={stage} failed={failed} still="wins-key" className={`${objectPlace} top-[28.125rem] phone:translate-x-[5rem]`} />
    </ListSection>
  );
}
