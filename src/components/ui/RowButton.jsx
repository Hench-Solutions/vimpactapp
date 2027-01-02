import { EditIcon, EyeIcon, TrashIcon } from "../Icons";

const KINDS = {
  view: { Icon: EyeIcon, title: "View" },
  edit: { Icon: EditIcon, title: "Edit" },
  delete: { Icon: TrashIcon, title: "Delete" },
  remove: { Icon: TrashIcon, title: "Remove" },
};

/** An icon button in a table row; `label` names the row for screen readers. */
export default function RowButton({ kind, label, onClick }) {
  const { Icon, title } = KINDS[kind];
  const danger = Icon === TrashIcon ? " row-danger" : "";
  return (
    <button
      type="button"
      className={`btn btn-secondary btn-sm btn-icon${danger}`}
      onClick={onClick}
      aria-label={label}
      title={title}
    >
      <Icon size={16} />
    </button>
  );
}
