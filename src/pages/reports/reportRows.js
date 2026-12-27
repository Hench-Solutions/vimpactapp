/** 1 April of the financial year a day falls in, as "YYYY-MM-DD". */
export const yearStart = (day) => {
  const [year, month] = day.split("-").map(Number);
  return `${month < 4 ? year - 1 : year}-04-01`;
};

const isBlank = (value) => value == null || value === "";

/** A sorted copy; "VIJ/2" comes before "VIJ/10", and blanks are always last. */
export function sortRows(rows, valueOf, down) {
  const compare = (a, b) =>
    typeof a === "number" && typeof b === "number" ?
      a - b
    : String(a).localeCompare(String(b), "en", { numeric: true });
  return rows
    .map((row) => ({ row, value: valueOf(row) }))
    .sort((a, b) =>
      isBlank(a.value) || isBlank(b.value) ?
        isBlank(a.value) - isBlank(b.value)
      : compare(a.value, b.value) * (down ? -1 : 1),
    )
    .map(({ row }) => row);
}
