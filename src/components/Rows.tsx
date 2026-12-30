import { wait } from '../lib/wait';

/** One line of a resume. `best` marks the one result shown in orange. */
export interface Row { when: string; title: string; place: string; result: string; best?: boolean }

/** A resume-like list with thin lines: when, what and where, and the result at the right. Sizes follow the text (em). */
export function Rows({ rows }: { rows: readonly Row[] }) {
  return (
    <ol className="m-0 list-none p-0">
      {rows.map((row, i) => (
        <li key={row.title} style={wait(0.15 + i * 0.05)}
          className="rise grid grid-cols-[7.25em_1fr_auto] items-baseline gap-y-0.5 border-t border-cream/18 pt-[1.375em] pb-[1.5em] text-[#d3cad2] phone:block phone:pt-[1.25em] phone:pb-[1.375em]">
          <span className="block">{row.when}</span>
          <strong className="block text-[1.125em] font-semibold text-cream phone:mt-1 phone:mb-0.5 phone:leading-[1.4] phone:text-balance">{row.title}</strong>
          <span className="col-start-2 col-end-4 row-start-2 block phone:text-balance">{row.place}</span>
          <span className={`col-start-3 row-start-1 block pl-[1em] phone:mt-1 phone:pl-0 ${row.best ? 'font-semibold text-[#ff8a50]' : 'font-medium text-cream'}`}>{row.result}</span>
        </li>
      ))}
    </ol>
  );
}
