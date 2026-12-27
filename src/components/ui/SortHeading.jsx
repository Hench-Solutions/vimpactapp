/** A column heading that sorts the table. sort: { name, down } of the table. */
export default function SortHeading({
  name,
  sort,
  onSort,
  className,
  children,
}) {
  const active = sort.name === name;
  const order = sort.down ? "descending" : "ascending";
  return (
    <th className={className} aria-sort={active ? order : undefined}>
      <button type="button" className="sort-head" onClick={() => onSort(name)}>
        {children}
        <span
          className="sort-icon"
          data-dir={active ? order : undefined}
          aria-hidden="true"
        >
          <i>▲</i>
          <i>▼</i>
        </span>
      </button>
    </th>
  );
}

/** A table's heading cells; those named in `keys` ({ heading: name }) sort. */
export function Headings({ headings, keys, sort, onSort }) {
  return headings.map((heading) =>
    keys[heading] ?
      <SortHeading
        key={heading}
        name={keys[heading]}
        sort={sort}
        onSort={onSort}
      >
        {heading}
      </SortHeading>
    : <th key={heading}>{heading}</th>,
  );
}
