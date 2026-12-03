import { STATUS } from "./uploadFormat";

export default function StatusBadge({ status }) {
  const { label, tone } = STATUS[status] ?? { label: status, tone: "warn" };
  return <span className={`status-badge ${tone}`}>{label}</span>;
}
