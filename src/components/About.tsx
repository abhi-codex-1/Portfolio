import { about, keyActions } from '../data/profile';
import { useSectionScene } from '../lib/useSectionScene';
import { Icon } from './Icon';
import { SectionTitle } from './SectionTitle';

const loadBadge = () => import('../three/badge').then((m) => m.createBadge);

/** Who Abhijeet is, beside a 3D badge that hangs from its strap and can be dragged. */
export function About() {
  const { root, stage, shown, failed } = useSectionScene(loadBadge);

  return (
    <section id="about" className="about-section" ref={root} data-shown={shown} aria-labelledby="about-title">
      <div className="badge-stage" ref={stage} aria-hidden="true" />
      <div className="about-text">
        <SectionTitle id="about-title" label={about.label} title={about.title} />
        <p className="lead rise">{about.lead}</p>
        <p className="now rise">{about.now.before} <strong>{about.now.strong}</strong> {about.now.after}</p>
        <p className="goal rise">{about.goal} <a href={keyActions.L.href} target="_blank" rel="noreferrer">Message me on LinkedIn</a></p>
      </div>
      <ul className="sides">
        {about.sides.map((side) => (
          <li key={side.title} className="rise">
            <span className="cap"><Icon name={side.icon} /></span>
            <h3 className="display">{side.title}</h3>
            <p>{side.text}</p>
          </li>
        ))}
      </ul>
      {!failed && <p className="drag-me rise" aria-hidden="true">Drag me!</p>}
    </section>
  );
}
