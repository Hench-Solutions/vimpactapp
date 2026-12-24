// The receipt voucher file exactly as it was uploaded, with the three bank
// columns added at the end. The sheet's XML is edited in place, so BUSY's
// titles, styles, order and values stay as they were.
const FILLED = ["PaidInBank", "UtrNo", "Diff"];
/** Whose cell style each added cell borrows, from the same line. */
const LIKE = { PaidInBank: "Debit", UtrNo: "Account", Diff: "Debit" };
const WIDTH = 24;

/** The template spells it "Amoiunt". */
const same = (text) =>
  String(text ?? "")
    .trim()
    .toLowerCase()
    .replace("amoiunt", "amount");

const escapeXml = (text) =>
  String(text).replace(/[&<>]/g, (c) =>
    c === "&" ? "&amp;"
    : c === "<" ? "&lt;"
    : "&gt;",
  );

const newCell = (ref, value, style) =>
  typeof value === "number" ?
    `<c r="${ref}"${style}><v>${value}</v></c>`
  : `<c r="${ref}"${style} t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`;

/** Where the three columns go: the file's own, or new ones after the last. */
function place(XLSX, sheet, columns) {
  const range = XLSX.utils.decode_range(sheet["!ref"]);
  const lines = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    range: { s: { r: 0, c: 0 }, e: range.e },
    blankrows: true,
  });
  const head = lines.findIndex((line) =>
    line.some((value) => same(value) === "vch/bill no"),
  );
  if (head < 0) throw new Error("The headings were not found in the file.");
  const at = new Map();
  for (const column of columns)
    lines[head].forEach((value, i) => {
      if (same(value) === same(column.heading)) at.set(column.name, i);
    });
  let next = range.e.c;
  const added = [];
  for (const name of FILLED)
    if (!at.has(name)) {
      at.set(name, ++next);
      added.push(next);
    }
  return { head: head + 1, at, added, last: next };
}

/** The bytes of the uploaded file with the three columns filled in. */
export function filledBook(XLSX, bytes, { columns, rows }) {
  let data = new Uint8Array(bytes);
  // The old .xls is not a zip: its values are carried over, its styles are not.
  if (data[0] !== 0x50)
    data = new Uint8Array(
      XLSX.write(XLSX.read(data, { cellNF: true }), { type: "array" }),
    );
  const book = XLSX.read(data, { bookFiles: true });
  const index = Math.max(
    0,
    book.SheetNames.findIndex((name) => book.Sheets[name]["!ref"]),
  );
  const { head, at, added, last } = place(
    XLSX,
    book.Sheets[book.SheetNames[index]],
    columns,
  );
  const col = (i) => XLSX.utils.encode_col(i);
  const lines = new Map(rows.map((row) => [row.ExcelRow, row]));
  const headings = new Map(columns.map((c) => [c.name, c.heading]));

  const zip = XLSX.CFB.read(data, { type: "array" });
  const part = XLSX.CFB.find(zip, book.Directory.sheets[index]);
  let xml = new TextDecoder().decode(new Uint8Array(part.content));

  xml = xml.replace(
    /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g,
    (whole, attributes, body = "") => {
      const n = Number(/\br="(\d+)"/.exec(attributes)?.[1]);
      const row = lines.get(n);
      if (n !== head && !row) return whole;
      const cells = new Map(
        (body.match(/<c\b[^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) ?? []).map((c) => [
          XLSX.utils.decode_col(/\br="([A-Z]+)/.exec(c)[1]),
          c,
        ]),
      );
      const styleOf = (i) => / s="\d+"/.exec(cells.get(i) ?? "")?.[0] ?? "";
      for (const name of FILLED) {
        const i = at.get(name);
        const ref = `${col(i)}${n}`;
        // A heading looks like the last of the file's own headings.
        const style = styleOf(
          n === head ?
            Math.min(...FILLED.map((f) => at.get(f))) - 1
          : at.get(LIKE[name]),
        );
        const value = n === head ? headings.get(name) : row[name];
        cells.set(
          i,
          value == null || value === "" ?
            `<c r="${ref}"${style}/>`
          : newCell(ref, value, style),
        );
      }
      const inOrder = [...cells.keys()].sort((a, b) => a - b);
      return `<row${attributes.replace(/ spans="[^"]*"/, "")}>${inOrder.map((i) => cells.get(i)).join("")}</row>`;
    },
  );

  const widths = added
    .map(
      (i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${WIDTH}" customWidth="1"/>`,
    )
    .join("");
  xml = xml
    .replace("</cols>", `${widths}</cols>`)
    .replace(/(<dimension ref="[A-Z]+\d+:)[A-Z]+(\d+")/, `$1${col(last)}$2`);

  part.content = new TextEncoder().encode(xml);
  part.size = part.content.length;
  return XLSX.CFB.write(zip, {
    fileType: "zip",
    type: "array",
    compression: true,
  });
}

export async function downloadFilled(bytes, data, fileName) {
  const XLSX = await import("xlsx");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([new Uint8Array(filledBook(XLSX, bytes, data))], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  link.download = `${fileName.replace(/\.xlsx?$/i, "")} - filled.xlsx`;
  link.click();
  // Freed later: some browsers read the file after the click returns.
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
