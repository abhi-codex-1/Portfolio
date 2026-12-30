import { skills, type SkillPart } from '../data/profile';
import { useSectionScene } from '../lib/useSectionScene';
import { wait } from '../lib/wait';
import { SectionTitle } from './SectionTitle';

const loadStack = () => import('../three/stack').then((m) => m.createStack);

// How far down the section each layer of the opened key sits, so its words can stand beside it.
const HEIGHTS: Record<SkillPart, string> = { cap: '15%', spring: '36%', housing: '56%', board: '77%' };

/** What Abhijeet can do, sorted as in a resume, beside a key that opens into its layers. */
export function Skills() {
  const { root, stage, scene, shown } = useSectionScene(loadStack);

  return (
    <section id="skills" ref={root} data-shown={shown} aria-labelledby="skills-title"
      className="relative isolate h-svh min-h-[420px] overflow-hidden tall:h-auto tall:px-6 tall:pb-12">
      <div ref={stage} aria-hidden="true"
        className="absolute inset-0 tall:relative tall:-mx-6 tall:h-[min(30rem,90svh)] [&>canvas]:absolute [&>canvas]:inset-0 [&>canvas]:size-full" />

      <div className="pointer-events-none absolute top-[2.25rem] bottom-11 left-14 flex w-[33rem] flex-col tall:static tall:w-auto">
        <SectionTitle id="skills-title" label={skills.label} title={skills.title} />
        <p className="rise mt-7 w-[29rem] text-xl leading-normal text-pretty text-[#efe6df] tall:w-auto tall:max-w-[34rem]" style={wait(0.25)}>{skills.lead}</p>
        <ul className="mt-auto grid gap-[1.125rem] tall:hidden">{more}</ul>
      </div>

      <ul className="tall:mt-9 tall:grid tall:gap-7">
        {skills.layers.map((layer, i) => (
          <li key={layer.part} style={{ top: HEIGHTS[layer.part] }}
            onPointerEnter={() => scene.current?.pick(layer.part)} onPointerLeave={() => scene.current?.pick(null)}
            className="absolute right-14 w-[24.5rem] cursor-default tall:static tall:w-auto">
            <div className="rise relative border-t border-white/20 pt-3.5 before:absolute before:-top-1 before:-left-1 before:size-2 before:rounded-xs before:bg-ember" style={wait(1.1 + i * 0.12)}>
              <h3 className="display text-[1.75rem] leading-none text-glow!">{layer.title}</h3>
              <p className="mt-2 text-[1.25rem] leading-snug font-semibold text-cream">{layer.tools}</p>
              <p className="mt-1 text-[.9375rem] leading-snug text-sand">{layer.proof}</p>
            </div>
          </li>
        ))}
      </ul>
      <ul className="hidden gap-5 tall:mt-10 tall:grid">{more}</ul>
    </section>
  );
}

const more = skills.more.map((group, i) => (
  <li key={group.title} className="rise" style={wait(0.5 + i * 0.1)}>
    <h3 className="display text-[1.375rem] leading-none text-glow!">{group.title}</h3>
    <p className="mt-1.5 text-[1.125rem] leading-snug font-semibold text-cream">{group.tools}</p>
  </li>
));
