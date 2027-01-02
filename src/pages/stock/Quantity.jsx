import { formatQty } from "./stockQty";

export default function Quantity({ row }) {
  return (
    <span className="stock-qty">
      <b>{formatQty(row.quantity)}</b> <small>{row.unitCode}</small>
    </span>
  );
}
