// Checks a file's headings in the browser, before anything is uploaded. Matches
// the API's own check (which still runs): the heading row is the first of the
// top 40 rows holding more than half the headings, and every column must match
// in order, ignoring letter case and extra spaces. An optional column may be absent.
const HEADING_SEARCH = 40;
const MAX_DETAILS = 10;

const tidy = (value) =>
  String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

function columnName(index) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** The row holding most of these headings, or -1. */
function headingRow(grid, headings) {
  const wanted = headings.map(tidy);
  return grid.slice(0, HEADING_SEARCH).findIndex((row) => {
    const cells = new Set(row.map(tidy));
    return wanted.filter((w) => cells.has(w)).length > wanted.length / 2;
  });
}

/** A Stock Status file needs three headings, in any order. */
function stockHeadingProblems(grid, type) {
  const names = [["item details", "item name"], ["parent group"], ["unit"]];
  const index = grid.slice(0, HEADING_SEARCH).findIndex((row) => {
    const cells = new Set(row.map(tidy));
    return names.every((group) => group.some((name) => cells.has(name)));
  });
  if (index === -1)
    return {
      message: `The ${type.label} headings were not found on the first sheet, so nothing was uploaded. Check that this is the right file.`,
      details: [
        `${type.label} files need: Item Details (or Item name) | Parent Group | Unit`,
      ],
    };
  return null;
}

/**
 * The problems with a sheet's top rows, or null if the headings match.
 * `others`: the other file types, to say which one a wrong file looks like.
 */
function headingProblems(grid, type, others = []) {
  if (type.looseHeadings) return stockHeadingProblems(grid, type);
  const index = headingRow(grid, type.headings);
  if (index === -1) {
    const looksLike = others.find(
      (t) =>
        t.key !== type.key &&
        t.headings?.length &&
        headingRow(grid, t.headings) !== -1,
    );
    return looksLike ?
        {
          message: `This looks like a ${looksLike.label} file, not ${type.label}. Nothing was uploaded. Choose ${looksLike.label} as the file type and send it again.`,
        }
      : {
          message: `The ${type.label} headings were not found on the first sheet, so nothing was uploaded. Check that this is the right file.`,
          details: [
            `${type.label} files start with: ${type.headings.slice(0, 5).join(" | ")}${type.headings.length > 5 ? " …" : ""}`,
          ],
        };
  }
  const cells = grid[index].map((c) => String(c ?? "").trim());
  const present = new Set(cells.map(tidy));
  const wanted = type.headings.filter(
    (h) => !type.optional?.includes(h) || present.has(tidy(h)),
  );
  let width = cells.length;
  while (width && !cells[width - 1]) width--;
  const details = [];
  for (let i = 0; i < Math.max(width, wanted.length); i++) {
    const want = wanted[i];
    if (tidy(cells[i]) === tidy(want)) continue;
    details.push(
      !want ?
        `Column ${columnName(i)}: "${cells[i]}" is not expected`
      : `Column ${columnName(i)}: expected "${want}", found "${cells[i] ?? ""}"`,
    );
  }
  return details.length ?
      {
        message: `The headings do not match ${type.label} (row ${index + 1}). Nothing was uploaded.`,
        details: details.slice(0, MAX_DETAILS),
      }
    : null;
}

/** Reads only the top of the first sheet of `file` and checks its headings. */
export async function checkFileHeadings(file, type, others) {
  let XLSX;
  try {
    XLSX = await import("xlsx");
  } catch {
    // A tab opened before a new version went live cannot load the old reader.
    return {
      message:
        "This page is out of date. Reload it, then choose the file again.",
    };
  }
  const unreadable = {
    message: "This file could not be opened as an Excel workbook.",
  };
  const bytes = new Uint8Array(await file.arrayBuffer());
  // .xlsx is a zip, .xls an OLE file; anything else (text, CSV) is not a workbook.
  const workbook =
    (bytes[0] === 0x50 && bytes[1] === 0x4b) ||
    (bytes[0] === 0xd0 && bytes[1] === 0xcf);
  if (!workbook) return unreadable;
  let sheet;
  try {
    const book = XLSX.read(bytes, {
      sheetRows: HEADING_SEARCH,
      cellFormula: false,
      cellHTML: false,
    });
    sheet = book.Sheets[book.SheetNames[0]];
  } catch {
    return unreadable;
  }
  const grid = XLSX.utils.sheet_to_json(sheet ?? {}, {
    header: 1,
    defval: "",
    raw: true,
  });
  return headingProblems(grid, type, others);
}
