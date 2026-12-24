import { serial } from "../reports/reconciliationExcel";

// The receipt voucher sheet with its bank columns filled, laid out like BUSY's:
// a voucher's date and number on its first line, then the Total line.
const WIDE = new Set(["Account", "Narration"]);
const SUMMED = new Set(["Debit", "Credit"]);
const ONCE = new Set(["VoucherDate", "BillNo"]);

function cell(value, kind) {
  if (value == null || value === "") return null;
  if (kind === "date") return { t: "n", v: serial(value), z: "dd-mm-yyyy" };
  return kind === "money" ? { t: "n", v: value, z: "#,##0.00" } : value;
}

export function filledSheet(XLSX, { columns, rows }) {
  const sheet = XLSX.utils.aoa_to_sheet([
    columns.map((c) => c.heading),
    ...rows.map((row, i) =>
      columns.map(({ name, kind }) =>
        ONCE.has(name) && row.BillNo === rows[i - 1]?.BillNo ?
          null
        : cell(row[name], kind),
      ),
    ),
    columns.map(({ name, kind }) => {
      if (name === "Account") return "Total";
      if (!SUMMED.has(name)) return null;
      const paise = rows.reduce(
        (sum, row) => sum + Math.round((row[name] ?? 0) * 100),
        0,
      );
      return cell(paise / 100, kind);
    }),
  ]);
  sheet["!cols"] = columns.map((c) => ({ wch: WIDE.has(c.name) ? 40 : 22 }));
  return sheet;
}

export async function downloadFilled(data, fileName) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, filledSheet(XLSX, data), "Receipts");
  XLSX.writeFile(book, `${fileName.replace(/\.xlsx?$/i, "")} - filled.xlsx`);
}
