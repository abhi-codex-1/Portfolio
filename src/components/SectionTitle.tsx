/** The handwritten name of a section above its headline. Read aloud as "About me: Curious enough to build it." */
export function SectionTitle({ id, label, title }: { id: string; label: string; title: readonly [string, string] }) {
  return (
    <h2 id={id} tabIndex={-1} className="display section-title">
      <span className="label"><span className="rise block">{label}<span className="sr">: </span></span></span>
      <span className="mask"><span>{title[0]}</span></span>{' '}
      <span className="mask"><span>{title[1]}</span></span>
    </h2>
  );
}
