/**
 * Over a table: how many it has on the left; its views, actions and files on
 * the right. many: the plural, if not the noun with an "s".
 */
export default function TableTools({
  count,
  noun,
  many = `${noun}s`,
  badge,
  note,
  noteTitle,
  children,
}) {
  return (
    <div className="table-tools">
      <div className="table-count">
        <span>
          <b>
            {count.toLocaleString("en-IN")} {count === 1 ? noun : many}
          </b>
          {badge}
        </span>
        {note && <small title={noteTitle}>{note}</small>}
      </div>
      {children && <div className="table-actions">{children}</div>}
    </div>
  );
}
