// A report's table as an Excel or PDF file. A column is { heading, kind, value };
// kind is "date", "money" or nothing, and value(row) may be a list of dates.
import { amount } from "../uploads/uploadFormat.js";
import { serial } from "./reconciliationExcel.js";

const dayText = (day) => day.slice(0, 10).split("-").reverse().join("-");
const datesText = (value) => [value].flat().map(dayText).join(", ");

/** The dates a report was made for, in words. */
export function period({ from, to }) {
  if (from && to) return `${dayText(from)} to ${dayText(to)}`;
  if (from) return `from ${dayText(from)}`;
  return to ? `up to ${dayText(to)}` : "all dates";
}

/** The table with "#" first, numbering its rows in the order given. */
export const numbered = (columns, rows) => ({
  columns: [{ heading: "#", value: (row) => row.serialNo }, ...columns],
  rows: rows.map((row, i) => ({ ...row, serialNo: i + 1 })),
});

export function excelSheet(XLSX, { columns, rows }) {
  const sheet = XLSX.utils.aoa_to_sheet([
    columns.map((c) => c.heading),
    ...rows.map((row) =>
      columns.map(({ kind, value }) => {
        const v = value(row);
        if (v == null || v === "") return null;
        if (kind === "date")
          return Array.isArray(v) ?
              datesText(v)
            : { t: "n", v: serial(v), z: "dd-mm-yyyy" };
        return kind === "money" && typeof v === "number" ?
            { t: "n", v, z: "#,##0.00" }
          : v;
      }),
    ),
  ]);
  sheet["!cols"] = columns.map((c) => ({
    wch:
      c.heading === "#" ? 6
      : c.kind ? 18
      : 28,
  }));
  return sheet;
}

export async function downloadExcel(name, table) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  // A sheet's name has at most 31 letters.
  XLSX.utils.book_append_sheet(
    book,
    excelSheet(XLSX, table),
    table.title.slice(0, 31),
  );
  XLSX.writeFile(book, `${name}.xlsx`);
}

/** The PDF's built-in font has Western European letters only. */
export const pdfText = (value) =>
  String(value)
    .replaceAll("₹", "Rs ")
    .replaceAll("→", "->")
    .replace(/[−–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replaceAll("≤", "<=")
    .replaceAll("≥", ">=")
    .replace(/[^\n\x20-\xff]/g, "?");

function pdfCell({ kind, value }, row) {
  const v = value(row);
  if (v == null || v === "") return "";
  if (kind === "date") return datesText(v);
  return pdfText(kind === "money" && typeof v === "number" ? amount(v) : v);
}

/**
 * tables: [{ title, note, columns, rows, isMarked, repeat }], each from a new
 * page. Marked rows are yellow. A table too wide for the paper goes on over
 * more pages, with its first `repeat` columns on each.
 */
export async function downloadPdf(name, tables) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const wide = tables.some((table) => table.repeat);
  const pdf = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: wide ? "a3" : "a4",
    compress: true,
  });
  const margin = 24;
  tables.forEach(({ title, note, columns, rows, isMarked, repeat }, i) => {
    if (i) pdf.addPage();
    pdf.setFontSize(13).setFont("helvetica", "bold");
    pdf.text(pdfText(title), margin, 32);
    pdf.setFontSize(8).setFont("helvetica", "normal");
    pdf.text(pdfText(note), margin, 45);
    autoTable(pdf, {
      startY: 54,
      margin: { top: margin, right: margin, bottom: 30, left: margin },
      theme: "grid",
      head: [columns.map((c) => pdfText(c.heading))],
      body: rows.map((row) => columns.map((c) => pdfCell(c, row))),
      styles: { fontSize: 7, cellPadding: 3, lineWidth: 0.4 },
      headStyles: { fillColor: [38, 70, 45], valign: "middle" },
      columnStyles: Object.fromEntries(
        columns.map((c, at) => [
          at,
          {
            halign: c.kind === "money" ? "right" : "left",
            ...(c.width && { cellWidth: c.width }),
          },
        ]),
      ),
      ...(repeat && {
        horizontalPageBreak: true,
        horizontalPageBreakRepeat: columns.slice(0, repeat).map((_, at) => at),
      }),
      didParseCell: ({ section, row, column, cell }) => {
        if (section === "head" && columns[column.index].kind === "money")
          cell.styles.halign = "right";
        if (section === "body" && isMarked?.(rows[row.index]))
          cell.styles.fillColor = [253, 243, 200];
      },
    });
  });
  const pages = pdf.getNumberOfPages();
  const { width, height } = pdf.internal.pageSize;
  pdf.setFontSize(7).setFont("helvetica", "normal");
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    pdf.text(`Page ${page} of ${pages}`, width - margin, height - 14, {
      align: "right",
    });
  }
  pdf.save(`${name}.pdf`);
}
