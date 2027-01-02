import { fileDate } from "../uploads/uploadFormat";
import Quantity from "./Quantity";

/** The table's columns; the unit sits beside the quantity. */
export const COLUMNS = [
  {
    heading: "Date",
    value: (r) => r.countDate,
    show: (r) => fileDate(r.countDate),
  },
  {
    heading: "Item",
    cell: "stock-item",
    value: (r) => r.itemName,
    show: (r) => r.itemName,
  },
  {
    heading: "Parent Group",
    cell: "stock-minor",
    value: (r) => r.groupName,
    show: (r) => r.groupName,
  },
  {
    heading: "Quantity",
    value: (r) => r.quantity,
    show: (r) => <Quantity row={r} />,
  },
  {
    heading: "Entry No.",
    cell: "stock-minor",
    value: (r) => r.countNo,
    show: (r) => r.countNo,
  },
  {
    heading: "Added By",
    cell: "stock-minor",
    value: (r) => r.submittedBy,
    show: (r) => r.submittedBy,
  },
];
