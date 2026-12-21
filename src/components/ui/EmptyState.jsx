/** What a list or report shows when there is nothing in it: say why, and what to do. */
export default function EmptyState({ icon, title, hint, children }) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">
        {icon}
      </span>
      <b>{title}</b>
      {hint && <p>{hint}</p>}
      {children}
    </div>
  );
}
