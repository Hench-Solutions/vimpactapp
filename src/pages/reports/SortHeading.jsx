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
        <span aria-hidden="true">
          {active ?
            sort.down ?
              "▼"
            : "▲"
          : "↕"}
        </span>
      </button>
    </th>
  );
}
